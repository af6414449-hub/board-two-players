const piles={house:[],resident:[]};let discardKind='house',discardIndex=0,discardHand=null;
const discardUI=document.createElement('div');discardUI.id='discardUI';discardUI.hidden=true;discardUI.innerHTML='<div id="discardList"></div><section id="discardDetail"><strong id="discardTitle"></strong><img id="discardImage"><div id="discardCount"></div><div class="discardActions"><button id="takeDiscard">Взять</button><button id="dropDiscard">Сбросить</button></div></section><div id="discardHand"></div><button id="closeDiscard">×</button>';document.body.append(discardUI);
const $d=id=>document.getElementById(id);const pileEls={};
let discardTrigger;
function openDiscard(kind) {
  if (busy || switching) return;
  releaseCameraPointer();
  discardTrigger = document.activeElement;
  discardKind = kind;
  discardIndex = piles[kind].length - 1;
  discardHand = kind === 'resident' ? window.selectedHand : null;
  discardUI.hidden = false;
  renderDiscard();
  $d('closeDiscard').focus();
}

function closeDiscard() {
  discardUI.hidden = true;
  (discardTrigger?.isConnected ? discardTrigger : cardsButton).focus();
}

$d('openHouseDiscard').onclick = () => openDiscard('house');
$d('openResidentDiscard').onclick = () => openDiscard('resident');
$d('closeDiscard').setAttribute('aria-label', 'Закрыть сброшенные карты');
$d('closeDiscard').onclick = closeDiscard;
discardUI.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeDiscard();
});

for (const [kind, id, color, label] of [
  ['house', 'houseDeck', '#a84b45', 'дома'],
  ['resident', 'peopleDeck', '#367b58', 'жильцы'],
]) {
  const pile = document.createElement('button');
  pile.type = 'button';
  pile.className = 'discardPile';
  pile.style.setProperty('--pileColor', color);
  pile.setAttribute('aria-label', 'Сброс, ' + label);
  pile.onclick = () => openDiscard(kind);
  document.body.append(pile);
  pileEls[kind] = pile;
  const deck = $d(id);
  function frame() {
    pile.style.transform = deck.style.transform + ' translateX(113px)';
    requestAnimationFrame(frame);
  }
  frame();
}
function updatePiles(){for(let k of Object.keys(piles)){let el=pileEls[k];el.replaceChildren();let top=piles[k].at(-1);el.style.visibility=top?'visible':'hidden';if(top){let im=new Image();im.src=top.querySelector('img').src;el.append(im)}else el.textContent='Сброс';let n=document.createElement('span');n.textContent=piles[k].length;el.append(n)}}
function renderDiscard(){updatePiles();let a=piles[discardKind];discardIndex=Math.min(discardIndex,a.length-1);let list=$d('discardList');list.replaceChildren();let rows=Math.max(10,Math.ceil(a.length/3));list.style.setProperty('--dr',rows);list.style.setProperty('--dc',Math.max(1,Math.ceil(a.length/rows)));a.forEach((c,i)=>{let im=new Image();im.src=c.querySelector('img').src;im.style.gridRow=i%rows+1;im.style.gridColumn=Math.floor(i/rows)+1;im.style.zIndex=i+1;im.classList.toggle('picked',i===discardIndex&&!discardHand);im.onclick=()=>{discardIndex=i;discardHand=null;renderDiscard()};list.append(im)});let candidates=discardKind==='resident'?[...hand.children].filter(c=>c.dataset.ready==='1'&&!c.dataset.moving):owned().filter(c=>c.dataset.ready==='1'&&!c.residents?.length);if(!candidates.includes(discardHand))discardHand=null;let selected=discardHand||a[discardIndex];let im=$d('discardImage');im.hidden=!selected;if(selected)im.src=selected.querySelector('img').src;$d('discardTitle').textContent=discardKind==='house'?'Сброс домов':'Сброс персонажей';$d('discardCount').textContent=discardHand?'Выбрана своя карта':a.length?`${discardIndex+1}/${a.length}`:'Сброс пуст';$d('takeDiscard').disabled=!!discardHand||!a[discardIndex]||(discardKind==='resident'&&window.handFull());$d('dropDiscard').disabled=!discardHand;let strip=$d('discardHand');strip.replaceChildren();for(let c of candidates){let im=new Image();im.src=c.querySelector('img').src;im.classList.toggle('picked',c===discardHand);im.onclick=()=>{discardHand=c;renderDiscard()};strip.append(im)}}
function relayoutOwned(){let a=owned();a.forEach((el,i)=>{let r=Math.floor(i/10),n=Math.min(10,a.length-r*10);el.style.left=((640-74-(n-1)*62)/2+i%10*62)+'px';el.style.top=(18+r*116)+'px';el.style.zIndex=i+1})}
$d('dropDiscard').onclick=()=>{let c=discardHand;if(!c)return;if(c.residents?.length)return;c.remove();piles[discardKind].push(c);if(window.selectedHand===c)window.selectedHand=null;discardHand=null;discardIndex=piles[discardKind].length-1;relayoutOwned();window.refreshHand();if(!inspect.hidden)openUnified();renderDiscard()};
$d('takeDiscard').onclick=()=>{if($d('takeDiscard').disabled)return;let c=piles[discardKind].splice(discardIndex,1)[0];if(!c)return;if(discardKind==='house'){activeRow().append(c);relayoutOwned()}else{hand.append(c);window.refreshHand()}discardIndex=Math.min(discardIndex,piles[discardKind].length-1);if(!inspect.hidden)openUnified();renderDiscard()};updatePiles();
