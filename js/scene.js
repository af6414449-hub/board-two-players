"use strict";

const MIN_BOARD_ZOOM = 1;
const MAX_BOARD_ZOOM = 3;

function boardCamera(width, height, zoom) {
  const fraction = (zoom - MIN_BOARD_ZOOM) / (MAX_BOARD_ZOOM - MIN_BOARD_ZOOM);
  const span = Math.min(width, height) * (.68 + .18 * fraction);
  // At close zoom, aim farther from the center to follow the outer sectors.
  const offsetY = span * (zoom - MIN_BOARD_ZOOM) * (.42 + .24 * fraction ** 2);
  return { span, offsetY, fraction };
}

function boardProjection(width, height, zoom, angle) {
  const { span, offsetY, fraction } = boardCamera(width, height, zoom);
  const scale = span * zoom / 2;
  const tilt = .663225 * (1 - fraction);
  const cosTilt = Math.cos(tilt), sinTilt = Math.sin(tilt);
  const cosAngle = Math.cos(angle), sinAngle = Math.sin(angle);
  const centerX = width / 2, centerY = height / 2 + offsetY;

  function homogeneous(x, y, z) {
    const rotatedX = x * cosAngle - y * sinAngle;
    const rotatedY = x * sinAngle + y * cosAngle;
    const tiltedY = rotatedY * cosTilt + z * sinTilt;
    const depth = -rotatedY * sinTilt + z * cosTilt;
    const w = 1 - depth * (1 - fraction) / 5;
    return [centerX * w + rotatedX * scale, centerY * w - tiltedY * scale, w];
  }

  function point(x, y, z = 0) {
    const [screenX, screenY, w] = homogeneous(x, y, z);
    return { x: screenX / w, y: screenY / w, scale: scale / w };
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

  return { point, plane };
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

function loadBoardImage(url) {
  const image = new Image();
  image.fetchPriority = 'low';
  image.src = url;
  return waitForBoardImage(image);
}

function waitForBoardImage(image) {
  return new Promise((resolve, reject) => {
    function loaded() {
      if (image.naturalWidth) resolve(image);
      else reject(new Error('Could not decode the board image'));
    }

    if (image.complete) loaded();
    else {
      image.addEventListener('load', loaded, { once: true });
      image.addEventListener('error', loaded, { once: true });
    }
  });
}

async function startBoardScene(canvas, dice, readFrame) {
  const status = document.getElementById('sceneStatus');
  const message = document.getElementById('sceneMessage');
  const progress = document.getElementById('sceneProgress');
  const fullBoard = 'assets/board.jpg';
  let boardImage;

  function setProgress(percent) {
    progress.setAttribute('aria-valuenow', percent);
    progress.style.setProperty('--progress', percent + '%');
    progress.firstElementChild.textContent = percent + '%';
  }

  function showError(text, error) {
    console.error(error);
    progress.hidden = true;
    message.textContent = text;
    status.querySelector('a').hidden = false;
  }

  try {
    setProgress(50);
    boardImage = await waitForBoardImage(document.getElementById('boardPreview'));
    setProgress(75);
  } catch (error) {
    showError('Не удалось загрузить игровое поле.', error);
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
    return createCanvas2DRenderer(canvas, dice.pipMap);
  }

  try {
    // Avoid graphics context and 3D scene setup on touch-first devices.
    if (!window.matchMedia('(pointer: coarse)').matches) {
      gl = overlay.getContext('webgl', { antialias: true, alpha: false });
    }
    if (gl) {
      draw = createWebGLRenderer(overlay, gl, dice);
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

  function render() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!width || !height) {
      requestAnimationFrame(render);
      return;
    }

    try {
      if (target.width !== width) target.width = width;
      if (target.height !== height) target.height = height;
      if (target === overlay && gl.isContextLost()) throw new Error('WebGL context lost');
      draw({ ...readFrame(), boardImage });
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

    if (!document.body.classList.contains('sceneReady')) {
      setProgress(100);
      document.body.classList.add('sceneReady');
      if (!navigator.connection?.saveData) {
        loadBoardImage(fullBoard).then(image => { boardImage = image; }).catch(() => {});
      }
    }
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
}

function createCanvas2DRenderer(canvas, pipMap) {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const planeSize = 512;
  const ground = document.createElement('div');
  ground.id = 'sceneGround';
  ground.style.setProperty('--plane-size', `${planeSize}px`);
  ground.setAttribute('aria-hidden', 'true');
  const rug = document.createElement('canvas');
  rug.width = rug.height = planeSize;
  rug.className = 'scenePlane';
  paintBoardRug(rug.getContext('2d'), planeSize, 5000);
  ground.append(rug);
  canvas.before(ground);

  const coins = [[0, 0], [.14, .015], [-.13, .045], [.055, .145],
    [-.075, -.13], [.13, -.13], [-.19, -.10], [-.09, .19],
    [.20, .15], [.01, -.25], [-.24, .08], [.25, -.03]];
  let previousState, previousCamera, previousImage, projection;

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

  return function drawScene({ angle, zoom, pawns, activePlayer, die, boardImage }) {
    const { width, height } = canvas;
    const viewWidth = canvas.clientWidth, viewHeight = canvas.clientHeight;
    const cameraState = [viewWidth, viewHeight, angle, zoom].join(',');
    const state = [width, height, cameraState, activePlayer,
      ...pawns.flatMap(pawn => [pawn.x, pawn.y, pawn.height]),
      die?.x, die?.y, die?.z, die?.r, die?.value].join(',');
    if (state === previousState && boardImage === previousImage) return;
    previousState = state;
    if (cameraState !== previousCamera || boardImage !== previousImage) {
      if (boardImage !== previousImage) {
        boardImage.classList.add('scenePlane', 'sceneBoardPlane');
        boardImage.hidden = false;
        if (previousImage) previousImage.replaceWith(boardImage);
        else ground.append(boardImage);
        previousImage = boardImage;
      }
      projection = boardProjection(viewWidth, viewHeight, zoom, angle);
      rug.style.transform = projection.plane(2.12, 2.48, -.027, planeSize);
      boardImage.style.transform = projection.plane(1, 1, 0, planeSize);
      previousCamera = cameraState;
    }

    ctx.setTransform(width / viewWidth, 0, 0, height / viewHeight, 0, 0);
    ctx.clearRect(0, 0, viewWidth, viewHeight);
    for (const [x, y] of coins) {
      const { x: px, y: py, scale } = projection.point(x, y, .012);
      ctx.lineWidth = Math.max(1, scale * .0035);
      circle(px, py, scale * .060, '#eabf43', '#956414');
      circle(px, py, scale * .045, '#f7d45e', '#d2a52c');
    }

    pawns.forEach(({ x, y, height, color }, player) => {
      const base = projection.point(x, y);
      const raised = projection.point(x, y, height);
      const radius = raised.scale * .024;
      const top = raised.y - height * raised.scale * .45;
      const rgb = color.map(channel => Math.round(channel * 255)).join(', ');
      circle(base.x + radius * .15, base.y + radius * .2, radius, '#0004');
      circle(raised.x, top, radius, `rgb(${rgb})`, player === activePlayer ? '#fff' : '#0009');
      circle(raised.x - radius * .24, top - radius * .22, radius * .26, '#fff7');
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
