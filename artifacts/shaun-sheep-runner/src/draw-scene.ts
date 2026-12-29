import { getLevel, jumpHeight, type GameRun } from './game-engine';

// Pseudo-3D view from behind the runner. z is the distance ahead of the runner.
const FOCAL = 260;

const THEMES = [
  {
    sky: ['#6eb7e0', '#d7eef6'],
    orb: '#ffe08a',
    hill: '#7eae62',
    hillFar: '#93be74',
    grass: ['#6eaa4c', '#649f45'],
    path: ['#c9b48a', '#bea87c'],
    cloud: 'rgba(255,255,255,.88)',
    barn: '#c45a45',
    roof: '#6d3b32',
  },
  {
    sky: ['#f0b27a', '#f8e2b8'],
    orb: '#fff1c4',
    hill: '#b3a45a',
    hillFar: '#c4b56a',
    grass: ['#a3a64c', '#979a44'],
    path: ['#c9a06c', '#bc9460'],
    cloud: 'rgba(255,246,226,.82)',
    barn: '#b5523e',
    roof: '#5e342c',
  },
  {
    sky: ['#15203c', '#3d4a78'],
    orb: '#eef0d8',
    hill: '#2d4f52',
    hillFar: '#35585a',
    grass: ['#2d5644', '#274c3c'],
    path: ['#8a7e74', '#7e7269'],
    cloud: 'rgba(210,220,230,.28)',
    barn: '#6a3a34',
    roof: '#2c2422',
  },
];

export function drawScene(canvas: HTMLCanvasElement, run: GameRun) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx || !width || !height) return;
  const ratio = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);

  const theme = THEMES[getLevel(run.score).id - 1];
  const unit = Math.min(height / 475, width / 420);
  const horizon = height * 0.36;
  const ground = height * 0.86;
  const centre = width / 2;
  const roadHalf = 150 * unit;

  const scaleAt = (z: number) => FOCAL / (FOCAL + z);
  const yAt = (z: number) => horizon + (ground - horizon) * scaleAt(z);
  const xAt = (offset: number, z: number) => centre + offset * scaleAt(z);

  const shape = (color: string, points: number[][]) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
    ctx.fill();
  };
  const oval = (color: string, x: number, y: number, rx: number, ry: number, angle = 0) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.2, rx), Math.max(0.2, ry), angle, 0, Math.PI * 2);
    ctx.fill();
  };

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, theme.sky[0]);
  sky.addColorStop(1, theme.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon);

  const cloud = (x: number, y: number, s: number) => {
    oval(theme.cloud, x, y, 28 * s, 14 * s);
    oval(theme.cloud, x - 18 * s, y + 3 * s, 16 * s, 11 * s);
    oval(theme.cloud, x + 20 * s, y + 2 * s, 18 * s, 12 * s);
    oval(theme.cloud, x + 4 * s, y - 8 * s, 16 * s, 12 * s);
  };
  const drift = (run.distance * 0.04) % (width + 80);
  cloud(width * 0.18 - drift * 0.15, horizon * 0.28, unit * 1.1);
  cloud(width * 0.52 - drift * 0.08, horizon * 0.18, unit * 0.85);
  cloud(width * 0.9 - drift * 0.12, horizon * 0.34, unit);

  oval(theme.orb, width * 0.78, horizon * 0.42, 26 * unit, 26 * unit);
  oval(theme.hillFar, width * 0.22, horizon + 8, width * 0.4, 58 * unit);
  oval(theme.hill, width * 0.82, horizon + 16, width * 0.46, 78 * unit);

  // Distant farmhouse on the right hill.
  const farmX = width * 0.78;
  const farmY = horizon + 10 * unit;
  ctx.fillStyle = theme.barn;
  ctx.fillRect(farmX - 22 * unit, farmY - 24 * unit, 44 * unit, 26 * unit);
  shape(theme.roof, [
    [farmX - 28 * unit, farmY - 24 * unit],
    [farmX, farmY - 42 * unit],
    [farmX + 28 * unit, farmY - 24 * unit],
  ]);
  ctx.fillStyle = '#efe6c8';
  ctx.fillRect(farmX - 6 * unit, farmY - 14 * unit, 12 * unit, 16 * unit);
  ctx.fillStyle = '#d9c48a';
  ctx.fillRect(farmX - 16 * unit, farmY - 16 * unit, 7 * unit, 7 * unit);
  ctx.fillRect(farmX + 9 * unit, farmY - 16 * unit, 7 * unit, 7 * unit);
  ctx.fillStyle = theme.roof;
  ctx.fillRect(farmX + 14 * unit, farmY - 40 * unit, 5 * unit, 14 * unit);

  ctx.fillStyle = theme.grass[0];
  ctx.fillRect(0, horizon, width, height - horizon);

  const band = 130;
  const offset = run.distance % (band * 2);
  for (let z = -offset - band * 2; z < 2400; z += band) {
    const near = Math.max(z, -120);
    const far = z + band;
    if (far <= near) continue;
    const even = Math.round((z + offset) / band) % 2 === 0 ? 0 : 1;
    ctx.fillStyle = theme.grass[even];
    ctx.fillRect(0, yAt(far), width, yAt(near) - yAt(far) + 1);
    shape(theme.path[even], [
      [xAt(-roadHalf, far), yAt(far)],
      [xAt(roadHalf, far), yAt(far)],
      [xAt(roadHalf, near), yAt(near) + 1],
      [xAt(-roadHalf, near), yAt(near) + 1],
    ]);
  }

  const spacing = 190;
  const first = Math.floor(run.distance / spacing);
  for (let i = first + 11; i >= first; i -= 1) {
    const z = i * spacing - run.distance;
    if (z < -100) continue;
    const s = scaleAt(z) * unit;
    const y = yAt(z);
    for (const side of [-1, 1]) {
      // Low dry-stone wall along the lane.
      const wall = xAt(side * (roadHalf + 30 * unit), z);
      ctx.fillStyle = '#c9c0ae';
      ctx.fillRect(wall - 18 * s, y - 16 * s, 36 * s, 16 * s);
      ctx.fillStyle = '#b3aa98';
      ctx.fillRect(wall - 18 * s, y - 9 * s, 36 * s, 2.2 * s);
      ctx.fillRect(wall - 1.4 * s, y - 16 * s, 2.2 * s, 16 * s);
      ctx.fillStyle = '#d8d0c0';
      ctx.fillRect(wall - 18 * s, y - 16 * s, 36 * s, 2.4 * s);
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
        const tree = xAt(side * (roadHalf + 122 * unit), z);
        ctx.fillStyle = '#6a4a32';
        ctx.fillRect(tree - 6 * s, y - 68 * s, 12 * s, 68 * s);
        oval('#3d7348', tree, y - 96 * s, 42 * s, 48 * s);
        oval('#4f8a55', tree - 14 * s, y - 110 * s, 26 * s, 26 * s);
        oval('#5b985c', tree + 12 * s, y - 104 * s, 22 * s, 22 * s);
      } else if (i % 3 === 0) {
        // A few extra flock sheep grazing beside the lane.
        const flock = xAt(side * (roadHalf + 78 * unit), z);
        oval('#efe8d8', flock, y - 14 * s, 16 * s, 12 * s);
        oval('#1d1d1d', flock + side * 12 * s, y - 16 * s, 6 * s, 5 * s);
        ctx.fillStyle = '#1d1d1d';
        ctx.fillRect(flock - 6 * s, y - 6 * s, 2.4 * s, 7 * s);
        ctx.fillRect(flock + 4 * s, y - 6 * s, 2.4 * s, 7 * s);
      }
    }
  }

  const drawHurdle = (z: number) => {
    const s = scaleAt(z);
    const y = yAt(z);
    const half = roadHalf * 0.86 * s;
    const u = unit * s;
    ctx.fillStyle = '#6d4328';
    for (const x of [centre - half, centre + half - 10 * u]) ctx.fillRect(x, y - 58 * u, 10 * u, 58 * u);
    for (const top of [56, 32]) {
      ctx.fillStyle = '#f3e2b8';
      ctx.fillRect(centre - half, y - top * u, half * 2, 13 * u);
      ctx.fillStyle = '#c94b3a';
      for (let i = 0; i < 6; i += 2) ctx.fillRect(centre - half + (half / 3) * i, y - top * u, half / 3, 13 * u);
    }
  };

  const limb = (points: number[][], thickness: number) => {
    ctx.strokeStyle = '#1c1c1c';
    ctx.lineWidth = thickness * unit;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };

  const woolPuff = (x: number, y: number, r: number, shade = 0) => {
    oval('#cfc6b2', x + r * 0.1, y + r * 0.16, r * 1.02, r * 1.02);
    oval(shade ? '#e7dfd0' : '#f7f2e8', x, y, r * 0.9, r * 0.9);
    oval('#fffdf8', x - r * 0.28, y - r * 0.3, r * 0.32, r * 0.26);
  };

  const drawRunner = () => {
    const lift = jumpHeight(run.jumpTime);
    const airborne = run.jumpTime > 0;
    const running = run.status === 'playing' && !airborne;
    const phase = run.distance / 28;
    const u = unit * 1.28;
    oval('rgba(40,45,25,.28)', centre, ground + 3 * unit, (48 - lift * 16) * unit, (11 - lift * 4) * unit);
    if (run.status === 'playing' && run.jumpTime <= 0) {
      for (let i = 0; i < 8; i += 1) {
        const age = (run.distance / 90 + i / 8) % 1;
        const side = i % 2 ? 1 : -1;
        oval(
          `rgba(240,232,210,${0.7 * (1 - age)})`,
          centre + side * (20 + age * 34) * unit,
          ground + (2 + age * 36) * unit,
          (5 + age * 13) * unit,
          (3 + age * 8) * unit,
        );
      }
    }
    const bob = running ? Math.abs(Math.cos(phase)) * 6 * u : 0;
    const y = ground - lift * 125 * unit - bob;
    const at = (x: number, up: number) => [centre + x * u, y - up * u];

    for (const side of [-1, 1]) {
      const kick = airborne ? 0.8 : running ? Math.max(0, Math.sin(phase) * side) : 0;
      const foot = at(side * (12 + kick * 5), 4 + kick * 28 - bob / u);
      if (airborne) foot[1] = y - 24 * u;
      const knee = at(side * (10 + kick * 7), 26 + kick * 7);
      limb([at(side * 8, 46), knee, foot], 6.2);
      oval('#141414', foot[0], foot[1] + 1 * u, 7.4 * u, 4.4 * u);
    }

    // Round claymation wool body: cream fleece, no clothes.
    oval('#cfc6b4', ...(at(0, 72) as [number, number]), 40 * u, 38 * u);
    oval('#f4efe4', ...(at(0, 74) as [number, number]), 38 * u, 36 * u);
    const bodyCurls: number[][] = [];
    for (let row = 0; row < 8; row += 1) {
      const up = 44 + row * 8;
      const half = row === 0 || row === 7 ? 16 : 30;
      for (let x = -half + (row % 2) * 4.5; x <= half; x += 8.4) {
        const wobble = ((row * 3 + Math.round(x)) % 5) - 2;
        bodyCurls.push([x + wobble * 0.4, up + wobble * 0.3, 7.1]);
      }
    }
    for (const [x, up, r] of bodyCurls) woolPuff(...(at(x, up) as [number, number]), r * u, x > 8 ? 1 : 0);

    const sway = running ? Math.sin(phase) * 3.5 : 0;
    woolPuff(...(at(sway, 46) as [number, number]), 10 * u);
    for (let i = 0; i < 6; i += 1) {
      const turn = (i / 6) * Math.PI * 2;
      woolPuff(...(at(sway + Math.cos(turn) * 6, 46 + Math.sin(turn) * 5) as [number, number]), 4.6 * u);
    }

    for (const side of [-1, 1]) {
      const swing = running ? -Math.sin(phase) * side : 0;
      const elbow = airborne ? at(side * 42, 88) : at(side * (36 + swing * 4), 70 + swing * 6);
      const hand = airborne ? at(side * 44, 112) : at(side * (36 - swing * 6), 56 + swing * 14);
      limb([at(side * 22, 78), elbow, hand], 6.4);
      oval('#1c1c1c', hand[0], hand[1], 5.4 * u, 5.4 * u);
    }

    // Black ears flop out to the sides, then the black head and cream tuft.
    const earLift = airborne ? 7 : running ? Math.sin(phase) * 2.2 : 0;
    for (const side of [-1, 1]) {
      oval('#1a1a1a', ...(at(side * 32, 118 + earLift) as [number, number]), 20 * u, 8.4 * u, side * (airborne ? -0.5 : 0.22));
      oval('#2e2e2e', ...(at(side * 31, 118 + earLift) as [number, number]), 12 * u, 4.2 * u, side * (airborne ? -0.5 : 0.22));
    }
    oval('#151515', ...(at(0, 120) as [number, number]), 20 * u, 22 * u);
    oval('#262626', ...(at(-5, 124) as [number, number]), 9 * u, 11 * u);
    woolPuff(...(at(-7, 138) as [number, number]), 8.4 * u);
    woolPuff(...(at(3, 142) as [number, number]), 9.4 * u);
    woolPuff(...(at(12, 136) as [number, number]), 7.4 * u);
    woolPuff(...(at(1, 148) as [number, number]), 6.6 * u);
  };

  const ahead = run.hurdles
    .map((hurdle) => hurdle.distance - run.distance)
    .filter((z) => z > -FOCAL * 0.45 && z < 2000)
    .sort((a, b) => b - a);
  ahead.filter((z) => z >= 0).forEach(drawHurdle);
  drawRunner();
  ahead.filter((z) => z < 0).forEach(drawHurdle);
}
