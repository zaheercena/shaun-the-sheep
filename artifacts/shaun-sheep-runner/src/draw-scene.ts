import { getLevel, jumpHeight, type GameRun } from './game-engine';

// Pseudo-3D view from behind the runner. z is the distance ahead of the runner.
const FOCAL = 260;

const THEMES = [
  { sky: ['#8fd0e8', '#e6f3d6'], orb: '#ffd66b', hill: '#86b873', grass: ['#79a955', '#6f9f4d'], path: ['#d9b77a', '#cfab6d'] },
  { sky: ['#f2b98a', '#fbe6bd'], orb: '#fff0c2', hill: '#a7a35c', grass: ['#a6a94f', '#999d47'], path: ['#cf9f6c', '#c39260'] },
  { sky: ['#17213f', '#4a5484'], orb: '#eef0d8', hill: '#2f5258', grass: ['#2f5a48', '#29503f'], path: ['#8b7f78', '#80746e'] },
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
    ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), angle, 0, Math.PI * 2);
    ctx.fill();
  };

  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, theme.sky[0]);
  sky.addColorStop(1, theme.sky[1]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizon);
  oval(theme.orb, width * 0.78, horizon * 0.42, 28 * unit, 28 * unit);
  oval(theme.hill, width * 0.18, horizon + 10, width * 0.36, 62 * unit);
  oval(theme.hill, width * 0.84, horizon + 14, width * 0.42, 82 * unit);

  ctx.fillStyle = theme.grass[0];
  ctx.fillRect(0, horizon, width, height - horizon);

  // Scrolling ground bands give the sense of running forward.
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

  // Trees and fence posts on both verges, drawn far to near.
  const spacing = 190;
  const first = Math.floor(run.distance / spacing);
  for (let i = first + 11; i >= first; i -= 1) {
    const z = i * spacing - run.distance;
    if (z < -100) continue;
    const s = scaleAt(z) * unit;
    const y = yAt(z);
    for (const side of [-1, 1]) {
      const post = xAt(side * (roadHalf + 26 * unit), z);
      ctx.fillStyle = '#efe0b8';
      ctx.fillRect(post - 4 * s, y - 42 * s, 8 * s, 42 * s);
      ctx.fillRect(post - 17 * s, y - 33 * s, 34 * s, 6 * s);
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
        const tree = xAt(side * (roadHalf + 120 * unit), z);
        ctx.fillStyle = '#75563a';
        ctx.fillRect(tree - 7 * s, y - 70 * s, 14 * s, 70 * s);
        oval('#3f7a50', tree, y - 98 * s, 46 * s, 52 * s);
        oval('#54915c', tree - 12 * s, y - 112 * s, 28 * s, 28 * s);
      }
    }
  }

  const drawHurdle = (z: number) => {
    const s = scaleAt(z);
    const y = yAt(z);
    const half = roadHalf * 0.86 * s;
    const u = unit * s;
    ctx.fillStyle = '#7b4a30';
    for (const x of [centre - half, centre + half - 10 * u]) ctx.fillRect(x, y - 56 * u, 10 * u, 56 * u);
    for (const top of [56, 32]) {
      ctx.fillStyle = '#fff3d6';
      ctx.fillRect(centre - half, y - top * u, half * 2, 14 * u);
      ctx.fillStyle = '#d9523f';
      for (let i = 0; i < 6; i += 2) ctx.fillRect(centre - half + (half / 3) * i, y - top * u, half / 3, 14 * u);
    }
  };

  // Rascal: an original lanky sheep with caramel wool, horns, a purple bandana and yellow sneakers.
  const limb = (points: number[][], thickness: number) => {
    ctx.strokeStyle = '#6b3f4f';
    ctx.lineWidth = thickness * unit;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  };

  const drawRunner = () => {
    const lift = jumpHeight(run.jumpTime);
    const airborne = run.jumpTime > 0;
    const running = run.status === 'playing' && !airborne;
    const phase = run.distance / 28;
    const u = unit;
    oval('rgba(40,45,25,.28)', centre, ground + 3 * u, (38 - lift * 14) * u, (9 - lift * 4) * u);
    // Dust kicked up behind the runner, only while running on the ground.
    if (run.status === 'playing' && run.jumpTime <= 0) {
      for (let i = 0; i < 8; i += 1) {
        const age = (run.distance / 90 + i / 8) % 1;
        const side = i % 2 ? 1 : -1;
        oval(
          `rgba(240,222,180,${0.75 * (1 - age)})`,
          centre + side * (20 + age * 34) * unit,
          ground + (2 + age * 36) * unit,
          (5 + age * 13) * unit,
          (3 + age * 8) * unit,
        );
      }
    }
    const bob = running ? Math.abs(Math.cos(phase)) * 7 * u : 0;
    const y = ground - lift * 125 * u - bob;
    const at = (x: number, up: number) => [centre + x * u, y - up * u];

    for (const side of [-1, 1]) {
      // 0 = foot planted, 1 = heel kicked up behind. The legs alternate.
      const kick = airborne ? 0.8 : running ? Math.max(0, Math.sin(phase) * side) : 0;
      const foot = at(side * (15 + kick * 5), 6 + kick * 34 - bob / u);
      if (airborne) foot[1] = y - 30 * u;
      const knee = at(side * (13 + kick * 9), 34 + kick * 8);
      limb([at(side * 11, 64), knee, foot], 9);
      oval('#f5c928', foot[0], foot[1], 11 * u, (8 + kick * 3) * u);
      oval('#fff6d8', foot[0], foot[1] + (4 + kick * 2) * u, 9 * u, 3 * u);
    }

    for (const side of [-1, 1]) {
      // Each arm swings opposite to the leg on the same side.
      const swing = running ? -Math.sin(phase) * side : 0;
      const elbow = airborne ? at(side * 42, 112) : at(side * (34 + swing * 4), 90 + swing * 7);
      const hand = airborne ? at(side * 46, 140) : at(side * (34 - swing * 7), 74 + swing * 18);
      limb([at(side * 17, 105), elbow, hand], 8);
      oval('#6b3f4f', hand[0], hand[1], 6 * u, 6 * u);
    }

    const wool = [[0, 72, 19], [-10, 84, 16], [10, 84, 16], [-10, 100, 15], [10, 100, 15], [0, 92, 19], [0, 111, 15]];
    for (const [x, up, r] of wool) oval('#a8652f', ...(at(x, up) as [number, number]), (r + 3) * u, (r + 3) * u);
    for (const [x, up, r] of wool) oval('#d99a55', ...(at(x, up) as [number, number]), r * u, r * u);
    // Small shaded curls give the wool a soft, handmade texture.
    const curl = (x: number, up: number, r: number) => {
      const [cx, cy] = at(x, up);
      oval('#c4843f', cx, cy + 1.5 * u, r * u, r * u);
      oval('#dfa35e', cx, cy, (r - 0.7) * u, (r - 0.7) * u);
      oval('#edbb7a', cx - r * 0.25 * u, cy - r * 0.3 * u, r * 0.4 * u, r * 0.35 * u);
    };
    for (let row = 0; row < 7; row += 1) {
      const up = 67 + row * 8;
      const half = row === 0 || row === 6 ? 10 : 19;
      for (let x = -half + (row % 2) * 3; x <= half; x += 7.5) curl(x, up, 5.6);
    }
    // Fluffy round tail.
    const sway = running ? Math.sin(phase) * 4 : 0;
    curl(sway, 68, 11);
    for (let i = 0; i < 7; i += 1) {
      const turn = (i / 7) * Math.PI * 2;
      curl(sway + Math.cos(turn) * 6, 68 + Math.sin(turn) * 6, 4.5);
    }

    for (const side of [-1, 1]) {
      oval('#6b3f4f', ...(at(side * 27, airborne ? 142 : 132) as [number, number]), 17 * u, 7 * u, side * (airborne ? -0.4 : 0.4));
    }
    oval('#6b3f4f', ...(at(0, 137) as [number, number]), 18 * u, 20 * u);
    for (const side of [-1, 1]) {
      ctx.strokeStyle = '#f3e1b5';
      ctx.lineWidth = 6 * u;
      ctx.beginPath();
      ctx.arc(centre + side * 14 * u, y - 154 * u, 8 * u, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    for (const [x, up] of [[-8, 153], [1, 158], [9, 152]]) oval('#d99a55', ...(at(x, up) as [number, number]), 9 * u, 9 * u);
    shape('#7b45a8', [at(-19, 121), at(19, 121), at(0, 98)]);
    shape('#7b45a8', [at(-2, 120), at(-13, 103), at(-4, 101)]);
  };

  const ahead = run.hurdles
    .map((hurdle) => hurdle.distance - run.distance)
    .filter((z) => z > -FOCAL * 0.45 && z < 2000)
    .sort((a, b) => b - a);
  ahead.filter((z) => z >= 0).forEach(drawHurdle);
  drawRunner();
  ahead.filter((z) => z < 0).forEach(drawHurdle);
}
