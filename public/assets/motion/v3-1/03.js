/* 03 — Rimlight / Peres Academy
 * A flexible loop of light, shot through a moving plane of focus.
 * The curve is shared by the emitter, grains, lens and pointer model.
 */
NTMotion.register(3, "peres-academy", ({gl,pass,surface,clamp,mix}) => {
  const count=192, tau=Math.PI*2;
  const line=new Float32Array(2*4*count);
  const force=new Float32Array(count);
  const displacement=new Float32Array(count);
  const speed=new Float32Array(count);
  const heat=new Float32Array(count);
  const attention=new Float32Array(count);
  const path=gl.createTexture();
  // Read-only float data, never used as a render target.
  gl.bindTexture(gl.TEXTURE_2D,path);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,count,2);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const curve={texture:path};
  let yaw=0,pitch=0,focal=.82,remainder=0;

  function integrate(f) {
    const {aspect,t,hero}=f;
    const calm=1-Math.exp(-f.dt*1.73);
    yaw=mix(yaw,(f.x-.5)*f.active,calm);
    pitch=mix(pitch,(f.y-.5)*f.active,calm);
    const tall=clamp((1.4-aspect)*1.1);
    const lean=-.36-.45*tall+.17*Math.sin(t*.167-.25)+yaw*.36;
    const rise=.28+.102*Math.sin(t*.243-.48)+.15*pitch;
    const turn=.202*Math.sin(t*.186-.9)+.076*yaw;
    const bow=.16*Math.sin(t*.23+2.38);
    const c=Math.cos(lean),s=Math.sin(lean);
    const rx=.685*Math.max(.82,aspect);
    const ry=(.65+.141*Math.min(aspect,1.9))*rise;
    const lead=tall*(.11+.11*Math.max(0,-s));
    let weight=0, framing=0;
    for (let i=0;i<count;i++) {
      const a=i*tau/count;
      const x=rx*Math.cos(a);
      const y=ry*Math.sin(a)+.073*Math.cos(3*a+t*.43)
        +turn*Math.sin(2*a)+bow*Math.cos(2*a-.14);
      const z=Math.sin(a)+.14*Math.cos(2*a+t*.18);
      const perspective=1/(1-z*.13);
      const px=(x*c-y*s)*perspective+aspect*(.51-lead+.049*Math.cos(t*.21)+.17*yaw);
      const py=(x*s/(.76+.24*aspect)+y*c)*perspective+(hero ? .265 : .421)
        +.066*Math.sin(t*.229)+pitch*.2+.35*bow;
      const k=4*i;
      line[k]=px;
      line[k+1]=py;
      line[k+2]=z;
      // Meter the front half of the arc through a soft horizontal crop.
      // The camera makes a small vertical correction at extreme tilts.
      if (i<count/2) {
        const influence=Math.sin(a)/(1+((px/aspect-.5)/.42)**8);
        weight+=influence;
        framing+=influence*py;
      }
    }
    const centre=framing/Math.max(.001,weight);
    const bias=centre-(hero ? .46 : .615);
    const offset=bias-.156*Math.tanh(bias*3.2);
    for (let i=0;i<count;i++) line[i*4+1]-=offset;
    const focusTarget=.82+.17*Math.sin(t*.46)-.17*f.active;
    focal=mix(focal,focusTarget,1-Math.exp(-f.dt*2.45));
    for (let i=0;i<count;i++) {
      const k=i*4;
      const offset=(i+count-1)%count*4,next=(i+1)%count*4;
      const dx=line[next]-line[offset],dy=line[next+1]-line[offset+1];
      const length=Math.hypot(dx,dy)||.001;
      const nx=dy/length,ny=-dx/length;
      const r=4*count+k;
      line[r]=nx;
      line[r+1]=ny;
      const qx=f.x*aspect-line[k],qy=f.y-line[k+1];
      const dist=qx*qx+qy*qy;
      const near=f.active*Math.exp(-dist/(.072+.086*f.press));
      const target=f.active*Math.exp(-dist/(.172+.16*f.press));
      attention[i]=mix(attention[i],target,1-Math.exp(-f.dt*5.1));
      const pull=clamp(qx*nx+qy*ny,-.28,.28);
      const flick=clamp(nx*f.vx+ny*f.vy,-2,2);
      force[i]=near*(pull*82+flick*7.4-f.press*12);
      heat[i]=Math.max(near*(.32+.65*f.energy+.72*f.press),heat[i]*Math.exp(-f.dt*1.9));
    }
    // Use a constant step. Alternating substep sizes, even from rounding
    // RAF timestamps, can pump energy into the shortest wavelengths.
    const dt=1/240;
    remainder+=f.dt;
    const steps=Math.floor(remainder/dt+1e-8);
    remainder=Math.max(0,remainder-steps*dt);
    for (let j=0;j<steps;j++) {
      for (let i=0;i<count;i++) {
        const u=displacement[i];
        const lap=displacement[(i+count-1)%count]+displacement[(i+1)%count]-2*u;
        speed[i]+=(3600*lap-52*u-3.65*speed[i]+force[i])*dt;
      }
      for (let i=0;i<count;i++) displacement[i]+=speed[i]*dt;
    }
    for (let i=0;i<count;i++) {
      const k=4*i,r=4*count+k;
      const u=.31*Math.tanh((displacement[i]+speed[i]*remainder)/.31);
      line[k]+=u*line[r];
      line[k+1]+=u*line[r+1];
      line[k+2]+=.5*u;
      line[r+2]=Math.abs(line[k+2]-focal)*(1-.96*attention[i]);
      line[r+3]=heat[i]+Math.min(.6,Math.abs(speed[i])*.35);
    }
    // Recompute the optical normal after the user bends the string.
    for (let i=0;i<count;i++) {
      const r=4*(i+count);
      const before=4*((i+count-1)%count),after=4*((i+1)%count);
      const x=line[after]-line[before],y=line[after+1]-line[before+1];
      const inv=1/Math.max(.0001,Math.hypot(x,y));
      line[r]=y*inv;
      line[r+1]=-x*inv;
      // A wide strip self-intersects inside very tight turns. Bound
      // the emitter width by its local radius before projecting it.
      const k=4*i;
      const ax=line[k]-line[before],ay=line[k+1]-line[before+1];
      const bx=line[after]-line[k],by=line[after+1]-line[k+1];
      const la=Math.max(.00001,Math.hypot(ax,ay)),lb=Math.max(.00001,Math.hypot(bx,by));
      const curvature=Math.hypot(ax/la-bx/lb,ay/la-by/lb);
      const radius=.5*(la+lb)/Math.max(curvature,.0001);
      line[k+3]=Math.tanh(radius*4.4);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,path);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,count,2,gl.RGBA,gl.FLOAT,line);
  }

  const shared=`
    uniform sampler2D path;
    vec4 sampleLoop(float p,int row) {
      int n=textureSize(path,0).x;
      float k=float(n)*fract(p);
      int i=int(k);
      return mix(texelFetch(path,ivec2(i,row),0),
        texelFetch(path,ivec2((i+1)%n,row),0),fract(k));
    }
    void project(vec2 p){
      gl_Position=vec4(2.*p/vec2(aspect,1.)-1.,0.,1.);
    }
    vec2 glass(float u, float v, vec2 here, float stress, out float wave){
      wave=sin(3.*u*TAU-t*.38+v*.94)+.32*cos(5.*u*TAU+t*.62+v*1.7);
      float width=.52+.24*cos(2.*u*TAU-t*.29-.28)+.12*stress+.11*sin(u*TAU-t*.16);
      vec2 reversePoint=sampleLoop(1.-u,0).xy;
      return mix(here,reversePoint,v*(width+.07*wave));
    }
    float lamp(float a){
      return .5+.32*sin(2.*a-t*.49)+.18*sin(5.*a+.34*t);
    }
  `;
  // A clear skirt on the practical light catches a second, softer reflection.
  // Its fourth channel stores optical density separately from emitted light.
  const veil=pass(`
    in vec4 uvw;
    in float illumination;
    void main(){
      float v=uvw.x, wave=uvw.y, depth=uvw.z, focus=uvw.w;
      float arc=smoothstep(.04,.72,depth);
      float defocus=1./(1.+2.3*focus);
      float facing=.5+.5*wave;
      float shade=.35+.56*(1.-facing);
      float grazing=bell((v-.8)*3.82);
      float window=bell((v-.33+.19*wave)*3.2);
      float lip=bell((v-.89)*36.*defocus)+.41*bell((v-.947)*52.*defocus);
      float density=arc*shade*window*(.62+.38*defocus);
      float shine=arc*illumination*(.35*grazing+.46*lip*defocus+.11*window)*
        (.13+.87*facing);
      float taper=(1.-smoothstep(.83,1.,v))*smoothstep(.0,.24,v);
      pixel=taper*vec4(shine,.13*shine,lip*.07*arc*defocus,density);
    }
  `,true,shared+`
    out vec4 uvw;
    out float illumination;
    void main(){
      float u=float(gl_VertexID/2)/float(textureSize(path,0).x);
      vec4 a=sampleLoop(u,0);
      vec4 b=sampleLoop(u,1);
      float v=float(gl_InstanceID+(gl_VertexID&1))/24.;
      float wave;
      vec2 p=glass(u,v,a.xy,b.w,wave);
      uvw=vec4(v,wave,a.z,b.z);
      illumination=.32+.66*lamp(u*TAU)+.23*b.w;
      project(p);
    }
  `);
  const emitter=pass(`
    in vec4 optical;
    in float phase;
    void main(){
      float d=optical.x, blur=optical.y;
      float flake=optical.z, gain=optical.w;
      float spread=.005+.019*blur;
      float core=bell((abs(d)-.004)/spread)*.016/spread;
      float fringe=bell((d+.027+.013*sin(phase*3.+t*.22))/(.024+spread));
      float falloff=bell((d-.024)/(.074+spread))+.51*bell(d/.188);
      float luminous=gain*(.53*core+.19*fringe+.18*falloff)*(1.-smoothstep(.04,.148,abs(d)));
      pixel=vec4(luminous*(1.-flake),luminous*flake,.15*core*gain,.0);
    }
  `,true,shared+`
    out vec4 optical;
    out float phase;
    void main(){
      float p=float(gl_VertexID/2)/float(textureSize(path,0).x);
      vec4 a=sampleLoop(p,0);
      vec4 b=sampleLoop(p,1);
      float side=float(gl_VertexID&1)*2.-1.;
      phase=p*TAU;
      float gain=.23+.72*lamp(phase)+.54*b.w;
      float cool=1.-smoothstep(-.96,.34,a.z);
      float across=side*.148;
      optical=vec4(across,b.z,.99*cool,gain);
      project(a.xy+b.xy*across*a.w);
    }
  `);
  const mote=pass(`
    in vec2 q;
    in vec4 energy;
    in vec2 pupil;
    void main(){
      float d=dot(q,q);
      // The far edge of an off-axis pupil clips a defocused highlight.
      vec2 shifted=q+pupil;
      float mask=(1.-smoothstep(.58,1.,d))*(1.-smoothstep(.72,1.06,dot(shifted,shifted)));
      float caustic=bell((d-.77)*7.5)*(.55-.37*q.y);
      float spot=mix(exp2(-5.*d),mask*(.44+.48*caustic),energy.a);
      pixel=vec4(energy.rgb*spot,0.);
    }
  `,true,shared+`
    out vec2 q;
    out vec4 energy;
    out vec2 pupil;
    uniform float quality;
    uniform bool reflection;
    void main(){
      int point;
      q=quadCorner(point);
      vec2 id=vec2(point%251,point/251);
      float u=hash21(id+5.34);
      float size=hash21(id+21.47);
      float seed=hash21(id+33.1);
      float variant=hash21(id+45.77);
      float angle=TAU*seed+t*(.71+.34*u);
      float travel=u+t*(.028+.030*size)+.016*sin(angle);
      vec4 a=sampleLoop(travel,0);
      vec4 b=sampleLoop(travel,1);
      vec2 normal=normalize(b.xy), tangent=vec2(-normal.y,normal.x);
      float width=.004+.086*pow(variant,3.)+.012*sq(sin(3.*angle));
      float eject=pow(variant,4.)*(.095+(.32-.12*hero)*b.w);
      float flutter=sin(angle*2.8+.45*t+size*18.);
      float lateral=width*cos(angle+3.*size)+eject*flutter;
      vec2 p=a.xy+normal*lateral+tangent*.035*sin(angle*2.4);
      float depth=b.z+width*1.3*sin(angle+3.*size);
      float blur=abs(depth);
      float watt=.24+.75*lamp(TAU*travel)+.9*b.w;
      float hot=smoothstep(.18,.96,size)*watt;
      float cool=.96*(1.-smoothstep(-.76,-.04,a.z));
      float flash=pow(.5+.5*flutter,5.);
      float grain=clamp(cssSize.y/455.,.68,1.15);
      float r=(.78+1.2*size+sq(min(1.,blur))*5.5)*grain;
      float power=(.038+.62*hot+.43*flash)/(1.+16.*sq(min(1.,blur)));
      power*=1.+.72*(1.-quality);
      float floaters=hash21(id+81.42);
      if(floaters>.981) {
        float extent=(floaters-.981)/.019;
        vec2 drift=vec2(.055*cos(angle*.48+seed*19.),.082*sin(t*.12+u*TAU));
        p+=normal*(.29+.16*sin(3.*angle))*(seed-.48)*1.72+drift;
        blur=abs(.48+.61*extent+sin(angle*.61)*.48-.58*b.w);
        r=(1.1+blur*blur*13.4)*grain;
        power=(.082+.37*flash+.13*b.w)/(1.+blur*blur*3.2);
      }
      float elongate=(.72+4.7*size*(.48+b.w*(1.-.38*hero))*(1.-smoothstep(.0,.48,blur)))*grain;
      vec2 sweep=normalize(tangent+normal*variant*flutter*(.38+b.w));
      if (reflection) {
        float arc=fract(travel), wave;
        if (arc>.5 || a.z<.09) {
          gl_Position=vec4(2.,2.,2.,1.);
          energy=vec4(0.);
          pupil=vec2(0.);
          return;
        }
        // The projected reflection tracks the same grains inside the
        // curved film. Compress it near grazing angles and invert its
        // lateral motion across the inner face.
        float across=.76-.19*sin(4.*TAU*arc-t*.32);
        p=glass(arc,across,a.xy,b.w,wave)-normal*(lateral*.43);
        float facing=smoothstep(.12,.77,a.z)*sat(.54+.46*wave);
        r=grain*(1.1+.74*size+blur*.8);
        elongate*=.93;
        power*=facing*(.41+.65*b.w);
        cool=.19+.37*flash;
      }
      vec2 v=sweep*(q.x*(r+elongate))+vec2(-sweep.y,sweep.x)*(q.y*r);
      vec2 uv=p/vec2(aspect,1.);
      pupil=(uv-.5)*.64;
      power*=1.-.58*hero*bell(3.2*(uv.x-.5))*bell(4.2*(uv.y-.38));
      energy=vec4(power*(1.-cool),power*cool,power*(.07+.66*flash),smoothstep(.16,.74,blur));
      project(p+v/cssSize.y);
    }
  `);
  // Free sparks retain momentum when a held portion of the loop springs
  // back. Positions and velocities use viewport heights as world units.
  const scatter=pass(`
    in vec2 q;
    in vec4 weight;
    void main(){
      float radius2=dot(q,q);
      float falloff=exp2(-3.9*radius2);
      float lens=(1.-smoothstep(.66,1.,radius2))*.43;
      float brightness=mix(falloff,lens,weight.a)*(.93+.18*q.x);
      pixel=vec4(weight.rgb*brightness,0.);
    }
  `,true,`
    layout(location=0) in vec4 particle;
    layout(location=1) in vec4 streak;
    out vec2 q;
    out vec4 weight;
    void main(){
      float blur=particle.z;
      float strength=particle.w;
      float size=streak.z;
      float cool=streak.w;
      q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;
      float velocity=length(streak.xy);
      vec2 tangent=velocity>.00001?streak.xy/velocity:vec2(1.,0.);
      vec2 side=vec2(-tangent.y,tangent.x);
      float radius=.72+size*1.37+13.*blur*blur;
      float lengthPx=radius+min(11.,velocity*.019*cssSize.y);
      vec2 quad=(q.x*lengthPx*tangent+q.y*radius*side)/cssSize.y;
      vec2 p=(particle.xy+quad)/vec2(aspect,1.);
      float intensity=(.91+.41*size)*strength/(1.+3.7*blur*blur);
      intensity*=1.-hero*(.23+.32*bell(3.7*(p.x-.5)));
      weight=vec4(intensity*vec3(1.-.86*cool,cool,.63+.37*size),
        smoothstep(.1,.64,blur));
      gl_Position=vec4(2.*p-1.,0.,1.);
    }
  `);
  const capacity=1536;
  const spray=gl.createVertexArray();
  const instances=gl.createBuffer();
  const vertices=new Float32Array(capacity*8);
  gl.bindVertexArray(spray);
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
  for (let k=0;k<2;k++) {
    gl.enableVertexAttribArray(k);
    gl.vertexAttribPointer(k,4,gl.FLOAT,false,32,k*16);
    gl.vertexAttribDivisor(k,1);
  }
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER,null);
  const free=new Float32Array(capacity*12);
  let randomState=303,first=0,carry=0,lastPress=0,stored=0;
  let anchor=0;
  function rand(){
    randomState=(Math.imul(1664525,randomState)+1013904223)>>>0;
    return randomState/4294967296;
  }
  function emit(f,impulse){
    const spread=2.1+3.7*f.energy+impulse*4.;
    const i=(count+anchor+Math.round((rand()+rand()-1)*spread))%count;
    const k=4*i, n=k+count*4;
    const j=first*12;
    first=(first+1)%capacity;
    const dx=line[n],dy=line[n+1];
    const tangent=.085+.65*rand();
    const outward=(rand()-.61)*(.81+.32*f.energy+1.16*impulse);
    const z=(rand()-.5)*.72;
    free[j]=line[k]+dx*z*.045;
    free[j+1]=line[k+1]+dy*z*.045;
    free[j+2]=dx*outward-dy*tangent+.23*f.vx;
    free[j+3]=dy*outward+dx*tangent+.23*f.vy-.08;
    free[j+4]=z*.46;
    free[j+5]=2.3*z;
    free[j+6]=0;
    free[j+7]=.46+rand()*.99;
    free[j+8]=rand()**2;
    free[j+9]=clamp(-line[k+2]*1.24);
    free[j+10]=1.8+rand()*1.4;
    free[j+11]=.53+.42*rand();
  }
  function scatterSparks(f) {
    if (f.dt>0) {
      const release=f.press+.0001<lastPress && stored>.025 && f.press<.65*stored;
      if (release) {
        for (let i=0;i<Math.round((f.hero ? 155 : 240)*stored);i++) emit(f,stored);
        stored=0;
      }
      if (f.press>lastPress) stored=Math.max(stored,f.press);
      lastPress=f.press;
      let nearest=Infinity;
      for (let i=0;i<count;i++) {
        const x=line[i*4]-f.x*f.aspect, y=line[i*4+1]-f.y;
        const d=x*x+y*y;
        if (d<nearest) {nearest=d;anchor=i;}
      }
      const contact=f.active*Math.exp(-nearest*4.6);
      carry+=f.dt*contact*(f.press*320+f.energy*185);
      while (carry>=1) { emit(f,0); carry--; }
    }
    let alive=0;
    const dt=f.dt;
    for (let i=0;i<capacity;i++) {
      const j=i*12;
      const age=free[j+6]+=dt;
      if (age>=free[j+7]) continue;
      const life=age/free[j+7];
      const drag=Math.exp(-dt*free[j+10]);
      const g=.39+.32*free[j+8];
      free[j+2]=free[j+2]*drag+.12*dt*Math.cos(f.t+7.3*free[j+1]);
      free[j+3]=free[j+3]*drag+dt*g;
      free[j+5]*=drag;
      free[j]+=free[j+2]*dt;
      free[j+1]+=free[j+3]*dt;
      free[j+4]+=free[j+5]*dt;
      const k=8*alive++;
      vertices[k]=free[j];
      vertices[k+1]=free[j+1];
      vertices[k+2]=Math.abs(free[j+4]);
      vertices[k+3]=free[j+11]*(1-life*life)*(1-life*.71);
      vertices[k+4]=free[j+2];
      vertices[k+5]=free[j+3];
      vertices[k+6]=free[j+8];
      vertices[k+7]=free[j+9];
    }
    if (!alive) return;
    scatter.into(f,levels[0]);
    gl.bindVertexArray(spray);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices,0,alive*8);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,alive);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER,null);
  }
  const spread=pass(`
    uniform sampler2D layer;
    void main(){
      vec2 d=.54/res;
      pixel=.25*(texture(layer,vTex+d)+texture(layer,vTex-d)+
        texture(layer,vTex+vec2(-d.x,d.y))+texture(layer,vTex+vec2(d.x,-d.y)));
    }
  `,true);
  const finish=pass(`
    uniform sampler2D plate, closeGlow, mediumGlow, farGlow, sky;
    vec3 paint(vec2 uv){
      vec4 image=texture(plate,uv);
      vec3 light=image.rgb;
      float shade=.36*image.a+.36*texture(mediumGlow,uv).a+.52*texture(farGlow,uv).a;
      vec3 fog=.24*texture(closeGlow,uv).rgb+.48*texture(mediumGlow,uv).rgb+
               .92*texture(farGlow,uv).rgb+1.37*texture(sky,uv).rgb;
      vec2 p=uv-.5;
      float a=t*.14;
      float heat=.52+.32*sin(a*.68+1.4*p.x+3.2*p.y)+.16*cos(4.6*p.x-.76*a);
      heat+=.06*cos(7.*p.y+a*.63+3.*p.x);
      vec3 base=mix(deep*.74,mid,smoothstep(.07,.90,heat));
      vec2 d=vec2(p.x-.39-.14*sin(.63*a),p.y+.44);
      base=mix(base,soft,.46*exp(-2.4*dot(d,d)));
      base=mix(base,deep*.62,sat(shade*1.58));
      float spill=fog.g+.25*light.g;
      vec3 c=mix(base,mix(accent,tint,.24),1.-exp(-spill*1.51));
      float diffuse=1.-exp(-fog.r*.88);
      c=mix(c,soft,diffuse);
      c=mix(c,mix(soft,white,.53),1.-exp(-light.r*1.38-fog.r*.34));
      c=mix(c,tint,1.-exp(-light.g*.78));
      c=mix(c,white,sat(.82*light.b+.26*fog.b));
      return c;
    }
  `);

  let levels=[],total;
  return {
    resize(f){
      levels.forEach(level=>level.destroy());
      levels=[];
      for (let i=0;i<7;i++) {
        const w=Math.max(2,Math.round(gl.canvas.width/(2**i)));
        const h=Math.max(2,Math.round(gl.canvas.height/(2**i)));
        levels.push(surface(w,h,{half:false}));
      }
      total=Math.max(2400,Math.round((f.quality**1.42)*Math.min(36000,7800+f.w*f.h/26)));
    },
    draw(f){
      integrate(f);
      emitter.into(f,levels[0]);
      emitter.input("path",0,curve);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE_MINUS_DST_COLOR,gl.ONE);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,2*(count+1));
      veil.into(f,levels[0]);
      veil.input("path",0,curve);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,count+2,24);
      mote.into(f,levels[0]);
      mote.input("path",0,curve);
      gl.uniform1f(mote.loc("quality"),f.quality);
      gl.uniform1i(mote.loc("reflection"),0);
      mote.quads(total);
      gl.uniform1i(mote.loc("reflection"),1);
      mote.quads(Math.ceil(total*.48));
      scatterSparks(f);
      gl.disable(gl.BLEND);
      for (let i=1;i<levels.length;i++){
        spread.into(f,levels[i]);
        spread.input("layer",0,levels[i-1]);
        spread.draw();
      }
      finish.use(f);
      finish.input("plate",0,levels[0]);
      finish.input("closeGlow",1,levels[2]);
      finish.input("mediumGlow",2,levels[4]);
      finish.input("farGlow",3,levels[5]);
      finish.input("sky",4,levels[6]);
      finish.draw();
    },
    destroy(){
      gl.deleteTexture(path);
      gl.deleteVertexArray(spray);
      gl.deleteBuffer(instances);
    },
  };
});
