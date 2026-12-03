// ai.js — the AI drivers. Each one steers for a lookahead point on the
// racing line, lifts or brakes for the curvature it can see coming, holds
// a personal lane offset so the field spreads out, and dodges a slower car
// ahead. A gentle rubber band keeps the pack close for a whole race.

import { curvatureAt } from './track.js';

export class AiDriver {
  constructor(car, temperament) {
    this.car = car;
    this.laneOffset = temperament.laneOffset;   // preferred line, -0.5..0.5 of half width
    this.aggression = temperament.aggression;   // how late it brakes
    this.wobblePhase = temperament.wobblePhase; // personal line weave
  }

  drive(track, dt, raceTime, cars) {
    const car = this.car;
    const n = track.count;
    const idx = car.sampleIndex;

    // Rubber band: a driver far behind the player's progress gains a
    // little pace, one far ahead eases off, so nobody races alone.
    const player = cars[0];
    const gap = player.progress - car.progress;
    const band = Math.max(0.94, Math.min(1.06, 1 + gap * 0.00004));

    // Look ahead by speed; aim at the racing line plus this driver's lane.
    const speed = car.forwardSpeed();
    const lookahead = Math.round(6 + Math.max(0, speed) * 0.034);
    const targetIndex = (idx + lookahead) % n;
    const weave = Math.sin(raceTime * 0.35 + this.wobblePhase) * 5;
    const sample = track.samples[targetIndex];
    let targetX = sample.x + sample.nx * (this.laneOffset * sample.halfWidth * 0.8 + weave);
    let targetY = sample.y + sample.ny * (this.laneOffset * sample.halfWidth * 0.8 + weave);

    // Dodge: a slower car close ahead pushes the target sideways.
    let lift = 0;
    for (const other of cars) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const aheadX = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
      const aheadY = -dx * Math.sin(car.angle) + dy * Math.cos(car.angle);
      if (aheadX > 6 && aheadX < 74 && Math.abs(aheadY) < 26) {
        const side = aheadY >= 0 ? -1 : 1;
        targetX += sample.nx * side * 30;
        targetY += sample.ny * side * 30;
        if (other.forwardSpeed() < speed - 30) lift = 0.35;
      }
    }

    const desired = Math.atan2(targetY - car.y, targetX - car.x);
    let turn = desired - car.angle;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    const steer = Math.max(-1, Math.min(1, turn * 2.4));

    // Target speed from the sharpest bend inside the braking horizon.
    let worst = 0;
    for (let k = 2; k < 26; k += 3) {
      worst = Math.max(worst, Math.abs(curvatureAt(track, (idx + k) % n)));
    }
    const cornerSpeed = car.topSpeed * Math.max(0.34, 1.12 - worst * (2.6 - this.aggression * 0.7));
    const goal = Math.min(car.topSpeed * car.skill * band, cornerSpeed);
    let throttle = 1;
    if (speed > goal + 26) throttle = -1;
    else if (speed > goal) throttle = 0;
    throttle -= lift;
    if (raceTime < 0) throttle = 0;

    return { throttle, steer, handbrake: false };
  }
}
