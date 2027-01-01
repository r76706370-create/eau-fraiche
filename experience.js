import {Flacon, ease, step, rest} from "./flacon.js";

const $=s=>document.querySelector(s);
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h));
const mix=(a,b,t)=>a+(b-a)*t;
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a));
const stage=$("#stage"), main=$("#target"), nozzle=$("#pump");
const replay=$("#replay"), toggle=$("#explode"), expand=$("#expand"), mist=$("#mist");
const status=$("#status"), head=$("#masthead");
const sound=$("#sound"), sea=$("#sea"), spritz=$("#spritz");
const links=[...document.querySelectorAll("nav a")];
const focusMode=()=>document.body.classList.contains("focused");
let soundOn=false;

function audioState(on){
  soundOn=on;
  sound.setAttribute("aria-pressed",on);
  sound.setAttribute("aria-label",on?"Выключить звук":"Включить звук");
  $("#sound-title").textContent=on?"Звук вкл.":"Звук выкл.";
  if(on){
    sea.volume=.35;
    sea.play().catch(()=>audioState(false));
    spritz.load();
  }else{sea.pause();spritz.pause()}
}
sound.addEventListener("click",()=>audioState(!soundOn));

function menu(open){
  head.classList.toggle("show-menu",open);
  $("#menu").setAttribute("aria-expanded",open);
  $("#menu").setAttribute("aria-label",open?"Закрыть меню":"Открыть меню");
}
$("#menu").onclick=()=>menu(!head.classList.contains("show-menu"));
document.addEventListener("click",ev=>{if(!ev.target.closest("#menu"))menu(false)});
function updateNav(){
  head.classList.toggle("scrolled",window.scrollY>35);
  const position=window.innerHeight*.38;
  let active=0;
  if($("#aroma").getBoundingClientRect().top<=position)active=1;
  if($("#notes").getBoundingClientRect().top<=position||window.scrollY+innerHeight>=document.documentElement.scrollHeight-4)active=2;
  links.forEach((a,i)=>{
    if(i===active)a.setAttribute('aria-current','location');
    else a.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll",updateNav,{passive:true});
updateNav();
document.querySelectorAll(".note").forEach(note=>{
  const btn=note.querySelector("button");
  btn.onclick=()=>btn.setAttribute("aria-expanded",btn.getAttribute("aria-expanded")!=="true");
  note.querySelector(".photo").onclick=()=>btn.click();
});
if(!reduced.matches){
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)if(entry.isIntersecting){
      entry.target.classList.remove("waiting");
      observer.unobserve(entry.target);
    }
  },{rootMargin:"0px 0px 40px"});
  for(const node of document.querySelectorAll(".reveal")){
    node.classList.add("waiting");observer.observe(node);
  }
}

// Spray is simulated in the scene's units. It is emitted at the projected
// nozzle and travels in the outlet direction even during a drag.
class Vapour {
  constructor(canvas){
    this.ctx=canvas.getContext("2d");
    this.start=0;
    this.drops=Array.from({length:390},(_,id)=>({
      t:Math.random()*.19, life:.45+Math.random()*.67, speed:.54+Math.random()*.74,
      angle:(Math.random()-.5)*.8, size:id<54?.002+Math.random()*.004:.0008+Math.random()*.0024,
      grav:Math.random()*.6, haze:id>350
    }));
  }
  emit(time,pump){
    this.start=time;
    this.x=pump.origin[0];this.y=pump.origin[1];
    this.dir=pump.direction<0?-1:1;
    this.running=true;
    if(soundOn){
      spritz.currentTime=0;spritz.volume=.8;spritz.play().catch(()=>{});
    }
    status.textContent="Аромат распылён.";
  }
  update(time){
    const c=this.ctx,can=c.canvas;
    c.resetTransform();c.clearRect(0,0,can.width,can.height);
    if(!this.running)return;
    const t=time-this.start;
    const u=can.width/2.8;
    if(t>1.45){this.running=false;return}
    c.scale(u,u);
    c.translate(this.x+1.4,this.y+1.4);
    c.scale(this.dir,1);
    c.rotate(-.27);
    if(t<.52){
      const size=.02+.67*(1-Math.exp(-7*t));
      const gradient=c.createLinearGradient(0,0,size,0);
      gradient.addColorStop(0,"#ffffff");gradient.addColorStop(.33,"#fcffffbf");gradient.addColorStop(1,"#e0f9ff00");
      c.globalAlpha=.91*(1-step(t,.13,.52));c.fillStyle=gradient;
      c.beginPath();c.moveTo(0,0);c.lineTo(size,-.21*size);c.lineTo(size,.21*size);c.fill();
    }
    for(const p of this.drops){
      const age=t-p.t;
      if(age<0||age>p.life)continue;
      const travel=p.speed*(1-Math.exp(-age*3.1));
      const a=age/p.life;
      const x=travel*Math.cos(p.angle),y=travel*Math.sin(p.angle)+p.grav*age*age*.66;
      const size=p.size*(1+age*.26);
      const alpha=1-ease(a);
      if(p.haze){
        const r=.07+.14*a;
        const glow=c.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,'#fff');glow.addColorStop(1,'#e1fcff00');
        c.globalAlpha=alpha*.125;c.fillStyle=glow;
        c.fillRect(x-r,y-r,r*2,r*2);
      }else{
        c.globalAlpha=alpha;
        c.fillStyle="#fff";c.beginPath();c.arc(x,y,size,0,2*Math.PI);c.fill();
        if(size>.003){
          c.strokeStyle="#158bc5ad";c.lineWidth=.0016;c.beginPath();c.arc(x,y,size,0,Math.PI);c.stroke();
        }
      }
    }
    c.globalAlpha=1;
  }
}
const vapour=new Vapour(mist);
const bottle=new Flacon($("#model"),$("#reflection"));
const getTime=()=>performance.now()/1000;
const neutral={yaw:rest,tilt:.041,cap:0,pump:0,scale:1,dy:0,press:0,boxOpacity:0,boxScale:.94,boxAngle:0,boxY:0,flap:0};
let pose={...neutral},opening=0,mode="idle",requested=false,ready=false,visible=true;
let turning=null,spin=0,tiltSpeed=0,raf=0,last=0;
let originPose,transition,shotTime=-1,pressTime=-10;
let dimensions,unit=1,restStart=0;

function resize(){
  const m=stage.getBoundingClientRect().width;
  if(!m)return;
  unit=m;
  if(zooming){wake();return}
  bottle.g.resize(unit);
  const dpr=clamp(devicePixelRatio,1,1.8);
  mist.width=Math.round(2.8*m*dpr);
  mist.height=Math.round(2.5*m*dpr);
  wake();
}
function wake(){
  if(!raf&&visible&&ready&&!document.hidden)raf=requestAnimationFrame(loop);
}
function ui(open){
  requested=open;
  const title=open?"Собрать флакон":"Разобрать флакон";
  toggle.setAttribute("aria-pressed",open);
  toggle.querySelector("span").textContent=title;
  main.setAttribute("aria-label",title);
  stage.classList.remove("spray-ready");
}
function goal(open,from=pose,instant=false){
  ui(open);
  const t=getTime();
  const duration=instant||reduced.matches?0:open?1.27:1.04;
  transition={src:{...from},start:t,duration,open};
  if(open&&Math.abs(Math.cos(from.yaw))<.32){
    transition.yaw=from.yaw+shortest(rest-from.yaw);
  }
  spin=0;tiltSpeed=0;
  mode="move";restStart=t+duration;
  wake();
}
function setOpen(value){
  shotTime=-1;
  goal(value);
}
function spray(){
  if(!ready)return;
  const now=getTime();
  if(shotTime>=0||now-pressTime<.26)return;
  if(pose.cap<.96||pose.pump<.92||mode==="intro"||mode==="replay"){
    goal(true);
    shotTime=now+(reduced.matches?.02:1.16);
  }else shotTime=now;
  wake();
}
function play(fromStart=false){
  if(!ready)return;
  originPose={...pose};opening=getTime();
  mode=fromStart?"intro":"replay";
  status.textContent="Распаковка";
  shotTime=-1;vapour.running=false;
  vapour.update(opening);
  spin=0;tiltSpeed=0;turning=null;
  ui(false);
  wake();
}
function unpack(t){
  // The sleeve drops away while the bottle moves up in the same frame.
  const turn=step(t,.24,1.04);
  const lid=step(t,.79,1.4);
  const rise=step(t,1.06,2.52);
  const lift=step(t,2.48,3.38),release=step(t,3.2,3.9);
  const replace=step(t,4.48,5.08),seal=step(t,4.94,5.91);
  const cap=lift-seal,pump=release-replace;
  const yaw=-.86*turn+.69*step(t,1.25,2.61)+.31*step(t,2.45,3.98)-.303*step(t,4.28,6.12);
  const scale=(.936+.064*rise)*(1-.328*cap);
  const bounce=step(t,1.03,1.94)-step(t,1.94,2.65);
  return {...neutral,boxOpacity:1-step(t,1.69,2.47),boxScale:.97,boxY:1.75*rise,
    boxAngle:-.86*turn+.42*step(t,1.28,2.5),flap:lid,scale,cap,pump,
    dy:-.17*bounce+.381*cap*scale,tilt:.041+.114*turn-.095*rise-.019*seal,yaw};
}
function tween(a,b,t){
  const result={};
  for(const k of Object.keys(b))result[k]=mix(a[k],b[k],t);
  return result;
}
function setPose(time,dt){
  if(mode==="replay"){
    const p=step(time-opening,0,.68);
    const start=unpack(0);
    start.boxY=1.64*(1-p);
    start.boxOpacity=step(p,0,.58);
    const src={...originPose,yaw:shortest(originPose.yaw)};
    pose=tween(src,start,p);
    pose.boxOpacity=start.boxOpacity;
    pose.boxY=start.boxY;
    if(p===1){mode="intro";opening=time}
  }
  if(mode==="intro"){
    const t=time-opening;
    pose=unpack(t);
    if(t>6.12){
      mode="idle";restStart=time;
      status.textContent="Флакон собран. Его можно вращать и разбирать.";
    }
  }
  if(mode==="move"){
    const {src,start,open,duration,yaw}=transition;
    const t=duration?(time-start)/duration:1;
    const move=ease(t);
    const cap=mix(src.cap,open?1:0,open?step(t,0,.68):step(t,.25,1));
    const pump=mix(src.pump,open?1:0,open?step(t,.49,1):step(t,0,.49));
    const u=open?step(t,0,.75):step(t,.18,1);
    pose={...src,cap,pump,scale:mix(src.scale,open?.672:1,u),
      dy:mix(src.dy,open?.256:0,u),yaw:mix(src.yaw,yaw??src.yaw,move),
      tilt:mix(src.tilt,clamp(src.tilt,-.16,.19),move),
      boxOpacity:src.boxOpacity*(1-step(t,0,.48)),boxY:src.boxY+1.48*step(t,0,.63),flap:1};
    if(t>=1){
      mode="idle";
      if(!open || !vapour.running)status.textContent=open?"Флакон разобран. Нажмите на дозатор.":"Флакон собран.";
    }
  }
  if(mode==="idle"&&!turning){
    if(Math.abs(spin)>.001||Math.abs(tiltSpeed)>.001){
      pose.yaw+=spin*dt;
      pose.tilt=clamp(pose.tilt+tiltSpeed*dt,-.31,.32);
      spin*=Math.exp(-5.3*dt);tiltSpeed*=Math.exp(-6*dt);
    }else{spin=tiltSpeed=0}
  }
  if(shotTime>=0&&time>=shotTime&&dimensions){
    pressTime=time;shotTime=-1;
    vapour.emit(time,dimensions.pump);
  }
  pose.press=step(time-pressTime,0,.085)-step(time-pressTime,.115,.294);
}
function loop(ms){
  raf=0;
  if(!ready||!visible||document.hidden)return;
  const time=ms/1000;
  const delta=last?clamp(time-last,0,.05):0;
  last=time;
  setPose(time,delta);
  dimensions=bottle.render(pose,time);
  if(!stage.classList.contains("loaded"))stage.classList.add("loaded");
  const {width,pump,ground}=dimensions;
  const shadow=stage.querySelector(".shadow");
  const inMotion=mode!=="idle"||turning||spin||tiltSpeed;
  shadow.style.transform="translateY("+((ground-.745)*666.667)+"%) scaleX("+width+")";
  shadow.style.opacity=String(1-.8*clamp((-pose.dy)*7));
  const pad=pose.boxOpacity>.2?.6:Math.max(width*.5+.04,.285);
  main.style.inset=[(50+100*(pose.dy-(.779+.77*pose.cap)*pose.scale)),50-100*pad,50-100*(pose.dy+.78*pose.scale),50-100*pad].join("% ")+"%";
  nozzle.style.left=50+100*pump.hit[0]+"%";
  nozzle.style.top=50+100*pump.hit[1]+"%";
  nozzle.style.width=(.244*pose.scale*100)+"%";
  nozzle.style.height=(.31*pose.scale*100)+"%";
  nozzle.hidden=pose.boxOpacity>.25;
  stage.classList.toggle("spray-ready",!!(requested&&pose.pump>.91&&mode==="idle"&&!turning&&!vapour.running));
  if(vapour.running||time-pressTime<1.6)vapour.update(time);
  // No frame-rate limiter. Only render live motion or an active manipulation.
  if(inMotion||shotTime>=0||vapour.running||time-pressTime<1.6||time-restStart<.5)wake();
}

function begin(ev){
  if(!ready||ev.button!==0||turning)return;
  ev.preventDefault();
  const t=getTime();
  turning={id:ev.pointerId,el:ev.currentTarget,x:ev.clientX,y:ev.clientY,lastX:ev.clientX,lastY:ev.clientY,
    time:t,from:pose.yaw,tilt:pose.tilt,moved:false};
  ev.currentTarget.setPointerCapture(ev.pointerId);
  spin=tiltSpeed=0;
}
function drag(ev){
  const d=turning;
  if(!d||d.id!==ev.pointerId)return;
  const dx=ev.clientX-d.x,dy=ev.clientY-d.y;
  if(!d.moved&&Math.hypot(dx,dy)<4)return;
  if(!d.moved){
    d.moved=true;
    main.classList.add("grabbed");
    if(mode!=="idle"){
      const open=pose.cap>.48;
      if(pose.boxOpacity>.02||Math.abs(pose.cap-(open?1:0))>.01||Math.abs(pose.pump-(open?1:0))>.01){
        goal(open);
        transition.duration=.52;
      }else mode="idle";
    }
    d.from=pose.yaw;d.tilt=pose.tilt;
  }
  const time=getTime(),dt=Math.max(.006,time-d.time);
  const speed=3.45/unit;
  const yaw=d.from+dx*speed, tilt=clamp(d.tilt+dy/unit*1.25,-.31,.32);
  if(mode==="move"){
    transition.src.yaw=yaw;transition.src.tilt=tilt;
    delete transition.yaw;
  }
  pose.yaw=yaw;pose.tilt=tilt;
  spin=clamp(.65*spin+.35*(ev.clientX-d.lastX)*speed/dt,-7,7);
  tiltSpeed=clamp(.6*tiltSpeed+.4*(ev.clientY-d.lastY)*1.25/(unit*dt),-1,1);
  d.time=time;d.lastX=ev.clientX;d.lastY=ev.clientY;
  wake();
}
function end(ev){
  const d=turning;
  if(!d||d.id!==ev.pointerId)return;
  turning=null;
  main.classList.remove("grabbed");
  if(getTime()-d.time>.07||reduced.matches)spin=tiltSpeed=0;
  if(!d.moved&&ev.type==="pointerup"){
    if(d.el===nozzle)spray();else setOpen(!requested);
  }
  wake();
}
for(const el of [main,nozzle]){
  el.addEventListener("pointerdown",begin);
  el.addEventListener("pointermove",drag);
  for(const event of ["pointerup","pointercancel","lostpointercapture"])el.addEventListener(event,end);
  el.addEventListener("click",e=>{if(e.detail===0)el===nozzle?spray():setOpen(!requested)});
}
main.onkeydown=ev=>{
  if(ev.key==="Enter"||ev.key===" "){
    ev.preventDefault();if(ev.key==="Enter")setOpen(!requested);else spray();
  }
  if(ev.key.startsWith("Arrow")){
    ev.preventDefault();
    if(mode!=="idle"){goal(requested,pose,true);setPose(getTime(),0)}
    const dx=(ev.key==="ArrowRight")-(ev.key==="ArrowLeft");
    const dy=(ev.key==="ArrowDown")-(ev.key==="ArrowUp");
    if(reduced.matches){
      pose.yaw+=dx*.3;pose.tilt=clamp(pose.tilt+.08*dy,-.31,.32);
    }else{spin=2.2*dx;tiltSpeed=.75*dy}
    wake();
  }
};
toggle.onclick=()=>{if(ready)setOpen(!requested)};
replay.onclick=()=>play();
let zooming=false,zoomEnd;
function focus(on){
  zooming=!reduced.matches;
  clearTimeout(zoomEnd);
  zoomEnd=setTimeout(()=>{zooming=false;resize()},zooming?1020:0);
  if(on)window.scrollTo({top:0,behavior:"instant"});
  const actions=$(".actions");
  const heading=$(".heading");
  const old=actions.getBoundingClientRect?.();
  const before=heading.getBoundingClientRect?.();
  document.body.classList.toggle("focused",on);
  if(!reduced.matches&&actions.animate){
    const next=actions.getBoundingClientRect();
    const after=heading.getBoundingClientRect();
    const delta=(a,b)=>"translate("+(a.left-b.left)+"px,"+(a.top-b.top)+"px)";
    const timing={duration:830,easing:"cubic-bezier(.22,.65,.25,1)"};
    actions.animate([{transform:delta(old,next)},{transform:"translate(0,0)"}],timing);
    if(on)heading.animate([{transform:delta(before,after),opacity:1},{transform:delta(before,after),opacity:0}],{duration:280});
    else heading.animate([{opacity:0,transform:"translateY(12px)"},{opacity:1,transform:"translateY(0px)"}],timing);
  }
  const label=on?"Закрыть просмотр":"Увеличить флакон";
  expand.setAttribute("aria-label",label);expand.setAttribute("title",label);
  expand.setAttribute("aria-pressed",on);
  for(const e of [$("#aroma"),$("#notes"),$("footer")])e.inert=on;
  menu(false);wake();
}
expand.onclick=()=>focus(!focusMode());
$("header .wordmark").addEventListener("click",()=>{if(focusMode())focus(false)});
window.addEventListener("keydown",ev=>{
  if(ev.key==="Escape"){
    if(focusMode())focus(false);
    else if(head.classList.contains("show-menu"))menu(false);
    else if(requested||mode==="intro")setOpen(false);
  }
});
const live=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(visible)wake();
});
live.observe(stage);
document.addEventListener("visibilitychange",()=>{
  if(document.hidden)sea.pause();
  else{
    if(soundOn)sea.play().catch(()=>audioState(false));
    wake();
  }
});
new ResizeObserver(resize).observe(stage);
window.addEventListener("resize",()=>{resize();updateNav()});
await bottle.prepare();
resize();
ready=true;
if(!reduced.matches)play(true);
else wake();
