import {Flacon, ease, step, rest, capTravel} from "./flacon.js?v=42";
import {Water} from "./water.js?v=42";
import {duration,unpack,neutral,fitScale,shift} from "./sequence.js?v=42";
import "./gallery.js?v=42";

const $=s=>document.querySelector(s);
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const clamp=(v,l=0,h=1)=>Math.max(l,Math.min(v,h));
const mix=(a,b,t)=>a+(b-a)*t;
const shortest=a=>Math.atan2(Math.sin(a),Math.cos(a));
const stage=$("#stage"), main=$("#target"), nozzle=$("#pump");
const replay=$("#replay"), toggle=$("#explode"), expand=$("#expand"), mist=$("#mist");
const status=$("#status"), head=$("#masthead");
const sound=$("#sound"), closure=$("#closure"), spritz=$("#spritz");
const links=[...document.querySelectorAll("nav a")];
const focusMode=()=>document.body.classList.contains("focused");
let soundOn=false;

function audioState(on){
  soundOn=on;
  sound.setAttribute("aria-pressed",on);
  sound.setAttribute("aria-label",on?"Выключить звук":"Включить звук");
  $("#sound-title").textContent=on?"Звук вкл.":"Звук выкл.";
  if(on){
    closure.load();spritz.load();
    clickSound(.77);
  }else{closure.pause();spritz.pause()}
}
function clickSound(rate=1){
  if(!soundOn||document.hidden||!visible)return;
  closure.playbackRate=rate;
  closure.volume=.52;
  closure.currentTime=0;
  closure.play().catch(()=>{});
}
function contact(old,now){
  if(!old||!soundOn)return;
  if(old.cap<.026&&now.cap>=.026)clickSound(.88);
  else if(old.cap>.004&&now.cap<=.004)clickSound(1);
  else if(old.pump>.02&&now.pump<=.02)clickSound(1.16);
}
sound.addEventListener("click",()=>audioState(!soundOn));

function menu(open){
  head.classList.toggle("show-menu",open);
  $("#menu").setAttribute("aria-expanded",open);
  $("#menu").setAttribute("aria-label",open?"Закрыть меню":"Открыть меню");
}
$("#menu").onclick=()=>menu(!head.classList.contains("show-menu"));
document.addEventListener("click",ev=>{if(!ev.target.closest("#menu"))menu(false)});
// Specular reflections follow the light near the pointer. Touch gets the
// same optical feedback on contact, without tracking every scroll.
for(const surface of document.querySelectorAll(".glass")){
  const light=event=>{
    if(reduced.matches)return;
    const rect=surface.getBoundingClientRect();
    surface.style.setProperty("--light-x",((event.clientX-rect.left)/rect.width*100).toFixed(1)+"%");
    surface.style.setProperty("--light-y",((event.clientY-rect.top)/rect.height*100).toFixed(1)+"%");
  };
  surface.addEventListener("pointerdown",light,{passive:true});
  surface.addEventListener("pointermove",e=>{if(e.pointerType==="mouse")light(e)},{passive:true});
  surface.addEventListener("pointerleave",()=>{
    surface.style.removeProperty("--light-x");surface.style.removeProperty("--light-y");
  });
}
const nav=$("#links");
let currentSection=-1;
function placeLens(){
  const item=links[currentSection];
  if(!item||!item.offsetWidth)return;
  nav.style.setProperty("--lens-x",item.offsetLeft+"px");
  nav.style.setProperty("--lens-y",item.offsetTop+"px");
  nav.style.setProperty("--lens-w",item.offsetWidth+"px");
  nav.style.setProperty("--lens-h",item.offsetHeight+"px");
  nav.classList.add("fitted");
}
function updateNav(){
  const changed=head.classList.contains("scrolled")!==(window.scrollY>35);
  head.classList.toggle("scrolled",window.scrollY>35);
  const position=window.innerHeight*.38;
  let active=0;
  if($("#aroma").getBoundingClientRect().top<=position)active=1;
  if($("#notes").getBoundingClientRect().top<=position)active=2;
  if($("#gallery").getBoundingClientRect().top<=position)active=3;
  if($("#wear").getBoundingClientRect().top<=position||window.scrollY+innerHeight>=document.documentElement.scrollHeight-4)active=4;
  if(currentSection===active&&!changed)return;
  currentSection=active;
  placeLens();
  links.forEach((a,i)=>{
    if(i===active)a.setAttribute('aria-current','location');
    else a.removeAttribute("aria-current");
  });
}
window.addEventListener("scroll",updateNav,{passive:true});
updateNav();
new ResizeObserver(placeLens).observe(nav);
document.fonts?.ready.then(placeLens);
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
const waterFilm=$("#water-film");
const pool=new Water($("#waterline"),waterFilm);
let detail=1;
const bottle=new Flacon($("#model"),$("#reflection"));
const getTime=()=>performance.now()/1000;
let pose={...neutral},mode="idle",requested=false,ready=false,visible=true;
let turning=null,spin=0,tiltSpeed=0,raf=0,last=0;
let originPose,transition,shotTime=-1,pressTime=-10;
let dimensions,unit=1,restStart=0,waterStart=-10;

function resize(){
  const m=stage.getBoundingClientRect().width;
  if(!m)return;
  unit=m;
  // Limit the push-in on a tall screen to leave the controls clear.
  const aspect=window.innerWidth/window.innerHeight;
  detail=aspect<.87?clamp((.539/Math.min(.505,.9*aspect)-1)/.46,.12,.43):1;
  if(zooming){wake();return}
  bottle.g.resize(unit);
  const dpr=clamp(devicePixelRatio,1,1.8);
  pool.resize(m,dpr);
  mist.width=Math.round(2.8*m*dpr);
  mist.height=Math.round(2.5*m*dpr);
  wake();
}
let idleWater=false, lastRipple=-1, flowTime=0, flowFrame=-1;
function paintWater(ms,sceneTime,force=false){
  const now=ms/1000;
  // The flow clock is independent of the packaging sequence and its replay.
  // Native video is shared by the two planes, while the bottle is unthrottled.
  const still=reduced.matches;
  const frozen=still||(mode==="intro"&&paused);
  if(flowFrame>=0&&!frozen)flowTime+=clamp(now-flowFrame,0,.068);
  flowFrame=now;
  if(force||now-lastRipple>=.0157||frozen){
    pool.draw(sceneTime,dimensions,pose,still,flowTime);
    lastRipple=now;
  }
}
function queueFrame(){
  if(!raf&&visible&&ready&&!document.hidden)raf=requestAnimationFrame(loop);
}
function wake(){
  idleWater=false;queueFrame();
}
function ui(open){
  requested=open;
  const title=open?"Собрать флакон":"Разобрать флакон";
  toggle.setAttribute("aria-pressed",open);
  toggle.querySelector("span").textContent=title;
  main.setAttribute("aria-label",title);
  stage.classList.remove("spray-ready");
}
function goal(open,from=pose,instant=false,holdShot=false){
  if(!holdShot&&hero.classList.contains("cinematic"))displayShot(false);
  ui(open);
  const t=getTime();
  const duration=instant||reduced.matches?0:open?2.16:1.93;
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
  if(pose.cap<.96||pose.pump<.92||mode==="move"){
    goal(true);
    transition.duration=reduced.matches?0:1.24;
    shotTime=now+(reduced.matches?.02:1.20);
  }else {
    if(mode==="intro"){
      mode="idle";
      ui(true);
      displayShot(false);
      restStart=now;
    }
    shotTime=now;
  }
  wake();
}
const hero=$("#flacon"), filmTools=$("#cinema");
const pauseButton=$("#pause"), skipButton=$("#skip");
let paused=false, offset=0, anchor=0;
let frozen=false, loading=true, skipRequested=false;
const shotTimeAt = now => clamp(offset + (paused||frozen ? 0 : now-anchor),0,duration);

function waterPlayback(){
  if(!visible||document.hidden||reduced.matches||(mode==="intro"&&paused)||$("#viewer").open){
    flowFrame=-1;
    waterFilm.pause();
  }else{
    waterFilm.muted=true;
    waterFilm.play().catch(()=>{});
  }
}
function resizeAfterTransition(){
  clearTimeout(zoomEnd);
  zooming=!reduced.matches;
  zoomEnd=setTimeout(()=>{zooming=false;resize()},zooming?1510:0);
}
function displayShot(enabled){
  const wasShowing=hero.classList.contains("cinematic");
  if(wasShowing!==enabled){
    resizeAfterTransition();
    // Safari versions without overflow:clip can scroll a focused child
    // inside the scene while the main document remains at the top.
    if(hero.scrollTop)hero.scrollTop=0;
    if(hero.scrollLeft)hero.scrollLeft=0;
  }
  hero.classList.toggle("cinematic",enabled);
  head.classList.toggle("projecting",enabled);
  placeLens();
  if(wasShowing&&!enabled){menu(false);waterStart=getTime()}
  filmTools.inert=!enabled;
  $("#details").inert=enabled;
  if(!enabled){
    paused=false;waterPlayback();
    if(filmTools.contains(document.activeElement))main.focus({preventScroll:true});
  }
}
function playbackIcon(){
  pauseButton.classList.toggle("paused",paused);
  pauseButton.title=paused?"Продолжить":"Пауза";
  pauseButton.setAttribute("aria-label",paused?"Продолжить показ":"Приостановить показ");
}
function setPaused(value){
  const time=getTime();
  if(!loading)offset=shotTimeAt(time);
  anchor=time;paused=value;playbackIcon();waterPlayback();wake();
}
function stopAtEnd(){
  mode="idle";
  pose={...neutral};spin=tiltSpeed=0;
  restStart=getTime();
  displayShot(false);
  status.textContent="Флакон собран. Его можно вращать и разбирать.";
}
function skip(){
  if(!ready){skipRequested=true;return}
  if(mode!=="intro")return;
  paused=false;waterPlayback();
  goal(false,pose,false,true);
  transition.yaw=pose.yaw+shortest(rest-pose.yaw);
  transition.duration=reduced.matches?0:.94;
  transition.finishShot=true;
  filmTools.inert=true;
}
skipButton.onclick=skip;
pauseButton.onclick=()=>{if(mode==="intro"||loading)setPaused(!paused)};
function play(fromStart=false){
  if(!ready)return;
  if(focusMode())focus(false);
  if(!fromStart&&hero.getBoundingClientRect().top<-1)window.scrollTo({top:0,behavior:reduced.matches?"instant":"smooth"});
  originPose=fromStart?null:{...pose};
  if(!fromStart){paused=false;offset=0}
  mode="intro";anchor=getTime();
  frozen=document.hidden||!visible;
  spin=0;tiltSpeed=0;turning=null;
  shotTime=-1;vapour.running=false;
  vapour.update(anchor);
  ui(false);
  displayShot(true);waterPlayback();
  playbackIcon();
  if(!fromStart)pauseButton.focus({preventScroll:true});
  status.textContent="Распаковка";
  wake();
}
function advanceShot(time){
  const t=shotTimeAt(time);
  const old=pose;
  pose=unpack(t,detail);
  if(originPose&&t<.96){
    const p=step(t,0,.96);
    const src={...originPose,yaw:shortest(originPose.yaw)};
    const top=pose.boxY;
    pose=tween(src,pose,p);
    pose.boxOpacity=step(p,0,.52);
    pose.boxY=top+1.67*(1-p);
    pose.flap=1-step(p,.45,1);
  }else originPose=null;
  if(!paused)contact(old,pose);
  if(t>=duration)stopAtEnd();
}
function suspend(value){
  if(frozen===value)return;
  const time=getTime();
  offset=shotTimeAt(time);anchor=time;frozen=value;
}

function tween(a,b,t){
  const result={};
  for(const k of Object.keys(b))result[k]=mix(a[k],b[k],t);
  return result;
}
function setPose(time,dt){
  if(mode==="intro")advanceShot(time);
  if(mode==="move"){
    const old=pose;
    const {src,start,open,duration,yaw}=transition;
    const t=duration?(time-start)/duration:1;
    const move=ease(t);
    const cap=mix(src.cap,open?1:0,open?step(t,0,.63):step(t,.36,1));
    const pump=mix(src.pump,open?1:0,open?step(t,.60,1):step(t,0,.38));
    const scale=fitScale(cap);
    const correct=1-move;
    pose={...src,cap,pump,scale:scale+(src.scale-fitScale(src.cap))*correct,
      dy:shift(cap,scale)+(src.dy-shift(src.cap,src.scale))*correct,yaw:mix(src.yaw,yaw??src.yaw,move),
      tilt:mix(src.tilt,transition.finishShot?neutral.tilt:clamp(src.tilt,-.16,.19),move),
      boxOpacity:src.boxOpacity*(1-step(t,0,.48)),boxY:src.boxY+1.48*step(t,0,.63),flap:mix(src.flap,1,step(t,0,.27))};
    contact(old,pose);
    if(t>=1){
      mode="idle";
      if(transition.finishShot)stopAtEnd();
      else if(!open || !vapour.running)status.textContent=open?"Флакон разобран. Нажмите на дозатор.":"Флакон собран.";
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
  // Once the model settles the decoder and a light foreground pass can keep
  // flowing while the 3D geometry and controls remain untouched.
  if(idleWater&&dimensions){
    if(reduced.matches||$("#viewer").open)return;
    paintWater(ms,duration+Math.max(0,time-waterStart));
    queueFrame();return;
  }
  const delta=last?clamp(time-last,0,.05):0;
  last=time;
  setPose(time,delta);
  const sceneTime=mode==="intro"?shotTimeAt(time):duration+Math.max(0,time-waterStart);
  dimensions=bottle.render(pose,sceneTime);
  paintWater(ms,sceneTime,mode==="idle"&&time-restStart<.04);
  if(!stage.classList.contains("loaded"))stage.classList.add("loaded");
  const {width,pump,ground}=dimensions;
  const shadow=stage.querySelector(".shadow");
  const inMotion=mode==="move"||(mode==="intro"&&!paused)||turning||spin||tiltSpeed;
  shadow.style.transform="translateY("+((ground-.745)*666.667)+"%) scaleX("+width+")";
  shadow.style.opacity=String(1-.8*clamp((-pose.dy)*7));
  const pad=pose.boxOpacity>.2?.6:Math.max(width*.5+.04,.285);
  main.style.inset=[(50+100*(pose.dy-(.779+capTravel*pose.cap)*pose.scale)),50-100*pad,50-100*(pose.dy+.78*pose.scale),50-100*pad].join("% ")+"%";
  nozzle.style.left=50+100*pump.hit[0]+"%";
  nozzle.style.top=50+100*pump.hit[1]+"%";
  nozzle.style.width=(.244*pose.scale*100)+"%";
  nozzle.style.height=(.31*pose.scale*100)+"%";
  nozzle.hidden=pose.boxOpacity>.25;
  stage.classList.toggle("spray-ready",!!(requested&&pose.pump>.91&&mode==="idle"&&!turning&&!vapour.running));
  if(vapour.running||time-pressTime<1.6)vapour.update(time);
  // No frame-rate limiter. Only render live motion or an active manipulation.
  if(inMotion||shotTime>=0||vapour.running||time-pressTime<1.6||time-restStart<.5)wake();
  else if(mode==="idle"&&!reduced.matches){idleWater=true;queueFrame()}
}

function begin(ev){
  if(!ready||ev.button!==0||turning||ev.isPrimary===false)return;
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
  if(!d.moved&&Math.hypot(dx,dy)<(ev.pointerType==="touch"?8:4))return;
  if(!d.moved&&ev.pointerType==="touch"&&!focusMode()&&Math.abs(dy)>Math.abs(dx)*1.3){d.scroll=true;return}
  if(d.scroll)return;
  if(!d.moved){
    d.moved=true;
    main.classList.add("grabbed");
    if(mode!=="idle"){
      const open=pose.cap>.48;
      if(pose.boxOpacity>.02||Math.abs(pose.scale-fitScale(open?1:0))>.001
        ||Math.abs(pose.cap-(open?1:0))>.01||Math.abs(pose.pump-(open?1:0))>.01){
        goal(open);
        transition.duration=.52;
      }else{
        mode="idle";ui(open);displayShot(false);
      }
    }
    d.from=pose.yaw;d.tilt=pose.tilt;
  }
  const time=getTime(),dt=Math.max(.006,time-d.time);
  const speed=2.68/unit;
  const yaw=d.from+dx*speed, tilt=clamp(d.tilt+dy/unit*1.25,-.31,.32);
  if(mode==="move"){
    transition.src.yaw=yaw;transition.src.tilt=tilt;
    delete transition.yaw;
  }
  pose.yaw=yaw;pose.tilt=tilt;
  spin=clamp(.65*spin+.35*(ev.clientX-d.lastX)*speed/dt,-4.6,4.6);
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
  if(!d.moved&&!d.scroll&&ev.type==="pointerup"){
    if(d.el===nozzle)spray();else setOpen(mode==="intro"?pose.cap<.5:!requested);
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
  resizeAfterTransition();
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
  for(const e of [$("#aroma"),$("#notes"),$("#gallery"),$("#wear"),$("footer")])e.inert=on;
  menu(false);wake();
}
expand.onclick=()=>focus(!focusMode());
$("header .wordmark").addEventListener("click",()=>{if(focusMode())focus(false)});
window.addEventListener("keydown",ev=>{
  if(ev.key==="Escape"&&!$("#viewer").open){
    if(focusMode())focus(false);
    else if(head.classList.contains("show-menu"))menu(false);
    else if(mode==="intro")skip();
    else if(requested)setOpen(false);
  }
});
const live=new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;suspend(document.hidden||!visible);waterPlayback();
  if(visible)wake();
});
live.observe(stage);
document.addEventListener("visibilitychange",()=>{
  suspend(document.hidden||!visible);waterPlayback();
  if(document.hidden){closure.pause();spritz.pause()}
  else wake();
});
$("#viewer").addEventListener("toggle",()=>{waterPlayback();wake()});
$("#viewer").addEventListener("close",()=>{waterPlayback();wake()});
reduced.addEventListener?.("change",()=>{waterPlayback();wake()});
// iOS can require a gesture for inline playback in low power mode.
document.addEventListener("pointerdown",()=>{
  if(waterFilm.paused&&visible)waterPlayback();
},{passive:true});
new ResizeObserver(resize).observe(stage);
window.addEventListener("resize",()=>{resize();updateNav()});
await bottle.prepare();
resize();
ready=true;loading=false;
if(!reduced.matches&&!skipRequested)play(true);
else{stopAtEnd();wake()}
