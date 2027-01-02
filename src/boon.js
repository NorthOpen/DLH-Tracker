const boonColors = {
  weapon:   ['#ffb355','#ff7444','#ffe8ac'],
  spirit:   ['#b891ff','#826bff','#f1baff'],
  vitality: ['#acde75','#36dfae','#e1f9a4']
};

// 蒙版和微粒沿同一条曲线向上散开。提前生成纹理，使用时只移动蒙版。
const boonWave = u => .25 - .13*Math.sin(Math.PI*u) + .056*Math.sin(9*u) + .018*Math.cos(23*u);
let boonMask;
function prepareBoonMask() {
  if (boonMask) return;
  const mask = document.createElement('canvas');
  mask.width = 320;
  mask.height = Math.round(mask.width*1.4*2.6);
  const m = mask.getContext('2d');
  const pixels = m.createImageData(mask.width,mask.height);
  for (let x=0;x<mask.width;x++) {
    const boundary = 1+boonWave(x/mask.width);
    for (let y=0;y<mask.height;y++) {
      const d = boundary-y*2.6/mask.height;
      pixels.data[4*(y*mask.width+x)+3] = 255*(.5+d*4.8+(Math.random()-.5)*.75);
    }
  }
  m.putImageData(pixels,0,0);
  boonMask = new Image();
  boonMask.src = mask.toDataURL();
}

function boonFace(card,print) {
  const face = document.createElement('div');
  face.className = 'card-action boon-face';
  const canvas = document.createElement('canvas');
  const library = window.__DL__;
  const fallback = new Image();
  fallback.src = library.cardBack(card);
  face.append(fallback);
  const ready = print ? print.ready.then(() => {
    canvas.width = 750;
    canvas.height = 1050;
    canvas.getContext('2d').drawImage(print.canvas,0,0,750,1050);
  }) : library.preview(canvas,card,{black:true});
  ready.then(() => face.replaceChildren(canvas)).catch(() => {});
  return face;
}

function castBoon(desk,back,rect,{theme,title},by,begins,onReveal,onFinish) {
  const [color,shade,tint] = boonColors[theme];
  const W = innerWidth, H = innerHeight, short = Math.min(W,H);
  const layer = document.createElement('div');
  layer.className = 'boon-cast';
  layer.inert = true;
  if (!rect) {
    const width = Math.min(W*.60,H*.36,380), height = width*1.4;
    rect = {left:(W-width)/2,top:H*.49-height/2,width,height};
    const credit = document.createElement('div');
    credit.className = 'boon-credit';
    credit.style.top = rect.top+height+'px';
    const actor = document.createElement('span'), name = document.createElement('b');
    actor.textContent = by;
    name.textContent = title;
    credit.append(actor,document.createElement('i'),name);
    layer.append(credit);
  }
  const {left,top,width:w,height:h} = rect;
  layer.style.setProperty('--boon',window.__DL__.THEMES[theme].accent);
  Object.assign(back.style,{left:left+'px',top:top+'px',width:w+'px',height:h+'px'});
  const surface = document.createElement('canvas');
  const scale = Math.min(devicePixelRatio,1.5,1920/W);
  surface.width = Math.round(W*scale);
  surface.height = Math.round(H*scale);
  const ctx = surface.getContext('2d');
  ctx.scale(surface.width/W,surface.height/H);
  const haze = document.createElement('canvas');
  haze.width = Math.ceil(W/3);
  haze.height = Math.ceil(H/3);
  const light = haze.getContext('2d');
  light.scale(haze.width/W,haze.height/H);
  layer.append(back,surface,haze);
  desk.append(layer);

  const rand = Math.random;
  const unit = v => Math.min(1,Math.max(0,v));
  const ease = v => v*v*(3-2*v);
  const tau = 2*Math.PI;

  prepareBoonMask();
  back.style.maskImage = 'url('+boonMask.src+')';
  const motes = Array.from({length:Math.round(Math.min(780,1.8*w))},(_,i) => {
    const u = rand(), v = rand(), x = left+u*w, y = top+v*h;
    const drift = rand()<.42;
    const side = u+.33*(rand()-.5)<.5 ? -1 : 1;
    const lane = i%3;
    const target = (.18+lane*.31+.14*(rand()-.5))*H;
    const endX = drift ? x+side*rand()*w*.66 : side<0 ? -10 : W+10;
    return {
      x,y,dx:endX-x,dy:drift ? -h*(.28+.59*rand()) : target-y,
      bend:short*(.06+rand()*.16)*(lane===2 && !drift ? -.7 : 1),
      curl:side*(.06+rand()*.13)*w,
      start:40+(1-v+boonWave(u)+.13*(rand()-.5))*610,
      life:drift ? 680+rand()*650 : 1040+rand()*690,
      r:.38+rand()**3*1.25, phase:rand()*tau, drift, bright:i%7===0
    };
  });

  function bloom(hue) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 128;
    const brush = sprite.getContext('2d');
    const g = brush.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,hue);
    g.addColorStop(.25,hue+'ae');
    g.addColorStop(.6,hue+'36');
    g.addColorStop(1,hue+'00');
    brush.fillStyle = g;
    brush.fillRect(0,0,128,128);
    return sprite;
  }
  const glows = [color,shade,tint].map(bloom);
  function scatter(ms) {
    ctx.lineCap = 'round';
    for (const p of motes) {
      const t = (ms-p.start)/p.life;
      if (t<=0 || t>=1) continue;
      const arc = Math.sin(Math.PI*t), travel = ease(t);
      const x = p.x+p.dx*travel+p.curl*arc;
      const y = p.y+p.dy*travel-p.bend*arc+9*arc*Math.sin(p.phase+6*t);
      const alpha = ease(unit(t*6))*ease(unit((1-t)*3))*(.7+.2*Math.sin(p.phase+6*t));
      const r = p.r*(1-.46*t);
      if (p.bright || r>1) {
        ctx.globalAlpha = .23*alpha;
        ctx.drawImage(glows[0],x-r*6,y-r*6,12*r,12*r);
      }
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.bright ? '#fff8e7' : p.drift ? tint : color;
      ctx.beginPath();
      ctx.arc(x,y,r,0,tau);
      ctx.fill();
      if (!p.drift && p.bright) {
        const tail = .014*arc*6*t*(1-t);
        ctx.globalAlpha = alpha*.32;
        ctx.strokeStyle = color;
        ctx.lineWidth = r;
        ctx.beginPath();
        ctx.moveTo(x-tail*p.dx,y-tail*p.dy);
        ctx.lineTo(x,y);
        ctx.stroke();
      }
    }
  }

  // 沿视口四边排布宽窄不同的光晕。两股光从下沿向两侧分流，在顶部交汇。
  const perimeter = 2*(W+H);
  const count = Math.ceil(perimeter/(short*.047));
  function illuminate(ms) {
    const t = unit((ms-320)/2840);
    const fade = ease(unit(t*3.5))*ease(unit((1-t)*2.4));
    const travel = .585*ease(t)-.018;
    light.clearRect(0,0,W,H);
    light.globalCompositeOperation = 'lighter';
    for (let i=0;i<count;i++) {
      const at = i/count;
      const d = at*perimeter;
      let x,y,horizontal;
      if (d<W) { x=d; y=0; horizontal=true; }
      else if (d<W+H) { x=W; y=d-W; }
      else if (d<2*W+H) { x=2*W+H-d; y=H; horizontal=true; }
      else { x=0; y=perimeter-d; }
      const dist = Math.abs(at-.5-W/(2*perimeter));
      const phase = tau*(Math.min(dist,1-dist)-travel);
      const pulse = (.5+.5*Math.cos(phase))**5;
      const ripple = .5+.5*Math.sin(3*phase+.7*Math.sin(4*at*tau+3*t));
      const strength = (.12+.64*pulse+.24*ripple)*fade;
      const spread = short*(.046+.065*pulse+.037*ripple);
      const length = short*.21;
      const a = horizontal ? length : spread, b = horizontal ? spread : length;
      const mix = .5+.5*Math.cos(at*tau*2-7*t);
      light.globalAlpha = .185*strength*mix;
      light.drawImage(glows[0],x-a,y-b,2*a,2*b);
      light.globalAlpha = .19*strength*(1-mix);
      light.drawImage(glows[1],x-a,y-b,2*a,2*b);
      light.globalAlpha = .115*strength;
      const coreX = a*(horizontal ? .67 : .24), coreY = b*(horizontal ? .24 : .67);
      light.drawImage(glows[2],x-coreX,y-coreY,2*coreX,2*coreY);
    }
    light.strokeStyle = color;
    light.globalAlpha = fade*.46;
    light.lineWidth = 4;
    light.strokeRect(0,0,W,H);
  }
  let frameId, revealed = false;
  function stop() {
    cancelAnimationFrame(frameId);
    layer.remove();
    if (!revealed) onReveal();
    onFinish();
  }
  function tick(now) {
    const ms = Math.max(0,now-begins);
    if (ms>=3160 || desk.hidden || document.hidden || !layer.isConnected) return stop();
    if (back.isConnected) {
      const progress = unit((ms-40)/(610*1.6));
      back.style.maskPosition = 'center '+(progress*100)+'%';
      back.style.setProperty('--wash',.18*ease(unit(ms/360)));
      if (progress>=1) back.remove();
    }
    if (ms>=1040 && !revealed) { revealed = true; onReveal(); }
    if (ms<2640) {
      ctx.clearRect(0,0,W,H);
      ctx.globalCompositeOperation = 'lighter';
      scatter(ms);
    } else if (surface.isConnected) surface.remove();
    illuminate(ms);
    frameId = requestAnimationFrame(tick);
  }
  frameId = requestAnimationFrame(tick);
  return stop;
}
