"use strict";

function createWebGLRenderer(canvas, gl, { H, pipMap }, images) {
  const vs = `
    attribute vec3 p, n;
    attribute vec2 uv;
    uniform mat4 m;
    uniform vec2 viewport;
    uniform vec3 cameraTranslation;
    uniform float zoom, tilt, perspective, offsetY;
    varying vec3 N, P;
    varying vec2 U;
    void main() {
      vec3 q = (m * vec4(p, 1.)).xyz;
      N = mat3(m) * n;
      P = q;
      U = uv;
      q -= cameraTranslation;
      float c = cos(tilt);
      float s = sin(tilt);
      vec3 v = vec3(q.x, q.y * c + q.z * s, -q.y * s + q.z * c);
      float w = 1. - v.z * perspective / 5.;
      gl_Position = vec4(v.x * viewport.x * zoom, v.y * viewport.y * zoom + offsetY * w, -v.z * .15, w);
    }
  `;
  const fs=`precision mediump float;varying vec3 N,P;varying vec2 U;uniform vec3 color;uniform int mode;uniform sampler2D tex;void main(){if(mode==1){gl_FragColor=texture2D(tex,U);return;}if(mode==2){float a=max(0.,1.-length(U-.5)*2.);gl_FragColor=vec4(0.,0.,0.,a*.24);return;}vec3 nn=normalize(N);float d=max(0.,dot(nn,normalize(vec3(-.5,.4,1.))));float spec=pow(max(0.,dot(nn,normalize(vec3(-.25,-.2,1.)))),(mode==3?8.:28.));gl_FragColor=vec4(color*(.48+.52*d)+spec*(mode==3?.035:.24),1.);}`;
  function shader(t,s){let x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(x));return x}let prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vs));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fs));gl.linkProgram(prog);gl.useProgram(prog);const loc=k=>gl.getUniformLocation(prog,k);const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];function mul(a,b){return Array.from({length:16},(_,i)=>{let r=i%4,j=i>>2;return [0,1,2,3].reduce((s,k)=>s+a[k*4+r]*b[j*4+k],0)})}function tr(x,y,z){let m=I();m[12]=x;m[13]=y;m[14]=z;return m}function rot(k,t){let m=I(),a=(k+1)%3,b=(k+2)%3;m[a*4+a]=m[b*4+b]=Math.cos(t);m[a*4+b]=Math.sin(t);m[b*4+a]=-Math.sin(t);return m}function mesh(a){let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);return {b,count:a.length/8}}function draw(o,m,col,mode=0){gl.bindBuffer(gl.ARRAY_BUFFER,o.b);for(let [k,n,off] of [['p',3,0],['n',3,12],['uv',2,24]]){let l=gl.getAttribLocation(prog,k);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,32,off)}gl.uniformMatrix4fv(loc('m'),false,m);gl.uniform3fv(loc('color'),col);gl.uniform1i(loc('mode'),mode);gl.drawArrays(gl.TRIANGLES,0,o.count)}
  function surface(fn,N,M){let a=[];for(let i=0;i<N;i++)for(let j=0;j<M;j++)for(let [x,y] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]])a.push(...fn((i+x)/N,(j+y)/M));return mesh(a)}
  const plane=(r,z)=>surface((u,v)=>[(u*2-1)*r,(1-v*2)*r,z,0,0,1,u,v],1,1);let board=plane(1,0),shadow=plane(.044 * PAWN_SIZE,.002);let sides=[];for(let k=0;k<4;k++){let a=k*Math.PI/2;let f=surface((u,v)=>[(u*2-1),1,-v*.025,0,1,0,u,v],1,1);sides.push([f,rot(2,a)])}
  // Smooth surface of revolution, cubic interpolation of the profile.
  const pawn = surface(pawnMeshPoint, 64, 80);
  // Rounded box: six tessellated surfaces sharing the same rounded edges.
  const R=.0096;let diceParts=[];const normals=[[0,0,1],[0,0,-1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]],nums=[1,6,3,4,2,5];for(let k=0;k<6;k++){let n=normals[k],axis=n.findIndex(x=>x),a=(axis+1)%3,b=(axis+2)%3;let face=surface((u,v)=>{let q=[0,0,0];q[axis]=n[axis]*H;q[a]=(u*2-1)*H;q[b]=(v*2-1)*H;let inner=q.map(x=>Math.max(-H+R,Math.min(H-R,x))),d=q.map((x,i)=>x-inner[i]),l=Math.hypot(...d),nn=d.map(x=>x/l);return [...inner.map((x,i)=>x+R*nn[i]),...nn,u,v]},24,24);diceParts.push([face,[.98,.97,.94]]);for(let p of pipMap[nums[k]]){let pip=surface((u,v)=>{let q=[0,0,0],t=u*2*Math.PI;q[axis]=n[axis]*(H+.0005);q[a]=(p%3-1)*.0248+Math.cos(t)*v*.0072;q[b]=(Math.floor(p/3)-1)*.0248+Math.sin(t)*v*.0072;return [...q,...n,u,v]},32,1);diceParts.push([pip,[.045,.045,.045]])}}

  const tex = gl.createTexture();
  const textureCanvas = document.createElement('canvas');
  function uploadBoard(image) {
    const limit = Math.min(2048, gl.getParameter(gl.MAX_TEXTURE_SIZE), image.naturalWidth);
    textureCanvas.width = textureCanvas.height = 2 ** Math.floor(Math.log2(limit));
    textureCanvas.getContext('2d').drawImage(image, 0, 0, textureCanvas.width, textureCanvas.height);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textureCanvas);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const filter = gl.getExtension('EXT_texture_filter_anisotropic');
    if (filter) {
      const limit = gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
      gl.texParameterf(gl.TEXTURE_2D, filter.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(16, limit));
    }
  }
  uploadBoard(images.get(BOARD_IMAGE));

  const coinTextures = COIN_IMAGES.map(src => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images.get(src));
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return texture;
  });
  const cr = COIN_RADIUS, ch = COIN_HEIGHT;
  const coinFace=surface((u,v)=>{let a=u*2*Math.PI,x=v*Math.cos(a),y=v*Math.sin(a);return [cr*x,cr*y,ch,0,0,1,.5+x*.5,.5-y*.5]},96,1);
  const coinEdge=surface((u,v)=>{let a=u*2*Math.PI,r=cr*(1-.018*(1-Math.cos(a*80)));let b=a+Math.sin(a*80)*.38;return [r*Math.cos(a),r*Math.sin(a),v*ch,Math.cos(b),Math.sin(b),0,u,v]},320,1);
  const coinPile = COIN_PILE.map(({ x, y, z, angle, type }) => ({
    matrix: mul(tr(x, y, z), rot(2, angle)), type,
  }));
  function drawCoins(matrix) {
    for (const coin of coinPile) {
      const position = mul(matrix, coin.matrix);
      draw(coinEdge, position, [.83, .57, .13]);
      gl.bindTexture(gl.TEXTURE_2D, coinTextures[coin.type]);
      draw(coinFace, position, [1, 1, 1], 1);
    }
  }


  // Room surfaces, generated locally as continuous textures.
  function roomTexture(w,h,paint){let cv=document.createElement('canvas');cv.width=w;cv.height=h;let ctx=cv.getContext('2d');paint(ctx,w,h);let t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t;}
  let roomSeed=920;function roomRand(){roomSeed=(Math.imul(roomSeed,1664525)+1013904223)>>>0;return roomSeed/4294967296;}
  const floorTex=roomTexture(2048,2048,(g,w,h)=>{g.fillStyle='#c5aa85';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=74){for(let x=-((y/74%3)*210);x<w;x+=630){let a=roomRand()*18;g.fillStyle=`rgb(${194+a},${166+a},${129+a})`;g.fillRect(x,y,629,73);g.strokeStyle='rgba(100,70,42,.16)';g.strokeRect(x,y,630,74);for(let j=0;j<35;j++){let yy=y+roomRand()*73;g.strokeStyle='rgba(110,75,40,.055)';g.beginPath();g.moveTo(x,yy);g.bezierCurveTo(x+200,yy+3,x+400,yy-3,x+630,yy);g.stroke();}}}});
  const rugTex = roomTexture(1024, 1024, (ctx, size) => paintBoardRug(ctx, size, 180000));
  const roomFloor=plane(6,-.085),rug=surface((u,v)=>[(u*2-1)*2.12,(1-v*2)*2.48,-.027,0,0,1,u,v],1,1);
  function drawRoom(m){gl.bindTexture(gl.TEXTURE_2D,floorTex);draw(roomFloor,m,[1,1,1],1);gl.bindTexture(gl.TEXTURE_2D,rugTex);draw(rug,m,[1,1,1],1);}

  let previousFrame;
  return function drawScene(frame) {
    const { angle, zoom, cameraPosition = CAMERA_ORIGIN, cameraTilt, pawns, activePlayer, die } = frame;
    const { width, height } = canvas;
    const state = [width, height, angle, zoom, cameraTilt, activePlayer, cameraPosition.x, cameraPosition.y, cameraPosition.z,
      ...pawns.flatMap(pawn => [pawn.x, pawn.y, pawn.height]),
      die?.x, die?.y, die?.z, die?.a, die?.b, die?.r].join(',');
    if (state === previousFrame) return;
    previousFrame = state;
    gl.viewport(0, 0, width, height);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    const { span, offsetY, tilt, perspective } = boardCamera(width, height, zoom, cameraTilt);
    gl.uniform2f(loc('viewport'), span / width, span / height);
    gl.uniform1f(loc('zoom'), zoom);
    gl.uniform1f(loc('tilt'), tilt);
    gl.uniform1f(loc('perspective'), perspective);
    gl.uniform1f(loc('offsetY'), -2 * offsetY / height);
    gl.uniform3fv(loc('cameraTranslation'), boardCameraTranslation(angle, cameraPosition));
    const matrix = rot(2, angle);
    drawRoom(matrix);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [side, rotation] of sides) draw(side, mul(matrix, rotation), [.48, .42, .31]);
    draw(board, matrix, [1, 1, 1], 1);
    drawCoins(matrix);

    const { x, y } = pawns[activePlayer];
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    draw(shadow, mul(matrix, tr(x, y, 0)), [0, 0, 0], 2);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    for (const { x, y, height, color } of pawns) {
      draw(pawn, mul(matrix, tr(x, y, height + .003)), color, 3);
    }
    if (die) {
      const spin = mul(rot(2, die.r), mul(rot(1, die.b), rot(0, die.a)));
      const transform = mul(matrix, mul(tr(die.x, die.y, die.z), spin));
      for (const [part, color] of diceParts) draw(part, transform, color);
    }
  };
}
