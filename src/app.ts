/**
 * Application wiring: connects the DOM of index.html to the game. All logic
 * lives in tested modules (controls, keyboard, statistics, ConfigPanel,
 * SetupView, SummaryDialog, TraitPanel…); this file only glues them together.
 *
 * Flows
 * - Start (random): resize → challenge → lock config → (large board ? async + progress : sync) init
 *   → auto-start (or paused at round 0 with "Start paused").
 * - Start (manual): resize → challenge → SetupView; Confirm → init from layout → auto-start / paused,
 *   Back → config panel (the layout is kept for next time).
 * - Start (classic mode): ClassicSession.begin() → controls; no ecosystem config, summary or challenge.
 *   One GameControls drives both engines through a proxy to the active one.
 * - Automatic game over: controls 'over' + summary dialog; "New experiment" → config, "Back to board" keeps
 *   the final board (Reset / Finish still work).
 * - Finish: halt + summary in final mode (no "Back to board"); closing it → config panel.
 * - Reset: the round-0 board again (Game.restart() / ClassicSession.restart()), paused; no summary.
 * Both modes have a summary (classic: ClassicSession.getSummary()).
 *
 * createApp() returns handles for tests and a destroy() that removes every listener.
 */
import { createClassicConfigForm } from './classic/ClassicConfigForm';
import { createClassicSession } from './classic/ClassicSession';
import { formatClassicCellInfo } from './classic/cellTooltip';
import type { ClassicSession } from './classic/types';
import { Board } from './core/Board';
import type { BoardLayout } from './core/BoardLayout';
import { getChallenge, sanitizeLayout } from './core/challenges';
import { Game } from './core/Game';
import { summarize } from './core/gameSummary';
import { computeGenomeSnapshot, GenomeHistory } from './core/genomeStats';
import { MAX_CELL_SIZE, MIN_CELL_SIZE, Renderer } from './core/Renderer';
import type { EndReason } from './core/simulationEvents';
import { domRenderer } from './i18n/DOMRenderer';
import { i18n } from './i18n/i18n';
import type { Language } from './i18n/types';
import { renderAppVersion } from './ui/appVersion';
import { ConfigPanel, type GameConfig, type GameMode, type StartOptions } from './ui/ConfigPanel';
import { createChallengeHud } from './ui/challenge/ChallengeHud';
import { createChallengePicker } from './ui/challenge/ChallengePicker';
import { type ControllableGame, GameControls } from './ui/controls';
import { debounce } from './ui/debounce';
import { createDialog } from './ui/dialog';
import { isLargeBoard, runWithProgress } from './ui/initProgress';
import { handleKeydown } from './ui/keyboard';
import { showNotification } from './ui/notifications';
import { PopulationGraph } from './ui/PopulationGraph';
import { applyRulesConfigArgs } from './ui/rulesArgs';
import { SummaryDialog } from './ui/SummaryDialog';
import { SetupView } from './ui/setup/SetupView';
import {
  countPopulation,
  notifyAlerts,
  PopulationAlerts,
  type PopulationCounts,
  RoundsPerSecondTracker,
  renderStatistics,
} from './ui/statistics';
import { getCellAtPoint, TooltipManager } from './ui/TooltipManager';
import { TraitPanel } from './ui/TraitPanel';
import { debugLog, isDebug } from './utils/debug';

export interface App {
  readonly game: Game;
  readonly classic: ClassicSession;
  readonly board: Board;
  readonly controls: GameControls;
  readonly configPanel: ConfigPanel;
  readonly setupView: SetupView;
  readonly summaryDialog: SummaryDialog;
  /** Start a game as if the config panel's Start button was pressed (resolves once it runs or the setup view is open). */
  startGame(config: GameConfig, options?: StartOptions): Promise<void>;
  /** The engine of the current / last game. */
  getMode(): GameMode;
  /** Remove every listener and stop the game (tests / hot reload). */
  destroy(): void;
}

const t = (key: string, ...args: (string | number)[]) => i18n.t(key, ...args);

/** Gap (CSS px) kept free below the board so its bottom border never touches the viewport edge. */
const BOARD_BOTTOM_GAP = 12;
/** Debounce of window resize → refit (ms). */
const RESIZE_DEBOUNCE_MS = 150;

/**
 * Cell size (CSS px) at which a boardWidth × boardHeight board fits inside
 * availWidth × availHeight: the smaller of the width and height fits, clamped
 * to [MIN_CELL_SIZE, MAX_CELL_SIZE]. A non-positive height (no room left on a
 * very short screen) falls back to the minimum cell.
 */
export function boardCellSize(
  availWidth: number,
  availHeight: number,
  boardWidth: number,
  boardHeight: number,
): number {
  if (boardWidth <= 0 || boardHeight <= 0) return MIN_CELL_SIZE;
  const raw = Math.floor(Math.min(availWidth / boardWidth, availHeight / boardHeight));
  return Number.isFinite(raw) ? Math.min(MAX_CELL_SIZE, Math.max(MIN_CELL_SIZE, raw)) : MIN_CELL_SIZE;
}

/** Arrow / Home / End navigation between the rules modal tabs (WAI-ARIA tabs pattern). */
function bindTabs(tabs: HTMLElement[], signal: AbortSignal): void {
  const select = (tab: HTMLElement, focus: boolean): void => {
    for (const other of tabs) {
      const selected = other === tab;
      other.classList.toggle('active', selected);
      other.setAttribute('aria-selected', String(selected));
      other.tabIndex = selected ? 0 : -1;
      other.ownerDocument.getElementById(`${other.dataset.tab}-tab`)?.classList.toggle('active', selected);
    }
    if (focus) tab.focus();
  };
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(tab, false), { signal });
    tab.addEventListener(
      'keydown',
      (e) => {
        const last = tabs.length - 1;
        const target: Record<string, number> = {
          ArrowRight: index === last ? 0 : index + 1,
          ArrowLeft: index === 0 ? last : index - 1,
          Home: 0,
          End: last,
        };
        if (!(e.key in target)) return;
        e.preventDefault();
        select(tabs[target[e.key]], true);
      },
      { signal },
    );
  });
}

export function createApp(doc: Document = document): App {
  const byId = <T extends HTMLElement>(id: string) => doc.getElementById(id) as T;
  const listeners = new AbortController();
  const { signal } = listeners;
  const win = doc.defaultView ?? window;

  // ---------------------------------------------------------------- i18n (before the panels, which relabel on change)
  const languageSelector = byId<HTMLSelectElement>('languageSelector');
  const updateDOM = () => domRenderer.updateDOM();
  domRenderer.updateDOM();
  i18n.onLanguageChange(updateDOM);
  doc.documentElement.lang = i18n.getCurrentLanguage();
  languageSelector.value = i18n.getCurrentLanguage();
  languageSelector.addEventListener('change', () => i18n.setLanguage(languageSelector.value as Language), { signal });

  // ---------------------------------------------------------------- core objects
  const canvas = byId<HTMLCanvasElement>('gameCanvas');
  const gameArea = doc.querySelector<HTMLElement>('.game-area');
  const board = new Board();
  const renderer = new Renderer(canvas);
  const game = new Game(board, renderer);
  const configPanel = new ConfigPanel();
  const setupView = new SetupView(byId('setupView'));
  const summaryDialog = new SummaryDialog(byId('summaryModal'));
  const tooltip = new TooltipManager();
  const graph = new PopulationGraph(byId<HTMLCanvasElement>('populationGraph'));
  const genomeHistory = new GenomeHistory();
  const traitPanel = new TraitPanel(byId('traitPanel'));
  const alerts = new PopulationAlerts();
  const roundsPerSec = new RoundsPerSecondTracker();
  const versionEl = byId<HTMLElement>('appVersion');
  renderAppVersion(versionEl, t);
  const classic = createClassicSession(byId<HTMLCanvasElement>('classicCanvas'), byId('classicPanel'));
  const challengeHud = createChallengeHud(byId('challengePanel'));
  // Plugins of the config panel (they register themselves).
  const challengePicker = createChallengePicker(byId('challengeMount'), configPanel);
  const classicForm = createClassicConfigForm(byId('classicConfigMount'), configPanel);

  /** Engine of the current (or last) game; the buttons and keys drive it through `activeGame`. */
  let mode: GameMode = 'ecosystem';
  const active = (): ControllableGame => (mode === 'classic' ? classic : game);
  const activeGame: ControllableGame = {
    running: () => active().running(),
    start: () => active().start(),
    pause: () => active().pause(),
    step: () => active().step(),
    stepRounds: (n) => active().stepRounds(n),
    stop: () => {
      const engine = active();
      if (engine.stop) engine.stop();
      else if (engine.running()) engine.pause();
    },
  };

  const buttons = {
    pause: byId<HTMLButtonElement>('pauseBtn'),
    step: byId<HTMLButtonElement>('stepBtn'),
    runFive: byId<HTMLButtonElement>('runFiveBtn'),
    run: byId<HTMLButtonElement>('runBtn'),
    reset: byId<HTMLButtonElement>('resetBtn'),
    finish: byId<HTMLButtonElement>('finishBtn'),
  };
  const controls = new GameControls(activeGame, buttons);
  const speedSelect = byId<HTMLSelectElement>('speedSelect');

  // ---------------------------------------------------------------- header
  const roundEl = byId<HTMLElement>('round');
  const roundsPerSecEl = byId<HTMLElement>('roundsPerSec');
  const fpsEl = byId<HTMLElement>('fps');

  function renderHeader(): void {
    roundEl.textContent =
      mode === 'classic' ? t('classic.generation', classic.getGeneration()) : t('header.round', board.round);
    roundsPerSecEl.textContent = t('header.roundsPerSec', roundsPerSec.getRate());
  }

  // FPS is a developer metric: only shown with ?debug (M14).
  let fpsTimer: ReturnType<typeof setInterval> | null = null;
  if (isDebug()) {
    fpsEl.hidden = false;
    fpsTimer = setInterval(() => {
      fpsEl.textContent = t('header.fps', renderer.getCurrentFps());
    }, 1000);
  }

  // ---------------------------------------------------------------- statistics + genome chart
  let lastCounts: PopulationCounts | null = null;

  function renderCounts(counts: PopulationCounts): void {
    renderStatistics(counts, t, doc, game.getConfig().overcrowding);
    canvas.setAttribute('aria-label', t('a11y.board', board.width, board.height, board.round, counts.total));
  }

  /** Recount the board and refresh every statistic (one counting pass). */
  function refreshStatistics(checkAlerts: boolean): void {
    const counts = countPopulation(board);
    lastCounts = counts;
    renderCounts(counts);
    renderHeader();
    graph.render(game.getPopulationHistory());
    // No extinction toasts in the round the game ends: the summary explains it.
    const kinds = alerts.check(counts);
    if (checkAlerts && !game.isOver()) notifyAlerts(kinds, t);
  }

  function recordGenome(): void {
    genomeHistory.record(computeGenomeSnapshot(board, board.round));
    traitPanel.update(genomeHistory.getSnapshots());
  }

  // ---------------------------------------------------------------- tooltip (L4)
  const classicCanvas = byId<HTMLCanvasElement>('classicCanvas');
  let pointer: { clientX: number; clientY: number; classic: boolean } | null = null;
  let tooltipFrame: number | null = null;

  function refreshTooltip(): void {
    if (!pointer) return;
    if (pointer.classic) {
      const cell = classic.cellInfoAt(pointer.clientX, pointer.clientY);
      if (cell) tooltip.showContent(formatClassicCellInfo(cell, t), pointer.clientX, pointer.clientY);
      else tooltip.hide();
      return;
    }
    // Content box only: the canvas has a CSS border, and canvas.width is the HiDPI backing store.
    const box = canvas.getBoundingClientRect();
    const content = {
      left: box.left + canvas.clientLeft,
      top: box.top + canvas.clientTop,
      width: canvas.clientWidth,
      height: canvas.clientHeight,
    };
    const cell = getCellAtPoint(content, board.width, board.height, pointer.clientX, pointer.clientY);
    const entity = cell ? board.getEntity(cell.x, cell.y) : null;
    if (entity) tooltip.show(entity, pointer.clientX, pointer.clientY);
    else tooltip.hide();
  }

  function clearTooltip(): void {
    pointer = null;
    tooltip.hide();
    if (tooltipFrame !== null) {
      cancelAnimationFrame(tooltipFrame);
      tooltipFrame = null;
    }
  }

  function scheduleTooltip(): void {
    if (tooltipFrame === null) {
      tooltipFrame = requestAnimationFrame(() => {
        tooltipFrame = null;
        refreshTooltip();
      });
    }
  }

  for (const target of [canvas, classicCanvas]) {
    target.addEventListener(
      'mousemove',
      (event) => {
        pointer = { clientX: event.clientX, clientY: event.clientY, classic: target === classicCanvas };
        scheduleTooltip();
      },
      { signal },
    );
    target.addEventListener('mouseleave', clearTooltip, { signal });
  }
  // A click toggles a classic cell (the session's own listener ran first): update the prediction.
  classicCanvas.addEventListener(
    'pointerdown',
    () => {
      if (pointer) scheduleTooltip();
    },
    { signal },
  );

  // ---------------------------------------------------------------- game events (M13)
  game.onRoundComplete = () => {
    if (game.running()) roundsPerSec.record(board.round);
    refreshStatistics(true);
    recordGenome();
    refreshTooltip();
    const progress = game.getChallengeProgress();
    if (progress) challengeHud.update(progress);
  };

  game.onStepComplete = () => controls.handleStepComplete();

  classic.onRoundComplete = () => {
    if (classic.running()) roundsPerSec.record(classic.getGeneration());
    renderHeader();
    refreshTooltip();
  };
  classic.onStepComplete = () => controls.handleStepComplete();
  /** True while Finish is ending the game: its summary is final (closing it → config panel). */
  let finishing = false;

  function showSummary(reason: EndReason, final: boolean): void {
    summaryDialog.show(summarize(game.getHistory().getRecords(), reason, game.getChallengeProgress()), { final });
  }

  function showClassicSummary(final: boolean): void {
    const summary = classic.getSummary();
    if (summary) summaryDialog.show(summary, { final });
  }

  classic.onGameOver = () => {
    controls.setOver();
    showClassicSummary(false);
  };

  game.onGameOver = (reason) => {
    debugLog(`[App] Game over: ${reason}`);
    controls.setOver();
    showSummary(reason, finishing);
  };

  controls.onStateChange = (state) => {
    if (state !== 'running') roundsPerSec.reset();
    renderHeader();
  };

  // ---------------------------------------------------------------- layout (M12)
  /** Control panel; on phones it is a bar fixed to the bottom of the viewport (index.html CSS). */
  const controlBar = doc.querySelector<HTMLElement>('.controls-panel');

  /**
   * CSS px available to the active board: the game area's inner width, and the
   * viewport height below the game area's top (page scrolled to the top) minus
   * a fixed bottom control bar, so board and controls are visible together.
   */
  function boardArea(): { width: number; height: number } | null {
    if (!gameArea) return null;
    const style = win.getComputedStyle(gameArea);
    const px = (v: string) => Number.parseFloat(v || '0') || 0;
    const active = mode === 'classic' ? classicCanvas : canvas;
    const border = active.offsetWidth - active.clientWidth; // CSS border, both sides
    const width = gameArea.clientWidth - px(style.paddingLeft) - px(style.paddingRight) - border;
    if (width <= 0) return null;
    const top = gameArea.getBoundingClientRect().top + win.scrollY;
    const bar = controlBar && win.getComputedStyle(controlBar).position === 'fixed' ? controlBar.offsetHeight : 0;
    const height =
      win.innerHeight - top - px(style.paddingTop) - px(style.paddingBottom) - border - bar - BOARD_BOTTOM_GAP;
    return { width, height };
  }

  function fitCanvas(): void {
    const area = boardArea();
    if (!area) return;
    if (mode === 'classic') {
      classic.fit(area.width, area.height);
      return;
    }
    renderer.resize(board.width, board.height, boardCellSize(area.width, area.height, board.width, board.height));
    renderer.renderFull(board);
  }

  const refitOnResize = debounce(fitCanvas, RESIZE_DEBOUNCE_MS);
  win.addEventListener('resize', refitOnResize, { signal });

  // ---------------------------------------------------------------- start / finish / reset
  const progressElements = {
    overlay: byId<HTMLElement>('initProgress'),
    bar: byId<HTMLElement>('progressBar'),
    text: byId<HTMLElement>('progressText'),
  };

  /** Manual layout of the last setup, offered again next time (resized if the board changed). */
  let lastLayout: BoardLayout | undefined;
  let starting = false;
  /** Options of the game being started (the manual setup confirm needs them). */
  let pendingOptions: StartOptions = { setupMode: 'random' };

  function reportStartError(error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    showNotification(t('notifications.startErrorTitle'), t('notifications.startError', message), 'error');
    controls.setIdle();
    game.reset();
    configPanel.show();
  }

  /** Everything between "config accepted" and "board populated". */
  function prepareGame(config: GameConfig, options: StartOptions): void {
    if (config.board.width !== board.width || config.board.height !== board.height) {
      board.resize(config.board.width, config.board.height);
      renderer.resize(config.board.width, config.board.height);
    }
    game.updateConfig(config); // Game stores a deep-frozen clone (H3)
    game.setChallenge(getChallenge(options.challengeId));
    game.setSpeed(Number.parseInt(speedSelect.value, 10));
    fitCanvas();
    applyRulesConfigArgs(doc, config);
    domRenderer.updateDOM();

    alerts.reset();
    roundsPerSec.reset();
    graph.reset();
    genomeHistory.reset();
    traitPanel.reset();
    clearTooltip();
  }

  /** The board is populated: show round 0 and auto-start (PRD 3.13.6, M7), or stay paused. */
  function beginGame(paused: boolean): void {
    refreshStatistics(true);
    recordGenome();
    const progress = game.getChallengeProgress();
    if (progress) challengeHud.show(progress);
    else challengeHud.hide();
    controls.begin(paused); // paused: focuses Step
    // Keep keyboard focus somewhere useful now that the config dialog is gone.
    if (!paused) buttons.pause.focus({ preventScroll: true });
  }

  function setMode(next: GameMode): void {
    mode = next;
    doc.body.dataset.mode = next;
  }

  /** Classic Life: the session runs on its own canvas; begin() starts it unless paused (or drawing). */
  function startClassic(options: StartOptions): void {
    roundsPerSec.reset();
    clearTooltip();
    challengeHud.hide();
    classic.setSpeed(Number.parseInt(speedSelect.value, 10));
    fitCanvas(); // mode is 'classic' here: fits the classic canvas
    classic.begin(options.classic ?? classicForm.read(), { startPaused: !!options.startPaused });
    const paused = !classic.running();
    controls.begin(paused);
    if (!paused) buttons.pause.focus({ preventScroll: true });
    renderHeader();
  }

  async function startGame(config: GameConfig, options: StartOptions = { setupMode: 'random' }): Promise<void> {
    if (starting) return;
    starting = true;
    pendingOptions = options;
    try {
      configPanel.hide(); // already hidden when started from its Start button
      setMode(options.mode ?? 'ecosystem');
      if (mode === 'classic') {
        startClassic(options);
        return;
      }
      prepareGame(config, options);
      if (options.setupMode === 'manual') {
        setupView.open({
          width: board.width,
          height: board.height,
          config,
          initial: lastLayout,
          disabledKinds: getChallenge(options.challengeId)?.forbiddenKinds,
        });
        return;
      }
      let completed = true;
      await runWithProgress(
        async (report) => {
          completed = await game.initializeBoardAsync(config, { onProgress: report });
        },
        isLargeBoard(board.width, board.height),
        progressElements,
        t,
      );
      if (completed) beginGame(!!options.startPaused); // false: aborted by a reset meanwhile
    } catch (error) {
      reportStartError(error);
    } finally {
      starting = false;
    }
  }

  setupView.onConfirm = (layout) => {
    lastLayout = layout;
    try {
      game.initializeFromLayout(sanitizeLayout(getChallenge(pendingOptions.challengeId), layout));
      beginGame(!!pendingOptions.startPaused);
    } catch (error) {
      reportStartError(error);
    }
  };

  setupView.onCancel = () => {
    lastLayout = setupView.getLayout();
    configPanel.show(); // the config is not locked yet: that happens when the board is populated
  };

  /** Back to the config panel (closing the summary after Finish, or "New experiment"). */
  function endGame(): void {
    controls.setIdle();
    classic.end();
    challengeHud.hide();
    game.reset(); // releases the config lock
    graph.reset();
    alerts.reset();
    genomeHistory.reset();
    traitPanel.reset();
    clearTooltip();
    refreshStatistics(false);
    configPanel.show();
  }

  /** Finish: halt and show the final summary; closing it returns to the config panel (endGame). */
  function finishGame(): void {
    if (controls.getState() === 'idle') return;
    if (mode === 'classic') {
      classic.stop?.();
      controls.setOver();
      showClassicSummary(true);
      return;
    }
    const wasOver = game.isOver();
    finishing = true;
    try {
      const reason = game.finish(); // fires onGameOver (controls 'over' + summary) unless already over
      if (wasOver) showSummary(reason, true);
    } finally {
      finishing = false;
    }
  }

  /** Reset: the same start again (round / generation 0), paused; the config stays locked. */
  function restartGame(): void {
    if (controls.getState() === 'idle') return;
    controls.setIdle(); // halts without finishing a round in flight
    if (mode === 'classic') {
      classic.restart();
      roundsPerSec.reset();
      controls.begin(true);
      renderHeader();
      return;
    }
    game.restart();
    alerts.reset();
    roundsPerSec.reset();
    graph.reset();
    genomeHistory.reset();
    traitPanel.reset();
    clearTooltip();
    beginGame(true);
  }

  summaryDialog.onNewGame = endGame;

  configPanel.onStart((config, options) => {
    void startGame(config, options);
  });

  buttons.pause.addEventListener('click', () => controls.togglePause(), { signal });
  buttons.step.addEventListener('click', () => controls.step(), { signal });
  buttons.runFive.addEventListener('click', () => controls.stepFive(), { signal });
  buttons.run.addEventListener('click', () => controls.runFree(), { signal });
  buttons.reset.addEventListener('click', restartGame, { signal });
  buttons.finish.addEventListener('click', finishGame, { signal });

  speedSelect.addEventListener(
    'change',
    () => {
      const speed = Number.parseInt(speedSelect.value, 10);
      debugLog(`[UI] Speed changed to ${speed}ms`);
      game.setSpeed(speed);
      classic.setSpeed(speed);
    },
    { signal },
  );

  // ---------------------------------------------------------------- rules modal
  const rulesDialog = createDialog(byId('rulesModal'), { closeButton: byId('closeModal'), signal });
  byId<HTMLButtonElement>('helpBtn').addEventListener('click', () => rulesDialog.open(), { signal });
  bindTabs(Array.from(doc.querySelectorAll<HTMLElement>('.modal-tab')), signal);

  // ---------------------------------------------------------------- keyboard
  doc.addEventListener(
    'keydown',
    (e) => {
      handleKeydown(e, {
        game: activeGame,
        controls,
        modal: rulesDialog,
        isBlocked: () => configPanel.isVisible() || setupView.isActive() || summaryDialog.isOpen(),
      });
    },
    { signal },
  );

  // ---------------------------------------------------------------- language changes
  const onLanguage = (language: Language): void => {
    doc.documentElement.lang = language;
    languageSelector.value = language;
    controls.refreshLabels();
    if (lastCounts) renderCounts(lastCounts);
    renderHeader();
    graph.render(game.getPopulationHistory());
    renderAppVersion(versionEl, t);
    if (isDebug()) fpsEl.textContent = t('header.fps', renderer.getCurrentFps());
  };
  i18n.onLanguageChange(onLanguage);

  // ---------------------------------------------------------------- initial state
  fitCanvas();
  refreshStatistics(false);
  configPanel.show();
  debugLog('Game of Life Simulator initialized', board.width, 'x', board.height);

  return {
    game,
    classic,
    board,
    controls,
    configPanel,
    setupView,
    summaryDialog,
    startGame,
    getMode: () => mode,
    destroy(): void {
      game.stop();
      listeners.abort(); // also releases the rules dialog
      classic.destroy();
      challengeHud.destroy();
      challengePicker.destroy();
      classicForm.destroy();
      if (fpsTimer !== null) clearInterval(fpsTimer);
      clearTooltip();
      tooltip.destroy();
      refitOnResize.cancel();
      i18n.offLanguageChange(updateDOM);
      i18n.offLanguageChange(onLanguage);
      configPanel.destroy();
      setupView.destroy();
      summaryDialog.destroy();
      traitPanel.destroy();
    },
  };
}
