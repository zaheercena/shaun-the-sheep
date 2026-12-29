import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import {
  createRun,
  getLevel,
  jump,
  startRun,
  stepRun,
  type GameRun,
} from '../game-engine';
import { drawScene } from '../draw-scene';
import { readBestScore, saveBestScore } from '../score-storage';

export default function Home() {
  const [run, setRun] = useState<GameRun>(() => createRun());
  const [best, setBest] = useState(() => readBestScore());
  const [paused, setPaused] = useState(false);
  const [transition, setTransition] = useState('');
  const runRef = useRef(run);
  const pausedRef = useRef(paused);
  const previousFrame = useRef(0);
  const priorStage = useRef('0-1');
  const transitionTimer = useRef<number | undefined>(undefined);
  runRef.current = run;
  pausedRef.current = paused;

  const commit = useCallback((next: GameRun) => {
    runRef.current = next;
    setRun(next);
    if (next.status === 'crashed') {
      const updated = saveBestScore(next.score);
      setBest(updated);
    }
  }, []);

  const begin = useCallback(() => {
    window.clearTimeout(transitionTimer.current);
    priorStage.current = '0-1';
    setTransition('');
    setPaused(false);
    pausedRef.current = false;
    previousFrame.current = 0;
    commit(startRun());
  }, [commit]);

  const doJump = useCallback(() => {
    if (pausedRef.current) return;
    const current = runRef.current;
    if (current.status === 'ready') {
      begin();
      return;
    }
    if (current.status === 'playing') {
      const next = jump(current);
      if (next !== current) commit(next);
    }
  }, [begin, commit]);

  const togglePause = useCallback(() => {
    if (runRef.current.status !== 'playing') return;
    setPaused((value) => {
      pausedRef.current = !value;
      previousFrame.current = 0;
      return !value;
    });
  }, []);

  useEffect(() => {
    let frame = 0;
    const tick = (time: number) => {
      if (!pausedRef.current && runRef.current.status === 'playing') {
        if (previousFrame.current) {
          const delta = Math.min((time - previousFrame.current) / 1000, 0.05);
          const next = stepRun(runRef.current, delta);
          if (next !== runRef.current) commit(next);
          const nextLevel = getLevel(next.score);
          const stageKey = `${nextLevel.lap}-${nextLevel.id}`;
          if (stageKey !== priorStage.current) {
            priorStage.current = stageKey;
            setTransition(
              nextLevel.lap > 0 && nextLevel.id === 1
                ? `Lap ${nextLevel.lap + 1} · Bitzer is closer`
                : `${nextLevel.name} · ${nextLevel.setting}`,
            );
            window.clearTimeout(transitionTimer.current);
            transitionTimer.current = window.setTimeout(() => setTransition(''), 1900);
          }
        }
        previousFrame.current = time;
      } else {
        previousFrame.current = 0;
      }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(transitionTimer.current);
    };
  }, [commit]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW') {
        event.preventDefault();
        if (!event.repeat) doJump();
      } else if (event.code === 'Escape' || event.code === 'KeyP') {
        event.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [doJump, togglePause]);

  useEffect(() => () => window.clearTimeout(transitionTimer.current), []);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const paint = () => drawScene(canvas, runRef.current);
    const observer = new ResizeObserver(paint);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (canvasRef.current) drawScene(canvasRef.current, run);
  }, [run]);

  const level = getLevel(run.score);
  const progress = Math.min(100, Math.max(0, ((run.score - level.startScore) / (level.goalScore - level.startScore)) * 100));
  const isRunning = run.status === 'playing';

  return (
    <main className="runner-shell">
      <div className="runner-wrap">
        <header className="topline">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 40 40" width="40" height="40">
                <ellipse cx="20" cy="27" rx="8.5" ry="10" fill="#f3ead8" />
                <ellipse cx="11.5" cy="16.5" rx="6.2" ry="2.5" fill="#2a2a2a" transform="rotate(52 11.5 16.5)" />
                <ellipse cx="28.5" cy="16.5" rx="6.2" ry="2.5" fill="#2a2a2a" transform="rotate(-52 28.5 16.5)" />
                <ellipse cx="20" cy="16" rx="6" ry="6.6" fill="#2a2a2a" />
                <ellipse cx="16.2" cy="9.4" rx="3.4" ry="3" fill="#f3ead8" />
                <ellipse cx="20.2" cy="8.2" rx="4" ry="3.5" fill="#fffaf1" />
                <ellipse cx="24" cy="9.6" rx="3.2" ry="2.8" fill="#f3ead8" />
              </svg>
            </div>
            <div><div className="brand-name">Shaun the Sheep</div><div className="brand-sub">The open gate</div></div>
          </div>
          <div className="edition">Bitzer is on the trail</div>
        </header>

        <section className="intro">
          <div>
            <div className="eyebrow">The great escape</div>
            <h1>The gate is open.</h1>
            <p>Shaun slipped out of Mossy Bottom. Jump the Farmer's fences and stay ahead of Bitzer. The fields never run out.</p>
          </div>
          <div className="score-strip">
            <div className="score-box" data-testid="score-current"><span>Run score</span><strong>{Math.floor(run.score)}</strong></div>
            <div className="score-box" data-testid="score-best"><span>Personal best</span><strong>{best}</strong></div>
          </div>
        </section>

        <section className="game-card" aria-label="Shaun the Sheep game">
          <div className="scene">
            <canvas
              ref={canvasRef}
              className="game-canvas"
              data-testid="canvas-game"
              data-jumping={run.jumpTime > 0}
              aria-label="Shaun running down a farm path, seen from behind. Tap to jump."
              onPointerDown={doJump}
            />
            <div className="game-hud">
              <div className="level-pill" data-testid="status-level">{level.lap > 0 ? `Lap ${level.lap + 1} · ${level.name}` : `Stage ${level.id} · ${level.name}`}</div>
              <div className="progress-pill" data-testid="status-progress">{Math.floor(progress)}% to next field</div>
            </div>
            {transition && isRunning && !paused && <div className="level-toast" data-testid="status-transition">{transition}</div>}
            {(run.status === 'ready' || run.status === 'crashed' || paused) && (
              <div className="overlay">
                <div className="overlay-panel" role="status" data-testid="status-game">
                  <div className="overlay-kicker">{paused ? 'Take a breather' : run.status === 'ready' ? 'Bitzer is coming' : 'Caught'}</div>
                  <h2>{paused ? 'Run paused' : run.status === 'ready' ? 'Shaun is off.' : 'Bitzer caught up!'}</h2>
                  <p>{paused ? 'Catch your breath, then hop back into the chase.' : run.status === 'ready' ? 'The latch is loose, the flock is watching, and the path keeps going. Run until Bitzer catches up.' : `You made it through ${level.name} with ${Math.floor(run.score)} points. The chase starts again whenever you are ready.`}</p>
                  <button className="primary-btn" onClick={paused ? togglePause : begin} data-testid={paused ? 'button-resume' : run.status === 'ready' ? 'button-start' : 'button-restart'}>
                    {paused ? <><Play size={16} fill="currentColor" /> Keep running</> : run.status === 'ready' ? <><Play size={16} fill="currentColor" /> Start the chase</> : <><RotateCcw size={16} /> Run it again</>}
                  </button>
                </div>
              </div>
            )}
          </div>
          <div className="controls-row">
            <div className="controls-hint">
              <span>Jump</span><span className="keycap">SPACE</span><span className="keycap">↑</span><span className="keycap">W</span><span>or tap the field</span>
            </div>
            <div className="action-group">
              {isRunning && <button className="secondary-btn" onClick={togglePause} data-testid={paused ? 'button-resume-small' : 'button-pause'}>{paused ? <Play size={14} /> : <Pause size={14} />}{paused ? 'Resume' : 'Pause'}</button>}
              {run.status !== 'ready' && <button className="secondary-btn" onClick={begin} data-testid="button-restart-small"><RotateCcw size={14} /> Restart</button>}
              <button className="primary-btn jump-btn" onPointerDown={doJump} onClick={(event) => { if (event.detail === 0) doJump(); }} data-testid="button-jump"><ArrowUp size={18} strokeWidth={3} /> {run.status === 'ready' ? 'Start & jump' : 'Jump!'}</button>
            </div>
          </div>
        </section>
        <div className="footer-note"><Volume2 size={13} /> Endless fields <b>•</b> Bitzer on the trail <b>•</b> one woolly runaway</div>
      </div>
    </main>
  );
}
