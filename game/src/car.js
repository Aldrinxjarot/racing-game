// car.js — arcade car physics shared by the player and the AI field.
//
// Velocity is kept in world space and split into forward and lateral parts
// each step: the lateral part is bled off by tyre grip, which is what makes
// the car drift when grip drops (handbrake, grass) and bite when it does
// not. Corners therefore reward braking early and turning in cleanly.

export class Car {
  constructor(spec) {
    this.name = spec.name;
    this.color = spec.color;
    this.trim = spec.trim;
    this.bodyLength = spec.bodyLength;
    this.bodyWidth = spec.bodyWidth;
    this.topSpeed = spec.topSpeed;      // world units per second
    this.accel = spec.accel;
    this.skill = spec.skill ?? 1;       // AI pace multiplier
    this.x = 0;
    this.y = 0;
    this.angle = 0;
    this.vx = 0;
    this.vy = 0;
    this.steer = 0;                     // smoothed steering, -1..1
    this.drifting = false;
    this.offRoad = false;
    this.sampleIndex = 0;               // nearest track sample
    this.progress = 0;                  // continuous progress, in samples
    this.lap = 1;
    this.lapStartTime = 0;
    this.lastLapTime = null;
    this.bestLapTime = null;
    this.finishTime = null;
    this.lapTimes = [];
  }

  placeAt(sample, lateral, angle) {
    this.x = sample.x + sample.nx * lateral;
    this.y = sample.y + sample.ny * lateral;
    this.angle = angle;
    this.vx = 0;
    this.vy = 0;
    this.sampleIndex = 0;
    this.progress = 0;
  }

  forwardSpeed() {
    return this.vx * Math.cos(this.angle) + this.vy * Math.sin(this.angle);
  }

  speedMagnitude() {
    return Math.hypot(this.vx, this.vy);
  }

  // input: { throttle: -1..1, steer: -1..1, handbrake: bool }
  step(dt, input, onRoad) {
    const cos = Math.cos(this.angle);
    const sin = Math.sin(this.angle);
    let forward = this.vx * cos + this.vy * sin;
    let lateral = -this.vx * sin + this.vy * cos;

    this.offRoad = !onRoad;
    const topSpeed = this.topSpeed * (onRoad ? 1 : 0.55);
    if (input.throttle > 0) {
      forward += this.accel * input.throttle * dt * (forward < 0 ? 2.2 : 1);
    } else if (input.throttle < 0) {
      forward += this.accel * input.throttle * dt * (forward > 8 ? 2.6 : 0.8);
    }
    forward -= forward * (onRoad ? 0.35 : 1.5) * dt;      // rolling drag
    if (forward > topSpeed) forward -= (forward - topSpeed) * 3.2 * dt;
    if (forward < -90) forward = -90;

    // Steering bites harder once the car is moving; the handbrake frees
    // the rear so the nose swings round and the car slides.
    this.steer += (input.steer - this.steer) * Math.min(1, dt * 10);
    const speedFactor = Math.max(-1, Math.min(1, forward / 130));
    const turnRate = this.steer * 2.35 * speedFactor * (input.handbrake ? 1.3 : 1);
    this.angle += turnRate * dt;

    const grip = input.handbrake ? 1.5 : onRoad ? 7.5 : 3.1;
    lateral -= lateral * Math.min(1, grip * dt);
    this.drifting = Math.abs(lateral) > 55;

    const ncos = Math.cos(this.angle);
    const nsin = Math.sin(this.angle);
    this.vx = ncos * forward - nsin * lateral;
    this.vy = nsin * forward + ncos * lateral;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }
}

// Soft car-to-car contact: overlapping cars push apart and trade a little
// speed, so the field can rub without ever tunnelling through each other.
export function resolveCarContact(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = 34;
  if (dist === 0 || dist >= minDist) return;
  const push = (minDist - dist) / 2;
  const ux = dx / dist;
  const uy = dy / dist;
  a.x -= ux * push;
  a.y -= uy * push;
  b.x += ux * push;
  b.y += uy * push;
  const damp = 0.25;
  a.vx -= ux * push * damp * 10;
  a.vy -= uy * push * damp * 10;
  b.vx += ux * push * damp * 10;
  b.vy += uy * push * damp * 10;
}
