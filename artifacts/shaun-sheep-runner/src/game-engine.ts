export type GameStatus = "ready" | "playing" | "crashed";

export type Level = {
  id: number;
  name: string;
  setting: string;
  startScore: number;
  goalScore: number;
  speed: number;
  hurdleGap: number;
  lap: number;
};

export const LEVELS: Omit<Level, "lap">[] = [
  {
    id: 1,
    name: "Mossy Bottom",
    setting: "Shaun slips the open gate and bolts",
    startScore: 0,
    goalScore: 160,
    speed: 285,
    hurdleGap: 435,
  },
  {
    id: 2,
    name: "Windy Hill",
    setting: "Bitzer's whistle rides the wind",
    startScore: 160,
    goalScore: 380,
    speed: 345,
    hurdleGap: 405,
  },
  {
    id: 3,
    name: "Moonlit Farm",
    setting: "The Farmer's windows light up",
    startScore: 380,
    goalScore: 660,
    speed: 410,
    hurdleGap: 435,
  },
];

export type Hurdle = {
  id: number;
  distance: number;
};

export type GameRun = {
  status: GameStatus;
  distance: number;
  score: number;
  jumpTime: number;
  jumpQueued: boolean;
  hurdles: Hurdle[];
  nextHurdleDistance: number;
  nextHurdleId: number;
  lastPassedHurdleId: number;
};

export const JUMP_DURATION = 0.82;
export const VIEW_DISTANCE = 1100;
export const CYCLE_SCORE = LEVELS[LEVELS.length - 1].goalScore;
const LAP_SPEED = 38;
const LAP_GAP = 22;
const MIN_HURDLE_GAP = 290;
// A press this close to landing is remembered and jumps again on touchdown.
const JUMP_BUFFER = 0.18;
// Fraction of the peak height needed to clear a hurdle.
const CLEAR_HEIGHT = 0.35;

export function createRun(): GameRun {
  return {
    status: "ready",
    distance: 0,
    score: 0,
    jumpTime: 0,
    jumpQueued: false,
    hurdles: [],
    nextHurdleDistance: 620,
    nextHurdleId: 1,
    lastPassedHurdleId: 0,
  };
}

export function startRun(): GameRun {
  return {
    ...createRun(),
    status: "playing",
  };
}

export function jump(run: GameRun): GameRun {
  if (run.status !== "playing") return run;
  if (run.jumpTime <= 0) return { ...run, jumpTime: JUMP_DURATION };
  if (run.jumpTime <= JUMP_BUFFER) return { ...run, jumpQueued: true };
  return run;
}

/** 0 on the ground, 1 at the top of the jump. */
export function jumpHeight(jumpTime: number): number {
  if (jumpTime <= 0) return 0;
  const p = 1 - jumpTime / JUMP_DURATION;
  return 4 * p * (1 - p);
}

export function getLap(score: number): number {
  return Math.floor(Math.max(0, score) / CYCLE_SCORE);
}

export function getLevel(score: number): Level {
  const lap = getLap(score);
  const within = score - lap * CYCLE_SCORE;
  const base = [...LEVELS].reverse().find((level) => within >= level.startScore) ?? LEVELS[0];
  return {
    ...base,
    lap,
    startScore: lap * CYCLE_SCORE + base.startScore,
    goalScore: lap * CYCLE_SCORE + base.goalScore,
    speed: base.speed + lap * LAP_SPEED,
    hurdleGap: Math.max(MIN_HURDLE_GAP, base.hurdleGap - lap * LAP_GAP),
  };
}

function ensureUpcomingHurdles(run: GameRun, level: Level): GameRun {
  const hurdles = [...run.hurdles];
  let nextHurdleDistance = run.nextHurdleDistance;
  let nextHurdleId = run.nextHurdleId;

  while (nextHurdleDistance < run.distance + VIEW_DISTANCE * 1.3) {
    hurdles.push({ id: nextHurdleId, distance: nextHurdleDistance });
    nextHurdleDistance += level.hurdleGap + ((nextHurdleId % 3) - 1) * 24;
    nextHurdleId += 1;
  }

  return { ...run, hurdles, nextHurdleDistance, nextHurdleId };
}

export function stepRun(run: GameRun, deltaSeconds: number): GameRun {
  if (run.status !== "playing") return run;
  const dt = Math.min(deltaSeconds, 0.05);
  const level = getLevel(run.score);
  const distance = run.distance + level.speed * dt;
  let jumpTime = Math.max(0, run.jumpTime - dt);
  let jumpQueued = run.jumpQueued;
  if (jumpTime === 0 && jumpQueued) {
    jumpTime = JUMP_DURATION;
    jumpQueued = false;
  }
  let score = run.score + level.speed * dt * 0.025;
  let next: GameRun = { ...run, distance, score, jumpTime, jumpQueued };
  next = ensureUpcomingHurdles(next, getLevel(score));

  let passed = next.lastPassedHurdleId;
  for (const hurdle of next.hurdles) {
    if (hurdle.id <= passed || hurdle.distance > distance) continue;
    // The hurdle has reached the runner: clear it or crash.
    if (jumpHeight(jumpTime) < CLEAR_HEIGHT) {
      return { ...next, status: "crashed", lastPassedHurdleId: hurdle.id };
    }
    passed = hurdle.id;
    score += 15;
  }

  return {
    ...next,
    score,
    hurdles: next.hurdles.filter((hurdle) => hurdle.distance > distance - 200),
    lastPassedHurdleId: passed,
  };
}
