# Game of Life Educational Simulator

An interactive browser-based simulation tool designed for students aged 11-15 to explore population dynamics, cause-effect relationships, and ecosystem balance through hands-on experimentation.

## 📋 Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Available Scripts](#available-scripts)
- [Project Scope](#project-scope)
- [Performance Requirements](#performance-requirements)
- [Project Status](#project-status)
- [License](#license)

## 🎯 Overview

Game of Life is an educational simulation that creates a simple ecosystem with humans (males and females), animals (wolves and dogs), and plants (fruits and mushrooms) on a configurable grid-based board. The simulation operates in discrete rounds with a fixed priority order, allowing students to observe emergent behaviors and learn about complex systems through interactive experimentation.

### Learning Objectives

- **Population Dynamics**: Understand how populations grow, decline, and stabilize
- **Cause-Effect Relationships**: Observe how parameter changes affect ecosystem outcomes
- **Ecosystem Balance**: Experiment with predator-prey relationships and resource management
- **Systems Thinking**: Recognize how individual behaviors create emergent patterns

## ✨ Features

### Entity Types & Behaviors

**Humans** (Male/Female)
- Move toward fruits when detected within perception range
- Males fight each other and defend against wolves
- Females can become pregnant and give birth after a gestation period
- Both subject to age-based mortality using the Gompertz function

**Animals**
- **Wolves**: Hunt humans, deal damage to adjacent humans
- **Dogs**: Protect humans by attacking wolves; immune to mushrooms (they eat them safely)

**Plants**
- **Fruits**: Heal humans (+30 energy default), require ripening period before edible
- **Mushrooms**: Poison humans (-40 energy default), immediately dangerous

### Simulation Mechanics

- **Round-Based Processing**: Seven-phase execution order (Movement → Combat → Eating → Reproduction → Death → Birth → Plant Spawning)
- **Configurable Parameters**: Comprehensive control over health, damage, reproduction rates, age mortality, perception range, and more
- **Visual Feedback**: A red bolt between creatures that just fought, and color-coded flashes for poisoning (red), reproduction (green), and eating (yellow)
- **Real-Time Statistics**: Live population counts, pregnancy tracking, and population graphs
- **Interactive Controls**: Pause, step-by-step execution, continuous simulation with adjustable speed
- **Genetics & Energy**: Every human carries six heritable genes (max health, strength, metabolism, greed, caution, longevity = aging rate); health doubles as energy and changes behaviour (hungry humans seek food, well-fed ones reproduce more)
- **Automatic End**: The game stops when all humans are gone, or when humans are safe (no wolves and no mushrooms left, from round 10)
- **End-of-Game Summary**: What happened, when each population halved / vanished / doubled, causes of death, and suggested conclusions to test next

### Configuration System

- **Board Setup**: Dimensions (10x10 to 100x100), random spawn probabilities **or** manual placement in a board editor (mouse or keyboard)
- **Field Help**: Every setting has a "?" tooltip explaining what bigger/smaller values do (English and Polish)
- **Creature Parameters**: Health, damage values, movement behavior, age mortality curves
- **Population Control**: Overcrowding thresholds and death multipliers
- **Real-Time Validation**: Immediate feedback on invalid configurations with helpful tooltips

### Challenges and Classic Life

- **Challenges**: pick a goal in the settings (e.g. 100 babies born, 200 rounds without dogs, keep the population stable). A progress bar shows how close you are; you win or lose, and the summary tells you why. Some challenges lock settings (🔒).
- **Classic Game of Life**: switch the mode to Classic for Conway's cellular automaton. Choose a rule (Conway, HighLife, Seeds, Day & Night or your own `B…/S…`), then start from a random fill, a famous pattern (glider gun, pulsar…) or draw cells yourself.

### User Interface

- Canvas-based grid rendering with emoji or sprite visualization; the board fits the window on PC and phone (compact control bar on phones)
- Statistics panel with population graph and overcrowding indicator
- Genetic-traits chart (average ♂/♀ gene values per round, toggleable traits)
- Version label (`1.0.<commit hash>`) in the bottom-right corner
- Comprehensive rules reference modal
- Keyboard shortcuts for efficient control
- Non-intrusive notification system

## 🛠️ Tech Stack

- **Language**: TypeScript
- **Rendering**: HTML5 Canvas with PNG sprites
- **Optimization**: Dirty rectangle rendering for performance
- **Build Tool**: Vite
- **Testing**: Vitest
- **Target Browsers**: Chrome (primary), Firefox

## 🚀 Getting Started

### Prerequisites

- Node.js 18.x or higher
- npm or yarn package manager

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/life.git
   cd life
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the development server:
   ```bash
   npm run dev
   ```

4. Open your browser and navigate to `http://localhost:5173`

### Building for Production

```bash
npm run build
```

The built files will be in the `dist/` directory, ready for deployment to any static hosting service.

## 🧪 Testing

The project includes comprehensive unit tests for all game mechanics and configuration parameters.

### Running Tests

```bash
# Run all tests once
npm test

# Watch mode - rerun tests on file changes
npm test -- --watch

# Run specific test file
npm test tests/entities/Human.test.ts

# Run tests matching pattern
npm test -- --grep "Configuration"

# Generate code coverage report
npm run test:coverage
# HTML report available at: coverage/index.html

# Run tests with visual dashboard
npm run test:ui
```

### Test Structure

Tests are organized by component:
- `tests/core/` - Core game systems (Board, Game)
- `tests/entities/` - Entity classes (Human, Wolf, Dog, Fruit, Mushroom)
- `tests/systems/` - Game systems (Movement, Combat, Eating, etc.)

### Test Coverage

The test suite includes **250+ unit tests** covering:
- **All 51 configuration parameters** - Each parameter is tested to verify it affects simulation behavior
- **Entity classes** - Human, Wolf, Dog, Fruit, Mushroom initialization and state management
- **Game systems** - Movement, Combat, Eating, Reproduction, Death, Birth, and Spawn systems
- **Integration tests** - End-to-end game flow and phase execution order

**Coverage Goals:**
- Statement Coverage: ≥85%
- Branch Coverage: ≥80%
- Function Coverage: ≥90%

Run `npm run test:coverage` to generate a detailed coverage report.

The test suite verifies:
- **Entity behavior**: Health, age, position, type consistency
- **Configuration parameters**: 51 parameters tested to verify they affect simulation outcomes
- **Game mechanics**: Movement, combat, eating, reproduction, death, birth, spawning
- **Phase order**: Seven-phase simulation executes in correct immutable order
- **Integration**: All systems work together correctly

See `TESTING_PLAN.md` and `TEST_CONTINUATION_GUIDE.md` for implementation details.

## 📜 Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Build optimized production bundle |
| `npm run preview` | Preview production build locally |
| `npm run test` | Run unit tests with Vitest |
| `npm run test:ui` | Run tests with visual dashboard |
| `npm run test:coverage` | Generate code coverage report |
| `npm run lint` | Lint code with Biome |
| `npm run lint:fix` | Auto-fix linting issues |
| `npm run format` | Format code with Biome |
| `npm run check` | Run full Biome check (lint + format) |

## 🎯 Project Scope

### ✅ In Scope (MVP)

- Complete simulation with all entity types and behaviors
- Full parameter configurability before game start
- Visual feedback system for events (flashes, state icons)
- Statistics panel with real-time population graph
- Comprehensive rules documentation accessible during gameplay
- Keyboard and mouse controls
- Real-time configuration validation
- Performance optimization for up to 1,000 creatures (soft warning above that, no hard cap)

### ❌ Out of Scope (Future Enhancements)

- Tutorial system or guided learning experience
- Data export functionality (CSV, JSON)
- Game state saving and loading
- Multiple simultaneous simulations
- Intent visualization (showing creature targeting)
- Historical playback or rewind functionality
- Screenshot or recording capabilities
- Achievement system
- Multiplayer or scenario sharing
- Mobile or tablet optimization
- Screen reader support beyond basic accessibility

## ⚡ Performance Requirements

- **Default Configuration**: Maintain minimum 30 FPS on 30x30 board with 200-300 creatures
- **Maximum Scale**: 100x100 board with 1,000 creatures runs smoothly at medium speed (200ms/round)
- **Browser Support**: Full functionality in Chrome (latest) and Firefox (latest)
- **Rendering**: Dirty rectangle optimization to redraw only changed cells and neighbors
- **Caching**: PNG sprite caching to avoid repeated rendering overhead

## 🎮 How to Use

### Controls

**Buttons:**
- **Start Game** (or **Ctrl+Enter**) - Fill the board randomly, or open the board editor in "Place it myself" mode; the game starts automatically
- **Start paused** - Same, but the game waits at round 0 so you can step round by round
- **Pause/Resume** - Toggle continuous simulation
- **Run One Round** / **Run Five Rounds** - Step when paused
- **Run Free** - Continue continuous simulation
- **Finish Game** - End the game: show the summary (also in Classic Life), then go back to the settings
- **Reset** - Put the board back as it was at round 0 and wait paused, to watch the same start again

**Keyboard Shortcuts:**
- **Space** - Pause/resume
- **Right Arrow** - One round (when paused); **Up Arrow** - five rounds (when paused)
- **Down / Left Arrow** - Pause
- **Esc** - Close the rules or summary dialog

**Board editor (manual setup):** arrows move the cursor, Shift+arrows select an area, 1–6 fill it with man/woman/dog/wolf/fruit/mushroom, Shift+1–6 sprinkle ~30%, 0 or Delete erase, Ctrl+A select all, Ctrl+Enter start, Esc back to settings. Mouse or touch: tap/click to place, drag across the board to select, tap a palette item to fill the selection.

### Understanding the Simulation

**Round Priority Order:**
Each round executes in this fixed order:
1. Movement
2. Combat/Damage
3. Eating (plants)
4. Reproduction
5. Death/Removal
6. Birth
7. Plant Spawning

**Visual Indicators:**
- 🍏 Green apple = Unripe fruit (not edible yet)
- 🍎 Red apple = Ripe fruit (ready to eat, heals +30 HP)
- 🍄 Mushroom = Poisonous (damages -40 HP)
- 🤰 Pregnant woman emoji = Pregnant female
- 💔 Broken heart overlay = Injured creature (health below the injured threshold, default 50% of max health)
- Red bolt between two creatures = They fought last round (a bolt to an empty cell: that fighter died)
- Red flash = Mushroom poisoning
- Green flash = Reproduction or birth
- Yellow flash = Fruit consumption

## 📊 Project Status

**Current Phase**: MVP Complete ✅

### Implemented Features

**Core Systems:**
- ✅ All 7 game phases working (Movement, Combat, Eating, Reproduction, Death, Birth, Plant Spawn)
- ✅ Complete entity ecosystem (Humans, Wolves, Dogs, Fruits, Mushrooms)
- ✅ Age-based mortality (Gompertz function)
- ✅ Perception-based movement
- ✅ Visual feedback system (flashes, injured/pregnancy icons)

**User Interface:**
- ✅ Real-time statistics panel
- ✅ Game controls (Start, Pause, Step, Run, Reset)
- ✅ Rounds/sec performance counter
- ✅ Population tracking

**Performance:**
- ✅ Dirty rectangle rendering optimization
- ✅ Emoji caching for performance
- ✅ 30+ FPS target on default configuration

**PRD Compliance:**
- ✅ Mushroom implementation (poisonous plants)
- ✅ Dog-Wolf combat with counter-attack
- ✅ Reset functionality

### Success Criteria

**Educational Outcomes**
- 80% of students can predict parameter effects on population trends
- 75% of students connect specific mechanics to observed outcomes
- 70% of students discover stable configurations through experimentation

**Technical Performance**
- ✅ 30+ FPS on default configuration (30x30, 200-300 creatures)
- ✅ Smooth performance on 100x100 board with 1,000 creatures
- ✅ Zero crashes during typical classroom usage

**Usability**
- 80% of students modify parameters without teacher assistance
- 75% of students understand mechanics from documentation alone
- 70% of students voluntarily experiment with multiple configurations

## 📄 License

To be determined.

---

**Built with educational excellence in mind** | Designed for students aged 11-15 | Focus on hands-on learning through experimentation
