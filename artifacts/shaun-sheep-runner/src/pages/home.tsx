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
  const priorLevel = useRef(1);
  const transitionTimer = useRef<number | undefined>(undefined);
  runRef.current = run;
  pausedRef.current = paused;

  const commit = useCallback((next: GameRun) => {
    runRef.current = next;
    setRun(next);
    if (next.status === 'crashed' || next.status === 'complete') {
      const updated = saveBestScore(next.score);
      setBest(updated);
    }
  }, []);

  const begin = useCallback(() => {
    window.clearTimeout(transitionTimer.current);
    priorLevel.current = 1;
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
          if (nextLevel.id > priorLevel.current) {
            priorLevel.current = nextLevel.id;
            setTransition(`Level ${nextLevel.id} · ${nextLevel.name}`);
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
                <ellipse cx="20" cy="25" rx="12" ry="10" fill="#f4efe4" />
                <ellipse cx="11" cy="17" rx="5" ry="2.6" fill="#1c1c1c" transform="rotate(-20 11 17)" />
                <ellipse cx="29" cy="17" rx="5" ry="2.6" fill="#1c1c1c" transform="rotate(20 29 17)" />
                <ellipse cx="20" cy="17" rx="6.2" ry="6.8" fill="#1c1c1c" />
                <ellipse cx="17.6" cy="16.4" rx="1.7" ry="2.2" fill="#f7f3ea" />
                <ellipse cx="22.4" cy="16.4" rx="1.7" ry="2.2" fill="#f7f3ea" />
                <ellipse cx="18" cy="11" rx="2.6" ry="2.2" fill="#f4efe4" />
                <ellipse cx="21.4" cy="10.2" rx="3" ry="2.5" fill="#fffdf8" />
              </svg>
            </div>
            <div><div className="brand-name">Shaun the Sheep</div><div className="brand-sub">Mossy Bottom sprint</div></div>
          </div>
          <div className="edition">A little run through the farm fields</div>
        </header>

        <section className="intro">
          <div>
            <div className="eyebrow">The great getaway</div>
            <h1>Ready, woolly, run.</h1>
            <p>Keep those hooves moving. Clear every hurdle on the way back to the farm.</p>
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
              <div className="level-pill" data-testid="status-level">Stage {level.id} · {level.name}</div>
              <div className="progress-pill" data-testid="status-progress">{Math.floor(progress)}% to next field</div>
            </div>
            {transition && isRunning && !paused && <div className="level-toast" data-testid="status-transition">{transition}</div>}
            {(run.status === 'ready' || run.status === 'crashed' || run.status === 'complete' || paused) && (
              <div className="overlay">
                <div className="overlay-panel" role="status" data-testid="status-game">
                  <div className="overlay-kicker">{paused ? 'Take a breather' : run.status === 'ready' ? 'A sunny day for it' : run.status === 'crashed' ? 'A little tumble' : 'All the way home'}</div>
                  <h2>{paused ? 'Run paused' : run.status === 'ready' ? 'Shaun is raring to go.' : run.status === 'crashed' ? 'Mind that hurdle!' : 'What a champion.'}</h2>
                  <p>{paused ? 'Catch your breath, then hop back into the sprint.' : run.status === 'ready' ? 'Jump over the hurdles and dash through all three farmyard stages.' : run.status === 'crashed' ? `You made it to ${level.name} with ${Math.floor(run.score)} points. Ready for another dash?` : `You crossed every field with ${Math.floor(run.score)} points. The whole flock is cheering.`}</p>
                  <button className="primary-btn" onClick={paused ? togglePause : begin} data-testid={paused ? 'button-resume' : run.status === 'ready' ? 'button-start' : 'button-restart'}>
                    {paused ? <><Play size={16} fill="currentColor" /> Keep running</> : run.status === 'ready' ? <><Play size={16} fill="currentColor" /> Start the sprint</> : <><RotateCcw size={16} /> Run it again</>}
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
        <div className="footer-note"><Volume2 size={13} /> Three stages <b>•</b> one woolly runaway <b>•</b> endless farmyard spirit</div>
      </div>
    </main>
  );
}
