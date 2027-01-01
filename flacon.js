import { SurfaceRenderer } from './draw.js?v=40';
import { materials } from './materials.js';
const {sin,cos,abs,PI}=Math;
const half=PI/2;
const mix=(a,b,t)=>a+(b-a)*t;
const limit=(u,min=0,max=1)=>Math.max(min,Math.min(max,u));
export const ease=(t)=>{t=limit(t);return t*t*(3-2*t)};
export const step=(t,start,end)=>ease((t-start)/(end-start));
export const rest=-.163, capTravel=.682;
const pumpTravel=.251;

// Project a point in the local coordinates of a rigid part. Depth is
// retained for layer placement, while the long-lens view keeps lines parallel.
function frame(yaw,pitch,scale,shift,dx=0){
  const ca=cos(yaw),sa=sin(yaw), cb=cos(pitch), sb=sin(pitch);
  return (x,y,z)=>{
    const depth=ca*z-sa*x;
    return [dx+scale*(ca*x+sa*z),shift+scale*(cb*y+sb*depth),scale*(cb*depth-sb*y)];
  };
}
function glassShell(g,p,m,cap,y1,y2,angle){
  const D=.157, W=.5;
  const edge=cap?m.capEdge:m.edge, curve=cap?m.capProfile:m.bodyProfile;
  const fore=cap?m.cap:m.front, aft=cap?m.cap:m.back;
  // Each half-tooth is a distinct bevel with its own reflected light.
  const side=sin(angle)<0?1:-1;
  for(let i=1;i<curve.length;i++){
    const [v0,s0]=curve[i-1],[v1,s1]=curve[i],x0=side*(W-s0),x1=side*(W-s1);
    const h0=mix(y1,y2,v0),h1=mix(y1,y2,v1);
    const k=sin(i*2.7+angle*4);
    const light= .88+.095*k+.096*abs(sin(angle))+(s0<s1?.07:-.02);
    const k1=side*D;
    g.quad(p(x0,h0,k1),p(x0,h0,-k1),p(x1,h1,-k1),p(x1,h1,k1),
      edge,light,1,1.5,0,v0,1,v1);
  }
  const w1=W-curve[0][1],w2=W-curve[curve.length-1][1];
  g.quad(p(-w1,y1,-D),p(w1,y1,-D),p(w1,y1,D),p(-w1,y1,D),cap?m.top:m.shoulder,1.08,.98);
  g.quad(p(-w2,y2,D),p(w2,y2,D),p(w2,y2,-D),p(-w2,y2,-D),m.top,.86,.96);
  const sign=cos(angle)>=0?1:-1;
  const z=D*sign, w=W*sign;
  const diffuse=1-.155*Math.pow(abs(sin(angle)),2);
  g.quad(p(-w,y1,z),p(w,y1,z),p(w,y2,z),p(-w,y2,z),sign===1?fore:aft,diffuse,1,1.32);
}
function pipe(g,p,m,drop){
  const count=21;
  for(let i=0;i<count;i++){
    const point=(u,k)=>{
      const x=.261*u*u+.035*sin(PI*u)*u;
      return p(x+k*.008,-.296+u*.932-drop,.004);
    };
    const u=i/count,v=(i+1)/count;
    let a=point(u,-1), b=point(u,1),c=point(v,1),d=point(v,-1);
    g.quad(a,b,c,d,m.tube,1,.92);
    g.quad(b,a,d,c,m.tube,1,.92);
  }
}
function chrome(g,m,angle,tilt,scale,dy,pump,press) {
  // A set of coaxial brushed steel cylinders with separate top faces.
  // Mapping the environment to the camera tangent keeps chrome specular
  // highlights aligned to the softboxes as the stem turns.
  const p=frame(0,tilt,scale,dy);
  function cylinder(y0,y1,r,tint=1,back=false){
    const n=24;
    const top=tilt>=0?y0:y1;
    const t=tilt>=0?1:-1;
    for(let i=0;i<n;i++){
      const a=i*PI/n-half,b=(i+1)*PI/n-half;
      const x1=r*sin(a),x2=r*sin(b), z1=r*cos(a),z2=r*cos(b);
      const u1=(sin(a)+1)*.5, u2=(sin(b)+1)*.5;
      g.quad(p(x1,y0,z1),p(x2,y0,z2),p(x2,y1,z2),p(x1,y1,z1),m.chrome,tint,1,.4,u1,0,u2,1);
    }
    const slices=16;
    if(abs(tilt)>.007)for(let i=0;i<slices;i++){
      const a=(i+.02)*PI/slices-half,b=(i+1.01)*PI/slices-half;
      const x0=r*sin(a),x1=r*sin(b),z0=t*r*cos(a),z1=t*r*cos(b);
      g.quad(p(x0,top,-z0),p(x1,top,-z1),p(x1,top,z1),p(x0,top,z0),m.silver,back?.73:1,1,1,i/slices,0,(i+1)/slices,1);
    }
  }
  const lift=pumpTravel*pump;
  cylinder(-.319,-.303,.135,.77,true);
  cylinder(-.342,-.315,.12,1.05,true);
  if(pump>.045){
    if (lift>.065) cylinder(-.307-lift,Math.min(-.241-lift,-.342),.029,.93);
    cylinder(-.323-lift,Math.min(-.285-lift,-.335),.06,.93);
    cylinder(-.33-lift,-.316-lift,.079,.77);
  }
  cylinder(-.49-lift,-.329-lift,.116);
  cylinder(-.496-lift,-.485-lift,.112,1.08);
  cylinder(-.512-lift,-.49-lift,.064,.75,true);
  const top=-.617-lift+.038*press;
  cylinder(top,-.491-lift,.077);
  cylinder(top-.004,top+.006,.074,1.08);
  const phi=angle+.52;
  const q=frame(phi,tilt,scale,dy);
  const center=top+.052;
  g.quad(q(-.021,center-.021,.078),q(.021,center-.021,.078),q(.021,center+.021,.078),q(-.021,center+.021,.078),m.nozzle);
  return {hit:p(0,top+.061,0),origin:q(0,center,.081),direction:sin(phi)};
}
function carton(g,m,s,back){
  const sc=s.boxScale, yaw=s.boxAngle, pitch=s.tilt;
  const p=frame(yaw,pitch,sc,s.boxY);
  const w=.555,y1=-.814,y2=.814,d=.202;
  const a=p(-w,y1,d),b=p(w,y1,d),c=p(w,y2,d),e=p(-w,y2,d);
  const A=p(-w,y1,-d),B=p(w,y1,-d),C=p(w,y2,-d),E=p(-w,y2,-d);
  const k=s.boxOpacity;
  if(back){
    const r=s.flap*2.72;
    const z=-d+cos(r)*2*d,y=y1-sin(r)*2*d;
    const L=p(-w,y,z),R=p(w,y,z);
    g.quad(A,B,b,a,m.lining,.33,k);
    g.quad(A,B,R,L,m.lid,1.03,k);
    g.quad(B,A,L,R,m.lining,.98,k);
    g.quad(A,B,C,E,m.lining,.75,k);
  }else{
    g.quad(b,B,C,c,m.spine,.77,k);
    g.quad(A,a,e,E,m.spine,.85,k);
    g.quad(e,c,C,E,m.spine,.6,k);
    g.quad(a,b,c,e,m.carton,.93+.07*cos(yaw),k,.55);
  }
}
export class Flacon {
  constructor(canvas, mirror) {
    this.g=new SurfaceRenderer(canvas,mirror);
  }
  async prepare(){
    this.maps=await materials();
  }
  render(s,time) {
    const m=this.maps, g=this.g;
    const p=frame(s.yaw,s.tilt,s.scale,s.dy);
    const ground=s.dy+s.scale*(.75*cos(s.tilt)+.157*abs(sin(s.tilt)));
    const floorY=mix(ground,.765,s.boxOpacity);
    g.start(time,s.yaw,floorY);
    if(s.boxOpacity>0)carton(g,m,s,true);
    let pump={hit:[0,-.55],origin:[0,-.56],direction:.4};
    if(s.boxOpacity<1||s.flap>.1){
      pipe(g,p,m,pumpTravel*s.pump);
      glassShell(g,p,m,false,-.31,.75,s.yaw);
      pump=chrome(g,m,s.yaw,s.tilt,s.scale,s.dy,s.pump,s.press);
      const angle=s.yaw-.28*s.cap;
      const pc=frame(angle,s.tilt-.05*s.cap,s.scale,s.dy-capTravel*s.cap*s.scale);
      glassShell(g,pc,m,true,-.751,-.309,angle);
    }
    if(s.boxOpacity>0)carton(g,m,s,false);
    g.finish();
    const span=abs(cos(s.yaw))+.315*abs(sin(s.yaw));
    return {pump,ground:floorY,width:mix(span*s.scale,1.06,s.boxOpacity)};
  }
}

