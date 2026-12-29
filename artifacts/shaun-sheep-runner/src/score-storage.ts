const BEST_SCORE_KEY = "shaun-sheep-runner-best-score";

export function readBestScore(): number {
  try {
    const stored = window.localStorage.getItem(BEST_SCORE_KEY);
    const score = Number(stored);
    return Number.isFinite(score) && score > 0 ? Math.floor(score) : 0;
  } catch {
    return 0;
  }
}

export function saveBestScore(score: number): number {
  const best = Math.max(readBestScore(), Math.floor(score));
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(best));
  } catch {
    // The current run still works when browser storage is unavailable.
  }
  return best;
}
