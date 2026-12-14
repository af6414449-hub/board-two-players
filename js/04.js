
const pass = document.getElementById('passTurn');

function updateTurnUI() {
  pass.setAttribute('aria-label', activePlayer ? 'Передать ход красному' : 'Передать ход зелёному');
  updatePlayerHud();
  for (let player = 0; player < players.length; player++) {
    document.getElementById(player ? 'greenHouseRow' : 'houseRow').inert = player !== activePlayer;
  }
}

function canPass() {
  return !busy && !switching && inspect.hidden && discardUI.hidden &&
    ![...activeRow().children, ...hand.children].some(card => card.dataset.ready !== '1' || card.dataset.moving);
}

pass.onclick = async () => {
  if (!canPass()) return;
  switching = true;
  syncTurnControls();
  result.hidden = true;

  const old = players[activePlayer];
  Object.assign(old, { cell, atGame, branch, positionOverride, money, face: buttonValue, hand: [...hand.children] });
  hand.replaceChildren();
  window.selectedHand = null;
  window.currentHouse = null;
  discardHand = null;

  activePlayer = 1 - activePlayer;
  residentPage = 0;
  const next = players[activePlayer];
  ({ cell, atGame, branch, positionOverride, money } = next);
  lift = 0;
  die = null;
  hand.replaceChildren(...next.hand);
  window.refreshHand();
  showFace(next.face);
  updateTurnUI();

  const from = angle, target = activePlayer ? 0 : Math.PI;
  const delta = Math.atan2(Math.sin(target - from), Math.cos(target - from));
  try {
    await anim(650, progress => { angle = from + delta * (progress * progress * (3 - 2 * progress)); });
  } finally {
    switching = false;
    syncTurnControls();
  }
};

function setControlDisabled(control, disabled) {
  if (control.disabled !== disabled) control.disabled = disabled;
}

function syncTurnControls() {
  setControlDisabled(pass, !canPass());
  setControlDisabled(button, busy || switching || !result.hidden || !inspect.hidden || !discardUI.hidden);
  setControlDisabled(cardsButton, busy || switching || !discardUI.hidden);
}

updateTurnUI();
function turnFrame() {
  syncTurnControls();
  requestAnimationFrame(turnFrame);
}
turnFrame();
