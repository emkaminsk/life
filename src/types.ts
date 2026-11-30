export enum EntityType {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  WOLF = 'WOLF',
  DOG = 'DOG',
  FRUIT = 'FRUIT',
  MUSHROOM = 'MUSHROOM',
}

export enum Sex {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
}

export interface Position {
  x: number;
  y: number;
}

export interface VisualEffect {
  type: 'combat' | 'reproduction' | 'eating';
  x: number;
  y: number;
  startTime: number;
  duration: number;
}

/**
 * A fight between two adjacent creatures, drawn as a bolt between their cells.
 * Lives for one round: shown after the combat phase, fading during the next
 * round's movement, and replaced by the next combat phase (not timed).
 */
export interface CombatMark {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Genome {
  maxHealth: number; // Physical: Determines starting and max health
  strength: number; // Physical: Damage multiplier in combat
  metabolism: number; // Physical: Energy cost per move (0-1)
  greed: number; // Behavioral: Probability to move toward food (0-1)
  caution: number; // Behavioral: Probability to run from predators (0-1)
  longevity: number; // Physical: Multiplier on the Gompertz ageing rate B (0.5-2.0, mean 1)
}

/** Average genes of the living males and females in one round (PRD 3.18.2); null when that sex is extinct. */
export interface GenomeSnapshot {
  round: number;
  maleAverage: Genome | null;
  femaleAverage: Genome | null;
}
