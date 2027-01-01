import { SurfaceRenderer } from './draw.js?v=42';
import { materials } from './materials.js?v=42';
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
function glassShell(g,p,m,cap,y1,y2,angle,open){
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
  if(cap||open)g.quad(p(-w1,y1,-D),p(w1,y1,-D),p(w1,y1,D),p(-w1,y1,D),cap?m.top:m.shoulder,1.08,.98);
  if(!cap||open)g.quad(p(-w2,y2,D),p(w2,y2,D),p(w2,y2,-D),p(-w2,y2,-D),m.top,.86,.96);
  // The narrow metal collar wraps the seam and stays on the bottle.
  if(!cap){
    const x=side*.499, z=side*D;
    g.quad(p(x,y1,z),p(x,y1,-z),p(x,y1+.015,-z),p(x,y1+.015,z),m.chrome,.95,1,1.3);
  }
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
  const sc=s.boxScale, yaw=s.boxAngle;
  const p=frame(yaw,s.tilt,sc,s.boxY);
  const w=.555,y1=-.814,y2=.814,d=.202;
  const a=p(-w,y1,d),b=p(w,y1,d),c=p(w,y2,d),e=p(-w,y2,d);
  const A=p(-w,y1,-d),B=p(w,y1,-d),C=p(w,y2,-d),E=p(-w,y2,-d);
  const k=s.boxOpacity;
  const paper=.006;
  const fold=s.flap;
  // A cut edge has a visible paper core. Draw either winding, including
  // the moment a panel is viewed from its reverse face.
  const edge=(u,v,r,l,tint=1)=>{
    g.quad(u,v,r,l,m.core,tint,k,.04);
    g.quad(v,u,l,r,m.core,tint,k,.04);
  };
  function top(){
    const theta=2.06*step(fold,0,.81);
    const depth=2*d;
    const z=-d+depth*cos(theta),y=y1-depth*sin(theta);
    function sheet(y0,z0,angle,start,end,wa,wb,mat,srcY,endY,light,trim){
      const point=(x,r,thick=0)=>p(x,y0-r*sin(angle)+thick*cos(angle),z0+r*cos(angle)+thick*sin(angle));
      const l=point(-wa,start),r=point(wa,start),q=point(wb,end),v=point(-wb,end);
      const li=point(-wa,start,paper),ri=point(wa,start,paper);
      const vi=point(-wb,end,paper),qi=point(wb,end,paper);
      g.quad(l,r,q,v,mat,light,k,.18,0,srcY,1,endY);
      g.quad(ri,li,vi,qi,m.lining,.96,k,.08,0,srcY,1,endY);
      edge(l,v,vi,li,.91);edge(r,q,qi,ri);
      if(trim)edge(v,q,qi,vi);
    }
    sheet(y1,-d,theta,0,depth,w,w,m.lid,0,1,.97,true);
    // The tongue is tucked down when shut. Its printed face turns into view
    // above the pale underside as the second score flexes.
    const tuck=-half+.91*step(fold,.23,.78);
    const tabWidth=w-.014;
    sheet(y,z,tuck,0,.071,tabWidth,tabWidth-.005,m.lip,0,.68,.94,false);
    sheet(y,z,tuck,.071,.091,tabWidth-.005,tabWidth-.017,m.lip,.68,.88,.92,false);
    sheet(y,z,tuck,.091,.103,tabWidth-.017,tabWidth-.043,m.lip,.88,1,.92,true);
  }
  function wing(side){
    const alpha=step(fold,side>0?.30:.40,side>0?.80:.90);
    const angle=(side>0?1.98:2.17)*alpha;
    const length=.227;
    const point=(r,z,t=0)=>p(side*(w-r*cos(angle)-t*sin(angle)),
      y1+.008-r*sin(angle)+t*cos(angle),z);
    const v=(z,r,t)=>point(r,z*(d-.009-.043*r/length),t);
    const ul=v(1,0,0),ur=v(-1,0,0),lr=v(-1,length,0),ll=v(1,length,0);
    const uli=v(1,0,paper),uri=v(-1,0,paper),lri=v(-1,length,paper),lli=v(1,length,paper);
    const blue=side>0?[ur,ul,ll,lr]:[ul,ur,lr,ll];
    const inside=side>0?[uli,uri,lri,lli]:[uri,uli,lli,lri];
    g.quad(...blue,m.lid,.87+.11*alpha,k,.13,.1,0,.49,.59);
    g.quad(...inside,m.lining,.87,k,.08);
    edge(ul,ll,lli,uli);edge(ur,lr,lri,uri);edge(ll,lr,lri,lli);
  }
  if(back){
    g.quad(A,B,C,E,m.interior,.92,k,.04);
    g.quad(B,b,c,C,m.interior,.79,k,.04);
    g.quad(a,A,E,e,m.interior,.86,k,.04);
    wing(-1);
    if(fold<.26)wing(1);
    top();
  }else{
    g.quad(b,B,C,c,m.spine,.77,k,.24);
    g.quad(A,a,e,E,m.spine,.85,k,.24);
    g.quad(e,c,C,E,m.spine,.6,k,.14);
    g.quad(a,b,c,e,m.carton,.93+.07*cos(yaw),k,.48);
    if(fold>.035){
      edge(a,b,p(w,y1,d-paper),p(-w,y1,d-paper));
      edge(b,B,p(w-paper,y1,-d),p(w-paper,y1,d));
    }
    if(fold>=.26)wing(1);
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
    // Bound the *projected* glass, including both far corners. The
    // side view takes up more vertical room when the lens looks upward.
    const zRadius=.5*abs(sin(s.yaw))+.157*abs(cos(s.yaw));
    const height=1.5+capTravel*s.cap;
    const projected=height*cos(s.tilt)+2*zRadius*abs(sin(s.tilt));
    const scale=s.scale*Math.min(1,(height+.026)/projected);
    const dy=s.dy-.5*(s.scale-scale)*capTravel*s.cap;
    const p=frame(s.yaw,s.tilt,scale,dy);
    const ground=dy+scale*(.75*cos(s.tilt)+zRadius*abs(sin(s.tilt)));
    const floorY=mix(ground,.765,s.boxOpacity);
    g.start(time,s.yaw,floorY);
    if(s.boxOpacity>0)carton(g,m,s,true);
    let pump={hit:[0,-.55],origin:[0,-.56],direction:.4};
    if(s.boxOpacity<1||s.flap>.1){
      pipe(g,p,m,pumpTravel*s.pump);
      // The meeting plane separates two convex pieces. Its normal tells
      // us which piece occludes the other, including in the Canvas path.
      // Suppress both internal planes when the cap is seated.
      const unlocked=step(s.cap,.07,.87);
      const angle=s.yaw-.28*unlocked;
      const pc=frame(angle,s.tilt-.05*unlocked,scale,dy-capTravel*s.cap*scale);
      const body=()=>glassShell(g,p,m,false,-.310,.75,s.yaw,s.cap>.001);
      const cap=()=>glassShell(g,pc,m,true,-.751,-.310,angle,s.cap>.001);
      if(s.tilt>=0)body();
      pump=chrome(g,m,s.yaw,s.tilt,scale,dy,s.pump,s.press);
      cap();
      if(s.tilt<0)body();
    }
    if(s.boxOpacity>0)carton(g,m,s,false);
    g.finish();
    const span=abs(cos(s.yaw))+.315*abs(sin(s.yaw));
    return {pump,ground:floorY,width:mix(span*scale,1.06,s.boxOpacity)};
  }
}

