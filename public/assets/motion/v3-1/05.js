/* 05 — Threshold / Cellcom FiberTV
 * A flexible display. Press through the lit surface to drive bending
 * waves. Each pixel in the original grid travels with the sheet.
 */
NTMotion.register(5,"cellcom-fiber",({gl,pass,pair,clamp,mix})=>{
  const h=1/120;
  let w,l,density,spanX,spanY,aspect;
  let height,velocity,laplace,loss;
  let activeUntil=0,upload=true;
  let remainder=0,inputX=0,inputY=0,down=false;
  const slit={value:0,rate:0,previous:0,closing:false,x:0,y:0,u:0,v:0};
  const at=(x,y)=>x+y*w;

  function prepare(f){
    // Transfer the current wave when resizing. Preserve the physical
    // spacing through a quality switch and anchor x to the same part
    // of the page when the viewport changes aspect.
    const old=activeUntil?{w,l,spanX,spanY,density,height,velocity,aspect}:null;
    aspect=f.aspect;
    density=clamp(Math.round(78*Math.pow(f.quality,.68)),37,78);
    density=Math.max(12,Math.min(density,Math.floor(680/(aspect+.7))));
    w=Math.ceil((aspect+.67)*density)+1;
    l=Math.ceil(1.76*density)+1;
    spanX=(w-1)/density;
    spanY=(l-1)/density;
    const count=w*l;
    height=new Float32Array(count);
    velocity=new Float32Array(count);
    laplace=new Float32Array(count);
    loss=new Float32Array(count);
    upload=true;
    if(!old){remainder=0;down=false;}
    for(let y=0;y<l;y++){
      for(let x=0;x<w;x++){
        const edge=Math.min(x,w-1-x,y,l-1-y)/density;
        const bound=clamp(1-edge/.29);
        loss[at(x,y)]=Math.exp(-(2.24+45*bound*bound)*h);
      }
    }
    if(old){
      const ratio=old.aspect/aspect;
      slit.x/=ratio;
      slit.u/=ratio;
      function resample(array,i,a,b){
        return mix(mix(array[i],array[i+1],a),mix(array[i+old.w],array[i+old.w+1],a),b);
      }
      for(let y=2;y<l-2;y++){
        const ny=((y/density-spanY*.5)+old.spanY*.5)*old.density;
        if(ny<1||ny>=old.l-1)continue;
        const top=Math.floor(ny),b=ny-top;
        for(let x=2;x<w-2;x++){
          const nx=((x/density-spanX*.5)*ratio+old.spanX*.5)*old.density;
          if(nx<1||nx>=old.w-1)continue;
          const left=Math.floor(nx),a=nx-left;
          const i=top*old.w+left,j=at(x,y);
          height[j]=resample(old.height,i,a,b);
          velocity[j]=resample(old.velocity,i,a,b);
        }
      }
      // Seed the previous curvature. Zero would add an impulse to the
      // entire sheet after a resolution change.
      for(let y=1;y<l-1;y++)for(let x=1;x<w-1;x++){
        const i=at(x,y);
        laplace[i]=height[i+1]+height[i-1]+height[i+w]+height[i-w]-4*height[i];
      }
      inputX=((inputX/old.density-old.spanX*.5)/ratio+spanX*.5)*density;
      inputY=(inputY/old.density-old.spanY*.5+spanY*.5)*density;
    }
  }
  // Lift under the pointer, push through on press. A resting finger
  // also excites a small periodic wave, like a transmitter.
  function pressure(f,time){
    // Let the slit close at its release point, even when the mouse is
    // already on its way across the screen.
    const renewed=slit.closing && f.press>slit.previous+.00001;
    if(f.press<slit.previous-.00001)slit.closing=true;
    else if(f.press>slit.previous+.00001)slit.closing=false;
    slit.previous=f.press;
    slit.rate+=h*(281*(clamp(f.press*1.24)-slit.value)-24.3*slit.rate);
    slit.value+=h*slit.rate;
    if(f.active<.0001)return;
    const phase=.29*time;
    const x=(f.x-.5)*aspect,y=f.y-.5;
    let a=x,b=y;
    for(let i=0;i<4;i++){
      const v=b+.325*a+.17*Math.sin(2.63*a+phase+.67*b)+.13*Math.cos(phase*.7);
      const z=.27*Math.exp(-12.5*v*v)-.083+.066*Math.sin(3.2*b-1.63*a-phase*1.4);
      a=x-.16*z;b=y+.49*z;
    }
    const cx=(a+.5*spanX)*density,cy=(b+.5*spanY)*density;
    inputX=cx;inputY=cy;
    if(!slit.closing){
      slit.x=x;slit.y=y;slit.u=a;slit.v=b;
    }
    let impact=0;
    // A second tap can arrive before filtered pressure has returned
    // to zero. A new rising edge still sends a distinct travelling wave.
    if(down ? renewed : f.press>.13){
      impact=down ? -1.04 : -1.42;
      down=true;
    }
    if(down && f.press<.09){down=false;impact=.78;}
    const s=.093+.013*f.press;
    const radius=s*density;
    const force=f.active*mix(11.8+f.energy*4.3,-15.1-6.7*Math.sin(time*16),f.press);
    const reach=radius*3.2;
    const x0=Math.max(2,Math.floor(cx-reach)),x1=Math.min(w-3,Math.ceil(cx+reach));
    const y0=Math.max(2,Math.floor(cy-reach)),y1=Math.min(l-3,Math.ceil(cy+reach));
    for(let y=y0;y<=y1;y++){
      for(let x=x0;x<=x1;x++){
        const p=(x-cx)/radius,q=(y-cy)/radius;
        const wake=2.8*f.energy*(p*f.vx+q*f.vy);
        const r2=p*p+q*q,profile=Math.exp(-r2);
        // A wave arriving between frames gets a separate velocity kick.
        const j=at(x,y);
        velocity[j]+=(impact*(1-.65*r2)+(force+wake)*h)*profile;
      }
    }
  }
  // The time difference of the Laplacian gives viscosity. This keeps
  // the 13-point plate step to two visits per cell with no scratch field.
  function integrate(z,u,lap,decay,n,m,rate){
    const tension=(.58*rate)**2;
    const flex=tension*(.0032*rate)**2;
    for(let y=1;y<m-1;y++){
      const start=y*n+1,end=(y+1)*n-1;
      for(let i=start;i<end;i++){
        const current=z[i+1]+z[i-1]+z[i+n]+z[i-n]-4*z[i];
        u[i]+=3.1*(current-lap[i]);
        lap[i]=current;
      }
    }
    for(let y=2;y<m-2;y++){
      const start=y*n+2,end=(y+1)*n-2;
      for(let i=start;i<end;i++){
        const bending=lap[i+1]+lap[i-1]+lap[i+n]+lap[i-n]-4*lap[i];
        u[i]=(u[i]+h*(tension*lap[i]-flex*bending-39*z[i]))*decay[i];
        z[i]+=h*u[i];
      }
    }
  }
  function evolve(f){
    if(f.active>.02)activeUntil=f.t+6;
    if(!activeUntil)return;
    if(f.t>=activeUntil){
      height.fill(0);velocity.fill(0);laplace.fill(0);
      activeUntil=remainder=0;
      upload=true;
      return;
    }
    remainder+=f.dt;
    while(remainder+1e-9>=h){
      remainder-=h;
      pressure(f,f.t-remainder);
      integrate(height,velocity,laplace,loss,w,l,density);
      upload=true;
    }
  }
  const slide=`
    uniform sampler2D displacement;
    uniform vec3 domain;
    out vec2 coordinate;
    out vec3 altitude;
    out vec3 gradient;
    float wave(ivec2 p) {
      return texelFetch(displacement,clamp(p,ivec2(0),textureSize(displacement,0)-1),0).r;
    }
    void main(){
      ivec2 count=textureSize(displacement,0);
      ivec2 cell=ivec2(gl_VertexID%count.x,gl_VertexID/count.x);
      vec2 p=vec2(cell)/domain.z-.5*domain.xy;
      float a=.29*t;
      float curve=2.63*p.x+a+.67*p.y;
      float v=p.y+.325*p.x+.17*sin(curve)+.13*cos(.7*a);
      vec2 dv=vec2(.325,1.)+.17*cos(curve)*vec2(2.63,.67);
      float y=3.2*p.y-1.63*p.x-a*1.4;
      float mound=.27*exp(-12.5*v*v);
      float z=mound-.083+.066*sin(y);
      vec2 dz=-25.*v*mound*dv+.066*cos(y)*vec2(-1.63,3.2);
      float ripple=wave(cell);
      ivec2 dx=ivec2(1,0),dy=ivec2(0,1);
      vec2 slope=vec2(wave(cell+dx)-wave(cell-dx),wave(cell+dy)-wave(cell-dy))*.5*domain.z;
      z+=ripple;
      dz+=slope;
      vec2 screen=p+vec2(.16,-.49)*z;
      gl_Position=vec4(2.*screen/vec2(aspect,1.),0.,1.);
      coordinate=p;
      altitude=vec3(z,ripple,v);
      gradient=vec3(dz,length(slope));
    }
  `;
  const silk=pass(`
    in vec2 coordinate;
    in vec3 altitude;
    in vec3 gradient;
    uniform vec4 source;
    uniform float gate;
    uniform sampler2D history;
    float lights(vec2 grid,float sharp){
      vec2 cell=fract(grid)-.5;
      vec2 stepSize=fwidth(grid);
      float sigma=mix(.42,.089,sharp);
      vec2 variance=sigma*sigma+stepSize*stepSize*.082;
      float lens=.012/sqrt(variance.x*variance.y);
      float point=exp(-.5*dot(cell*cell,1./variance))*lens;
      float coverage=1.-smoothstep(.28,.92,max(stepSize.x,stepSize.y));
      // At high defocus adjacent lights blend into a continuous field.
      coverage*=smoothstep(.015,.46,sharp);
      return mix(.0754,point,coverage);
    }
    void main(){
      vec2 p=coordinate;
      vec3 n=normalize(vec3(-gradient.xy,1.));
      vec3 view=normalize(vec3(-.16,.49,1.));
      vec3 r=reflect(-view,n);
      float energy=sat(gradient.z*.76+1.55*abs(altitude.y));
      vec2 here=(gl_FragCoord.xy/res-pen.xy)*vec2(aspect,1.);
      float contact=pen.z*bell(length(here)*6.);
      float bright=bell((gradient.z-.31)*7.)*sat(6.*gradient.z);
      float z=altitude.x,v=altitude.z;
      float roll=sin(.297*t);
      vec2 screen=gl_FragCoord.xy/res;
      float heading=hero*bell((screen.x-.5)*4.7)*bell((screen.y-.38)*5.3);
      float key=r.y+.32*r.x+.1*roll;
      float silkLight=bell((key+.23)*2.7);
      float streak=bell((key+.19)*18.);
      float crossLight=bell((.88*r.x+.45*r.y-.22)*3.4);
      float glow=bell((v+.1)*4.5);
      // Light leaks from the far side of the curved display. A soft
      // strip overtakes the columns at a slight angle to the fold.
      float wave=v-.16+.24*sin(p.x*2.4+.91*t+.76*r.x)+.18*r.y;
      float spill=bell(wave*3.6);
      float slit=bell((wave+.037)*57.);
      float lower=.53+.43*cos(.39*t-.97+p.y*3.+p.x*1.51);
      vec3 dark=mix(deep*.21,deep,.39+.4*sin(.38*t+p.x*1.57));
      vec3 c=mix(dark,mid,.043+.48*glow+.2*silkLight);
      c=mix(c,accent,.39*crossLight+.12*silkLight);
      c=mix(c,soft,.42*silkLight*glow+.095*streak);
      c=mix(c,mid,.46*spill);
      c=mix(c,accent,.4*spill*lower);
      c+=.17*soft*lower*slit;
      c=mix(c,deep*.75,pen.w*contact*.78);
      c=mix(c,mid,.31*energy);
      float density=clamp(cssSize.y/9.3,36.,113.);
      vec2 local=mix(p-source.xy,(screen-.5)*vec2(aspect,1.)-source.zw,.48);
      // On the approach to the opening the original display stretches.
      float open=smoothstep(.025,1.,gate);
      float reach=mix(.042,.142,open)*(.99+.063*sin(3.7*t));
      vec2 oval=rot(.18*sin(t*1.4))*local;
      oval*=vec2(.96+.05*sin(1.53*t),1.07+.09*cos(1.91*t));
      float radius=length(oval)/reach;
      float hole=radius+.19*gradient.z+.18*altitude.y+.026*sin(29.*p.x+3.*t);
      float drawIn=open*bell(radius*.46);
      vec2 grid=(p-drawIn*rot(.28*drawIn)*local*.68)*density;
      float focus=bell(7.1*(z-.121-.073*roll-.057*sin(p.x*3.+t*.28)));
      // The tall artwork can afford a very shallow depth of field.
      // Keep part of the travelling lattice in focus on the short crop.
      float passline=.16*sin(2.86*p.x-.31*t)-.18+.12*cos(.45*t);
      float shelf=bell((p.y-passline)*3.4);
      float rim=hero*bell((v+.075)*2.5);
      focus=max(focus,hero*(.21+.66*shelf+.13*rim));
      focus=mix(focus,.93,sat(energy+.46*contact));
      float nav=hero*bell((screen.y*cssSize.y-60.)/38.);
      focus*=1.-.91*smoothstep(.09,.75,heading);
      focus*=1.-.19*nav;
      float led=lights(grid,focus);
      float mask=sat(glow*.55+.23*crossLight+energy+.225*contact+hero*.52*shelf);
      vec2 id=floor(grid);
      float mode=hash21(id);
      float scan=cos(id.y*.165+.26*sin(id.x*.49)-1.27*t+.059*id.x);
      float carrier=bell((sin(.051*id.x+.27*t)+.55*scan)*2.8);
      float flicker=mix(.36,1.,smoothstep(.33,.83,mode));
      float sparkle=.19+flicker*(.43+.65*carrier+.28*scan);
      c=mix(c,mid,.28*hero*(1.-.63*glow));
      float brightness=led*mask*mix(1.,sparkle,focus);
      float pulse=sat((brightness-.07)*1.8);
      c+=mix(accent,white,.78)*brightness*.91;
      c+=.175*glow*soft+.28*energy*accent;
      c+=.14*bright*soft+.31*contact*(1.-pen.w)*accent;
      float keep=1.;
      if(gate>.024){
        // The far side uses a finer pitch and curves in the other direction.
        float depth=1.-smoothstep(.13,1.32,hole);
        float aperture=1.-smoothstep(.78,1.29,hole);
        float lean=.5+.5*cos(2.*t);
        float falling=bell((hole-1.02)*4.5);
        float edge=bell((hole-1.04)*23.);
        float keyEdge=.61+.35*dot(oval/max(.001,length(oval)),vec2(cos(t*1.2),sin(t*1.2)));
        vec2 rear=rot(-.35+.47*depth)*(local*(1.44+.93*depth)+.021*gradient.xy);
        rear+=vec2(0.,.029*cos(rear.x*14.-.89*t));
        vec2 other=rear+vec2(.0165*t,.031*t);
        float dots=lights(density*other,.67+.17*falling);
        float ribbon=bell((rear.y-.09+.36*rear.x+.153*lean)*11.);
        vec3 inner=mix(deep*.4,mid,sat(.18+falling*.64+.27*sin(19.*rear.x-1.6*t)));
        inner+=mix(accent,soft,falling)*dots*1.19;
        inner=mix(inner,accent,ribbon*.72);
        inner+=.12*soft*bell((rear.y-.09+.36*rear.x+.153*lean)*56.);
        keep=1.-.87*aperture*open;
        pulse*=keep;
        c=mix(c,inner,aperture*open);
        c=mix(c,accent,open*.59*falling);
        c+=(.32*soft*falling+.36*white*edge)*open*keyEdge;
      }
      c=mix(c,mix(accent,soft,.39),.39*heading);
      // The panel stores only light from the individual emitters.
      // A very short decay on the bright points leaves a soft violet trace.
      float last=texelFetch(history,ivec2(gl_FragCoord.xy),0).a;
      float linger=max(0.,last*exp(-dt*15.)-.33*dt);
      float stored=max(linger,pulse);
      c+=mix(accent,tint,.3)*max(0.,stored-pulse)*.30*keep*(1.-.6*heading);
      pixel=vec4(c,stored);
    }
  `,true,slide);
  const finish=pass(`
    uniform sampler2D screenMap;
    vec3 paint(vec2 uv){return texture(screenMap,uv).rgb;}
  `);
  const mesh=gl.createVertexArray();
  const indices=gl.createBuffer();
  const plate=gl.createTexture();
  const sheet={texture:plate};
  let frame,count,quality;
  function build(f){
    quality=f.quality;
    prepare(f);
    const strip=new Uint32Array((l-1)*(w*2+1));
    let n=0;
    for(let y=0;y<l-1;y++){
      for(let x=0;x<w;x++){
        strip[n++]=at(x,y);
        strip[n++]=at(x,y+1);
      }
      strip[n++]=0xffffffff;
    }
    count=n;
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,strip,gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,plate);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,w,l,0,gl.RED,gl.FLOAT,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  return {
    resize(f){
      if(!frame || aspect!==f.aspect || f.quality!==quality)build(f);
      frame?.destroy();
      frame=pair(gl.canvas.width,gl.canvas.height,{half:false});
    },
    draw(f){
      evolve(f);
      silk.into(f,frame.write);
      silk.input("displacement",0,sheet);
      if(upload){
        gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,l,gl.RED,gl.FLOAT,height);
        upload=false;
      }
      silk.input("history",1,frame.read);
      gl.uniform3f(silk.loc("domain"),spanX,spanY,density);
      gl.uniform4f(silk.loc("source"),slit.u,slit.v,slit.x,slit.y);
      gl.uniform1f(silk.loc("gate"),slit.value);
      gl.bindVertexArray(mesh);
      gl.drawElements(gl.TRIANGLE_STRIP,count,gl.UNSIGNED_INT,0);
      gl.bindVertexArray(null);
      frame.swap();
      finish.use(f);
      finish.input("screenMap",0,frame.read);
      finish.draw();
    },
    destroy(){
      gl.deleteBuffer(indices);
      gl.deleteVertexArray(mesh);
      gl.deleteTexture(plate);
    }
  };
});
