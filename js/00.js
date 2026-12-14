
"use strict";

const c = document.getElementById('c');
const cameraPosition = { ...CAMERA_ORIGIN };
let cameraTilt = null;
const H = .052;
const pipMap = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};

const button=document.getElementById('b');
const cardsButton = document.getElementById('allHousesButton');
const playerName = document.getElementById('activePlayerName');
const balanceValue = document.getElementById('balanceValue');
function updatePlayerHud() {
  const name = activePlayer ? 'Зелёный' : 'Красный';
  playerName.textContent = name;
  balanceValue.textContent = money;
  cardsButton.setAttribute('aria-label', `Карты. ${name}. Баланс ${money}`);
}
const faceTransforms={1:'rotateY(0deg)',6:'rotateY(180deg)',3:'rotateY(90deg)',4:'rotateY(-90deg)',2:'rotateX(90deg)',5:'rotateX(-90deg)'};
const faceAngles={1:[0,0],6:[0,180],3:[0,-90],4:[0,90],2:[-90,0],5:[90,0]};
button.innerHTML='<div class="cube" aria-hidden="true">'+[1,6,3,4,2,5].map(n=>`<div class="face" style="transform:${faceTransforms[n]} translateZ(29px)"><svg viewBox="0 0 60 60">${pipMap[n].map(i=>`<circle cx="${12+(i%3)*18}" cy="${12+Math.floor(i/3)*18}" r="5" fill="#171717"/>`).join('')}</svg></div>`).join('')+'</div>';
const buttonCube=button.firstElementChild;let buttonValue=6;
function orientButton(x,y){buttonCube.style.transform=`rotateX(${x}deg) rotateY(${y}deg)`;}
function showFace(n){buttonValue=n;orientButton(...faceAngles[n]);button.setAttribute('aria-label','Бросить кубик. Последнее значение: '+n)}showFace(6);
const outerPixels=[[[859,138],[923,175],[980,219],[1032,269],[1077,327],[1110,390]],[[1110,856],[1075,921],[1030,979],[978,1030],[922,1074],[858,1110]],[[380,1107],[320,1070],[263,1024],[211,972],[169,916],[135,851]],[[136,392],[171,327],[216,270],[267,218],[324,174],[387,138]]];
const outer=outerPixels.map(a=>a.map(([x,y])=>[(x/623.5-1)*1.18,(1-y/623.5)*1.18]));let branch=null,positionOverride=null;
function mainPos(c){let t=c*Math.PI/8;return [.605*Math.sin(t),.605*Math.cos(t)]}
let activePlayer=0,switching=false;const players=[{cell:0,atGame:true,branch:null,positionOverride:null,money:50,face:6,hand:[]},{cell:0,atGame:true,branch:null,positionOverride:null,money:50,face:6,hand:[]}];const starts=[[-.045,.92],[-.045,.83]],playerColors=[[.83,.025,.045],[.035,.63,.17]];let angle=Math.PI,zoom=MIN_BOARD_ZOOM,cell=0,lift=0,atGame=true,die=null,busy=false;function pawnPosition(i){if(i>=2)return [[.045,.92],[.045,.83]][i-2];let p=players[i],active=i===activePlayer,over=active?positionOverride:p.positionOverride,game=active?atGame:p.atGame,cc=active?cell:p.cell;if(game)return starts[i];let base=over||mainPos(cc),t=Math.atan2(base[0],base[1]),u=i%2===0?-.033:.033,v=i<2?-.033:.033;return [base[0]+u*Math.cos(t)+v*Math.sin(t),base[1]-u*Math.sin(t)+v*Math.cos(t)]}
function projectHouse(x, y, z = 0) {
  const projection = boardProjection(c.clientWidth, c.clientHeight, zoom, angle, cameraPosition, cameraTilt);
  const position = projection.point(x, y, z);
  return [position.x, position.y];
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
function anim(duration, update) {
  return new Promise((resolve, reject) => {
    const started = performance.now();
    function tick(timestamp) {
      // A frame timestamp can precede a task that scheduled it.
      const progress = Math.max(0, Math.min(1, (timestamp - started) / duration));
      try {
        update(progress);
      } catch (error) {
        reject(error);
        return;
      }
      if (progress < 1) requestAnimationFrame(tick);
      else resolve();
    }
    requestAnimationFrame(tick);
  });
}
const cellTexts=['Лотерея! Выигрыш +20 монет','Стрелка','Делай ставку, бросай кубик, выигрывай деньги','За поимку мафиози премия +20 монет','Взятка! Заплати полиции 10 монет','Стрелка','Стихийное бедствие!','За поимку мафиози премия +10 монет','Свежие новости! Заплати 10 монет','Стрелка','Новости!','За поимку мафиози премия +10 монет','Грабёж! Заплати мафиози 30 монет','Стрелка','Полиция!','За поимку мафиози премия +10 монет'];
const result=document.createElement('div');result.id='turnResult';result.hidden=true;result.innerHTML='<section></section>';document.body.append(result);result.onclick=()=>{result.hidden=true;button.disabled=false};
async function rollDice(){let n=1+Math.floor(Math.random()*6),end={1:[0,0],6:[Math.PI,0],3:[0,-Math.PI/2],4:[0,Math.PI/2],2:[Math.PI/2,0],5:[-Math.PI/2,0]}[n];const startButton=faceAngles[buttonValue],endButton=faceAngles[n];let pawnPos=pawnPosition(activePlayer);let corners=[[.68,.78],[-.68,.78],[.68,-.78],[-.68,-.78]];let corner=corners.sort((a,b)=>Math.hypot(b[0]-pawnPos[0],b[1]-pawnPos[1])-Math.hypot(a[0]-pawnPos[0],a[1]-pawnPos[1]))[0];await anim(1400,p=>{let e=1-Math.pow(1-p,2);orientButton(startButton[0]+(1080+endButton[0]-startButton[0])*e,startButton[1]+(720+endButton[1]-startButton[1])*e);die={x:corner[0]+Math.sign(corner[0])*.21*e,y:corner[1]-Math.sign(corner[1])*.26*e,z:H+Math.abs(Math.sin(p*Math.PI*3))* .38*(1-p),a:(Math.PI*4+end[0])*e,b:(Math.PI*4+end[1])*e,r:Math.PI*2*e+.35,value:p<.9 ? 1+Math.floor(p*18)%6 : n}});button.style.transform="";showFace(n);await wait(850);die=null;return n;
}
async function advance(count){for(let i=0;i<count;i++){let start=cell;await anim(330,p=>{cell=start+p;lift=Math.sin(p*Math.PI)*.035});cell=(start+1)%16;lift=0;await wait(100)}}
const extraTexts=[['Заплати: ставка × 5','Заплати: ставка × 3','Заплати: ставка × 2','Получи: ставка × 2','Получи: ставка × 3','Получи: ставка × 5'],['Наводнение!','Пожар!','Ураган!','Ремонт!','Насекомые!','Грызуны!'],['Наследство! Один дом получи бесплатно','Наследство! Дома!','Наследство!','Налог!','Отдай городу дома!','Отдай городу один дом бесплатно'],['Арест мафиози!','Захват полицейских!','Захват жильцов!','Ограбление нашего банка!','Все ваши мафиози отправляются в тюрьму','За поимку мафиози премия']];
function needsExtraRoll(b,e){return b===0||b===1||b===2&&e>=2&&e<=5||b===3&&e!==5;}
function detail(b,e,n){if(b===0)return 'Ставка по кубику: '+n+' · сумма: '+(n*[5,3,2,2,3,5][e-1])+' монет';if(b===1)return (e<=3?'Сила: ':'Количество домов: ')+n;if(b===2){if(e===3)return 'Сумма: '+n*30+' монет';if(e===4)return 'Количество домов: '+n+' · налог: '+n*10+' монет';return 'Количество домов: '+n;}if(b===3){if(e===4||e===6)return 'Сумма: '+n*10+' монет';return 'Количество: '+n;}return '';}
let money=50;function moneyChange(extra,third){let delta=({0:20,3:20,4:-10,7:10,8:-10,11:10,12:-30,15:10})[cell]||0;if(extra&&third){if(branch===0)delta=third*[-5,-3,-2,2,3,5][extra-1];if(branch===2&&extra===3)delta=third*30;if(branch===2&&extra===4)delta=-third*10;if(branch===3&&extra===4)delta=-third*10;if(branch===3&&extra===6)delta=third*10;}if(delta){money+=delta;updatePlayerHud();}return delta;}function showResult(extra,origin,third){let delta=moneyChange(extra,third);let section=result.querySelector('section');section.replaceChildren();let lines=[cellTexts[cell]].filter(t=>t&&t!=='Стрелка');if(extra){lines.push(extraTexts[branch][extra-1]);if(third)lines.push(detail(branch,extra,third));}if(delta)lines.push((delta>0?"+":"")+delta+" монет · Баланс: "+money);for(let t of lines){let el=document.createElement('div');el.textContent=t;section.append(el);}result.hidden=section.childElementCount===0;}
button.addEventListener('click',async()=>{if(busy||switching||!result.hidden||!inspect.hidden||!discardUI.hidden)return;busy=true;button.disabled=true;try{if(positionOverride!==null){let from=positionOverride,to=mainPos(cell);await anim(550,p=>{positionOverride=from.map((v,i)=>v+(to[i]-v)*p);lift=Math.sin(p*Math.PI)*.07});positionOverride=null;branch=null;lift=0;}let n=await rollDice();if(atGame){atGame=false;positionOverride=starts[activePlayer].slice();let st=positionOverride.slice();await anim(300,p=>{positionOverride=[st[0]*(1-p),st[1]+(.605-st[1])*p]});positionOverride=null;}await advance(n);let origin=null,extra=null;if(cell%4===1){origin=cell;await advance(1)}if(cell%4===2){branch=(cell-2)/4;extra=await rollDice();let from=mainPos(cell),to=outer[branch][extra-1];await anim(650,p=>{positionOverride=from.map((v,i)=>v+(to[i]-v)*p);lift=Math.sin(p*Math.PI)*.07});positionOverride=to;lift=0;}let third=null;if(extra&&needsExtraRoll(branch,extra)){await wait(250);third=await rollDice();}showResult(extra,origin,third);}finally{showFace(buttonValue);busy=false;button.disabled=!result.hidden;die=null;}});
const cameraPointers = new Map();
const cameraLockButton = document.getElementById('cameraLock');
const MIN_MOUSE_TILT = 12 * Math.PI / 180;
const MAX_MOUSE_TILT = 55 * Math.PI / 180;
let cameraGesture = null;
let lastCameraTap = 0;
let mouseOverBoard = false;
let mousePress = null;

function canControlCamera() {
  return document.body.classList.contains('sceneReady') && inspect.hidden && discardUI.hidden && !switching;
}

function clampZoom(value) {
  zoom = Math.max(MIN_BOARD_ZOOM, Math.min(MAX_BOARD_ZOOM, value));
}

function pointerPosition(event) {
  return { x: event.clientX, y: event.clientY };
}

function pinchDistance() {
  const [a, b] = cameraPointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function startCameraDrag(point, axis) {
  cameraGesture = { ...point, angle, zoom, axis };
}

function resetCameraMouse() {
  mouseOverBoard = false;
  mousePress = null;
}

function cameraHasPointer() {
  return document.pointerLockElement === c;
}

function releaseCameraPointer() {
  if (cameraHasPointer()) document.exitPointerLock();
}

function showCameraLockError() {
  cameraLockButton.textContent = 'Повторить захват мыши';
  cameraLockButton.title = 'Браузер не включил захват мыши';
}

cameraLockButton.hidden = typeof c.requestPointerLock !== 'function';
cameraLockButton.onclick = async () => {
  if (cameraHasPointer()) {
    releaseCameraPointer();
  } else if (canControlCamera()) {
    try {
      await c.requestPointerLock();
    } catch {
      showCameraLockError();
    }
  }
};
document.addEventListener('pointerlockchange', () => {
  resetCameraMouse();
  cameraLockButton.textContent = cameraHasPointer() ? 'Esc — вернуть курсор' : 'Управлять камерой';
  cameraLockButton.removeAttribute('title');
});
document.addEventListener('pointerlockerror', showCameraLockError);

c.addEventListener('mousemove', event => {
  if (event.sourceCapabilities?.firesTouchEvents) return;
  const locked = cameraHasPointer();
  const wasOverBoard = mouseOverBoard;
  mouseOverBoard = true;
  const { movementX = 0, movementY = 0 } = event;
  if (event.buttons !== 0) {
    if (locked && (movementX || movementY)) mousePress = null;
    return;
  }
  if ((!locked && !wasOverBoard) || !canControlCamera()) return;

  angle += movementX * .0062;
  if (movementY) {
    const tilt = cameraTilt ?? boardCamera(c.clientWidth, c.clientHeight, zoom).tilt;
    cameraTilt = Math.max(MIN_MOUSE_TILT, Math.min(MAX_MOUSE_TILT, tilt + movementY * .0025));
  }
});

c.onpointerleave = event => {
  if (event.pointerType === 'mouse') resetCameraMouse();
};

c.onpointerdown = event => {
  if (!canControlCamera()) return;
  if (event.pointerType === 'mouse') {
    if (event.button === 0) mousePress = pointerPosition(event);
    return;
  }
  if (cameraPointers.size >= 2) return;
  c.setPointerCapture(event.pointerId);
  const point = pointerPosition(event);
  cameraPointers.set(event.pointerId, point);
  if (cameraPointers.size === 2) {
    cameraGesture = { pinch: true, distance: Math.max(1, pinchDistance()), zoom };
  } else startCameraDrag(point);
};

c.onpointermove = event => {
  if (event.pointerType === 'mouse') {
    if (mousePress && Math.hypot(event.clientX - mousePress.x, event.clientY - mousePress.y) > 8) mousePress = null;
    return;
  }
  if (!cameraPointers.has(event.pointerId) || !cameraGesture || !canControlCamera()) return;
  const point = pointerPosition(event);
  cameraPointers.set(event.pointerId, point);
  const gesture = cameraGesture;
  if (gesture.pinch) {
    clampZoom(gesture.zoom * pinchDistance() / gesture.distance);
    return;
  }
  const dx = point.x - gesture.x, dy = point.y - gesture.y;
  if (!gesture.axis && Math.hypot(dx, dy) > 8) gesture.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
  if (gesture.axis === 'x') {
    angle = gesture.angle - dx * .0062;
  } else if (gesture.axis === 'y') {
    clampZoom(gesture.zoom * Math.exp(-dy * .006));
  }
};

function cameraTap() {
  if (!result.hidden) {
    result.hidden = true;
    button.disabled = busy;
    lastCameraTap = 0;
  } else {
    const now = performance.now();
    if (lastCameraTap && now - lastCameraTap < 350) {
      clampZoom(zoom > MIN_BOARD_ZOOM ? MIN_BOARD_ZOOM : MAX_BOARD_ZOOM);
      lastCameraTap = 0;
    } else lastCameraTap = now;
  }
}

function endCameraPointer(event, allowTap) {
  if (!cameraPointers.has(event.pointerId)) return;
  const tapped = allowTap && cameraGesture && !cameraGesture.axis && !cameraGesture.pinch && cameraPointers.size === 1;
  cameraPointers.delete(event.pointerId);
  if (tapped) cameraTap();
  cameraGesture = null;
  if (cameraPointers.size === 1) startCameraDrag(cameraPointers.values().next().value, 'y');
}

c.onpointerup = event => {
  if (event.pointerType === 'mouse') {
    if (event.button === 0) {
      if (mousePress && canControlCamera()) cameraTap();
      mousePress = null;
    }
    return;
  }
  endCameraPointer(event, true);
};
c.onpointercancel = event => {
  if (event.pointerType === 'mouse') resetCameraMouse();
  else endCameraPointer(event, false);
};
c.onwheel = event => {
  if (!canControlCamera()) return;
  event.preventDefault();
  clampZoom(zoom * Math.exp(-event.deltaY * .002));
};

const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight']);
const heldCameraKeys = new Set();
let cameraMoveFrame = null;
let lastCameraFrame = 0;

function moveCamera(seconds) {
  const right = Number(heldCameraKeys.has('KeyD')) - Number(heldCameraKeys.has('KeyA'));
  const forward = Number(heldCameraKeys.has('KeyW')) - Number(heldCameraKeys.has('KeyS'));
  const up = Number(heldCameraKeys.has('Space')) - Number(heldCameraKeys.has('ShiftLeft') || heldCameraKeys.has('ShiftRight'));
  const movement = 1.2 / zoom * seconds;
  const distance = movement / (Math.hypot(right, forward) || 1);
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const dx = (right * cos + forward * sin) * distance;
  const dz = (-right * sin + forward * cos) * distance;
  cameraPosition.x = Math.max(-1.5, Math.min(1.5, cameraPosition.x + dx));
  cameraPosition.y = Math.max(-.75, Math.min(1.5, cameraPosition.y + up * movement));
  cameraPosition.z = Math.max(-1.5, Math.min(1.5, cameraPosition.z + dz));
}

function cameraKeyFrame(timestamp) {
  if (!canControlCamera()) heldCameraKeys.clear();
  if (!heldCameraKeys.size) {
    cameraMoveFrame = null;
    return;
  }
  moveCamera(Math.max(0, Math.min(.05, (timestamp - lastCameraFrame) / 1000)));
  lastCameraFrame = timestamp;
  cameraMoveFrame = requestAnimationFrame(cameraKeyFrame);
}

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && cameraHasPointer()) {
    releaseCameraPointer();
    return;
  }
  if (!movementKeys.has(event.code) || event.altKey || event.ctrlKey || event.metaKey ||
      event.target.closest?.('input, textarea, select, [contenteditable]') || !canControlCamera()) return;
  if (event.code === 'Space' && !mouseOverBoard && !cameraHasPointer() &&
      event.target.closest?.('button, a[href], [role="button"]')) return;
  event.preventDefault();
  const startingMovement = heldCameraKeys.size === 0;
  heldCameraKeys.add(event.code);
  if (startingMovement) {
    moveCamera(1 / 60);
    lastCameraFrame = performance.now();
  }
  if (cameraMoveFrame === null) cameraMoveFrame = requestAnimationFrame(cameraKeyFrame);
});
document.addEventListener('keyup', event => heldCameraKeys.delete(event.code));
window.addEventListener('blur', () => {
  heldCameraKeys.clear();
  releaseCameraPointer();
  resetCameraMouse();
});
{
const houseCards=["assets/image-007.jpg", "assets/image-008.jpg", "assets/image-009.jpg", "assets/image-010.jpg", "assets/image-011.jpg", "assets/image-012.jpg", "assets/image-013.jpg", "assets/image-014.jpg", "assets/image-015.jpg", "assets/image-016.jpg", "assets/image-017.jpg", "assets/image-018.jpg", "assets/image-019.jpg", "assets/image-020.jpg", "assets/image-021.jpg", "assets/image-022.jpg", "assets/image-023.jpg", "assets/image-024.jpg", "assets/image-025.jpg", "assets/image-026.jpg"];
const deckEl=document.getElementById('houseDeck'), rowEl=document.getElementById('houseRow'), inspectEl=document.getElementById('houseInspect');
const backArt='<img class="backImage" alt="" src="assets/image-027.jpg">';
for(let i=0;i<6;i++){let el=document.createElement('div');el.className='back';el.innerHTML=backArt;el.style.transform=`translateZ(${i*1.1}px) translateY(${-i*.7}px)`;deckEl.firstElementChild.append(el)}
function deckFrame(){let corners=[[-.815,.32],[-.815,.02],[-1.235,.02],[-1.235,.32]].map(([x,y])=>projectHouse(x,y,.025));let [p,q,r,t]=corners;let dx=q[0]-r[0],dy=q[1]-r[1],ex=t[0]-r[0],ey=t[1]-r[1],fx=p[0]-q[0]+r[0]-t[0],fy=p[1]-q[1]+r[1]-t[1],det=dx*ey-ex*dy;let g=(fx*ey-ex*fy)/det,h=(dx*fy-fx*dy)/det;let W=100,H=140;deckEl.style.width=W+'px';deckEl.style.height=H+'px';deckEl.style.left='0px';deckEl.style.top='0px';deckEl.style.transformOrigin='0 0';deckEl.style.transform=`matrix3d(${(q[0]*(1+g)-p[0])/W},${(q[1]*(1+g)-p[1])/W},0,${g/W},${(t[0]*(1+h)-p[0])/H},${(t[1]*(1+h)-p[1])/H},0,${h/H},0,0,1,0,${p[0]},${p[1]},0,1)`;requestAnimationFrame(deckFrame)}deckFrame();
let activeCard=null,handGesture=null;
function focusHouseCard(i){let cards=[...rowEl.children];if(activeCard===cards[i])return;activeCard=cards[i];cards.forEach((el,j)=>{let d=j-i,same=Math.floor(j/10)===Math.floor(i/10);el.style.transform=d===0?'translateY(-28px)':same?`translateX(${Math.sign(d)*Math.max(0,22-5*(Math.abs(d)-1))}px)` : '';el.style.zIndex=d===0?'100':String(j+1)})}
function clearHousePress(){for(let el of rowEl.children)el.style.transform='';activeCard=null;handGesture=null;layoutHand()}
function previewHouse(card){openUnified(card);}
function bindHouseCard(card,img){let start=null;card.addEventListener('pointerdown',e=>{if(houseBusy||switching||card.parentElement!==activeRow())return;e.preventDefault();e.stopPropagation();start={id:e.pointerId,x:e.clientX,y:e.clientY};card.setPointerCapture(e.pointerId)});card.addEventListener('pointerup',e=>{if(!start||start.id!==e.pointerId)return;let d=Math.hypot(e.clientX-start.x,e.clientY-start.y);start=null;if(d<15){if(window.selectedHand?.dataset.kind==='resident')settleResident(card);else previewHouse(card)}});card.addEventListener('pointercancel',()=>start=null);card.addEventListener('lostpointercapture',()=>start=null)}
function tableFrame(){for(let i=0;i<2;i++){let row=document.getElementById(i?"greenHouseRow":"houseRow"),sign=i?-1:1;let [p,q,r,t]=[[.94,.925],[-.94,.925],[-.94,1.585],[.94,1.585]].map(([x,y])=>projectHouse(x*sign,y*sign,.012));let dx=q[0]-r[0],dy=q[1]-r[1],ex=t[0]-r[0],ey=t[1]-r[1],fx=p[0]-q[0]+r[0]-t[0],fy=p[1]-q[1]+r[1]-t[1],det=dx*ey-ex*dy;if(Math.abs(det)>1e-6){let g=(fx*ey-ex*fy)/det,h=(dx*fy-fx*dy)/det,W=640,H=238;row.style.transform=`matrix3d(${(q[0]*(1+g)-p[0])/W},${(q[1]*(1+g)-p[1])/W},0,${g/W},${(t[0]*(1+h)-p[0])/H},${(t[1]*(1+h)-p[1])/H},0,${h/H},0,0,1,0,${p[0]},${p[1]},0,1)`}}requestAnimationFrame(tableFrame)}tableFrame();
let housePage=0,houseBusy=false;function layoutHand(){let cards=[...activeRow().children];cards.forEach((card,i)=>{let row=Math.floor(i/10),col=i%10,n=Math.min(10,cards.length-row*10),step=62,w=74;card.style.left=((640-w-(n-1)*step)/2+col*step)+'px';card.style.top=(18+row*116)+'px';card.style.zIndex=String(i+1)})}window.addEventListener('resize',layoutHand);async function dealHouses(){if(switching||houseBusy||housePage>=20)return;houseBusy=true;try{let newCards=[];for(let i=0;i<1;i++){let card=document.createElement('div');card.className='houseCard';card.style.visibility='hidden';let img=new Image();img.src=houseCards[housePage+i];img.alt='Дом';let back=document.createElement('div');back.className='back';back.innerHTML=backArt;card.append(img,back);card.dataset.kind=deckEl.id==='houseDeck'?'house':'resident';activeRow().append(card);bindHouseCard(card,img);newCards.push(card);}layoutHand();for(let i=0;i<newCards.length;i++){let card=newCards[i],r=card.getBoundingClientRect(),stack=deckEl.firstElementChild,top=stack.lastElementChild;let start=(top||deckEl).getBoundingClientRect();let dx=start.x+start.width/2-r.x-r.width/2,dy=start.y+start.height/2-r.y-r.height/2,scale=Math.max(.15,start.width/r.width);let layers=stack.children;let remaining=20-housePage-i-1;if(layers.length>Math.ceil(remaining/4))top.remove();if(!remaining)deckEl.hidden=true;let ghost=new Image();ghost.src=card.querySelector('img').src;Object.assign(ghost.style,{position:'fixed',left:'0',top:'0',width:'100px',height:'140px',transformOrigin:'0 0',zIndex:25,pointerEvents:'none'});document.body.append(ghost);let sign=activePlayer?-1:1,xx=parseFloat(card.style.left),yy=parseFloat(card.style.top),dest=[[xx,yy],[xx+74,yy],[xx+74,yy+104],[xx,yy+104]].map(([x,y])=>[(.94-1.88*x/640)*sign,(.925+.66*y/238)*sign]);let source=[[-.815,.32],[-.815,.02],[-1.235,.02],[-1.235,.32]];await anim(850,p=>{let e=p*p*(3-2*p),z=.025+.18*Math.sin(Math.PI*p);let [a,b,c,d]=source.map((v,i)=>projectHouse(v[0]+(dest[i][0]-v[0])*e,v[1]+(dest[i][1]-v[1])*e,z));let dx=b[0]-c[0],dy=b[1]-c[1],ex=d[0]-c[0],ey=d[1]-c[1],fx=a[0]-b[0]+c[0]-d[0],fy=a[1]-b[1]+c[1]-d[1],det=dx*ey-ex*dy;if(Math.abs(det)<1e-8)return;let g=(fx*ey-ex*fy)/det,h=(dx*fy-fx*dy)/det;ghost.style.transform=`matrix3d(${(b[0]*(1+g)-a[0])/100},${(b[1]*(1+g)-a[1])/100},0,${g/100},${(d[0]*(1+h)-a[0])/140},${(d[1]*(1+h)-a[1])/140},0,${h/140},0,0,1,0,${a[0]},${a[1]},0,1)`});ghost.remove();card.style.visibility='visible';card.dataset.ready="1";window.refreshHand();if(!inspect.hidden)openUnified(window.currentHouse||card);}housePage++;}finally{houseBusy=false}}
let deckTap=null;deckEl.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();deckTap={id:e.pointerId,x:e.clientX,y:e.clientY};deckEl.setPointerCapture(e.pointerId)});deckEl.addEventListener('pointerup',e=>{if(deckTap?.id===e.pointerId&&Math.hypot(e.clientX-deckTap.x,e.clientY-deckTap.y)<15)dealHouses();deckTap=null});deckEl.addEventListener('pointercancel',()=>deckTap=null);deckEl.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();dealHouses()}});

}
{
const houseCards=["assets/image-028.jpg", "assets/image-029.jpg", "assets/image-030.jpg", "assets/image-031.jpg", "assets/image-032.jpg", "assets/image-033.jpg", "assets/image-034.jpg", "assets/image-035.jpg", "assets/image-036.jpg", "assets/image-037.jpg", "assets/image-038.jpg", "assets/image-039.jpg", "assets/image-040.jpg", "assets/image-041.jpg", "assets/image-042.jpg", "assets/image-043.jpg", "assets/image-044.jpg", "assets/image-045.jpg", "assets/image-046.jpg", "assets/image-047.jpg", "assets/image-048.jpg", "assets/image-049.jpg", "assets/image-050.jpg", "assets/image-051.jpg", "assets/image-052.jpg", "assets/image-053.jpg", "assets/image-054.jpg", "assets/image-055.jpg", "assets/image-056.jpg", "assets/image-057.jpg", "assets/image-058.jpg", "assets/image-059.jpg", "assets/image-060.jpg", "assets/image-061.jpg", "assets/image-062.jpg", "assets/image-063.jpg", "assets/image-064.jpg", "assets/image-065.jpg", "assets/image-066.jpg", "assets/image-067.jpg", "assets/image-068.jpg", "assets/image-069.jpg", "assets/image-070.jpg", "assets/image-071.jpg", "assets/image-072.jpg", "assets/image-073.jpg", "assets/image-074.jpg", "assets/image-075.jpg", "assets/image-076.jpg", "assets/image-077.jpg", "assets/image-078.jpg", "assets/image-079.jpg", "assets/image-080.jpg", "assets/image-081.jpg", "assets/image-082.jpg", "assets/image-083.jpg", "assets/image-084.jpg", "assets/image-085.jpg", "assets/image-086.jpg", "assets/image-087.jpg", "assets/image-088.jpg", "assets/image-089.jpg", "assets/image-090.jpg", "assets/image-091.jpg", "assets/image-092.jpg", "assets/image-093.jpg", "assets/image-094.jpg", "assets/image-095.jpg", "assets/image-096.jpg", "assets/image-097.jpg", "assets/image-098.jpg", "assets/image-099.jpg", "assets/image-100.jpg", "assets/image-101.jpg", "assets/image-102.jpg", "assets/image-103.jpg", "assets/image-104.jpg", "assets/image-105.jpg", "assets/image-106.jpg", "assets/image-107.jpg"];
for(let i=houseCards.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[houseCards[i],houseCards[j]]=[houseCards[j],houseCards[i]];}
const deckEl=document.getElementById('peopleDeck'), rowEl=document.getElementById('peopleRow'), inspectEl=document.getElementById('houseInspect');
const backArt='<img class="backImage" alt="" src="assets/image-027.jpg">';
for(let i=0;i<6;i++){let el=document.createElement('div');el.className='back';el.innerHTML=backArt;el.style.transform=`translateZ(${i*1.1}px) translateY(${-i*.7}px)`;deckEl.firstElementChild.append(el)}
function deckFrame(){let corners=[[.815,-.32],[.815,-.02],[1.235,-.02],[1.235,-.32]].map(([x,y])=>projectHouse(x,y,.025));let [p,q,r,t]=corners;let dx=q[0]-r[0],dy=q[1]-r[1],ex=t[0]-r[0],ey=t[1]-r[1],fx=p[0]-q[0]+r[0]-t[0],fy=p[1]-q[1]+r[1]-t[1],det=dx*ey-ex*dy;let g=(fx*ey-ex*fy)/det,h=(dx*fy-fx*dy)/det;let W=100,H=140;deckEl.style.width=W+'px';deckEl.style.height=H+'px';deckEl.style.left='0px';deckEl.style.top='0px';deckEl.style.transformOrigin='0 0';deckEl.style.transform=`matrix3d(${(q[0]*(1+g)-p[0])/W},${(q[1]*(1+g)-p[1])/W},0,${g/W},${(t[0]*(1+h)-p[0])/H},${(t[1]*(1+h)-p[1])/H},0,${h/H},0,0,1,0,${p[0]},${p[1]},0,1)`;requestAnimationFrame(deckFrame)}deckFrame();
let activeCard=null,handGesture=null;
function focusHouseCard(i){let cards=[...rowEl.children];if(activeCard===cards[i])return;activeCard=cards[i];cards.forEach((el,j)=>{let d=j-i;el.style.transform=d===0?'translateY(-28px)':`translateX(${Math.sign(d)*Math.max(0,22-5*(Math.abs(d)-1))}px)`;el.style.zIndex=d===0?'100':''})}
function clearHousePress(){for(let el of rowEl.children){el.style.transform='';el.style.zIndex=''}activeCard=null;handGesture=null}
function bindHouseCard(card,img){card.addEventListener('pointerdown',e=>{if(houseBusy||handGesture)return;e.preventDefault();let cards=[...rowEl.children],i=cards.indexOf(card),step=cards.length>1?Math.abs(cards[1].offsetLeft-cards[0].offsetLeft):card.offsetWidth;handGesture={pid:e.pointerId,owner:card,x:e.clientX,y:e.clientY,i,step:Math.max(12,step)};card.setPointerCapture(e.pointerId);focusHouseCard(i)});card.addEventListener('pointermove',e=>{let g=handGesture;if(!g||g.owner!==card||g.pid!==e.pointerId)return;let i=Math.max(0,Math.min(rowEl.children.length-1,g.i+Math.round((e.clientX-g.x)/g.step)));if(g.y-e.clientY<45)focusHouseCard(i)});card.addEventListener('pointerup',e=>{let g=handGesture;if(!g||g.owner!==card||g.pid!==e.pointerId)return;let selected=activeCard,preview=g.y-e.clientY>=45;clearHousePress();if(!selected||!preview)return;openUnified(selected);let target=inspectEl.querySelector('#sideDetail > img');target.animate([{transform:'scale(.65)',opacity:.3},{transform:'scale(1)',opacity:1}],{duration:300,easing:'ease-out'})});for(let name of ['pointercancel','lostpointercapture'])card.addEventListener(name,e=>{if(handGesture?.owner===card&&handGesture.pid===e.pointerId)clearHousePress()})}
let housePage=0,houseBusy=false;function layoutHand(){let n=rowEl.children.length;if(!n)return;let avail=rowEl.clientWidth,w=Math.min(120,avail/5-4,innerHeight*.19/1.4);let step=n>1?Math.min(w+4,(avail-w)/(n-1)):w;rowEl.style.setProperty('--cardW',w+'px');rowEl.style.setProperty('--overlap',(step-w)+'px')}window.addEventListener('resize',layoutHand);async function dealHouses(){if(switching||houseBusy||housePage>=80||window.handFull())return;houseBusy=true;try{let newCards=[];for(let i=0;i<1;i++){let card=document.createElement('div');card.className='houseCard';card.style.visibility='hidden';let img=new Image();img.src=houseCards[housePage+i];img.alt='Карточка персонажа';let back=document.createElement('div');back.className='back';back.innerHTML=backArt;card.append(img,back);card.dataset.kind=deckEl.id==='houseDeck'?'house':'resident';window.addHand(card);newCards.push(card);}layoutHand();for(let i=0;i<newCards.length;i++){let card=newCards[i],r=card.getBoundingClientRect(),stack=deckEl.firstElementChild,top=stack.lastElementChild;let start=(top||deckEl).getBoundingClientRect();let dx=start.x+start.width/2-r.x-r.width/2,dy=start.y+start.height/2-r.y-r.height/2,scale=Math.max(.15,start.width/r.width);let layers=stack.children;let remaining=80-housePage-i-1;if(layers.length>Math.ceil(remaining/14))top.remove();if(!remaining)deckEl.hidden=true;card.style.visibility='visible';let animation=card.animate([{transform:`translate3d(${dx}px,${dy}px,0) rotateZ(${-angle*180/Math.PI}deg) rotateY(180deg) rotateX(38deg) scale(${scale})`},{transform:`translate3d(${dx*.5}px,${dy*.5-24}px,20px) rotateY(90deg) rotateX(19deg) scale(${(scale+1)/2})`,offset:.5},{transform:'translate3d(0,0,0) rotateY(0deg) rotateX(0deg) scale(1)'}],{duration:850,easing:'cubic-bezier(.42,0,.58,1)',fill:'both'});await animation.finished;animation.cancel();card.dataset.ready="1";window.refreshHand();}housePage++;}finally{houseBusy=false}}
let deckTap=null;deckEl.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();deckTap={id:e.pointerId,x:e.clientX,y:e.clientY};deckEl.setPointerCapture(e.pointerId)});deckEl.addEventListener('pointerup',e=>{if(deckTap?.id===e.pointerId&&Math.hypot(e.clientX-deckTap.x,e.clientY-deckTap.y)<15)dealHouses();deckTap=null});deckEl.addEventListener('pointercancel',()=>deckTap=null);deckEl.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();dealHouses()}});

}
function settleResident(house){if(switching||house.parentElement!==activeRow())return;let p=window.selectedHand; if(p?.dataset.kind!=='resident')return;if(!p||p.dataset.moving)return;house.residents??=[];if(house.residents.length>=4){house.animate([{filter:'brightness(1)'},{filter:'brightness(.65)'},{filter:'brightness(1)'}],{duration:350});return}p.dataset.moving='1';let src=p.querySelector('img').src;let strip=house.querySelector('.miniResidents');if(!strip){strip=document.createElement('div');strip.className='miniResidents';house.append(strip)}let mini=new Image();mini.src=src;mini.style.visibility='hidden';strip.append(mini);let a=p.getBoundingClientRect(),b=mini.getBoundingClientRect();p.animate([{transform:'none'},{transform:`translate(${b.x+b.width/2-a.x-a.width/2}px,${b.y+b.height/2-a.y-a.height/2}px) scale(${b.width/a.width})`}],{duration:450,easing:'ease-in-out',fill:'forwards'}).finished.then(()=>{house.residents.push(src);mini.style.visibility='visible';p.remove();window.selectedHand=null;window.refreshHand();if(!inspect.hidden)showDetail(house)})}
const inspect = document.getElementById('houseInspect');
const allGrid = document.getElementById('unifiedGrid');
const houseDetail = document.getElementById('sideDetail');
const detailImage = houseDetail.querySelector('img');
const residents = document.getElementById('inspectResidents');
const nav = document.getElementById('houseNav');
const close = document.getElementById('closeCards');
const tabs = [...inspect.querySelectorAll('[data-cards-tab]')];
const [prev, next] = nav.querySelectorAll('button');
const HOUSE_THUMBNAILS = 4;

function activeRow() {
  return document.getElementById(activePlayer ? 'greenHouseRow' : 'houseRow');
}
const owned = () => [...activeRow().children].filter(card => card.style.visibility !== 'hidden');

function setCardsView(view) {
  for (const tab of tabs) {
    const selected = tab.dataset.cardsTab === view;
    tab.setAttribute('aria-pressed', String(selected));
    document.getElementById(tab.dataset.cardsTab).hidden = !selected;
  }
}

function setCardsOpen(open) {
  const wasHidden = inspect.hidden;
  if (open) releaseCameraPointer();
  inspect.hidden = !open;
  cardsButton.setAttribute('aria-expanded', String(open));
  if (open && wasHidden) inspect.querySelector('[data-cards-tab][aria-pressed="true"]').focus();
}

function closeCards() {
  setCardsOpen(false);
  window.currentHouse = null;
  cardsButton.focus();
}

function showDetail(card) {
  const houses = owned();
  const house = houses.includes(card) ? card : houses[0] ?? null;
  window.currentHouse = house;
  houseDetail.hidden = !house;
  document.getElementById('noHouses').hidden = !!house;
  if (house) detailImage.src = house.querySelector('img').src;
  residents.replaceChildren(...Array.from({ length: house ? 4 : 0 }, (_, index) => {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = 'residentSlot';
    const src = house.residents?.[index];
    slot.setAttribute('aria-label', src ? `Жилец ${index + 1}` : `Заселить жильца на место ${index + 1}`);
    if (src) {
      const image = new Image();
      image.alt = '';
      image.src = src;
      slot.append(image);
      slot.onclick = () => {
        residents.querySelector('.picked')?.classList.remove('picked');
        slot.classList.add('picked');
      };
    } else {
      slot.onclick = () => {
        if (window.selectedHand?.dataset.kind === 'resident') settleResident(house);
      };
    }
    return slot;
  }));
  renderHouseThumbnails(houses, house);
  window.updateHouseNav();
  window.refreshHand?.();
  setCardsOpen(true);
}

window.updateHouseNav = () => {
  const houses = owned();
  const index = houses.indexOf(window.currentHouse);
  nav.querySelector('span').textContent = (index + 1) + '/' + houses.length;
  prev.disabled = index <= 0;
  next.disabled = index < 0 || index >= houses.length - 1;
};

function step(direction) {
  const houses = owned();
  const index = houses.indexOf(window.currentHouse);
  if (houses[index + direction]) showDetail(houses[index + direction]);
}
prev.onclick = () => step(-1);
next.onclick = () => step(1);

function renderHouseThumbnails(houses, selected) {
  const wasFocused = allGrid.contains(document.activeElement);
  const selectedIndex = houses.indexOf(selected);
  const start = Math.max(0, Math.floor(selectedIndex / HOUSE_THUMBNAILS) * HOUSE_THUMBNAILS);
  allGrid.hidden = houses.length === 0;
  allGrid.replaceChildren(...houses.slice(start, start + HOUSE_THUMBNAILS).map((house, index) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'unifiedCard';
    item.classList.toggle('chosen', house === selected);
    item.setAttribute('aria-label', `Дом ${start + index + 1}`);
    item.setAttribute('aria-pressed', String(house === selected));
    const image = new Image();
    image.alt = '';
    image.src = house.querySelector('img').src;
    item.append(image);
    item.onclick = () => showDetail(house);
    return item;
  }));
  if (wasFocused) allGrid.children[selectedIndex - start]?.focus();
}

function openUnified(card) {
  if (inspect.hidden || card) setCardsView('housesView');
  showDetail(card ?? window.currentHouse);
}

cardsButton.onclick = () => {
  if (busy || switching) return;
  if (inspect.hidden) openUnified();
  else closeCards();
};
close.onclick = closeCards;
for (const tab of tabs) tab.onclick = () => setCardsView(tab.dataset.cardsTab);
inspect.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    closeCards();
  } else if (event.key === 'Tab') {
    const buttons = [...inspect.querySelectorAll('button:not(:disabled)')].filter(item => item.getClientRects().length);
    const first = buttons[0], last = buttons.at(-1);
    if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }
});

startBoardScene(c, { H, pipMap }, () => ({
  angle, zoom, cameraPosition, cameraTilt, activePlayer, die,
  pawns: [...playerColors, [.95, .72, .035], [.035, .55, .88]].map((color, player) => {
    const [x, y] = pawnPosition(player);
    return { x, y, height: player === activePlayer ? lift : 0, color };
  }),
}));
