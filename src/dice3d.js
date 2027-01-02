// 正多面体共用同一套面坐标，数字、镶边和高光都随面一起转动。
const Dice3D = (() => {
  const {sin,cos,PI,sqrt,random} = Math;
  const add = (a,b) => a.map((x,i)=>x+b[i]);
  const scale = (p,k) => p.map(x=>x*k);
  const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross = ([x,y,z],[u,v,w]) => [y*w-z*v,z*u-x*w,x*v-y*u];
  const unit = a => scale(a,1/sqrt(dot(a,a)));
  const sub = (a,b) => add(a,scale(b,-1));
  const mean = points => scale(points.reduce(add),1/points.length);
  const rotate = (p,axis,c,s) => add(add(scale(p,c),scale(cross(axis,p),s)),scale(axis,dot(axis,p)*(1-c)));
  const zAxis = [0,0,1];
  const light = unit([-.48,-.68,1]);
  const half = unit(add(light,zAxis));
  const skins = {
    hope:  {sides:12,base:[255,194,74],shine:'#ffe4a0',ink:'#472006',rim:'#fff6c3'},
    fear:  {sides:12,base:[183,32,54],shine:'#ff7562',ink:'#ffe7bd',rim:'#ffa886'},
    gm:    {sides:20,base:[32,126,126],shine:'#90f5df',ink:'#fff2bd',rim:'#ffdda2'},
    edge:  {sides:6,base:[232,213,174],shine:'#fff3cf',ink:'#3e281e',rim:'#fff0d1'}
  };
  const mark=new Image();
  mark.src=window.__DL_ASSETS__.dlh_mark;
  function emblem(skin) {
    if (skin.stamp) return skin.stamp;
    const stamp=document.createElement('canvas');
    stamp.width=stamp.height=160;
    const ctx=stamp.getContext('2d');
    ctx.drawImage(mark,0,0,160,160);
    ctx.globalCompositeOperation='source-in';
    ctx.fillStyle=skin.ink;
    ctx.fillRect(0,0,160,160);
    return skin.stamp=stamp;
  }
  function mesh(sides) {
    const vertices=[], normals=[], phi=(1+sqrt(5))/2;
    for (const a of [-1,1]) {
      for (let i=0;i<3;i++) {
        const v=[0,0,0];
        v[i]=a;
        if (sides===6) normals.push(v);
        for (const b of [-1,1]) {
          const w=[0,a,b*phi];
          vertices.push(unit([...w.slice(i),...w.slice(0,i)]));
        }
      }
    }
    if (sides===6) {
      vertices.length=0;
      for (const a of [-1,1]) for (const b of [-1,1]) for (const c of [-1,1]) vertices.push(unit([a,b,c]));
    } else {
      // 二十面体每个三角面的中心就是对偶十二面体的一个顶点。
      for (const a of vertices) for (const b of vertices) for (const c of vertices) {
        if (a===b || a===c || b===c || dot(a,b)<.44 || dot(a,c)<.44 || dot(b,c)<.44) continue;
        const n=unit(add(add(a,b),c));
        if (!normals.some(v=>dot(v,n)>.999)) normals.push(n);
      }
    }
    const points=sides===12?normals:vertices;
    const axes=sides===12?vertices:normals;
    let next=1;
    const faces=axes.map((n,i)=>{
      const opposite=axes.findIndex(v=>dot(v,n)<-.999);
      const value=i<opposite?next++:0;
      const max=Math.max(...points.map(v=>dot(v,n)));
      const group=points.filter(v=>dot(v,n)>max-.001);
      const center=mean(group), y=unit(sub(center,group[0])), x=cross(y,n);
      const angle=p=>Math.atan2(dot(p,y),dot(p,x));
      group.sort((a,b)=>angle(a)-angle(b));
      return {n,x,y,group,center,value,opposite};
    });
    for (const f of faces) if (!f.value) f.value=sides+1-faces[f.opposite].value;
    return faces;
  }
  const shapes = {};
  function model(kind,value) {
    const skin=skins[kind], sides=skin.sides;
    const faces=shapes[sides]??=mesh(sides);
    const up=faces.find(f=>f.value===value);
    const align=p=>{
      const q=[dot(p,up.x),dot(p,up.y),dot(p,up.n)];
      return sides===6?rotate(q,zAxis,Math.SQRT1_2,Math.SQRT1_2):q;
    };
    return {skin, faces:faces.map(f=>({
      n:align(f.n),x:align(f.x),y:align(f.y),center:align(f.center),group:f.group.map(align),value:f.value
    }))};
  }
  function outline(ctx,points,at,k) {
    ctx.beginPath();
    for (const p of points) ctx.lineTo(at[0]+(p[0]-at[0])*k,at[1]+(p[1]-at[1])*k);
    ctx.closePath();
  }
  function face(ctx,f,skin,transform,n) {
    const points=f.group.map(transform), at=transform(f.center);
    const x=transform(f.x), y=transform(f.y);
    const lit=Math.max(0,dot(n,light));
    const glint=Math.pow(Math.max(0,dot(n,half)),16);
    const shade=(.19+.74*lit+.16*n[2])*(.69+.42*n[2]**6);
    const color = (k,extra=0)=>'rgb('+skin.base.map(c=>Math.round(c*k+extra)).join(',')+')';
    const fill=ctx.createLinearGradient(at[0]-.35,at[1]-.48,at[0]+.34,at[1]+.58);
    fill.addColorStop(0,color(shade*1.14,glint*102+6));
    fill.addColorStop(.42,color(shade,glint*38));
    fill.addColorStop(.45,color(shade*.94,glint*34));
    fill.addColorStop(1,color(shade*.65,3));
    outline(ctx,points,at,1);
    ctx.lineJoin='round';
    ctx.lineWidth=.024;
    ctx.fillStyle=ctx.strokeStyle=color(shade*.48);
    ctx.stroke();
    ctx.fill();
    outline(ctx,points,at,.965);
    ctx.fillStyle=fill;
    ctx.fill();
    ctx.globalAlpha=.22+lit*.55;
    ctx.lineWidth=.016;
    ctx.strokeStyle=skin.rim;
    ctx.stroke();
    for (let i=0;i<points.length;i++) {
      const a=points[i],b=points[(i+1)%points.length];
      const mid=mean([a,b]);
      const highlight=Math.max(0,dot(unit(sub(mid,at)),light));
      ctx.beginPath();
      ctx.moveTo(...a.slice(0,2));
      ctx.lineTo(...b.slice(0,2));
      ctx.lineWidth=.019;
      ctx.globalAlpha=highlight*(.48+.5*lit);
      ctx.stroke();
    }
    ctx.globalAlpha=.19+glint*.5;
    outline(ctx,points,at,.84);
    ctx.lineWidth=.009;
    ctx.stroke();
    ctx.globalAlpha=1;
    if (n[2]<.055) return;
    ctx.save();
    ctx.transform(x[0],x[1],y[0],y[1],at[0],at[1]);
    if (skin.sides===6) ctx.rotate(-PI/4);
    ctx.globalAlpha=.16+.84*n[2]**2;
    if (skin.sides!==6 && f.value===skin.sides && mark.naturalWidth) {
      const r=skin.sides===20?.247:.351;
      ctx.drawImage(emblem(skin),-r,-r,r*2,r*2);
      ctx.restore();
      return;
    }
    const size=skin.sides===20?.386:skin.sides===6?.69:.54;
    const offset=skin.sides===20?.042:0;
    ctx.scale(.01,.01);
    ctx.font='700 '+size*100+'px Pulp,Georgia,serif';
    ctx.textAlign='center';
    const measure=ctx.measureText(String(f.value));
    const base=offset*100+(measure.actualBoundingBoxAscent-measure.actualBoundingBoxDescent)/2;
    ctx.fillStyle=skin.rim;
    ctx.globalAlpha=.31*n[2];
    ctx.fillText(f.value,0,base+1.4,size*108);
    ctx.fillStyle=skin.ink;
    ctx.globalAlpha=.14+.86*n[2]**2;
    ctx.fillText(f.value,0,base,size*108);
    if (f.value===6 || f.value===9) ctx.fillRect(-size*21,base+2,size*42,1.6);
    if (skin.sides===12) {
      ctx.beginPath();
      ctx.moveTo(0,-40);ctx.lineTo(3,-34);ctx.lineTo(0,-29);ctx.lineTo(-3,-34);
      ctx.fill();
    }
    ctx.restore();
  }
  function render(ctx,body,x,y,r,yaw,axis,angle,height=0) {
    const c=cos(angle),s=sin(angle),cz=cos(yaw),sz=sin(yaw);
    const transform=p=>{
      const q=rotate(rotate(p,zAxis,cz,sz),axis,c,s);
      return body.skin===skins.edge?rotate(q,[1,0,0],.975,.222):q;
    };
    const surface=body.faces.map(f=>({f,n:transform(f.n)})).filter(p=>p.n[2]>.001).sort((a,b)=>a.n[2]-b.n[2]);
    const contact=Math.max(...surface.flatMap(({f})=>f.group.map(p=>transform(p)[2])));
    const spread=1.42+height*.21;
    ctx.save();
    ctx.translate(x+r*(.12+height*.23),y+r*(.19+height*.27));
    ctx.scale(r*spread,r*spread*.87);
    const shadow=ctx.createRadialGradient(0,0,0,0,0,1);
    shadow.addColorStop(0,'#000');shadow.addColorStop(.43,'#000c');shadow.addColorStop(1,'#0000');
    ctx.globalAlpha=1/(1+height);
    ctx.fillStyle=shadow;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
    ctx.save();
    ctx.translate(x,y);
    const radius=r*(1+.085*height+.06*(contact-.8));
    ctx.scale(radius,radius);
    for (const {f,n} of surface) face(ctx,f,body.skin,transform,n);
    ctx.restore();
  }
  function size(canvas) {
    const ratio=canvas.clientWidth<300 ? 2 : Math.min(2,devicePixelRatio||1);
    const w=canvas.clientWidth,h=canvas.clientHeight;
    canvas.width=w*ratio;canvas.height=h*ratio;
    const ctx=canvas.getContext('2d');
    ctx.scale(ratio,ratio);
    return {ctx,w,h};
  }
  function pool(faces,edge) {
    return RollRules.pool({faces,edge}).map(d=>model(d.key,d.value));
  }
  function still(canvas,faces,edge,preview=false) {
    const {ctx,w,h}=size(canvas), bodies=pool(faces,edge);
    const r=Math.min(h*.435,w/(bodies.length*2.22));
    bodies.forEach((body,i)=>{
      const sign=i===0?-1:1;
      const x=w/2+(i-(bodies.length-1)/2)*r*(preview?1.71:2.19);
      render(ctx,body,x,h*(preview && i===1?.56:.49),r*(body.skin===skins.edge?.81:1),
        sign*(preview?.3:.085),unit([1,sign*.7,0]),preview?sign*.28:0);
    });
  }
  // 屏幕是承接骰子的平面。抛物线各段由反弹系数衰减，落地后按剩余路程滚动。
  function toss(canvas,batches) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return Promise.resolve();
    const {ctx,w,h}=size(canvas);
    const count=batches.length, group=batches[0].length;
    const cols=Math.max(1,Math.min(count,Math.round(sqrt(count*w/(h*group)))));
    const rows=Math.ceil(count/cols);
    const radius=Math.min(97,h/(rows*2.9+4.9),w/(cols*group*2.58+cols*.74+1.25));
    const direction=random()<.5?-1:1;
    const vertical=random()<.5?-1:1;
    const sideways=w>h*1.25;
    const run=direction*w*(sideways?.29+random()*.12:.18+random()*.15);
    const throwTime=1240+random()*140;
    const dice=batches.flatMap((batch,j)=>batch.map(({key,value},i)=>{
      const row=Math.floor(j/cols), rowSize=Math.min(cols,count-row*cols);
      const column=j%cols-(rowSize-1)/2;
      const lane=i-(group-1)/2;
      const x=w*.5+(column*(2.55*group+.74)+lane*2.55)*radius+(random()-.5)*radius*.38;
      const y=h*.49+((row-(rows-1)/2)*2.95+(random()-.5)*(count===1?1.64:.4))*radius;
      const r=radius*(key==='edge' && group>1?.81:1);
      const dx=run+(random()-.5)*radius*.55;
      const dy=vertical*h*(sideways?.32+random()*.23:.46+random()*.12);
      return {body:model(key,value),r,x,y,dx,dy,axis:unit([dy,-dx,0]),yaw:random()*.64-.32,
        spin:(random()-.5)*10,arc:(random()-.5)*r*1.6,delay:(direction===1?i:group-i-1)*58+j*40+random()*30,duration:throwTime+random()*140};
    }));
    function pose(d,t) {
      const {body,r,x,y,dx,dy,axis,yaw,spin,arc}=d;
      let height=4.6*(1-t*t/.09);
      for (const [from,to,peak] of [[.3,.52,1.1],[.52,.66,.38],[.66,.75,.115],[.75,.81,.035]]) {
        if (t>=from) {
          const u=(t-from)/(to-from);
          height=Math.max(0,4*peak*u*(1-u));
        }
      }
      const left=(1-t)**2*(1+.55*t);
      const bend=sin(left*PI)*arc;
      const px=x+dx*left+bend*axis[0], py=y+dy*left+bend*axis[1];
      const angle=-left*Math.hypot(dx,dy)/r*1.26-5*Math.max(0,1-t/.52)**2;
      const rock=t<.8?0:.12*sin(10*PI*t)*(1-t)*5;
      return {body,x:px,y:py,r,yaw:yaw+spin*left,axis,angle:angle+rock,height,t};
    }
    function draw({body,x,y,r,yaw,axis,angle,height,t}) {
      if (t>.3 && t<.6) {
        const k=(t-.3)/.3;
        ctx.save();
        ctx.translate(x,y);
        ctx.fillStyle=body.skin.shine;
        ctx.globalAlpha=(1-k)**2*.8;
        for(let i=0;i<17;i++) {
          ctx.rotate(2.4);
          ctx.fillRect(r*(.84+k*(1+i%4*.56)),0,r*.12,1.4);
        }
        ctx.restore();
      }
      render(ctx,body,x,y,r,yaw,axis,angle,height);
    }
    return new Promise((resolve,reject)=>{
      let start;
      function frame(now) {
        try {
          start??=now;
          ctx.clearRect(0,0,w,h);
          let done=true;
          const poses=[];
          for (const d of dice) {
            const t=(now-start-d.delay)/d.duration;
            if (t<1) done=false;
            if (t>=0) poses.push(pose(d,Math.min(1,t)));
          }
          // 投掷路径相交时沿两颗骰子的连心线分开，避免多组骰子穿插。
          for (let pass=0;pass<3;pass++) for (let i=1;i<poses.length;i++) for (let j=0;j<i;j++) {
            const a=poses[j],b=poses[i];
            const distance=a.r*(1+.085*a.height)+b.r*(1+.085*b.height);
            const dx=b.x-a.x, dy=b.y-a.y, gap=Math.hypot(dx,dy);
            if (gap>=distance || !gap) continue;
            const k=(distance-gap)/2/gap;
            a.x-=dx*k; a.y-=dy*k;
            b.x+=dx*k; b.y+=dy*k;
          }
          poses.forEach(draw);
          if (done) setTimeout(resolve,370);
          else requestAnimationFrame(frame);
        } catch(error) { reject(error); }
      }
      requestAnimationFrame(frame);
    });
  }
  return {toss,still};
})();
