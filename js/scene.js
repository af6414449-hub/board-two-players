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
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Canvas 2D unavailable');

  const coins = [[0, 0], [.14, .015], [-.13, .045], [.055, .145],
    [-.075, -.13], [.13, -.13], [-.19, -.10], [-.09, .19],
    [.20, .15], [.01, -.25], [-.24, .08], [.25, -.03]];
  let previousState, previousImage;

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
    const state = [width, height, angle, zoom, activePlayer,
      ...pawns.flatMap(pawn => [pawn.x, pawn.y, pawn.height]),
      die?.x, die?.y, die?.z, die?.r, die?.value].join(',');
    if (state === previousState && boardImage === previousImage) return;
    previousState = state;
    previousImage = boardImage;

    const { span, offsetY } = boardCamera(width, height, zoom);
    const scale = span * zoom / 2;
    const centerX = width / 2;
    const centerY = height / 2 + offsetY;
    const cosine = Math.cos(angle), sine = Math.sin(angle);
    function project(x, y) {
      return [centerX + (x * cosine - y * sine) * scale,
        centerY - (x * sine + y * cosine) * scale];
    }

    ctx.fillStyle = '#c5aa85';
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(-angle);
    ctx.fillStyle = '#8196a7';
    ctx.fillRect(-2.12 * scale, -2.48 * scale, 4.24 * scale, 4.96 * scale);
    ctx.fillStyle = '#665645';
    ctx.fillRect(-1.015 * scale, -1.015 * scale, 2.03 * scale, 2.03 * scale);
    ctx.drawImage(boardImage, -scale, -scale, scale * 2, scale * 2);
    ctx.restore();

    ctx.lineWidth = Math.max(1, scale * .0035);
    for (const [x, y] of coins) {
      const [px, py] = project(x, y);
      circle(px, py, scale * .060, '#eabf43', '#956414');
      circle(px, py, scale * .045, '#f7d45e', '#d2a52c');
    }

    pawns.forEach(({ x, y, height, color }, player) => {
      const [px, py] = project(x, y);
      const radius = scale * .024;
      const top = py - height * scale * .9;
      const rgb = color.map(channel => Math.round(channel * 255)).join(', ');
      circle(px + radius * .15, py + radius * .2, radius, '#0004');
      circle(px, top, radius, `rgb(${rgb})`, player === activePlayer ? '#fff' : '#0009');
      circle(px - radius * .24, top - radius * .22, radius * .26, '#fff7');
    });

    if (die) {
      const [x, y] = project(die.x, die.y);
      const half = scale * .048;
      ctx.save();
      ctx.translate(x, y - die.z * scale * .65);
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
