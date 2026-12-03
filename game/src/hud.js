// hud.js — the on-screen race furniture: lap counter, speed readout,
// running order, countdown, and the title and results screens. Everything
// is drawn on the canvas so a screenshot shows the whole game at once.

export function formatTime(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,12,16,0.62)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
}

export function drawHud(ctx, view, race) {
  const player = race.cars[0];
  const W = view.width;

  // Lap counter and times, top left.
  panel(ctx, 16, 16, 252, 104);
  ctx.fillStyle = '#f2ead6';
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${Math.min(player.lap, race.totalLaps)}/${race.totalLaps}`, 30, 54);
  ctx.font = '16px Verdana, sans-serif';
  ctx.fillStyle = '#c9cdd6';
  ctx.fillText(`TIME  ${formatTime(race.elapsed)}`, 30, 82);
  ctx.fillText(`BEST  ${formatTime(player.bestLapTime)}`, 30, 106);

  // Running order, top centre-right.
  const order = race.standings();
  panel(ctx, W - 268, 16, 252, 30 + order.length * 21);
  ctx.font = 'bold 15px Verdana, sans-serif';
  ctx.fillStyle = '#f2ead6';
  ctx.fillText('POSITION', W - 254, 40);
  ctx.font = '15px Verdana, sans-serif';
  order.forEach((car, i) => {
    const y = 64 + i * 21;
    ctx.fillStyle = car.color;
    ctx.fillRect(W - 254, y - 11, 12, 12);
    ctx.fillStyle = car === player ? '#ffffff' : '#c9cdd6';
    const tag = car.finishTime !== null ? formatTime(car.finishTime) : car === player ? 'YOU' : `${Math.round((race.leaderProgress() - car.progress) / race.track.count * 100) / 100} lap`;
    ctx.fillText(`${i + 1}. ${car.name}`, W - 236, y);
    ctx.textAlign = 'right';
    ctx.fillText(tag, W - 30, y);
    ctx.textAlign = 'left';
  });

  // The player's own place, big, above the speed readout.
  const place = order.indexOf(player) + 1;
  ctx.font = 'bold 44px Verdana, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.fillText(`${place}${ordinal(place)}`, W - 30, view.height - 92);
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillStyle = '#c9cdd6';
  ctx.fillText('PLACE', W - 30, view.height - 70);

  // Speed readout, bottom right.
  const kmh = Math.round(Math.abs(player.forwardSpeed()) * 0.36);
  panel(ctx, W - 208, view.height - 62, 192, 48);
  ctx.fillStyle = player.drifting ? '#ffb347' : '#f2ead6';
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${kmh}`, W - 84, view.height - 28);
  ctx.font = '15px Verdana, sans-serif';
  ctx.fillStyle = '#c9cdd6';
  ctx.fillText('km/h', W - 26, view.height - 28);
  if (player.drifting) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 16px Verdana, sans-serif';
    ctx.fillText('DRIFT', W - 26, view.height - 74);
  }
  ctx.textAlign = 'left';

  if (race.message) {
    ctx.font = 'bold 34px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.lineWidth = 6;
    ctx.strokeText(race.message, W / 2, 120);
    ctx.fillText(race.message, W / 2, 120);
    ctx.textAlign = 'left';
  }
}

function ordinal(n) {
  return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
}

export function drawCountdown(ctx, view, count) {
  ctx.fillStyle = 'rgba(8,10,14,0.35)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.font = 'bold 120px Verdana, sans-serif';
  ctx.fillStyle = count === 'GO!' ? '#7ddb6a' : '#f2ead6';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 10;
  const label = count === 'GO!' ? 'GO!' : String(count);
  ctx.strokeText(label, view.width / 2, view.height / 2);
  ctx.fillText(label, view.width / 2, view.height / 2);
  ctx.font = '20px Verdana, sans-serif';
  ctx.fillStyle = '#c9cdd6';
  ctx.fillText('Arrows / WASD to drive · Space to drift', view.width / 2, view.height / 2 + 52);
  ctx.textAlign = 'left';
}

export function drawTitle(ctx, view, track, circuitIndex, circuitTotal, names) {
  ctx.fillStyle = 'rgba(8,10,14,0.55)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb347';
  ctx.font = 'bold 64px Verdana, sans-serif';
  ctx.fillText('CINDERLINE GP', view.width / 2, 168);
  ctx.fillStyle = '#f2ead6';
  ctx.font = '22px Verdana, sans-serif';
  ctx.fillText('A top-down circuit racer — three laps, six cars, one chequered flag.', view.width / 2, 208);
  panel(ctx, view.width / 2 - 330, 250, 660, 210);
  ctx.fillStyle = '#ffd94d';
  ctx.font = 'bold 28px Verdana, sans-serif';
  ctx.fillText(track.name, view.width / 2, 296);
  ctx.fillStyle = '#c9cdd6';
  ctx.font = '18px Verdana, sans-serif';
  ctx.fillText(`Surface: ${track.surface} · Lap length ${Math.round(track.totalLength)} m · 3 laps`, view.width / 2, 328);
  ctx.fillText(`Press 1 or 2 to switch circuit (${circuitIndex + 1}/${circuitTotal})`, view.width / 2, 362);
  ctx.fillText('Arrows / WASD drive · Space handbrake drift · R restart · M sound', view.width / 2, 394);
  ctx.fillStyle = '#f2ead6';
  ctx.font = '17px Verdana, sans-serif';
  ctx.fillText(`Field: ${names.join(' · ')}`, view.width / 2, 432);
  ctx.fillStyle = '#7ddb6a';
  ctx.font = 'bold 30px Verdana, sans-serif';
  ctx.fillText('Press ENTER to race', view.width / 2, 540);
  ctx.textAlign = 'left';
}

export function drawResults(ctx, view, race) {
  ctx.fillStyle = 'rgba(8,10,14,0.66)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  const player = race.cars[0];
  const order = race.standings();
  const place = order.indexOf(player) + 1;
  ctx.fillStyle = place === 1 ? '#ffd94d' : '#f2ead6';
  ctx.font = 'bold 52px Verdana, sans-serif';
  ctx.fillText(place === 1 ? 'YOU WIN THE GRAND PRIX' : `FINISH — ${place}${ordinal(place)} PLACE`, view.width / 2, 128);
  panel(ctx, view.width / 2 - 300, 168, 600, 66 + order.length * 34);
  ctx.font = 'bold 20px Verdana, sans-serif';
  ctx.fillStyle = '#f2ead6';
  ctx.fillText('RESULTS', view.width / 2, 202);
  ctx.font = '20px Verdana, sans-serif';
  order.forEach((car, i) => {
    const y = 240 + i * 34;
    ctx.fillStyle = car.color;
    ctx.fillRect(view.width / 2 - 268, y - 15, 16, 16);
    ctx.fillStyle = car === player ? '#ffffff' : '#c9cdd6';
    ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}.  ${car.name}`, view.width / 2 - 244, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finishTime !== null ? formatTime(car.finishTime) : 'on track', view.width / 2 + 268, y);
    ctx.textAlign = 'center';
  });
  const base = 240 + order.length * 34;
  ctx.fillStyle = '#c9cdd6';
  ctx.font = '18px Verdana, sans-serif';
  ctx.fillText(`Your laps: ${player.lapTimes.map(formatTime).join(' · ')}`, view.width / 2, base + 34);
  ctx.fillStyle = '#7ddb6a';
  ctx.font = 'bold 24px Verdana, sans-serif';
  ctx.fillText('Press R to race again · 1 or 2 for another circuit', view.width / 2, base + 78);
  ctx.textAlign = 'left';
}
