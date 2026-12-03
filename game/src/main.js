// main.js — Cinderline GP: race state, lap and position tracking, the
// camera, and the frame loop. States: title -> countdown -> racing ->
// finished. A ?demo=1 page lets an AI drive the player's car, which is
// how the maker's screenshots are taken of a real race in progress.

import { buildTrack, circuitCount, circuitName, nearestSample } from './track.js';
import { Car, resolveCarContact } from './car.js';
import { AiDriver } from './ai.js';
import { SoundEngine } from './audio.js';
import { installInput, playerInput, takePress } from './input.js';
import { paintTrackLayer, drawCar, drawMinimap, Effects } from './render.js';
import { drawHud, drawCountdown, drawTitle, drawResults } from './hud.js';

const TOTAL_LAPS = 3;
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const view = { width: canvas.width, height: canvas.height };
const demoMode = new URLSearchParams(location.search).has('demo');

const FIELD = [
  { name: 'You — Ember Comet', color: '#e8641e', trim: '#ffd94d', bodyLength: 46, bodyWidth: 24, topSpeed: 430, accel: 300 },
  { name: 'Vex Marlowe', color: '#2e6fd8', trim: '#dfe9ff', bodyLength: 48, bodyWidth: 24, topSpeed: 424, accel: 292, skill: 0.99 },
  { name: 'Ilsa Ferro', color: '#27a35c', trim: '#eafff2', bodyLength: 44, bodyWidth: 23, topSpeed: 428, accel: 306, skill: 1.0 },
  { name: 'Dario Kett', color: '#8a3fd1', trim: '#f3e2ff', bodyLength: 47, bodyWidth: 25, topSpeed: 420, accel: 288, skill: 0.97 },
  { name: 'Mina Solace', color: '#d8b62e', trim: '#2b2b2b', bodyLength: 45, bodyWidth: 23, topSpeed: 426, accel: 298, skill: 0.985 },
  { name: 'Rurik Vale', color: '#c23b4e', trim: '#ffe3e7', bodyLength: 49, bodyWidth: 25, topSpeed: 422, accel: 290, skill: 0.975 },
];
const TEMPERAMENTS = [
  { laneOffset: 0.25, aggression: 0.7, wobblePhase: 0.4 },
  { laneOffset: -0.3, aggression: 0.45, wobblePhase: 2.1 },
  { laneOffset: 0.05, aggression: 0.9, wobblePhase: 4.0 },
  { laneOffset: -0.15, aggression: 0.6, wobblePhase: 5.3 },
  { laneOffset: 0.35, aggression: 0.8, wobblePhase: 1.2 },
];

class Race {
  constructor(circuitIndex) {
    this.circuitIndex = circuitIndex;
    this.track = buildTrack(circuitIndex);
    this.layer = paintTrackLayer(this.track);
    this.totalLaps = TOTAL_LAPS;
    this.cars = FIELD.map((spec) => new Car(spec));
    this.drivers = this.cars.slice(1).map((car, i) => new AiDriver(car, TEMPERAMENTS[i]));
    if (demoMode) this.drivers.unshift(new AiDriver(this.cars[0], TEMPERAMENTS[0]));
    this.effects = new Effects();
    this.state = 'title';
    this.countdown = 0;
    this.countBeeped = 4;
    this.elapsed = 0;
    this.finishLinger = 0;
    this.message = '';
    this.messageUntil = 0;
    this.placeGrid();
  }

  placeGrid() {
    const n = this.track.count;
    this.cars.forEach((car, i) => {
      const back = 3 + Math.floor(i / 2) * 3;
      const index = ((0 - back) % n + n) % n;
      const sample = this.track.samples[index];
      const lateral = (i % 2 === 0 ? -1 : 1) * sample.halfWidth * 0.42;
      car.placeAt(sample, lateral, Math.atan2(sample.ty, sample.tx));
      car.sampleIndex = index;
      car.progress = -back;
      car.lap = 1;
    });
  }

  start() {
    this.state = 'countdown';
    this.countdown = 3.0;
    this.countBeeped = 4;
    this.elapsed = 0;
    this.goFlash = 0;
  }

  leaderProgress() {
    return Math.max(...this.cars.map((car) => car.progress));
  }

  standings() {
    return [...this.cars].sort((a, b) => {
      if (a.finishTime !== null && b.finishTime !== null) return a.finishTime - b.finishTime;
      if (a.finishTime !== null) return -1;
      if (b.finishTime !== null) return 1;
      return b.progress - a.progress;
    });
  }

  updateProgress(car, raceTime) {
    const near = nearestSample(this.track, car.x, car.y, car.sampleIndex);
    const n = this.track.count;
    let delta = near.index - car.sampleIndex;
    if (delta > n / 2) delta -= n;
    if (delta < -n / 2) delta += n;
    // Ignore jumps that are not the car simply driving along the road.
    if (Math.abs(delta) <= 30) car.progress += delta;
    car.sampleIndex = near.index;
    const onRoad = near.distance <= this.track.samples[near.index].halfWidth + 6;

    const lapNow = Math.floor(car.progress / n) + 1;
    if (lapNow > car.lap && car.finishTime === null) {
      car.lap = lapNow;
      const lapTime = raceTime - car.lapStartTime;
      if (car.progress > n * 0.5) {
        car.lapTimes.push(lapTime);
        car.lastLapTime = lapTime;
        if (car.bestLapTime === null || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
      }
      car.lapStartTime = raceTime;
      if (car.lap > this.totalLaps) {
        car.finishTime = raceTime;
        if (car === this.cars[0]) {
          this.state = 'finished';
          this.message = '';
        }
      } else if (car === this.cars[0]) {
        this.message = car.lap === this.totalLaps ? 'FINAL LAP' : `LAP ${car.lap}`;
        this.messageUntil = raceTime + 2.2;
      }
    }
    return onRoad;
  }

  step(dt) {
    if (this.state === 'countdown') {
      this.countdown -= dt;
      const whole = Math.ceil(this.countdown);
      if (this.countdown > 0 && whole < this.countBeeped) {
        this.countBeeped = whole;
        sound.countdownBeep(false);
      }
      if (this.countdown <= 0) {
        sound.countdownBeep(true);
        this.state = 'racing';
        this.goFlash = 0.8;
        for (const car of this.cars) car.lapStartTime = 0;
      }
      return;
    }
    if (this.state !== 'racing' && this.state !== 'finished') return;
    this.elapsed += dt;
    if (this.state === 'finished') this.finishLinger += dt;
    if (this.goFlash > 0) this.goFlash -= dt;
    const raceTime = this.elapsed;

    const inputs = this.cars.map((car, i) => {
      if (this.state === 'finished') return { throttle: 0, steer: 0, handbrake: false };
      if (i === 0 && !demoMode) return playerInput();
      const driver = demoMode ? this.drivers[i] : this.drivers[i - 1];
      return driver.drive(this.track, dt, raceTime, this.cars);
    });

    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];
      const onRoad = this.updateProgress(car, raceTime);
      if (car.finishTime === null || this.state === 'racing') {
        car.step(dt, inputs[i], onRoad);
      }
    }
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        resolveCarContact(this.cars[i], this.cars[j]);
      }
    }
    this.effects.update(dt, this.cars);
    if (this.message && raceTime > this.messageUntil) this.message = '';
  }

  draw() {
    const player = this.cars[0];
    const b = this.track.bounds;
    const camX = Math.max(b.minX, Math.min(b.maxX - view.width, player.x - view.width / 2));
    const camY = Math.max(b.minY, Math.min(b.maxY - view.height, player.y - view.height / 2));
    ctx.drawImage(this.layer, camX - b.minX, camY - b.minY, view.width, view.height, 0, 0, view.width, view.height);
    ctx.save();
    ctx.translate(-camX, -camY);
    this.effects.draw(ctx);
    const sorted = [...this.cars].sort((a, c) => a.y - c.y);
    for (const car of sorted) drawCar(ctx, car, car === player);
    ctx.restore();

    // Speed streaks at the frame edges when the player is flying.
    const ratio = Math.abs(player.forwardSpeed()) / player.topSpeed;
    if (this.state === 'racing' && ratio > 0.72) {
      ctx.strokeStyle = `rgba(255,255,255,${(ratio - 0.72) * 0.8})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const y = (i * 131 + (performance.now() / 6) % 131) % view.height;
        const x = (i % 2 === 0) ? 8 : view.width - 8;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (i % 2 === 0 ? 26 : -26), y);
        ctx.stroke();
      }
    }

    drawMinimap(ctx, this.track, this.cars, 24, view.height - 156, 172, 128);
    if (this.state !== 'title') drawHud(ctx, view, this);
    if (this.state === 'title') {
      drawTitle(ctx, view, this.track, this.circuitIndex, circuitCount(), FIELD.map((f) => f.name));
    } else if (this.state === 'countdown') {
      drawCountdown(ctx, view, Math.max(1, Math.ceil(this.countdown)));
    } else if (this.state === 'racing' && this.goFlash > 0) {
      drawCountdown(ctx, view, 'GO!');
    } else if (this.state === 'finished') {
      drawResults(ctx, view, this);
    }
  }
}

const sound = new SoundEngine();
installInput(window);
let race = new Race(0);
if (demoMode) race.start();

let lastStamp = performance.now();
function frame(now) {
  const dt = Math.min(0.033, (now - lastStamp) / 1000);
  lastStamp = now;

  if (takePress('KeyM')) sound.toggleMute();
  if (race.state === 'title' || race.state === 'finished') {
    if (takePress('Digit1')) race = new Race(0);
    if (takePress('Digit2')) race = new Race(1 % circuitCount());
    if (takePress('Enter') && race.state === 'title') {
      sound.unlock();
      race.start();
    }
    if (takePress('KeyR') && race.state === 'finished') {
      race = new Race(race.circuitIndex);
      race.start();
    }
  } else if (takePress('KeyR')) {
    race = new Race(race.circuitIndex);
    race.start();
  }
  if (demoMode && race.state === 'finished' && race.finishLinger > 25) {
    race = new Race(race.circuitIndex);
    race.start();
  }

  race.step(dt);
  race.draw();
  sound.update(dt, race.cars[0], race.state === 'racing');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
