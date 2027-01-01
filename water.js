// Local coordinates are measured in bottle widths. Water beads move ballistically
// in x, y and depth, with a shallower viewing angle for the surface ripples.
const {sin,cos,PI}=Math;
const random=i=>{const n=sin(i*54.349+14.52)*2913.831;return n-Math.floor(n)};
const clamp=v=>Math.min(1,Math.max(0,v));
const clockAt=(t,i)=>(t*(.68+random(i)*.78)+random(29*i))%1;
const gravity=.79, span=2.5, height=1.06;

function bead(){
  const image=document.createElement("canvas");
  image.width=image.height=64;
  const g=image.getContext("2d");
  const shell=g.createRadialGradient(36,38,2,32,32,29);
  for(const [p,c] of [[0,"#cefcff4d"],[.56,"#8adcffc2"],[.78,"#1d80afbf"],
      [.89,"#054e77d9"],[.94,"#edfffff5"],[1,"#24a2d4a0"]])shell.addColorStop(p,c);
  g.fillStyle=shell;
  g.beginPath();g.arc(32,32,29,0,2*PI);g.fill();
  g.lineCap="round";
  function arc(radius,y,a,b,w,col){
    g.strokeStyle=col;g.lineWidth=w;
    g.beginPath();g.arc(32,y,radius,a,b);g.stroke();
  }
  arc(23,32,3.83,5.71,5,"#013858cf");
  arc(22,32,.47,1.51,6,"#efffff");
  arc(18,30,3.4,4.27,8,"white");
  arc(20,33,1.88,2.52,3,"#68caff");
  g.fillStyle="#fff";g.beginPath();g.arc(51,25,3,0,2*PI);g.fill();
  return image;
}

export class Water {
  constructor(canvas,film=null){
    this.film=film;
    this.poster=new Image();
    this.poster.src="current.webp";
    this.crest=Array.from({length:169},()=>({x:0,y:0,wave:0}));
    this.canvas=canvas;
    this.ctx=canvas.getContext("2d");
    this.bead=bead();
    this.drops=[];
    // The energy of each small burst follows a cue in the presentation.
    const cues=[[-1.6,.9],[.38,.59],[3.6,.8],[6.36,.74],[9.36,.74],[11.97,1],
      [18.97,.83],[22.11,.57],[25.69,.75],[29.24,.63],[32.6,.56],[35.62,.76],[38.71,.89]];
    for(const [index,[time,power]] of cues.entries()){
      for(let j=0;j<24;j++){
        const i=128*index+7*j;
        const sign=j%2?1:-1;
        const r=random(i),phi=random(i+1)*1.75-.86;
        const velocity=power*(.50+.47*random(i+2));
        const up=velocity*(sign<0?.85:1);
        this.drops.push({birth:time+r*1.12,x:sign*(.295+.27*random(i+3)),
          depth:.12+.21*sin(phi),up,flight:2*up/gravity,
          vx:sign*(.02+.17*random(i+4))*cos(phi),vz:.08*sin(phi),
          size:.004+.019*Math.pow(random(i+5),3.7),seed:random(i+6)*19});
      }
    }
  }
  resize(unit,dpr){
    const u=Math.min(860,Math.round(unit*dpr));
    if(this.u===u)return;
    this.u=u;
    const c=this.canvas;
    c.width=Math.round(u*span);
    c.height=Math.round(u*height);
    const glow=this.ctx.createLinearGradient(-1,0,1,0);
    for(const [x,colour] of [[0,"#dffcff00"],[.17,"#dffcff70"],[.26,"#ffffff"],
        [.41,"#d0edfaa6"],[.5,"#fcffffe0"],[.72,"#d3faff"],[.86,"#d3faff84"],[1,"#d3faff00"]])
      glow.addColorStop(x,colour);
    this.glow=glow;
    const gradient=(x,y,x2,y2,stops)=>{
      const r=this.ctx.createLinearGradient(x,y,x2,y2);
      for(const [k,v] of stops)r.addColorStop(k,v);
      return r;
    };
    this.falloff=gradient(0,.73,0,.92,[[0,"#fff"],[.38,"#ffffffec"],[1,"#fff0"]]);
    this.depth=gradient(0,.50,0,.86,[[0,"#0a6e9a"],[.38,"#45bde2"],[.7,"#47aacc"],[1,"#d4f7ff44"]]);
    this.sides=gradient(-1,0,1,0,[[0,"#fff0"],[.156,"#fff"],[.84,"#fff"],[1,"#fff0"]]);
  }
  // Composite a nearer sheet of water over the glass. It shares the
  // decoder with the distant surface but uses a lower viewing angle.
  // The travelling crest and the fine highlights are calculated here.
  front(g,t,radius,strength){
    const skin=.655+.016*cos(t*1.35);
    const bank=radius+.013;
    const crest=this.crest;
    const roll=.411*sin(t*.92-.4);
    const left=bank-.072+.058*sin(t*.94);
    const right=bank-.076+.083*cos(t*1.34+.7);
    const ampL=.058+.081*(.5+.5*sin(t*1.93));
    const ampR=.065+.104*(.5+.5*sin(1.65*t+.3));
    const bell=x=>1/((1+x*x)*(1+x*x));
    const reach=radius+.29;
    for(let i=0;i<crest.length;i++){
      const norm=i/(crest.length-1)*2-1;
      const x=norm*reach;
      const u=x*8-1.42*t+.38*sin(14*x+t);
      const fine=.0045*sin(3.2*u+.6*sin(34*x+1.6*t))+.0029*sin(x*63+t*2.9)+.0018*sin(x*110-t*5);
      const wobble=.029*sin(18*x+1.81*t)+.014*cos(9*x+2.01*t);
      const surge=ampL*bell((x+left+wobble)*8)+ampR*bell((x-right+wobble)*8.8)+.06*bell((x-roll)*6);
      const height=skin-.019*sin(u)-.012*cos(15*x+1.3*t)-surge+fine+.031*norm*norm;
      const y=.753+(height-.753)*strength;
      const p=crest[i];
      p.x=x;p.y=y;p.wave=sin(u*1.73+.3*sin(33*x+t))*strength;
    }
    function contour(offset,disturb,reverse=false){
      for(let j=0;j<crest.length;j++){
        const i=reverse?crest.length-j-1:j;
        const {x,y,wave}=crest[i];
        const py=y+offset+disturb*wave;
        if(!j&&!reverse)g.moveTo(x,py);
        else g.lineTo(x,py);
      }
    }
    g.save();
    g.beginPath();contour(0,0);g.lineTo(reach,.97);g.lineTo(-reach,.97);g.closePath();g.clip();
    g.globalAlpha=.56;
    g.fillStyle=this.depth;g.fillRect(-reach,.4,reach*2,.58);
    const src=this.film?.readyState>=2?this.film:this.poster;
    const w=src?.videoWidth||src?.naturalWidth, h=src?.videoHeight||src?.naturalHeight;
    if(w&&h){
      // A low-angle cut across the water. Decode only once per frame,
      // including while the foreground passes across the base.
      g.globalAlpha=.62;
      g.drawImage(src,0,h*.49,w,h*.51,-1.72,.44,3.44,.57);
    }
    // A refractive ridge with a thin strip of reflected sky.
    const ribbon=(near,far,jitter,tint,alpha)=>{
      g.globalAlpha=alpha;g.fillStyle=tint;
      g.beginPath();contour(near,jitter*.24);contour(far,jitter,true);g.closePath();g.fill();
    };
    ribbon(0,.045,.02,"#68cbe4",.34);
    ribbon(.006,.026,.014,"#006894",.45);
    ribbon(.022,.031,.017,"#eaffff",.35);
    ribbon(.003,.011,.005,"#002e55",.33);
    ribbon(.001,.006,.003,this.glow,.99);
    ribbon(.013,.017,.007,this.glow,.56);

    for(let i=2;i<crest.length-2;i++){
      const a=crest[i],b=crest[i+1];
      if(a.wave>.38 && b.y<a.y+.002){
        g.globalAlpha=clamp(a.wave);
        g.fillStyle="#fff";g.fillRect(a.x,a.y+.008,b.x-a.x+.001,.004*a.wave+.001);
      }
    }
    g.restore();
    for(let i=0;i<24;i++){
      const q=clockAt(t,i);
      const amp=i%2?ampL:ampR;
      const x0=i%2?-left:right;
      const x=x0+(random(71*i)-.5)*.177+.031*sin(t*3+i*8)*q;
      const p=crest[Math.round((x/reach+1)*.5*(crest.length-1))];
      if(!p)continue;
      const lift=(.019+.097*random(27*i))*4*q*(1-q);
      const size=.004+.012*random(i*43)**2;
      const y=p.y+.021-lift*amp*8;
      g.globalAlpha=strength*clamp(q*7)*clamp((1-q)*6);
      g.drawImage(this.bead,x-size*.5,y-size*.64,size,size*1.28);
    }
    // Fade into the distant plane, leaving an uninterrupted waterline
    // when the bottle turns edge-on or the user changes magnification.
    g.globalCompositeOperation="destination-in";
    g.globalAlpha=.93;
    g.fillStyle=this.falloff;g.fillRect(-1.26,-.1,2.52,1.14);
    g.save();g.scale(reach,1);
    g.fillStyle=this.sides;g.fillRect(-3,-.1,6,1.14);
    g.restore();
    g.globalCompositeOperation="source-over";
    g.globalAlpha=1;
  }

  draw(t,{ground,width},pose,still,clock=t){
    const g=this.ctx, c=this.canvas;
    g.resetTransform();
    g.clearRect(0,0,c.width,c.height);
    if(!this.u)return;
    g.translate(c.width*.5,this.u*.05);
    g.scale(this.u,this.u);
    const radius=.49*width;
    this.front(g,still?0:clock,Math.min(.57,radius),1-.76*clamp((pose.scale-1)*2.25));
    if(still)return;
    const sizeFactor=1-clamp((pose.scale-1)*4);
    if(sizeFactor>0&&t<44){
      for(const d of this.drops){
        const age=t-d.birth;
        if(age<0||age>d.flight+.62)continue;
        const x=d.x+d.vx*Math.min(age,d.flight);
        const z=d.depth+d.vz*age;
        const line=.742+.105*z;
        const u=(age-d.flight)/.62;
        if(u>=0){
          g.strokeStyle="#f1ffff";
          g.lineWidth=.0022;
          g.globalAlpha=(1-u)*.74*sizeFactor;
          g.beginPath();g.ellipse(x,line,.074*u,.008*u,0,0,2*PI);g.stroke();
          continue;
        }
        const lift=age*(d.up-.5*gravity*age);
        const y=line-lift;
        // Allow a few beads to break the silhouette but leave the label clear.
        if(Math.abs(x)<radius-.028&&z<.167&&y<ground)continue;
        const size=d.size*(1+z*.44);
        g.globalAlpha=clamp(age*5)*clamp(-u*5)*sizeFactor*(.91+.09*sin(d.seed+age*7));
        const h=size*(1+.37*Math.abs(d.up-gravity*age));
        g.drawImage(this.bead,x-size*.5,y-h*.5,size,h);
      }
    }
    g.globalAlpha=1;
  }
}
