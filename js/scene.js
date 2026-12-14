"use strict";

function boardCamera(width, height) {
  return { span: Math.min(width * .72, height * .77), tilt: 46 * Math.PI / 180, perspective: .86 };
}

function boardProjection(width, height, angle, focus) {
  const { span, tilt, perspective } = boardCamera(width, height);
  const magnification = focus ? 2.6 : 1;
  const scale = span * magnification / 2;
  const cosTilt = Math.cos(tilt), sinTilt = Math.sin(tilt);
  const cosAngle = Math.cos(angle), sinAngle = Math.sin(angle);
  const centerX = focus ? focus.diameter / 2 + (width / 2 - focus.x) * magnification : width / 2;
  const centerY = focus ? focus.diameter / 2 + (height / 2 - focus.y) * magnification : height / 2;

  function homogeneous(x, y, z) {
    const rotatedX = x * cosAngle - y * sinAngle;
    const rotatedY = x * sinAngle + y * cosAngle;
    const tiltedY = rotatedY * cosTilt + z * sinTilt;
    const depth = -rotatedY * sinTilt + z * cosTilt;
    const w = 1 - depth * perspective / 5;
    return [centerX * w + rotatedX * scale, centerY * w - tiltedY * scale, w, depth];
  }

  function point(x, y, z = 0) {
    const [screenX, screenY, w, depth] = homogeneous(x, y, z);
    return { x: screenX / w, y: screenY / w, scale: scale / w, depth };
  }

  function plane(halfWidth, halfHeight, z, size) {
    // The projected corners use the same divisor as pieces and DOM controls.
    const origin = homogeneous(-halfWidth, halfHeight, z);
    const right = homogeneous(halfWidth, halfHeight, z);
    const bottom = homogeneous(-halfWidth, -halfHeight, z);
    const dx = right.map((value, i) => (value - origin[i]) / size);
    const dy = bottom.map((value, i) => (value - origin[i]) / size);
    return `matrix3d(${[dx[0], dx[1], 0, dx[2], dy[0], dy[1], 0, dy[2],
      0, 0, 1, 0, origin[0], origin[1], 0, origin[2]].join(',')})`;
  }

  return { point, plane, tilt };
}

function paintBoardRug(ctx, size, fibers) {
  ctx.save();
  ctx.scale(size / 1024, size / 1024);
  const patches = [
    [0, 0, 1024, 1024, '#778d9e'], [22, 22, 980, 980, '#b8b8ae'],
    [37, 37, 950, 950, '#a3aeb5'], [65, 80, 330, 240, '#8196a7'],
    [420, 65, 530, 155, '#c0c1b8'], [680, 250, 265, 430, '#8293a1'],
    [80, 365, 260, 550, '#b7b7ad'], [365, 690, 570, 250, '#8e9da8'],
    [360, 270, 300, 390, '#aab5bc'],
  ];
  ctx.strokeStyle = '#d0cec1';
  ctx.lineWidth = 5;
  patches.forEach(([x, y, width, height, color], index) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
    if (index >= 3) ctx.strokeRect(x, y, width, height);
  });
  let seed = 1207;
  function rand() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  for (let i = 0; i < fibers; i++) {
    const x = rand() * 1024, y = rand() * 1024;
    ctx.fillStyle = rand() < .5 ? 'rgba(255,255,255,.09)' : 'rgba(30,40,50,.09)';
    ctx.fillRect(x, y, 1, 2 + rand() * 3);
  }
  ctx.restore();
}

async function loadGameImage(url) {
  const image = new Image();
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error('Could not load ' + url));
    image.src = url;
  });
  if (typeof image.decode === 'function') await image.decode();
  return image;
}

async function preloadGameImages(paths, onProgress) {
  const images = new Map();
  let next = 0;
  async function worker() {
    while (next < paths.length) {
      const path = paths[next++];
      images.set(path, await loadGameImage(path));
      onProgress(images.size, paths.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(paths.length, 8) }, worker));
  return images;
}

async function startBoardScene(canvas, dice, readFrame) {
  const status = document.getElementById('sceneStatus');
  const message = document.getElementById('sceneMessage');
  const progress = document.getElementById('sceneProgress');
  let images;

  function setProgress(percent) {
    progress.setAttribute('aria-valuenow', percent);
    progress.style.setProperty('--progress', percent + '%');
    progress.firstElementChild.textContent = percent + '%';
  }

  function showError(text, error) {
    console.error(error);
    progress.hidden = true;
    message.textContent = text;
    message.hidden = false;
    status.querySelector('a').hidden = false;
  }

  try {
    const paths = JSON.parse(document.getElementById('gameImages').textContent);
    images = await preloadGameImages(paths, (loaded, total) => setProgress(Math.floor(98 * loaded / total)));
  } catch (error) {
    showError('Не удалось загрузить игровую графику.', error);
    return;
  }

  const overlay = document.createElement('canvas');
  overlay.id = 'scene3d';
  overlay.setAttribute('aria-hidden', 'true');
  let gl, draw, target = canvas;
  function useCanvas2D() {
    overlay.remove();
    target = canvas;
    canvas.dataset.renderer = 'canvas2d';
    return createCanvas2DRenderer(canvas, dice.pipMap, images);
  }

  try {
    gl = overlay.getContext('webgl', { antialias: true, alpha: false });
    if (gl) {
      draw = createWebGLRenderer(overlay, gl, dice, images);
      canvas.after(overlay);
      target = overlay;
      canvas.dataset.renderer = 'webgl';
    }
  } catch (error) {
    console.warn('3D rendering could not start', error);
  }

  try {
    draw ??= useCanvas2D();
  } catch (error) {
    showError('Браузер не смог открыть игровое поле.', error);
    return;
  }
  let drawMagnifier = createBoardMagnifier(canvas, dice.pipMap, images);

  function render() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!width || !height) {
      requestAnimationFrame(render);
      return;
    }

    let frame;
    try {
      if (target.width !== width) target.width = width;
      if (target.height !== height) target.height = height;
      if (target === overlay && gl.isContextLost()) throw new Error('WebGL context lost');
      frame = readFrame();
      draw(frame);
      if (target === overlay && !document.body.classList.contains('sceneReady') && gl.getError() !== gl.NO_ERROR) {
        throw new Error('WebGL failed to upload or render the initial textures');
      }
    } catch (error) {
      if (target === overlay) {
        console.warn('Switching to Canvas 2D', error);
        try {
          draw = useCanvas2D();
          requestAnimationFrame(render);
          return;
        } catch (fallbackError) {
          error = fallbackError;
        }
      }
      document.body.classList.remove('sceneReady');
      showError('Браузер не смог отрисовать игровое поле.', error);
      return;
    }

    try {
      drawMagnifier?.(frame, ratio);
    } catch (error) {
      console.warn('Magnifier could not be drawn', error);
      document.getElementById('boardMagnifier')?.remove();
      drawMagnifier = null;
    }
    if (!document.body.classList.contains('sceneReady')) {
      setProgress(100);
      document.body.classList.add('sceneReady');
    }
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
}

function createBoardMagnifier(canvas, pipMap, images) {
  const lens = document.createElement('div');
  lens.id = 'boardMagnifier';
  lens.hidden = true;
  lens.setAttribute('aria-hidden', 'true');
  const detail = document.createElement('canvas');
  lens.append(detail);
  let draw;

  return function drawMagnifier(frame, ratio) {
    if (!frame.magnifierPoint) {
      lens.hidden = true;
      return;
    }
    const { x, y, touch } = frame.magnifierPoint;
    const boardWidth = canvas.clientWidth, boardHeight = canvas.clientHeight;
    const diameter = Math.round(Math.min(326, boardWidth * .54, boardHeight * .48));
    const gap = 18, edge = 8;
    const preferredX = touch ? x - diameter / 2 : x + gap + diameter < boardWidth ? x + gap : x - gap - diameter;
    const preferredY = touch ? (y > diameter + gap ? y - gap - diameter : y + gap) : y - diameter / 2;
    const left = Math.max(edge, Math.min(boardWidth - diameter - edge, preferredX));
    const top = Math.max(edge, Math.min(boardHeight - diameter - edge, preferredY));
    lens.style.width = lens.style.height = `${diameter}px`;
    lens.style.transform = `translate(${left}px, ${top}px)`;
    const pixels = Math.round(diameter * ratio);
    if (detail.width !== pixels) detail.width = pixels;
    if (detail.height !== pixels) detail.height = pixels;
    if (!draw) {
      draw = createCanvas2DRenderer(detail, pipMap, images, true);
      canvas.after(lens);
    }
    draw(frame, { x, y, diameter, boardWidth, boardHeight });
    lens.hidden = false;
  };
}

function createCanvas2DRenderer(canvas, pipMap, images, magnifier = false) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const planeSize = 512;
  const ground = document.createElement('div');
  ground.className = 'sceneGround';
  if (!magnifier) ground.id = 'sceneGround';
  ground.style.setProperty('--plane-size', `${planeSize}px`);
  ground.setAttribute('aria-hidden', 'true');
  const rug = document.createElement('canvas');
  rug.width = rug.height = planeSize;
  rug.className = 'scenePlane';
  paintBoardRug(rug.getContext('2d'), planeSize, 18000);
  const boardImage = magnifier ? images.get(BOARD_IMAGE).cloneNode() : images.get(BOARD_IMAGE);
  boardImage.classList.add('scenePlane', 'sceneBoardPlane');
  ground.append(rug, boardImage);
  canvas.before(ground);

  const coins = document.createElement('canvas');
  const coinCtx = coins.getContext('2d');
  const drawPawn = createPawnPainter();
  let previousState, previousCamera, projection;

  function circle(x, y, radius, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  return function drawScene({ angle, pawns, activePlayer, die }, focus) {
    const { width, height } = canvas;
    const viewWidth = focus?.diameter ?? canvas.clientWidth, viewHeight = focus?.diameter ?? canvas.clientHeight;
    const boardWidth = focus?.boardWidth ?? viewWidth, boardHeight = focus?.boardHeight ?? viewHeight;
    const cameraState = [width, height, viewWidth, viewHeight, boardWidth, boardHeight, angle, focus?.x, focus?.y].join(',');
    const state = [cameraState, activePlayer,
      ...pawns.flatMap(pawn => [pawn.x, pawn.y, pawn.height]),
      die?.x, die?.y, die?.z, die?.r, die?.value].join(',');
    if (state === previousState) return;
    previousState = state;
    if (cameraState !== previousCamera) {
      projection = boardProjection(boardWidth, boardHeight, angle, focus);
      rug.style.transform = projection.plane(2.12, 2.48, -.027, planeSize);
      boardImage.style.transform = projection.plane(1, 1, 0, planeSize);
      if (coins.width !== width) coins.width = width;
      if (coins.height !== height) coins.height = height;
      coinCtx.setTransform(width / viewWidth, 0, 0, height / viewHeight, 0, 0);
      coinCtx.clearRect(0, 0, viewWidth, viewHeight);
      drawTexturedCoins(coinCtx, projection, images);
      previousCamera = cameraState;
    }

    ctx.setTransform(width / viewWidth, 0, 0, height / viewHeight, 0, 0);
    ctx.clearRect(0, 0, viewWidth, viewHeight);
    ctx.drawImage(coins, 0, 0, viewWidth, viewHeight);

    pawns.forEach(({ x, y, height, color }, player) => {
      const base = projection.point(x, y);
      const raised = projection.point(x, y, height + .003);
      const radius = base.scale * .027 * PAWN_SIZE;
      circle(base.x + radius * .15, base.y + radius * .2, radius, player === activePlayer ? '#0006' : '#0003');
      drawPawn(ctx, raised, color, projection.tilt);
    });

    if (die) {
      const { x, y, scale } = projection.point(die.x, die.y, die.z);
      const half = scale * .048;
      ctx.save();
      ctx.translate(x, y - die.z * scale * .25);
      ctx.rotate(die.r - angle);
      ctx.fillStyle = '#f9f6ec';
      ctx.fillRect(-half, -half, 2 * half, 2 * half);
      ctx.strokeStyle = '#9b9589';
      ctx.strokeRect(-half, -half, 2 * half, 2 * half);
      for (const pip of pipMap[die.value] ?? pipMap[1]) {
        circle((pip % 3 - 1) * half * .55, (Math.floor(pip / 3) - 1) * half * .55,
          half * .13, '#171717');
      }
      ctx.restore();
    }
  };
}
