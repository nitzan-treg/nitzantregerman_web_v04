/* 09 · Tousle — Meshek Tzuriel */
NTMotion.register(9,"meshek-tzuriel",({gl,pass,surface,clamp,mix,floating})=>{
  // A shared guide bends a clump of fibres. Its spring is fast, while
  // pressure changes the resting direction for a little longer.
  const cols=154,rows=76,n=cols*rows;
  const guides=surface(cols,rows);
  const packed=floating?new Float32Array(n*4):new Uint8Array(n*4);
  const state=new Float32Array(n*8);
  let prevX=.5,prevY=.5,contact=false,quiet=10,cleared=false;
  function upload(){
    for(let i=0;i<n;i++){
      const k=i*4,j=i*8;
      // The guide can store more energy than a strand can bend through.
      // Preserve direction in both texture formats even for stacked taps.
      const x=state[j],y=state[j+1],q=x*x+y*y;
      const inv=q>1?1/Math.sqrt(q):1;
      const reach=inv*(2-inv);
      if(floating){
        packed[k]=x*reach;
        packed[k+1]=y*reach;
        packed[k+2]=state[j+6];
        packed[k+3]=state[j+7];
      }else{
        packed[k]=Math.round(128+x*reach*63.5);
        packed[k+1]=Math.round(128+y*reach*63.5);
        packed[k+2]=Math.round(clamp(state[j+6])*255);
        packed[k+3]=Math.round(128+clamp(state[j+7],-1,1)*127);
      }
    }
    gl.bindTexture(gl.TEXTURE_2D,guides.texture);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,cols,rows,gl.RGBA,floating?gl.FLOAT:gl.UNSIGNED_BYTE,packed);
    gl.bindTexture(gl.TEXTURE_2D,null);
  }
  // A short touch has too little travel to lay the nap. Spin the local
  // tips with a finite impulse instead. Separate touches have separate centres.
  let start=null,pressure=1;
  const taps=[];
  function trace(x,y,down,f,force){
    if(down){
      if(!start){start={x,y,t:f.t,moved:false};contact=false;}
      if(Math.hypot((x-start.x)*f.aspect,y-start.y)>.08)start.moved=true;
      pressure=force==null?1:.32+.84*force;
    }else{
      if(start&&!start.moved&&f.t-start.t<.165){
        taps.push({x:start.x,y:start.y,age:0,pressure});
        if(taps.length>6)taps.shift();
      }
      start=null;
    }
  }
  function twist(e,dt,aspect){
    e.age+=dt;
    const s=clamp(e.age/.46);
    const peak=Math.sin(Math.PI*s)**2;
    const reach=.136+.12*s;
    const x0=Math.max(0,Math.floor((e.x-2*reach/aspect)*cols));
    const x1=Math.min(cols,Math.ceil((e.x+2*reach/aspect)*cols));
    const y0=Math.max(0,Math.floor((e.y-2*reach)*rows));
    const y1=Math.min(rows,Math.ceil((e.y+2*reach)*rows));
    for(let row=y0;row<y1;row++)for(let col=x0;col<x1;col++){
      const x=((col+.5)/cols-e.x)*aspect/reach,y=((row+.5)/rows-e.y)/reach;
      const d2=x*x+y*y;
      if(d2>=4)continue;
      const j=(row*cols+col)*8;
      const a=e.pressure*peak*Math.exp(-1.42*d2);
      const swirl=dt*366*a/Math.sqrt(.08+d2);
      state[j+2]+=(.16*x-y)*swirl;
      state[j+3]+=(.16*y+x)*swirl;
      const lay=clamp(dt*15*a);
      state[j+6]=mix(state[j+6],1.,lay);
      state[j+7]=mix(state[j+7],-.57,lay);
    }
  }
  function brush(f){
    if(f.active>.014||taps.length) quiet=0;
    else quiet+=f.dt;
    if(quiet>6){
      contact=false;
      if(!cleared){state.fill(0);upload();cleared=true;}
      return;
    }
    cleared=false;
    const passes=Math.max(1,Math.ceil(f.dt*100)),dt=f.dt/passes;
    const press=clamp(f.press*1.25*pressure);
    const power=clamp(.86*f.active+.36*press);
    const radius=.141+.09*press;
    const flow=Math.sqrt(.37+f.vx*f.vx+f.vy*f.vy);
    const ax=f.vx/flow,ay=f.vy/flow;
    const stay=Math.exp(-dt*.99),drag=Math.exp(-dt*17.6);
    const spin=.48+.44*press+.15*Math.sin(f.t*1.73);
    const leap=Math.hypot((f.x-prevX)*f.aspect,f.y-prevY);
    if(!contact||leap>.33){prevX=f.x;prevY=f.y;}
    for(let s=0;s<passes;s++){
      const mx=mix(prevX,f.x,(s+1)/passes),my=mix(prevY,f.y,(s+1)/passes);
      for(let row=0;row<rows;row++){
        const dy=((row+.5)/rows-my)/radius;
        for(let column=0;column<cols;column++){
          const j=(row*cols+column)*8;
          const dx=((column+.5)/cols-mx)*f.aspect/radius;
          const d2=dx*dx+dy*dy;
          let push=0,ex=0,ey=0;
          const x=state[j],y=state[j+1];
          if(d2<4&&power>.005){
            push=power*Math.exp(-1.54*d2);
            const inv=1/Math.sqrt(d2+.199);
            const outward=.48-.4*press+.51*d2;
            ex=(outward*dx-spin*dy)*inv+.89*ax;
            ey=(outward*dy+spin*dx)*inv+.89*ay;
          }
          const lay=clamp(dt*27*push*push*press);
          state[j+4]=mix(state[j+4]*stay,ex,lay);
          state[j+5]=mix(state[j+5]*stay,ey,lay);
          state[j+6]=mix(state[j+6]*stay,1,lay);
          state[j+7]=mix(state[j+7]*stay,ax,lay);
          const l=column===0?j:j-8,r=column===cols-1?j:j+8;
          const u=row===0?j:j-8*cols,b=row===rows-1?j:j+8*cols;
          const sx=state[l]+state[r]+state[u]+state[b]-4*x;
          const sy=state[l+1]+state[r+1]+state[u+1]+state[b+1]-4*y;
          const rate=push*(1.26+.33*press);
          const tx=mix(state[j+4],ex*rate,push*.69+.31);
          const ty=mix(state[j+5],ey*rate,push*.69+.31);
          state[j+2]=state[j+2]*drag+dt*(246*(tx-x)+88*sx);
          state[j+3]=state[j+3]*drag+dt*(246*(ty-y)+88*sy);
        }
      }
      for(let i=taps.length-1;i>=0;i--){
        twist(taps[i],dt,f.aspect);
        if(taps[i].age>=.46)taps.splice(i,1);
      }
      for(let j=0;j<state.length;j+=8){
        state[j]+=state[j+2]*dt;
        state[j+1]+=state[j+3]*dt;
      }
    }
    prevX=f.x;prevY=f.y;contact=power>.01;
    upload();
  }
  const field=pass(`
    uniform sampler2D brush;
    float textureNoise(vec2 p){
      vec2 i=floor(p),s=fract(p);
      s=s*s*(3.-2.*s);
      return mix(mix(hash21(i),hash21(i+vec2(1,0)),s.x),
                 mix(hash21(i+vec2(0,1)),hash21(i+vec2(1)),s.x),s.y)-.5;
    }
    void main(){
      vec2 p=(vTex-.5)*vec2(aspect,1.);
      float a=t*.217;
      float x=p.x*mix(1.,.74,smoothstep(1.63,3.45,aspect));
      float u=3.71*x+.53*a;
      float v=3.12*p.y-.46*a;
      float curl=.67*sin(u-.62*v)+.47*cos(2.34*x-1.1*a+1.2*p.y);
      float front=3.65*p.y+2.32*x-1.06*cos(u+.36*v)+.37*sin(5.38*p.y-.71*a);
      float tilt=sin(front+.38*sin(.73*a))-.73*cos(3.33*x+.41*v-.76*a);
      float bend=-.35+1.25*tilt+.31*cos(7.9*p.y-1.33*a+.58);
      vec2 grain=p+vec2(.045*sin(.43*a+front),.071*curl);
      float trace=textureNoise(grain*vec2(12,21));
      float comb=.088*sin(31.*p.y+8.*p.x+curl*5.3+.37*a);
      comb+=.06*sin(52.*p.y+17.*p.x-3.11*tilt-.77*a);
      bend+=comb+.21*trace+.108*textureNoise(grain*vec2(37,35));
      vec2 axis=vec2(cos(bend),sin(bend));
      float sun=.41+.29*sin(front-.48+.31*cos(a*.69))+.23*cos(3.11*x-1.83*p.y-.63*a)+.103*trace;
      float seam=p.y+.21*x-.2*cos(u+.47*v)+.09*sin(5.4*x-.71*a+.61*p.y);
      float gold=bell(seam*5.33)*(.67+.32*cos(2.*x-.57*a+.39*curl));
      vec4 force=texture(brush,vTex);
      ${floating?"":"force.xy=(force.xy*255.-128.)/63.5;force.w=(force.w*255.-128.)/127.;"}
      vec2 delta=(vTex-pen.xy)*vec2(aspect,1.)/(.141+.066*pen.w);
      float push=pen.z*exp(-1.54*dot(delta,delta));
      vec2 lean=axis*(1.-.47*push-.31*force.z)+force.xy;
      lean+=.18*force.z*vec2(-force.y,force.x)*sin(23.*curl+3.*front);
      axis=lean*inversesqrt(dot(lean,lean)+.097);
      // Stroking with or against the pile exposes opposite sides of a
      // filament. The direction persists while the undercoat recovers.
      sun+=.11*push-.23*force.z+.17*dot(force.xy,vec2(.7,-.71))+.54*force.w+.34*max(0.,force.w);
      gold=mix(gold,smoothstep(-.72,.20,force.w),sat(force.z*1.24+.14*push));
      pixel=vec4(.5+.46*axis,sat(sun*.72),gold);
    }
  `,true);
  const nap=`
    uniform sampler2D guide;
    vec3 shade(vec4 field,float height,float variation){
      vec2 axis=(field.xy-.5)*2.;
      float sun=field.z/.72;
      float gold=field.w;
      float flash=bell(dot(axis,vec2(.55,.84))*3.7);
      float glow=bell((axis.y+.36)*2.);
      float l=.65*sun+.105*glow+.24*flash+.157*variation+.265*(height-.56);
      vec3 color=mix(deep*vec3(.37,.46,.42),mid,smoothstep(.02,.82,l));
      color=mix(color,mix(accent,tint,sat(1.5*l-.42)),gold*(.32+.6*glow));
      color=mix(color,mix(soft,tint,gold),smoothstep(.69,1.2,l));
      color=mix(color,mix(tint,white,.48),smoothstep(.97,1.38,sun)*.74);
      color=mix(color,mix(tint,white,.38),flash*height*height*.69);
      return color;
    }
  `;
  const ground=pass(nap+`
    void main(){
      vec4 f=texture(guide,vTex);
      pixel=vec4(shade(f,.35,0.),0.);
    }
  `,true);
  const hairs=pass(`
    in vec4 colour;
    in vec2 strand;
    void main(){
      float v=abs(strand.x);
      float a=(1.-smoothstep(.12,1.,v))*(1.-smoothstep(.9,1.,strand.y));
      pixel=vec4(colour.rgb,a*colour.a);
    }
  `,true,nap+`
    uniform int count, steps;
    uniform bool flyaway;
    uniform float width;
    out vec4 colour;
    out vec2 strand;
    void main(){
      int slot;
      vec2 corner=quadCorner(slot);
      int root=slot%count;
      int segment=slot/count;
      float h=(float(segment)+.5+.5*corner.x)/float(steps);
      if(flyaway) root+=135700;
      uvec2 index=uint(root+1)*uvec2(3242174889u,2447445414u);
      vec2 sampleAt=vec2(index)*(1./4294967296.);
      vec2 scale=vec2(aspect,1.);
      vec2 p=sampleAt*(scale+.31)-.155;
      vec4 f=texture(guide,p/scale);
      vec2 axis=(f.xy-.5)*2.;
      vec2 across=vec2(-axis.y,axis.x);
      float one=hash21(sampleAt*78.19);
      float two=hash21(sampleAt*141.3);
      float three=hash21(sampleAt*115.5);
      float len=.065+one*.067;
      float arc=two*.32-.19;
      float slope=(three-.5)*.24;
      if(flyaway){
        len*=1.4;
        arc=arc*2.12+.12*sin(three*13.+t*.65);
        slope*=1.23;
      }
      vec2 tangent=axis+across*(slope+2.*h*arc)+.0005;
      vec2 normal=normalize(vec2(-tangent.y,tangent.x));
      p+=len*h*(axis+across*(slope+h*arc));
      float size=.73+width*(1.-.8*h)*(.82+.34*two);
      if(flyaway)size=.68+(.22+res.y*.00062)*(1.-h*.58);
      p+=normal*corner.y*size/res.y;
      gl_Position=vec4(p/scale*2.-1.,0.,1.);
      vec4 tilt=f;
      tilt.xy=.5+.46*normalize(tangent);
      vec3 color=shade(tilt,h,one+three-.93);
      colour=vec4(color,.73*(1.-.40*h));
      if(flyaway){
        float glint=bell((h-.61+.29*sin(t*.69+one*8.6+3.*tangent.x))*6.4);
        float light=smoothstep(.31,.81,f.z/.72+.25*f.w);
        float shine=sq(bell(dot(normal,vec2(-.74,.67))*1.61));
        vec3 strandTone=mix(soft,mix(tint,white,.46),sat(glint+.48*light));
        strandTone=mix(strandTone,deep*vec3(.35,.4,.3),smoothstep(.77,.94,three)*(1.-glint));
        float alpha=(.18+.40*glint+.19*shine)*smoothstep(.08,.47,h);
        colour=vec4(strandTone,alpha*(.35+.61*light));
      }
      strand=vec2(corner.y,h);
    }
  `);
  const soften=pass(`
    uniform sampler2D inputMap;
    void main(){
      vec2 d=.57/res, r=vec2(-d.x,d.y);
      pixel=.25*(texture(inputMap,vTex+d)+texture(inputMap,vTex-d)+
        texture(inputMap,vTex+r)+texture(inputMap,vTex-r));
    }
  `,true);
  const render=pass(`
    uniform sampler2D groom, shortFocus, longFocus;
    vec3 paint(vec2 uv){
      vec2 d=.39/res,r=vec2(-d.x,d.y);
      vec3 clear=.25*(texture(groom,uv+d)+texture(groom,uv-d)+
        texture(groom,uv+r)+texture(groom,uv-r)).rgb;
      vec2 p=(uv-.5)*vec2(aspect,1.);
      float depth=p.y+.15*p.x-.16*cos(3.61*p.x+.12*t);
      vec2 point=(uv-pen.xy)*vec2(aspect,1.);
      float dof=smoothstep(.04,.49,abs(depth))*(1.-pen.z*exp(-dot(point,point)*5.));
      vec3 under=mix(texture(shortFocus,uv).rgb,texture(longFocus,uv).rgb,smoothstep(.26,1.,dof));
      vec3 base=mix(clear,under,.12+.81*dof);
      // The alpha channel counts the projected pile. Partings cast a
      // narrow shadow. Raised tips catch the grazing light from above.
      vec2 offset=vec2(.019/aspect,.024);
      float high=texture(longFocus,uv).a;
      float back=texture(longFocus,uv-offset).a;
      float front=texture(longFocus,uv+offset).a;
      float fringe=texture(shortFocus,uv).a;
      float shape=(front-back)*.39+(high-.33)*.34+(fringe-high)*.125;
      base=mix(base,deep*vec3(.24,.31,.34),sat(-shape*1.32));
      return mix(base,mix(tint,white,.28),sat(shape*.98));
    }
  `);
  let guide,image,count,steps,width,weight;
  let levels=[];
  return {
    trace,
    resize(f){
      guide?.destroy();
      image?.destroy();
      const w=gl.canvas.width,h=gl.canvas.height;
      guide=surface(Math.round(clamp(204*f.aspect,128,940)),204);
      image=surface(w,h,{half:false});
      levels.forEach(level=>level.destroy());
      levels=Array.from({length:3},(_,i)=>surface(Math.max(1,w>>(i+1)),Math.max(1,h>>(i+1)),{half:false}));
      count=Math.round(Math.min(99000,(11400+7600*f.aspect+w*h*.024))*f.quality**.84);
      steps=f.quality<.67?2:3;
      width=clamp(7.5*(w+.31*h)/count/.1,.8,5.64);
      weight=clamp(8.6*(w+.31*h)/(count*(.73+.59*width)),.025,.26);
    },
    draw(f){
      brush(f);
      field.into(f,guide);
      field.input("brush",0,guides);
      field.draw();
      ground.into(f,image);
      ground.input("guide",0,guide);
      ground.draw();
      hairs.into(f,image);
      hairs.input("guide",0,guide);
      gl.uniform1i(hairs.loc("flyaway"),0);
      gl.uniform1i(hairs.loc("count"),count);
      gl.uniform1i(hairs.loc("steps"),steps);
      gl.uniform1f(hairs.loc("width"),width);
      gl.enable(gl.BLEND);
      gl.blendColor(0,0,0,weight);
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.CONSTANT_ALPHA,gl.ONE);
      hairs.quads(count*steps);
      const longCount=Math.round(count*.047);
      const longSteps=f.quality>.65?6:4;
      gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
      gl.uniform1i(hairs.loc("flyaway"),1);
      gl.uniform1i(hairs.loc("count"),longCount);
      gl.uniform1i(hairs.loc("steps"),longSteps);
      hairs.quads(longCount*longSteps);
      gl.disable(gl.BLEND);
      for(let i=0;i<levels.length;i++){
        soften.into(f,levels[i]);
        soften.input("inputMap",0,i===0?image:levels[i-1]);
        soften.draw();
      }
      render.use(f);
      render.input("shortFocus",1,levels[0]);
      render.input("longFocus",2,levels[2]);
      render.input("groom",0,image);
      render.draw();
    }
  };
});
