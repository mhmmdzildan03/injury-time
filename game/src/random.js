// random.js — a tiny seeded generator so a match is fully deterministic.
// The whole simulation draws from one stream; two matches fed the same seed
// and the same inputs replay identically, which the logic tests rely on.

export function createRng(seed) {
  // A zero state would lock the LCG at zero forever, so fold it to a constant.
  return { s: (seed >>> 0) || 0x9e3779b9 };
}

export function nextFloat(rng) {
  rng.s = (Math.imul(rng.s, 1664525) + 1013904223) >>> 0;
  return rng.s / 4294967296;
}

export function range(rng, lo, hi) {
  return lo + (hi - lo) * nextFloat(rng);
}

export function pick(rng, list) {
  return list[Math.floor(nextFloat(rng) * list.length) % list.length];
}
