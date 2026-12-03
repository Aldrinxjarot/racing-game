// random.js — a small deterministic generator so the scenery painted on
// a circuit is the same on every load.

export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
