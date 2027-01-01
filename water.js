// Local coordinates are measured in bottle widths. Water beads move ballistically
// in x, y and depth, with a shallower viewing angle for the surface ripples.
const {sin,cos,PI}=Math;
const random=i=>{const n=sin(i*54.349+14.52)*2913.831;return n-Math.floor(n)};
const clamp=v=>Math.min(1,Math.max(0,v));
const gravity=.67, span=2.5, height=1.69;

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
  constructor(canvas){
    this.canvas=canvas;
    this.ctx=canvas.getContext("2d");
    this.bead=bead();
    this.drops=[];
    // The energy of each small burst follows a cue in the presentation.
    const cues=[[-1.6,.9],[.38,.59],[3.6,.8],[6.36,.74],[9.36,.74],[11.97,1],
      [18.97,.83],[22.11,.57],[25.69,.75],[29.24,.63],[32.6,.56],[35.62,.76],[38.71,.89]];
    for(const [index,[time,power]] of cues.entries()){
      for(let j=0;j<38;j++){
        const i=128*index+7*j;
        const sign=j%2?1:-1;
        const r=random(i),phi=random(i+1)*1.75-.86;
        const velocity=power*(.67+.55*random(i+2));
        const up=velocity*(sign<0?.85:1);
        this.drops.push({birth:time+r*1.12,x:sign*(.295+.27*random(i+3)),
          depth:.12+.21*sin(phi),up,flight:2*up/gravity,
          vx:sign*(.02+.17*random(i+4))*cos(phi),vz:.08*sin(phi),
          size:.004+.023*Math.pow(random(i+5),3.7),seed:random(i+6)*19});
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
  }
  draw(t,{ground,width},pose,still){
    const g=this.ctx, c=this.canvas;
    g.resetTransform();
    g.clearRect(0,0,c.width,c.height);
    if(still||!this.u)return;
    g.translate(c.width*.5,this.u*.72);
    g.scale(this.u,this.u);
    const contact=clamp(1-Math.abs(ground-.757)*9);
    const radius=.49*width;
    // A refracting lip just in front of the glass, then expanding wavelets.
    if(contact>.01){
      for(let i=0;i<4;i++){
        const p=i===0?0:((t*.265+(i-1)/3)%1);
        const outer=radius+.055+p*.696;
        const fade=i===0?.81:.51*sin(PI*p);
        g.beginPath();
        for(let x=-1;x<=1.001;x+=.02){
          const q=x*outer;
          const depth=Math.sqrt(Math.max(0,1-x*x));
          const noise=.0032*sin(q*30+t*1.7)+.0018*cos(q*62-t*1.44)+.001*sin(q*111+t*2.85);
          const y=ground-.012+noise+depth*(.011+.099*p)-.019*x*x;
          if(x===-1)g.moveTo(q,y);
          else g.lineTo(q,y);
        }
        g.globalAlpha=contact*fade*.59;
        g.lineWidth=i===0?.009:.005;
        g.strokeStyle="#086690";
        g.stroke();
        g.translate(0,-.004);
        g.lineWidth=i===0?.005:.0039;
        g.strokeStyle=this.glow;g.globalAlpha=contact*fade;
        g.stroke();
        g.translate(0,.004);
      }
    }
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
