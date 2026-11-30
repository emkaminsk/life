# Plan: Reset / Finish buttons (Resetuj, Zakończ Grę) + classic summary

## Target behaviour (user decision, 2026-11-30)
- **Resetuj**: restore the board to how it was at the start (round/generation 0) and show it paused.
  Same config, same challenge; history, graph, alerts, trait panel and HUD start again from round 0.
- **Zakończ Grę**: end the game, show the summary, and then go to "Konfiguracja Gry" when the summary
  closes (New experiment, ×, Esc or backdrop). "Back to board" is hidden in this case.
  An automatic game over still shows the summary with "Back to board".
- **Classic Life** gets a summary too: generations played, cells born, cells died, live cells at the
  start/end, peak population, how it ended (died out / still life / oscillating / still changing).
  It is shown on Finish and when the population dies out.

## Steps
- [x] Ecosystem: `cloneEntity()` (entityFactory); `Game` keeps clones of the round-0 entities;
      `Game.restart()` puts them back (config stays locked, challenge restarts) — tests in Game.test.ts
- [x] Classic: `LifeEngine` counts births/deaths per step + `snapshot()`/`restore()`;
      `ClassicSession.restart()` (generation 0, paused) and `getSummaryStats()` — tests
- [x] `classicSummary.ts`: pure `summarizeClassic(stats, endReason)` → ClassicSummary — tests
- [x] SummaryDialog: renders GameSummary or ClassicSummary; `show(summary, { final })` hides
      "Back to board" and turns every close into onNewGame — tests
- [x] app.ts: Reset → `restartGame()`; Finish → summary (final) → config; classic game over → summary
- [x] i18n EN/PL keys for the classic summary; rules text about Finish/Reset
- [x] Docs: PRD 3.8.5, 3.8.9, 3.21.4, US-023; README controls; CLAUDE.md app wiring
- [x] Gates: typecheck, lint, test:run, coverage, build; Playwright smoke test

## Review
- Ecosystem Reset = `Game.restart()`: the round-0 entities are kept as clones (`cloneEntity`) at every
  initialization and copied back, so genomes and health match exactly. Config stays locked; the challenge
  restarts. The replay is random, so it usually unfolds differently.
- Classic Reset = `ClassicSession.restart()`: generation 0 is snapshotted when the first generation is
  computed, so cells drawn before the first step count as the start.
- Finish = summary with `{ final: true }` (no "Back to board"; every close → config). An automatic game over
  keeps "Back to board". Classic shows its own summary on Finish and on extinction.
- Gates: typecheck, lint, 907 tests (99.4% statements), build. Playwright smoke test (desktop): Reset
  restored identical counts at round 0, paused; Finish → summary → Esc → config; classic Reset →
  generation 0; classic Finish → summary → New experiment → config.
