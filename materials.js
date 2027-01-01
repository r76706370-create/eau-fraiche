// Build local surface maps once at load time. The cap uses a clear centre
// so the moving atomizer remains visible behind the polished glass.
const map = (w,h,draw) => {
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const g=c.getContext('2d');
  g.imageSmoothingQuality='high';
  draw(g,w,h);
  return c;
};
const image = src => new Promise((ok,fail)=>{
  const im=new Image();
  im.onload=()=>ok(im);
  im.onerror=fail;
  im.src=src;
});
function ramp(ctx,points,x=1,y=0){
  const grad=ctx.createLinearGradient(0,0,x,y);
  points.forEach(([n,rgb])=>grad.addColorStop(n,rgb));
  return grad;
}

export async function materials(){
  const [glass,box]=await Promise.all([image("crystal.webp"),image("aqua.webp")]);
  const m={};
  // Left and right outlines follow the sawteeth of the pressed glass.
  const bodyProfile=[[0,0],[.027,0],[.041,.009]];
  for(let i=0;i<11;i++){
    const p=(70+79.45*i)/974;
    bodyProfile.push([p-.013,0],[p+.002,0],[p+.04,.02]);
  }
  bodyProfile.push([.951,.007],[.973,.013],[.989,.04],[1,.062]);
  const capProfile=[[0,.049],[.022,.032],[.095,0],[.151,0],[.24,.025]];
  for(let i=0;i<4;i++){
    const p=.296+.201*i;
    capProfile.push([p,0],[p+.05,0],[p+.14,.023]);
  }
  capProfile[capProfile.length-1]=[.959,.014];
  capProfile.push([.985,.012],[1,.021]);
  m.bodyProfile=bodyProfile;
  m.capProfile=capProfile;
  function crystal(cap,back=false){
    return map(1024,cap?512:1024,(ctx,w,h)=>{
      const curve=cap?capProfile:bodyProfile;
      ctx.beginPath();
      curve.forEach(([y,inset])=>ctx.lineTo(w*inset,h*y));
      [...curve].reverse().forEach(([y,inset])=>ctx.lineTo(w*(1-inset),h*y));
      ctx.closePath();
      ctx.clip();
      ctx.save();
      if(back){ctx.translate(w,0);ctx.scale(-1,1)}
      const src=cap?[51,55,922,398]:[47,513,931,972];
      ctx.drawImage(glass,...src,0,0,w,h);
      ctx.restore();
      ctx.scale(w,h);
      const liquid=ramp(ctx,cap?[[0,"#1078b700"],[.56,"#4bbaf41f"],[1,"#13589946"]]:[[0,"#014a8000"],[.27,"#4daff71a"],[.68,"#72d7ff32"],[1,"#006fb83b"]],0,1);
      ctx.fillStyle=liquid;ctx.fillRect(0,0,1,1);
      if (back) {
        ctx.fillStyle="rgba(90,194,228,.22)";
        ctx.fillRect(0,0,1,1);
        ctx.fillStyle=ramp(ctx,[[0,"#b6e4ef00"],[.3,"#a4ddecbb"],[1,"#88d2e300"]],0,.94);
        ctx.fillRect(.095,.064,.81,.82);
      }
      ctx.globalCompositeOperation="destination-out";
      ctx.fillStyle=cap?"rgba(0,0,0,.81)":back?"rgba(0,0,0,.35)":"rgba(0,0,0,.24)";
      ctx.beginPath();
      if(cap){
        ctx.moveTo(.153,.158);
        ctx.quadraticCurveTo(.50,.26,.85,.153);
        ctx.quadraticCurveTo(.907,.133,.907,.244);
        ctx.lineTo(.907,.854);ctx.lineTo(.093,.854);ctx.lineTo(.093,.24);
        ctx.quadraticCurveTo(.091,.142,.153,.158);
      }else{
        ctx.moveTo(.103,.109);ctx.lineTo(.34,.1);ctx.lineTo(.34,.185);ctx.lineTo(.663,.185);
        ctx.lineTo(.665,.1);ctx.lineTo(.9,.1);ctx.lineTo(.9,.85);
        ctx.quadraticCurveTo(.51,.833,.106,.855);
      }
      ctx.closePath();ctx.fill();
    });
  }
  m.front=crystal(false);m.back=crystal(false,true);m.cap=crystal(true);
  for (const [part,area,h] of [
    ["carton",[323,19,690,988],1024], ["edge",[1081,320,157,685],1024],
    ["capEdge",[1081,24,157,294],512]
  ])m[part]=map(part==="carton"?1024:256,h,(ctx,w,h)=>ctx.drawImage(box,...area,0,0,w,h));
  m.spine=map(512,1024,(ctx,w,h)=>{
    ctx.drawImage(m.carton,19,0,477,1024,0,0,w,h);
    ctx.drawImage(m.carton,72,525,442,270,0,45,w,262);
    ctx.drawImage(m.carton,40,551,441,168,0,863,w,161);
    ctx.fillStyle=ramp(ctx,[[0,"#042a5266"],[1,"#327fab18"]],w,0);
    ctx.fillRect(0,0,w,h);
  });
  // Two faces of die-cut folding boxboard. The print and uncoated stock
  // have different grain. The maps are made once, before the first frame.
  let grainSeed=6230987;
  const rand=()=>((grainSeed=Math.imul(grainSeed,1664525)+1013904223>>>0)/4294967296);
  function stock(ctx,w,h,raw=false){
    const im=ctx.getImageData(0,0,w,h),data=im.data;
    let streak=0;
    for(let i=0;i<data.length;i+=4){
      streak=streak*.67+(rand()-.5)*8;
      const n=(rand()+rand()-1)*(raw?22:9)+streak;
      for(let j=0;j<3;j++)data[i+j]+=n;
    }
    ctx.putImageData(im,0,0);
    ctx.lineWidth=.85;
    for(let i=0;i<w*h/156;i++){
      const x=rand()*w,y=rand()*h;
      ctx.strokeStyle=i%3?"#fffaeb50":"#69584236";
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo(x+2+rand()*9,y+(rand()-.5)*5);
      ctx.stroke();
    }
  }
  function score(g,w,h,edges){
    g.fillStyle=ramp(g,edges,0,h);
    g.fillRect(0,0,w,h);
  }
  m.lid=map(1024,384,(g,w,h)=>{
    g.drawImage(m.carton,24,490,980,348,0,0,w,h);
    g.fillStyle="#113d691a";g.fillRect(0,0,w,h);
    stock(g,w,h);
    score(g,w,h,[[0,"#00213a9c"],[.013,"#bae1fc44"],[.044,"#fff0"],[.965,"#fff0"],[.989,"#05243f55"],[1,"#e8ffffba"]]);
  });
  m.lip=map(1024,128,(g,w,h)=>{
    g.drawImage(m.lid,0,110,1024,128,0,0,w,h);
    score(g,w,h,[[0,"#a6d9fcaa"],[.03,"#fff2"],[.74,"#10325022"],[.966,"#04243b69"],[1,"#d4ebf9b9"]]);
  });
  m.lining=map(1024,384,(g,w,h)=>{
    g.fillStyle=ramp(g,[[0,"#d4cfc5"],[.36,"#f2eee7"],[.72,"#f6f2e9"],[1,"#d8d1c1"]],w,h);
    g.fillRect(0,0,w,h);stock(g,w,h,true);
    score(g,w,h,[[0,"#4d3e2caf"],[.011,"#fffcdd91"],[.02,"#7e756559"],[.055,"#96846b16"],[.65,"#fff0"],[.9,"#91857030"],[.99,"#3d3528ad"],[1,"#ebe7e0"]]);
  });
  m.interior=map(512,512,(g,w,h)=>{
    g.fillStyle=ramp(g,[[0,"#c6c1b6"],[.065,"#958f84"],[.22,"#68655e"],[.8,"#474642"],[1,"#34302e"]],0,h);
    g.fillRect(0,0,w,h);stock(g,w,h,true);
  });
  m.core=map(128,8,(g,w,h)=>{
    g.fillStyle=ramp(g,[[0,"#9f988a"],[.26,"#eae6d9"],[.79,"#ebe7db"],[1,"#93897e"]],0,h);
    g.fillRect(0,0,w,h);stock(g,w,h,true);
  });

  m.top=map(1024,256,(g,w,h)=>{
    g.translate(w,0);g.rotate(Math.PI/2);
    g.drawImage(box,1081,24,156,980,0,0,h,w);
    g.drawImage(box,1081,600,156,97,0,w*.278,h,w*.075);
  });
  m.shoulder=map(512,128,(g,w,h)=>{
    g.fillStyle=ramp(g,[[0,'#eafaff'],[.04,'#03608a'],[.08,'#a5efff'],[.74,'#63c5ef'],[.94,'#0174a2'],[.96,'#fff'],[1,'#213d55']],0,h);
    g.fillRect(0,0,w,h);
  });
  // A cylindrical studio reflection map, with broad light panels and dark flags.
  m.chrome=map(512,256,(g,w,h)=>{
    const stops=[[0,"#2f424d"],[.022,"#f2fcff"],[.055,"#778593"],[.096,"#acb8bb"],[.134,"#4d4c50"],
      [.21,"#a8b2b9"],[.229,"#f2fcff"],[.25,"#fff"],[.296,"#fff"],[.307,"#dde6e5"],
      [.401,"#99a5af"],[.444,"#eef5f7"],[.486,"#93979b"],[.59,"#5a6168"],[.64,"#474649"],
      [.718,"#262b31"],[.761,"#484c51"],[.8,"#a3b1b8"],[.857,"#fff"],[.91,"#dde3e5"],[.943,"#667079"],[1,"#182427"]];
    g.fillStyle=ramp(g,stops,w,0);g.fillRect(0,0,w,h);
    g.fillStyle=ramp(g,[[0,"#0a1e30"],[.009,"#fffffffb"],[.038,"#ffffff9a"],[.075,"#001a261b"],[.52,"#c0d8e200"],[.95,"#15273c39"],[.972,"#ffffffca"],[1,"#192737"]],0,h);
    g.fillRect(0,0,w,h);
  });
  m.silver=map(256,256,(g,w,h)=>{
    g.fillStyle=ramp(g,[[0,"#ffffff"],[.37,"#c5ced4"],[.6,"#fff"],[.81,"#9da7ae"],[1,"#faf9f2"]],w,h);
    g.fillRect(0,0,w,h);
  });
  m.nozzle=map(128,128,g=>{
    const f=g.createRadialGradient(64,65,4,64,64,63);
    for(const [p,c] of [[0,"#000"],[.27,"#101010"],[.33,"#9cabb4"],[.43,"#f1f8fb"],[.7,"#d4e4ed"],[.77,"#7f909c"],[.83,"#fff"],[.92,"#313944"],[1,"#122a39"]])f.addColorStop(p,c);
    g.beginPath();g.arc(64,64,64,0,Math.PI*2);g.fillStyle=f;g.fill();
  });
  m.tube=map(64,64,(g,w,h)=>{
    g.fillStyle=ramp(g,[[0,"#065176"],[.2,"#b7ddec"],[.45,"#effaff"],[.8,"#167095b5"],[1,"#326788cc"]],w,0);
    g.fillRect(0,0,w,h);
  });
  return m;
}
