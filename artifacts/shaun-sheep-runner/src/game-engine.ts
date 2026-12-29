export type GameStatus = "ready" | "playing" | "crashed" | "complete";

export type Level = {
  id: number;
  name: string;
  setting: string;
  startScore: number;
  goalScore: number;
  speed: number;
  hurdleGap: number;
};

export const LEVELS: Level[] = [
  {
    id: 1,
    name: "Mossy Meadow",
    setting: "A sunny dash through the farm fields",
    startScore: 0,
    goalScore: 160,
    speed: 285,
    hurdleGap: 435,
  },
  {
    id: 2,
    name: "Windy Hill",
    setting: "The path gets steeper and quicker",
    startScore: 160,
    goalScore: 380,
    speed: 345,
    hurdleGap: 405,
  },
  {
    id: 3,
    name: "Moonlit Farm",
    setting: "One last sprint under the stars",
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

export function getLevel(score: number): Level {
  return [...LEVELS].reverse().find((level) => score >= level.startScore) ?? LEVELS[0];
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

  next = {
    ...next,
    score,
    hurdles: next.hurdles.filter((hurdle) => hurdle.distance > distance - 200),
    lastPassedHurdleId: passed,
  };

  const goal = LEVELS[LEVELS.length - 1].goalScore;
  if (score >= goal) return { ...next, status: "complete", score: goal };
  return next;
}
