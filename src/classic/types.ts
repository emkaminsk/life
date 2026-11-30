import type { ControllableGame } from '../ui/controls';
import type { LifeStatus } from './LifeEngine';

/**
 * Classic Life (Conway-style cellular automaton) contracts (frozen, see tasks/todo.md).
 * Edges wrap around (toroidal). `rule` is B/S notation, e.g. "B3/S23".
 */
export type ClassicStart =
  | { kind: 'random'; density: number }
  | { kind: 'pattern'; patternId: string }
  | { kind: 'draw' };

export interface ClassicConfig {
  width: number;
  height: number;
  rule: string;
  start: ClassicStart;
}

/**
 * End-of-game summary of a classic game (rendered by SummaryDialog).
 * Births and deaths count only cells changed by the rule, not cells drawn by hand.
 */
export interface ClassicSummary {
  mode: 'classic';
  /** 'extinct': every cell died; 'userFinished': ended with Finish Game. */
  endReason: 'extinct' | 'userFinished';
  /** B/S notation, e.g. "B3/S23". */
  rule: string;
  width: number;
  height: number;
  generations: number;
  born: number;
  died: number;
  /** Live cells at generation 0 and now. */
  initialPopulation: number;
  finalPopulation: number;
  peakPopulation: { value: number; generation: number };
  finalStatus: LifeStatus;
}

/** A board cell as the hover tooltip shows it. */
export interface ClassicCellInfo {
  x: number;
  y: number;
  alive: boolean;
  /** Live cells among the 8 around it (edges wrap around). */
  neighbours: number;
  /** Alive after the next generation under the current rule. */
  nextAlive: boolean;
  /** Neighbour counts that keep it alive (alive) or bring it to life (dead). */
  counts: number[];
}

/**
 * One classic game, driven by GameControls through app.ts's control proxy.
 * - begin() sets up generation 0 and starts running unless `startPaused`
 *   (a 'draw' start always begins paused); app.ts then calls
 *   controls.begin(!session.running()), so start() must be a no-op while running.
 * - step()/stepRounds() fire onRoundComplete per generation and onStepComplete
 *   when the sequence is done; onGameOver fires once if the session ends by itself.
 */
export interface ClassicSession extends ControllableGame {
  begin(config: ClassicConfig, opts: { startPaused: boolean }): void;
  /** Stop and clear the board (the game is left for the config panel). */
  end(): void;
  /**
   * Reset: put back the board as it was at generation 0 (including cells drawn
   * before the first step) and stay paused. No-op without a board.
   */
  restart(): void;
  /** Summary of the game so far; null without a board. */
  getSummary(): ClassicSummary | null;
  setSpeed(ms: number): void;
  /** Fit the canvas into the available CSS pixels. */
  fit(availW: number, availH: number): void;
  getGeneration(): number;
  /** The cell under a pointer position (client coordinates); null outside the board or without one. */
  cellInfoAt(clientX: number, clientY: number): ClassicCellInfo | null;
  isOver(): boolean;
  /** Remove every listener and timer. */
  destroy(): void;
  onRoundComplete?(): void;
  onStepComplete?(): void;
  onGameOver?(): void;
}
