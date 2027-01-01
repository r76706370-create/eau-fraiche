// The camera is orthographic. A unit is the width of the flacon.
export const WIDTH = 1.92, HEIGHT = 2.36;
const guard = (v, min, max) => Math.max(min, Math.min(max, v));

// The GPU and compatibility paths consume the same projected 3D surfaces.
export class SurfaceRenderer {
  constructor(canvas, mirror) {
    this.canvas = canvas;
    this.mirror = mirror;
    this.queue = [];
    this.vertices = new Float32Array(65536);
    this.textureCache = new WeakMap();
    try {
      this.gl = canvas.getContext("webgl", {
        alpha:true, antialias:true, premultipliedAlpha:true, depth:false, stencil:false,
        powerPreference:"high-performance", preserveDrawingBuffer:false
      });
      if (this.gl) this.initialize();
    } catch {
      const replacement=canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      this.canvas=canvas=replacement;
      this.gl=null;
    }
    if (!this.gl) {
      this.ctx = canvas.getContext("2d");
      this.ref = mirror.getContext("2d");
    }
    canvas.addEventListener("webglcontextlost", ev => {ev.preventDefault();this.lost=true});
    canvas.addEventListener("webglcontextrestored", () => {
      this.lost=false;
      this.textureCache = new WeakMap();
      this.initialize();
      window.dispatchEvent(new Event('resize'));
    });
  }
  initialize() {
    const gl = this.gl;
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      return s;
    };
    const vs = compile(gl.VERTEX_SHADER,`
      attribute vec3 position;
      attribute vec2 st;
      attribute vec3 paint;
      uniform float reflectPass, floorY;
      varying vec2 uv;
      varying vec3 colour;
      varying vec3 point;
      void main(){
        point=position;
        float y=mix(position.y,floorY+(floorY-position.y)*0.83,reflectPass);
        gl_Position=vec4(position.x/0.96, -y/1.18, -position.z*.22, 1.);
        uv=st;
        colour=paint;
      }`);
    const fs = compile(gl.FRAGMENT_SHADER,`
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform sampler2D tex;
      uniform float reflectPass, floorY, turn, time;
      varying vec2 uv;
      varying vec3 point;
      varying vec3 colour;
      void main(){
        vec2 st=uv;
        float k=floorY-point.y;
        float alpha=colour.y;
        if (reflectPass > .5){
          if(k<0. || k>.48)discard;
          // Two families of waves refract the mirrored facets at different speeds.
          float surface=k+point.x*point.x*.034;
          float wave=sin(surface*115.-time*2.7+point.x*4.);
          float fleck=sin(surface*294.+time*2.3-point.x*11.);
          st+=vec2(.014*(wave+fleck),.031*wave+.013*fleck);
          alpha*=.51*(1.-smoothstep(.0,.48,k))*(.81+.19*wave);
        }
        vec4 c=texture2D(tex,st);
        float ray=point.x + point.y*.37 + turn*.42;
        float spec = .22*exp(-abs(ray-.39)*14.)+.095*exp(-abs(ray+.30)*17.);
        // A narrow highlight travels across the cut glass as the light moves.
        float strip = abs(ray-.86*sin(time*.52));
        spec += .105*exp(-strip*22.);
        vec3 col=c.rgb*colour.x;
        col += (1.0-col)*spec*colour.z;
        if (reflectPass < .5 && k < .12) {
          float caustic=sin(point.x*29.+k*71.-time*2.03)+.62*cos(point.x*47.-k*115.+time*1.72);
          col+=vec3(.11,.18,.19)*smoothstep(.6,1.58,caustic)*(1.-smoothstep(.0,.12,k));
        }
        gl_FragColor=vec4(col,c.a*alpha);
      }`);
    const p = this.program = gl.createProgram();
    gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    this.buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    for(const [name,count,offset] of [["position",3,0],["st",2,12],["paint",3,20]]){
      const loc=gl.getAttribLocation(p,name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,count,gl.FLOAT,false,32,offset);
    }
    this.uniforms={};
    for (const key of ["reflectPass","turn","time","floorY"])
      this.uniforms[key]=gl.getUniformLocation(p,key);
    gl.uniform1i(gl.getUniformLocation(p,"tex"),0);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0,0,0,0);
  }
  texture(material) {
    if(this.textureCache.has(material))return this.textureCache.get(material);
    const gl=this.gl, t=gl.createTexture();
    this.textureCache.set(material,t);
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,material);
    for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
    const isPow2=n=>(n & n-1)===0;
    const mips=isPow2(material.width)&&isPow2(material.height);
    if(mips)gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    return t;
  }
  resize(unit) {
    const dpr=guard(window.devicePixelRatio || 1,1.35,2.4);
    const res=Math.min(1050,Math.round(unit*dpr*1.12));
    if(res===this.res)return;
    this.res=res;
    this.canvas.width=Math.round(res*WIDTH);
    this.canvas.height=Math.round(res*HEIGHT);
    if(this.gl)this.gl.viewport(0,0,this.canvas.width,this.canvas.height);
    else{
      this.mirror.width=Math.round(1.6*res*.7);
      this.mirror.height=Math.round(.54*res*.7);
    }
  }
  start(time,yaw,line) {
    this.time=time;
    this.line=line;
    this.cursor=0;
    this.queue.length=0;
    if(this.lost)return;
    if(this.gl){
      const gl=this.gl, u=this.uniforms;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.turn,Math.sin(yaw*2.));
      gl.uniform1f(u.floorY,line);
      gl.uniform1f(u.time,time);
    }else{
      const ctx=this.ctx;
      ctx.resetTransform();
      ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
      ctx.translate(this.canvas.width/2,this.canvas.height/2);
      ctx.scale(this.res,this.res);
    }
  }
  // Coordinates proceed clockwise from the top left of each exterior surface.
  quad(a,b,c,d,m,shade=1,opacity=1,shine=1,x=0,y=0,x2=1,y2=1) {
    if(opacity<.001 || this.lost)return;
    const ax=b[0]-a[0], ay=b[1]-a[1], bx=d[0]-a[0], by=d[1]-a[1];
    if(ax*by-ay*bx<.0000001)return;
    if(this.gl){
      let batch=this.queue[this.queue.length-1];
      if(!batch||batch.mat!==m){
        batch={mat:m,start:this.cursor/8,n:0};
        this.queue.push(batch);
      }
      const v=this.vertices;
      let i=this.cursor;
      function emit(p,u,w){
        v[i++]=p[0];v[i++]=p[1];v[i++]=p[2];
        v[i++]=u;v[i++]=w;
        v[i++]=shade;v[i++]=opacity;v[i++]=shine;
      }
      emit(a,x,y);emit(b,x2,y);emit(c,x2,y2);
      emit(a,x,y);emit(c,x2,y2);emit(d,x,y2);
      this.cursor=i;
      batch.n+=6;
    }else{
      const g=this.ctx;
      const bleed=.28/this.res;
      const s=1+Math.min(.33,bleed/Math.hypot(ax,ay));
      const t=1+Math.min(.33,bleed/Math.hypot(bx,by));
      g.save();
      g.transform(ax*s,ay*s,bx*t,by*t,a[0]-(s-1)*ax*.5,a[1]-(t-1)*by*.5);
      g.globalAlpha=opacity;
      g.drawImage(m,x*m.width,y*m.height,(x2-x)*m.width,(y2-y)*m.height,0,0,1,1);
      if(shade<.988||shade>1.01){
        g.fillStyle=shade<1?"#022744":"#fff";
        g.globalAlpha=opacity*Math.abs(1-shade);
        g.fillRect(0,0,1,1);
      }
      g.restore();
    }
  }
  finish(){
    if(this.lost)return;
    if(this.gl){
      const gl=this.gl;
      gl.bufferData(gl.ARRAY_BUFFER,this.vertices.subarray(0,this.cursor),gl.DYNAMIC_DRAW);
      for(const pass of [1,0]){
        gl.uniform1f(this.uniforms.reflectPass,pass);
        for(const b of this.queue){
          gl.bindTexture(gl.TEXTURE_2D,this.texture(b.mat));
          gl.drawArrays(gl.TRIANGLES,b.start,b.n);
        }
      }
    }else{
      const ctx=this.ref,w=this.mirror.width,h=this.mirror.height,s=this.res;
      ctx.clearRect(0,0,w,h);
      this.mirror.style.top=(50+100*this.line)+'%';
      const sourceY=this.canvas.height*.5+s*this.line;
      for(let y=0;y<h;y+=2){
        const wave=Math.sin(y/s*185-this.time*2.7)+.62*Math.sin(y/s*437+this.time*2.2);
        ctx.globalAlpha=.72*(1-y/h);
        ctx.drawImage(this.canvas,.16*s,sourceY-y*1.71+wave*3,1.6*s,5,wave*s*.009,y,w,2);
      }
    }
  }
}
