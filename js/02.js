
const hand = document.createElement('div');
hand.id = 'playerHand';
document.body.append(hand);
const ph = document.getElementById('previewHand');
const residentNav = document.getElementById('residentNav');
const [previousResidents, nextResidents] = residentNav.querySelectorAll('button');
const RESIDENTS_PER_PAGE = 6;
let residentPage = 0;
window.selectedHand = null;
window.handFull=()=>hand.children.length>=30;
let handVertical = false;

function handLayout() {
  const cards = [...hand.children];
  handVertical = getComputedStyle(hand).getPropertyValue('--hand-direction').trim() === 'vertical';
  const width = handVertical
    ? Math.max(0, hand.offsetWidth - 38)
    : Math.min(82, hand.clientWidth / 5, hand.clientHeight / 2.1);
  const height = width * 1.4;
  hand.style.setProperty('--hw', width + 'px');

  const verticalStep = Math.max(30, Math.min(height + 8,
    (hand.clientHeight - height - 16) / Math.max(1, cards.length - 1)));
  cards.forEach((card, index) => {
    if (handVertical) {
      card.style.left = '8px';
      card.style.top = (8 + index * verticalStep) + 'px';
    } else {
      const row = Math.floor(index / 10);
      const count = Math.min(10, cards.length - row * 10);
      const step = Math.min(width + 3, (hand.clientWidth - width) / Math.max(1, count - 1));
      card.style.left = ((hand.clientWidth - width - step * (count - 1)) / 2 + index % 10 * step) + 'px';
      card.style.top = (hand.clientHeight - height - (Math.ceil(cards.length / 10) - 1 - row) * width * .36) + 'px';
    }
    card.style.zIndex = index + 1;
    card.classList.toggle('selected', card === window.selectedHand);
  });
}
function renderResidentPreview() {
  const readyResidents = [...hand.children].filter(card => card.dataset.kind === 'resident' && card.dataset.ready === '1');
  const pages = Math.ceil(readyResidents.length / RESIDENTS_PER_PAGE);
  residentPage = Math.max(0, Math.min(residentPage, pages - 1));
  const offset = residentPage * RESIDENTS_PER_PAGE;
  residentNav.hidden = pages <= 1;
  residentNav.querySelector('span').textContent = (residentPage + 1) + '/' + pages;
  previousResidents.disabled = residentPage === 0;
  nextResidents.disabled = residentPage + 1 >= pages;
  document.getElementById('noResidents').hidden = readyResidents.length > 0;
  ph.hidden = !readyResidents.length;
  ph.replaceChildren(...readyResidents.slice(offset, offset + RESIDENTS_PER_PAGE).map((card, index) => {
    const preview = document.createElement('button');
    preview.type = 'button';
    preview.className = 'previewResidentCard';
    preview.setAttribute('aria-label', `Жилец ${offset + index + 1}`);
    preview.setAttribute('aria-pressed', String(window.selectedHand === card));
    const image = new Image();
    image.alt = '';
    image.src = card.querySelector('img').src;
    preview.append(image);
    preview.onclick = () => {
      window.selectedHand = window.selectedHand === card ? null : card;
      window.refreshHand();
      ph.children[index]?.focus();
    };
    return preview;
  }));
}

for (const [control, direction] of [[previousResidents, -1], [nextResidents, 1]]) {
  control.onclick = () => {
    residentPage += direction;
    renderResidentPreview();
    if (control.disabled) (direction < 0 ? nextResidents : previousResidents).focus();
  };
}

window.refreshHand = () => {
  handLayout();
  renderResidentPreview();
};
function placeHouse(c){if(c.dataset.ready!=='1')return;let row=activeRow();c.style.transform='';c.classList.remove('selected');row.append(c);c.style.left='';c.style.top='';let a=[...row.children];a.forEach((el,i)=>{let r=Math.floor(i/10),n=Math.min(10,a.length-r*10);el.style.left=((640-74-(n-1)*62)/2+i%10*62)+'px';el.style.top=(18+r*116)+'px';el.style.zIndex=i+1});if(window.selectedHand===c)window.selectedHand=null;window.refreshHand()}
window.addHand = card => {
  hand.append(card);
  handLayout();
  if (handVertical) hand.scrollTop = hand.scrollHeight;
  let gesture = null;

  function reset() {
    if (!gesture) return;
    if (!gesture.table) {
      hand.classList.remove('cardGesture');
      for (const item of hand.children) item.style.transform = '';
      handLayout();
    }
    gesture = null;
  }

  function focus(index) {
    gesture.focused = index;
    [...hand.children].forEach((item, position) => {
      const distance = position - index;
      if (gesture.vertical) {
        item.style.transform = distance === 0 ? 'translateX(16px)' : '';
      } else {
        const sameRow = Math.floor(position / 10) === Math.floor(index / 10);
        const offset = Math.sign(distance) * Math.max(0, 20 - 4 * (Math.abs(distance) - 1));
        item.style.transform = distance === 0 ? 'translateY(-22px)' : sameRow ? `translateX(${offset}px)` : '';
      }
      item.style.zIndex = distance === 0 ? 100 : position + 1;
    });
  }

  card.onpointerdown = event => {
    if (card.dataset.ready !== '1') return;
    event.preventDefault();
    event.stopPropagation();
    card.setPointerCapture(event.pointerId);
    const { clientX: x, clientY: y } = event;
    if (card.parentElement !== hand) {
      gesture = { table: true, x, y };
      return;
    }
    const cards = [...hand.children];
    const index = cards.indexOf(card);
    const vertical = handVertical;
    const next = cards[index + 1];
    const previous = cards[index - 1];
    const rowStart = Math.floor(index / 10) * 10;
    const step = vertical
      ? (next ? next.offsetTop - card.offsetTop : previous ? card.offsetTop - previous.offsetTop : card.offsetHeight / 2)
      : (next && index < rowStart + 9 ? next.offsetLeft - card.offsetLeft : card.offsetWidth / 2);
    gesture = { x, y, index, vertical, rowStart, step: Math.max(12, step) };
    hand.classList.add('cardGesture');
    focus(index);
  };

  card.onpointermove = event => {
    if (!gesture || gesture.table) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (gesture.vertical) {
      if (!gesture.axis && Math.hypot(dx, dy) > 8) gesture.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (gesture.axis !== 'y') return;
    }
    const min = gesture.vertical ? 0 : gesture.rowStart;
    const max = gesture.vertical ? hand.children.length - 1 : Math.min(hand.children.length - 1, gesture.rowStart + 9);
    const offset = Math.round((gesture.vertical ? dy : dx) / gesture.step);
    focus(Math.max(min, Math.min(max, gesture.index + offset)));
  };

  card.onpointerup = event => {
    if (!gesture) return;
    const { x, y, table, vertical, axis, focused } = gesture;
    const dx = event.clientX - x;
    const dy = event.clientY - y;
    const chosen = hand.children[focused];
    reset();
    if (table) {
      if (Math.hypot(dx, dy) < 15) {
        if (window.selectedHand?.dataset.kind === 'resident') settleResident(card);
        else openUnified(card);
      }
      return;
    }
    if (!chosen || chosen.dataset.ready !== '1') return;
    const placing = vertical ? axis !== 'y' && dx > 35 : dy < -35;
    if (placing && chosen.dataset.kind === 'house') {
      placeHouse(chosen);
      return;
    }
    window.selectedHand = window.selectedHand === chosen ? null : chosen;
    window.refreshHand();
  };

  card.onpointercancel = reset;
  card.onlostpointercapture = reset;
};
window.addEventListener('resize', handLayout);
