"use strict";

const BOARD_IMAGE = 'assets/board.jpg';
const COIN_IMAGES = [
  'assets/image-002.png', 'assets/image-003.png', 'assets/image-004.png',
  'assets/image-005.png', 'assets/image-006.png',
];
const COIN_RADIUS = .065;
const COIN_HEIGHT = .0104;
const COIN_PILE = (() => {
  let seed = 173;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const spots = [[0, 0], [.14, .015], [-.13, .045], [.055, .145], [-.075, -.13], [.13, -.13],
    [-.19, -.10], [-.09, .19], [.20, .15], [.01, -.25], [-.24, .08], [.25, -.03]];
  return spots.flatMap(([x, y], i) => {
    let count = Math.max(2, Math.round(15 * (1 - Math.hypot(x, y) / .34) + random() * 4));
    if (i === 0 || i === 3 || i === 4) count += 5;
    const type = Math.floor(random() * COIN_IMAGES.length);
    return Array.from({ length: count }, (_, j) => ({
      x, y, z: .003 + j * (COIN_HEIGHT + .001), angle: random() * 6.283,
      type: j === count - 1 ? Math.floor(random() * COIN_IMAGES.length) : type,
    }));
  });
})();

const PAWN_PROFILE = [[0, 0], [.045, 0], [.052, .008], [.050, .019], [.035, .035], [.021, .061],
  [.018, .085], [.025, .095], [.031, .109], [.029, .124], [.019, .136], [0, .141]];
const PAWN_SIZE = 1.16;

function pawnProfile(t) {
  const x = t * (PAWN_PROFILE.length - 1);
  const i = Math.min(PAWN_PROFILE.length - 2, Math.floor(x));
  const f = x - i;
  return [0, 1].map(k => {
    const a = PAWN_PROFILE[Math.max(0, i - 1)][k], b = PAWN_PROFILE[i][k];
    const c = PAWN_PROFILE[i + 1][k], d = PAWN_PROFILE[Math.min(PAWN_PROFILE.length - 1, i + 2)][k];
    return ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 +
      (-a + 3 * b - 3 * c + d) * f ** 3) / 2;
  });
}

function pawnMeshPoint(u, v) {
  const [radius, z] = pawnProfile(v);
  const [r0, z0] = pawnProfile(Math.max(0, v - .001));
  const [r1, z1] = pawnProfile(Math.min(1, v + .001));
  const cos = Math.cos(u * 2 * Math.PI), sin = Math.sin(u * 2 * Math.PI);
  const dr = r1 - r0, dz = z1 - z0, length = Math.hypot(dr, dz) || 1;
  return [.56 * radius * cos * PAWN_SIZE, .56 * radius * sin * PAWN_SIZE, .66 * z * PAWN_SIZE,
    dz / length * cos, dz / length * sin, -dr / length, u, v];
}
