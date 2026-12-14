"use strict";

function drawTexturedCoins(ctx, projection, images) {
  const surfaces = COIN_PILE.map(coin => ({
    coin,
    center: projection.point(coin.x, coin.y, coin.z + COIN_HEIGHT),
  })).sort((a, b) => a.center.depth - b.center.depth);

  for (const { coin, center } of surfaces) {
    const dx = Math.cos(coin.angle) * COIN_RADIUS;
    const dy = Math.sin(coin.angle) * COIN_RADIUS;
    const right = projection.point(coin.x + dx, coin.y + dy, coin.z + COIN_HEIGHT);
    const bottom = projection.point(coin.x + dy, coin.y - dx, coin.z + COIN_HEIGHT);
    ctx.save();
    ctx.transform(right.x - center.x, right.y - center.y,
      bottom.x - center.x, bottom.y - center.y, center.x, center.y);
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(images.get(COIN_IMAGES[coin.type]), -1, -1, 2, 2);
    ctx.strokeStyle = '#9b601c';
    ctx.lineWidth = .075;
    ctx.stroke();
    ctx.restore();
  }
}

const PAWN_SPRITE = { size: 112, center: 56, baseline: 90, pixelsPerUnit: 800 };
const PAWN_SLICES = 40;
const PAWN_RINGS = 48;
let pawnSpriteMesh;

function makePawnSprite(color, tilt) {
  pawnSpriteMesh ??= Array.from({ length: (PAWN_RINGS + 1) * PAWN_SLICES }, (_, index) =>
    pawnMeshPoint((index % PAWN_SLICES) / PAWN_SLICES, Math.floor(index / PAWN_SLICES) / PAWN_RINGS));
  const { size, center, baseline, pixelsPerUnit } = PAWN_SPRITE;
  const image = document.createElement('canvas');
  image.width = image.height = size;
  const ctx = image.getContext('2d');
  const pixels = ctx.createImageData(size, size);
  const depthBuffer = new Float32Array(size * size).fill(-Infinity);
  const sin = Math.sin(tilt), cos = Math.cos(tilt);
  const lightLength = Math.hypot(-.5, .4, 1), shineLength = Math.hypot(-.25, -.2, 1);
  const points = pawnSpriteMesh.map(([x, y, z, nx, ny, nz]) => {
    const light = Math.max(0, (-.5 * nx + .4 * ny + nz) / lightLength);
    const shine = Math.max(0, (-.25 * nx - .2 * ny + nz) / shineLength) ** 8 * .035;
    return {
      x: center + x * pixelsPerUnit,
      y: baseline - (y * cos + z * sin) * pixelsPerUnit,
      depth: -y * sin + z * cos,
      light: .48 + .52 * light,
      shine,
    };
  });

  function triangle(a, b, c) {
    // Interpolate depth and lighting from the same model surface as WebGL.
    const bax = b.x - a.x, bay = b.y - a.y, cax = c.x - a.x, cay = c.y - a.y;
    const area = bax * cay - bay * cax;
    if (Math.abs(area) < 1e-8) return;
    const minX = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x)));
    const maxX = Math.min(size - 1, Math.ceil(Math.max(a.x, b.x, c.x)));
    const minY = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y)));
    const maxY = Math.min(size - 1, Math.ceil(Math.max(a.y, b.y, c.y)));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const px = x + .5 - a.x, py = y + .5 - a.y;
        const v = (px * cay - py * cax) / area;
        const w = (bax * py - bay * px) / area;
        const u = 1 - v - w;
        if (u < 0 || v < 0 || w < 0) continue;
        const depth = u * a.depth + v * b.depth + w * c.depth;
        const index = y * size + x;
        if (depth <= depthBuffer[index]) continue;
        depthBuffer[index] = depth;
        const light = u * a.light + v * b.light + w * c.light;
        const shine = u * a.shine + v * b.shine + w * c.shine;
        for (let k = 0; k < 3; k++) pixels.data[index * 4 + k] = (color[k] * light + shine) * 255;
        pixels.data[index * 4 + 3] = 255;
      }
    }
  }

  for (let ring = 0; ring < PAWN_RINGS; ring++) {
    for (let slice = 0; slice < PAWN_SLICES; slice++) {
      const current = ring * PAWN_SLICES + slice;
      const next = ring * PAWN_SLICES + (slice + 1) % PAWN_SLICES;
      triangle(points[current], points[next], points[next + PAWN_SLICES]);
      triangle(points[current], points[next + PAWN_SLICES], points[current + PAWN_SLICES]);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return image;
}

function createPawnPainter() {
  const sprites = new Map();
  return function drawPawn(ctx, position, color, tilt) {
    const step = Math.round(tilt * 24);
    const key = `${step}:${color.join(',')}`;
    if (!sprites.has(key)) sprites.set(key, makePawnSprite(color, step / 24));
    const { size, center, baseline, pixelsPerUnit } = PAWN_SPRITE;
    const scale = position.scale / pixelsPerUnit;
    ctx.drawImage(sprites.get(key), position.x - center * scale, position.y - baseline * scale,
      size * scale, size * scale);
  };
}
