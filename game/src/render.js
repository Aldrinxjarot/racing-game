// render.js — everything drawn on the canvas: the pre-rendered circuit,
// the cars, drift smoke and skid marks, and the minimap.
//
// The static circuit (grass, kerbs, asphalt, the chequered start line and
// the scenery) is painted once onto an offscreen canvas the size of the
// world; each frame the camera copies the visible part of it and the cars
// and effects are drawn on top.

import { seededRandom } from './random.js';

export function paintTrackLayer(track) {
  const { minX, minY, maxX, maxY } = track.bounds;
  const layer = document.createElement('canvas');
  layer.width = Math.ceil(maxX - minX);
  layer.height = Math.ceil(maxY - minY);
  const ctx = layer.getContext('2d');
  ctx.translate(-minX, -minY);
  const rand = seededRandom(1234567);

  // Grass with mown bands and worn patches.
  ctx.fillStyle = track.grass;
  ctx.fillRect(minX, minY, layer.width, layer.height);
  for (let i = 0; i < 260; i++) {
    const x = minX + rand() * layer.width;
    const y = minY + rand() * layer.height;
    const r = 30 + rand() * 130;
    ctx.fillStyle = rand() > 0.5 ? track.grassDark : track.grass;
    ctx.globalAlpha = 0.25 + rand() * 0.3;
    ctx.beginPath();
    ctx.ellipse(x, y, r, r * (0.4 + rand() * 0.5), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Scenery: clusters of pines and boulders kept off the asphalt.
  for (let i = 0; i < 210; i++) {
    const x = minX + rand() * layer.width;
    const y = minY + rand() * layer.height;
    let nearRoad = false;
    for (let k = 0; k < track.count; k += 7) {
      const s = track.samples[k];
      if ((s.x - x) * (s.x - x) + (s.y - y) * (s.y - y) < 110 * 110) { nearRoad = true; break; }
    }
    if (nearRoad) continue;
    if (rand() > 0.45) {
      ctx.fillStyle = '#274d24';
      ctx.beginPath();
      ctx.arc(x, y, 13 + rand() * 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#356b30';
      ctx.beginPath();
      ctx.arc(x - 4, y - 5, 8 + rand() * 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#6d6a60';
      ctx.beginPath();
      ctx.ellipse(x, y, 8 + rand() * 13, 6 + rand() * 9, rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Kerbs: alternating painted segments under both road edges.
  const kerbEvery = 3;
  for (let i = 0; i < track.count; i += kerbEvery) {
    const s = track.samples[i];
    const e = track.samples[(i + kerbEvery) % track.count];
    ctx.strokeStyle = (i / kerbEvery) % 2 === 0 ? track.kerbA : track.kerbB;
    ctx.lineWidth = 13;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s.x + s.nx * side * (s.halfWidth + 3), s.y + s.ny * side * (s.halfWidth + 3));
      ctx.lineTo(e.x + e.nx * side * (e.halfWidth + 3), e.y + e.ny * side * (e.halfWidth + 3));
      ctx.stroke();
    }
  }

  // A soft shoulder shadow under the road: the centreline stroked a
  // little wider than the asphalt, in translucent black.
  ctx.beginPath();
  for (let i = 0; i <= track.count; i++) {
    const s = track.samples[i % track.count];
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = track.samples[0].halfWidth * 2 + 14;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Build the road as a thick stroked centreline so it stays watertight.
  ctx.beginPath();
  for (let i = 0; i <= track.count; i++) {
    const s = track.samples[i % track.count];
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.closePath();
  ctx.strokeStyle = '#43464c';
  ctx.lineWidth = track.samples[0].halfWidth * 2;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#4b4e55';
  ctx.lineWidth = track.samples[0].halfWidth * 2 - 10;
  ctx.stroke();

  // Edge lines and a dashed centre line.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= track.count; i++) {
      const s = track.samples[i % track.count];
      const x = s.x + s.nx * side * (s.halfWidth - 4);
      const y = s.y + s.ny * side * (s.halfWidth - 4);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = '#e9e6da';
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  for (let i = 0; i <= track.count; i++) {
    const s = track.samples[i % track.count];
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.closePath();
  ctx.strokeStyle = 'rgba(233,230,218,0.5)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);

  paintStartLine(ctx, track);
  return layer;
}

// The chequered start/finish line across the road at sample 0.
export function paintStartLine(ctx, track) {
  const s = track.samples[0];
  const rows = 3;
  const cols = 10;
  const cellW = (s.halfWidth * 2) / cols;
  const cellL = 11;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = -cellL + r * cellL;
      const across = -s.halfWidth + c * cellW;
      const cx = s.x + s.tx * along + s.nx * across;
      const cy = s.y + s.ty * along + s.ny * across;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(s.ty, s.tx));
      ctx.fillStyle = (r + c) % 2 === 0 ? '#15161a' : '#f4f1e6';
      ctx.fillRect(-cellL / 2, -cellW / 2, cellL, cellW);
      ctx.restore();
    }
  }
}

export function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  const L = car.bodyLength;
  const W = car.bodyWidth;
  // Shadow, then tyres, then the body with its cabin and stripe.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(3, 5, L * 0.55, W * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#17181c';
  for (const [wx, wy] of [[-L * 0.32, -W * 0.52], [L * 0.32, -W * 0.52], [-L * 0.32, W * 0.52], [L * 0.32, W * 0.52]]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(car.steer * 0.4 * (wx > 0 ? 1 : 0));
    ctx.fillRect(-7, -4, 14, 8);
    ctx.restore();
  }
  ctx.fillStyle = car.color;
  ctx.beginPath();
  ctx.roundRect(-L / 2, -W / 2, L, W, 9);
  ctx.fill();
  ctx.fillStyle = car.trim;
  ctx.fillRect(-L * 0.1, -W / 2, L * 0.16, W);
  ctx.fillStyle = '#20242e';
  ctx.beginPath();
  ctx.roundRect(-L * 0.16, -W * 0.34, L * 0.34, W * 0.68, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(190,225,255,0.75)';
  ctx.fillRect(L * 0.2, -W * 0.3, L * 0.1, W * 0.6);
  ctx.fillStyle = car.trim;
  ctx.fillRect(-L / 2 + 1, -W * 0.44, 6, W * 0.88);
  if (isPlayer) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export class Effects {
  constructor() {
    this.smoke = [];
    this.skids = [];
  }

  update(dt, cars) {
    for (const car of cars) {
      if (car.drifting && car.speedMagnitude() > 60) {
        this.smoke.push({
          x: car.x - Math.cos(car.angle) * 16,
          y: car.y - Math.sin(car.angle) * 16,
          life: 0.7,
          size: 7 + Math.random() * 8,
        });
        this.skids.push({ x: car.x, y: car.y, life: 5 });
        if (this.skids.length > 700) this.skids.splice(0, this.skids.length - 700);
      }
      if (car.offRoad && car.speedMagnitude() > 120) {
        this.smoke.push({ x: car.x, y: car.y, life: 0.5, size: 10, dust: true });
      }
    }
    for (const p of this.smoke) p.life -= dt;
    for (const s of this.skids) s.life -= dt;
    this.smoke = this.smoke.filter((p) => p.life > 0);
    this.skids = this.skids.filter((s) => s.life > 0);
  }

  draw(ctx) {
    ctx.fillStyle = 'rgba(20,20,22,0.4)';
    for (const s of this.skids) {
      ctx.globalAlpha = Math.min(0.4, s.life * 0.12);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of this.smoke) {
      ctx.fillStyle = p.dust ? 'rgba(178,158,110,0.5)' : 'rgba(225,225,228,0.5)';
      ctx.globalAlpha = Math.min(0.5, p.life);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - p.life), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

// The minimap: the whole circuit in a corner box, cars as coloured dots.
export function drawMinimap(ctx, track, cars, x, y, w, h) {
  const b = track.bounds;
  const scale = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY));
  const ox = x + (w - (b.maxX - b.minX) * scale) / 2;
  const oy = y + (h - (b.maxY - b.minY) * scale) / 2;
  const px = (wx) => ox + (wx - b.minX) * scale;
  const py = (wy) => oy + (wy - b.minY) * scale;
  ctx.fillStyle = 'rgba(10,12,16,0.62)';
  ctx.beginPath();
  ctx.roundRect(x - 8, y - 8, w + 16, h + 16, 10);
  ctx.fill();
  ctx.beginPath();
  for (let i = 0; i <= track.count; i += 2) {
    const s = track.samples[i % track.count];
    if (i === 0) ctx.moveTo(px(s.x), py(s.y));
    else ctx.lineTo(px(s.x), py(s.y));
  }
  ctx.closePath();
  ctx.strokeStyle = '#c9cdd6';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  const start = track.samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px(start.x) - 3, py(start.y) - 3, 6, 6);
  for (let i = cars.length - 1; i >= 0; i--) {
    const car = cars[i];
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(px(car.x), py(car.y), i === 0 ? 5 : 3.6, 0, Math.PI * 2);
    ctx.fill();
    if (i === 0) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
}
