import { getLevel, JUMP_DURATION, jumpHeight, type GameRun } from './game-engine';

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

  const theme = THEMES[(getLevel(run.score).id - 1) % THEMES.length];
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

  const limb = (points: number[][], thickness: number, scale = unit) => {
    ctx.strokeStyle = '#2a2a2a';
    ctx.lineWidth = thickness * scale;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };

  const woolPuff = (x: number, y: number, r: number) => {
    oval('#e4d8c4', x + r * 0.1, y + r * 0.16, r, r);
    oval('#f3ead8', x, y, r * 0.9, r * 0.9);
    oval('#fffaf1', x - r * 0.26, y - r * 0.28, r * 0.32, r * 0.26);
  };

  const drawRunner = () => {
    const lift = jumpHeight(run.jumpTime);
    const airborne = run.jumpTime > 0;
    const running = run.status === 'playing' && !airborne;
    // One full left-right cycle covers this much path, so the stride keeps pace with the ground.
    const cycleDistance = 72;
    const phase = (run.distance / cycleDistance) * Math.PI * 2;
    const step = running ? Math.sin(phase) : 0;
    const jumpP = airborne ? 1 - run.jumpTime / JUMP_DURATION : 0;
    const tuck = airborne ? Math.sin(jumpP * Math.PI) : 0;
    // Lane is 300 units wide, hurdles stand 58 tall, and roadside trees reach about 110.
    // This scale keeps the sheep inside the path, above the rails, and under the canopy.
    const u = unit * 0.85;
    const squash = airborne && run.jumpTime < 0.16 ? (0.16 - run.jumpTime) / 0.16 : 0;
    oval('rgba(40,45,25,.28)', centre, ground + 3 * unit, (32 - lift * 14) * u, (7 - lift * 3) * u);
    if (running) {
      for (const side of [-1, 1]) {
        const plant = Math.max(0, -step * side);
        if (plant < 0.15) continue;
        for (let i = 0; i < 4; i += 1) {
          const age = (1 - plant) * 0.35 + i * 0.18;
          oval(
            `rgba(240,232,210,${0.82 * (1 - age)})`,
            centre + side * (11 + age * 26) * u,
            ground + (2 + age * 18) * u,
            (4 + age * 8) * u,
            (2.4 + age * 5) * u,
          );
        }
      }
    }
    // Two bobs per cycle, lowest as each foot plants. Lean sits over the planted foot.
    const bob = running ? (0.5 - 0.5 * Math.cos(phase * 2)) * 5.2 * u : 0;
    const lean = step * 2.4;
    const y = ground - lift * 114 * unit - bob + squash * 6 * u;
    const at = (x: number, up: number) => [centre + (x + lean) * u, y - up * u];

    for (const side of [-1, 1]) {
      // Opposite legs share one phase. A planted foot slides back with the path.
      const swing = step * side;
      const recover = Math.max(0, swing);
      const plant = Math.max(0, -swing);
      const hip = at(side * 8, 52 - squash * 4);
      const foot = airborne
        ? at(side * (7 + tuck * 2), 20 + tuck * 16)
        : at(side * (7 + plant * 3 - recover * 2), 4 + recover * 28 - plant * 8 - bob / u);
      const knee = airborne
        ? at(side * (8 + tuck * 4), 34 + tuck * 6)
        : at(side * (7 + recover * 6 - plant), 27 + recover * 12 - plant * 4);
      limb([hip, knee, foot], 5.2, u);
      oval('#2a2a2a', foot[0], foot[1] + 1.4 * u, (6.4 - recover * 0.8) * u, 4.6 * u);
    }

    // Tall cream fleece body: clustered wool, longer than it is wide.
    const [bodyX, bodyY] = at(0, 86 - squash * 4);
    oval('#e7dcc8', bodyX, bodyY + 2 * u, 30 * u, (46 - squash * 3) * u);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(bodyX, bodyY, 29 * u, (45 - squash * 3) * u, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#f3ead8';
    ctx.fillRect(bodyX - 32 * u, bodyY - 48 * u, 64 * u, 96 * u);
    for (let row = 0; row < 13; row += 1) {
      const up = 45 + row * 6.6;
      const t = (up - 86) / 46;
      const half = 26 * Math.sqrt(Math.max(0.08, 1 - t * t));
      for (let x = -half + (row % 2) * 3.1; x <= half; x += 6.1) {
        const wobble = ((row * 5 + Math.round(x * 3)) % 7) - 3;
        woolPuff(...(at(x + wobble * 0.45, up + wobble * 0.28) as [number, number]), 4.8 * u);
      }
    }
    ctx.restore();
    // Bumpy wool rim so the silhouette reads as fleece, not a smooth oval.
    for (let i = 0; i < 24; i += 1) {
      const turn = (i / 24) * Math.PI * 2;
      woolPuff(bodyX + Math.cos(turn) * 27.5 * u, bodyY + Math.sin(turn) * 43.5 * u, 4.8 * u);
    }

    const sway = step * 3.2;
    woolPuff(...(at(sway, 48) as [number, number]), 8.4 * u);
    for (let i = 0; i < 7; i += 1) {
      const turn = (i / 7) * Math.PI * 2;
      woolPuff(...(at(sway + Math.cos(turn) * 4.6, 48 + Math.sin(turn) * 4.4) as [number, number]), 3.6 * u);
    }

    // Black neck and pill-shaped head, then hanging ears and the wool tuft.
    oval('#2a2a2a', ...(at(0, 128) as [number, number]), 14 * u, 13 * u);
    const earFlop = airborne ? 0.1 + tuck * 0.2 : running ? Math.sin(phase * 2) * 0.09 : 0;
    for (const side of [-1, 1]) {
      const earAngle = side * (0.98 + earFlop);
      oval('#2a2a2a', ...(at(side * 30, 134) as [number, number]), 20 * u, 8 * u, earAngle);
      oval('#3a3a3a', ...(at(side * 29, 134) as [number, number]), 12 * u, 3.8 * u, earAngle);
    }
    oval('#242424', ...(at(0, 147) as [number, number]), 18 * u, 20 * u);
    oval('#303030', ...(at(-4, 151) as [number, number]), 7.5 * u, 9.5 * u);

    const tuftBob = running ? Math.sin(phase * 2) * 2.2 : airborne ? tuck * 3 : 0;
    const tuft: number[][] = [
      [0, 170, 10.4], [-9, 165, 8.2], [9, 165, 8.2], [-13, 158, 6.8], [13, 158, 6.8],
      [-5, 174, 7.2], [6, 175, 7.4], [0, 161, 8.6], [-8, 172, 6], [8, 171, 6],
      [0, 178, 5.6], [-3, 156, 6.4], [4, 156, 6.2],
    ];
    for (const [x, up, r] of tuft) woolPuff(...(at(x, up + tuftBob) as [number, number]), r * u);
  };

  const ahead = run.hurdles
    .map((hurdle) => hurdle.distance - run.distance)
    .filter((z) => z > -FOCAL * 0.45 && z < 2000)
    .sort((a, b) => b - a);
  ahead.filter((z) => z >= 18).forEach(drawHurdle);
  // Keep the hurdle under the sheep while it is being cleared, then let it pass the camera.
  ahead.filter((z) => z < 18 && z >= -36).forEach(drawHurdle);
  drawRunner();
  ahead.filter((z) => z < -36).forEach(drawHurdle);
}
