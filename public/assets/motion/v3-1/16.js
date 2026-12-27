/* 16 · TLV HUG · Handshake
 * Two linked loops. A grab deforms one loop, the other has to make room.
 * The light crosses at the closest pair of beads. */
NTMotion.register(16,"tlv-hug",({gl,pass,surface,clamp})=>{
  const n=56,total=n*2,tau=2*Math.PI,step=1/120;
  const rad=.365,tube=.121;
  const nodes=Array.from({length:total},(_,i)=>({
    id:i,side:i>=n?1:-1,a:tau*(i%n)/n,
    x:0,y:0,z:0,ox:0,oy:0,oz:0,tx:0,ty:0,tz:0,vx:0,vy:0,vz:0,
    energy:0,lift:0,dye:0,mate:-1
  }));
  const next=(i,j)=>Math.floor(i/n)*n+(i+n+j)%n;
  const springs=[];
  for(const span of [1,4,13,28]){
    for(const p of nodes){
      if(span===28&&p.id%n>=28)continue;
      springs.push([p,nodes[next(p.id,span)],2*rad*Math.sin(Math.PI*span/n),
        span===1?.84:span===4?.35:span===13?.074:.052]);
    }
  }
  const frame=new Float32Array(total*16);
  let originX=0,originY=0,scale=1,portrait=0;
  let grab=null,weight=.65,pending=false,hold=false;
  let fromX=0,fromY=0,u=0,v=0;
  let elapsed=0,age=0,clock=0,initialized=false;
  let gap=1,closestA=0,closestB=n;
  const pulses=[];
  function camera(f){
    const wide=f.hero?clamp((f.aspect-1.19)/1.48):0;
    const k=clamp((1.16-f.aspect)/.61);
    const upright=k*k*(3-2*k);
    if(initialized&&portrait!==upright){
      // Reframe a paused sculpture without disturbing its velocities,
      // including a partly stretched link or a paused pulse.
      const delta=-(upright-portrait)*(.86+.103*Math.sin(clock*.313));
      const c=Math.cos(delta),s=Math.sin(delta);
      const dx=.011+.019*Math.sin(clock*.61),dy=.025*Math.sin(.427*clock+1.2);
      for(const p of nodes){
        const x=p.x-dx,y=p.y-dy,vx=p.vx,vy=p.vy;
        p.x=dx+c*x-s*y;p.y=dy+s*x+c*y;
        p.vx=c*vx-s*vy;p.vy=s*vx+c*vy;
      }
    }
    portrait=upright;
    originX=.01-.019*wide;originY=-.016-(f.hero?.21:0)-.079*wide;
    scale=Math.min(1.17,.72*f.aspect+.045+.186*portrait)*(1+.61*wide);
  }
  function trace(x,y,down,f,pressure){
    if(down){
      if(!hold){pending=true;fromX=x;fromY=y;}
      u=x;v=y;weight=pressure??.65;
    }
    hold=down;
  }
  function rest(t,initial=false){
    const tilt=-.325-.86*portrait+(.253-.103*portrait)*Math.sin(t*.313);
    const spin=.217*Math.sin(t*.447+.83);
    const c=Math.cos(tilt),s=Math.sin(tilt);
    const yaw=Math.sin(t*.343)*.35-.03;
    const cy=Math.cos(yaw),sy=Math.sin(yaw);
    const dx=.011+.019*Math.sin(t*.61),dy=.025*Math.sin(.427*t+1.2);
    for(const p of nodes){
      const sign=p.side;
      const yrot=spin+sign*(.756+.104*Math.sin(.663*t+sign*.4));
      const a=p.a+sign*.14*Math.sin(t*.528+.81*sign);
      const r=rad+.017*Math.sin(a*3.+t*.87+sign);
      const x=sign*(.236+.036*Math.sin(.852*t+1.32)) + r*Math.cos(a);
      const y=r*Math.sin(a)*Math.cos(yrot)+.037*Math.sin(.725*t+sign*1.31);
      const z=r*Math.sin(a)*Math.sin(yrot)+sign*.051*Math.sin(.421*t);
      const horiz=x*cy+z*sy;
      p.tx=c*horiz-s*y+dx;
      p.ty=s*horiz+c*y+dy;
      p.tz=-x*sy+z*cy;
      if(initial){p.x=p.tx;p.y=p.ty;p.z=p.tz;}
    }
  }
  function nearest(x,y){
    let best=1e8,id;
    for(const p of nodes){
      const d=(p.x-x)**2+(p.y-y)**2;
      // Pick the first surface hit along the viewing ray. In the
      // negative space reach for the nearest part of either loop.
      const e=d<tube*tube ? -2-p.z-Math.sqrt(tube*tube-d) : d;
      if(e<best){best=e;id=p.id;}
    }
    return id;
  }
  function push(id,power,secondary=false){
    pulses.push({id,power,secondary,time:0,passed:secondary});
    if(pulses.length>14)pulses.shift();
  }
  function project(){
    for(let j=0;j<springs.length;j++){
      const constraint=springs[j],a=constraint[0],b=constraint[1];
      const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
      const len=Math.sqrt(x*x+y*y+z*z)+1e-9;
      const w=constraint[3]*.5*(1-constraint[2]/len);
      a.x+=w*x;a.y+=w*y;a.z+=w*z;
      b.x-=w*x;b.y-=w*y;b.z-=w*z;
    }
    const min=2.036*tube;
    for(let i=0;i<n;i++){
      const a=nodes[i];
      for(let j=n;j<total;j++){
        const b=nodes[j];
        const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
        const d=dx*dx+dy*dy+dz*dz;
        if(d>=min*min)continue;
        const s=.49*(1-min/Math.sqrt(d+1e-14));
        a.x+=s*dx;a.y+=s*dy;a.z+=s*dz;
        b.x-=s*dx;b.y-=s*dy;b.z-=s*dz;
      }
    }
  }
  function neighbours(){
    gap=1e8;
    for(const p of nodes){
      const start=p.id<n?n:0;
      let distance=1e8;
      for(let j=start;j<start+n;j++){
        const b=nodes[j];
        const d=(b.x-p.x)**2+(b.y-p.y)**2+(b.z-p.z)**2;
        if(d<distance){distance=d;p.mate=j;}
      }
      if(p.id<n&&distance<gap){gap=distance;closestA=p.id;closestB=p.mate;}
    }
    gap=Math.sqrt(gap)-2*tube;
  }
  function spark(){
    for(const p of nodes){
      p.energy*=.911;
      p.dye*=.957;
    }
    for(let j=pulses.length-1;j>=0;j--){
      const pulse=pulses[j];
      const p=nodes[pulse.id];
      const r=pulse.time*.72;
      pulse.time+=step;
      if(r>.595){pulses.splice(j,1);continue;}
      const energy=pulse.power*clamp((.595-r)*6.);
      for(let k=0;k<n;k++){
        const b=nodes[next(p.id,k)];
        const d=Math.abs(k/n-.5);
        const delta=(.5-d-r)*23.;
        const light=energy*Math.exp(-delta*delta);
        b.energy=Math.max(b.energy,light);
        if(pulse.secondary)b.dye=Math.max(b.dye,clamp(light*1.32));
      }
      const target=p.id<n?closestA:closestB;
      const dist=Math.abs(p.id-target)/n;
      if(!pulse.passed&&r>=Math.min(dist,1-dist)){
        pulse.passed=true;
        push(nodes[target].mate,pulse.power*.87,true);
      }
    }
  }
  function evolve(f){
    clock+=step;
    rest(clock);
    const x=(f.x-.5-originX)*f.aspect/scale;
    const y=(f.y-.5-originY)/scale;
    if(pending){
      const a=(fromX-.5-originX)*f.aspect/scale;
      const b=(fromY-.5-originY)/scale;
      grab=nodes[nearest(a,b)];
      push(grab.id,.76+.48*weight);
      age=0;pending=false;
    }
    if(grab){
      if(!hold&&age>=14)grab=null;
      else if(++age%131===0)push(grab.id,.61+.42*weight);
    }
    for(const p of nodes){
      const dx=p.x-x,dy=p.y-y;
      const near=Math.exp(-9*(dx*dx+dy*dy))*f.active;
      const pull=near*.155;
      let ax=19*(p.tx-p.x+pull*dx);
      let ay=19*(p.ty-p.y+pull*dy);
      let az=19*(p.tz-p.z+near*.11);
      if(grab&&grab.side===p.side){
        const k=Math.abs(grab.id-p.id);
        const distance=Math.min(k,n-k);
        const w=Math.exp(-distance*distance*.069);
        const xx=(u-.5-originX)*f.aspect/scale-grab.x;
        const yy=(v-.5-originY)/scale-grab.y;
        const spring=Math.min(1,.42/Math.max(.001,Math.hypot(xx,yy)))*w*(213+120*weight);
        ax+=spring*xx;ay+=spring*yy;
        az+=w*(79+65*weight)*(.387-grab.z);
        if(age===1)p.vz+=w*(1.2+1.6*weight);
      }
      p.ox=p.x;p.oy=p.y;p.oz=p.z;
      p.x+=(p.vx+ax*step)*step;
      p.y+=(p.vy+ay*step)*step;
      p.z+=(p.vz+az*step)*step;
    }
    for(let k=0;k<4;k++)project();
    for(const p of nodes){
      const d=.966/step;
      p.vx=(p.x-p.ox)*d;p.vy=(p.y-p.oy)*d;p.vz=(p.z-p.oz)*d;
    }
    neighbours();
    spark();
    // The motes take time to lift off the surface and resettle.
    for(const p of nodes)p.lift+=(p.energy-p.lift)*.076;
  }
  function animate(f){
    camera(f);
    if(!initialized){
      rest(0,true);
      for(let j=0;j<28;j++)project();
      neighbours();initialized=true;
    }
    elapsed+=f.dt;
    while(elapsed+1e-8>=step){evolve(f);elapsed-=step;}
  }
  function writeFrames(){
    for(const p of nodes){
      const i=p.id;
      const a=nodes[next(i,-1)],b=nodes[next(i,1)];
      const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
      const r=1/(Math.hypot(x,y,z)+1e-8);
      const left=nodes[next(i,-14)],right=nodes[next(i,14)];
      const remote=nodes[next(i,28)];
      const h=p.x-remote.x+.15*(right.x-left.x);
      const j=p.y-remote.y+.15*(right.y-left.y);
      const l=p.z-remote.z+.15*(right.z-left.z);
      const bx=(y*l-z*j)*r,by=(z*h-x*l)*r,bz=(x*j-y*h)*r;
      const s=1/(Math.hypot(bx,by,bz)+1e-8);
      const mate=nodes[p.mate];
      let k=i*4;
      frame[k]=p.x;frame[k+1]=p.y;frame[k+2]=p.z;frame[k+3]=p.energy;
      k+=total*4;
      frame[k]=(by*z-bz*y)*s*r;frame[k+1]=(bz*x-bx*z)*s*r;frame[k+2]=(bx*y-by*x)*s*r;
      frame[k+3]=tube;
      k+=total*4;
      frame[k]=bx*s;frame[k+1]=by*s;frame[k+2]=bz*s;frame[k+3]=p.side*(1+p.lift);
      k+=total*4;
      frame[k]=mate.x;frame[k+1]=mate.y;frame[k+2]=mate.z;frame[k+3]=p.dye;
    }
  }
  const material=pass(`
    in vec3 normal,point,other;
    in vec4 st;
    in vec3 shade;
    vec3 lights(vec3 q){
      float ribbon=q.x*.69+q.y*.84+.22*q.z;
      float shade=bell((ribbon+.416)*4.3);
      float strip=bell((ribbon+.462)*21.);
      float spec=bell((q.x-.63)*7.)*bell((q.y-.46)*6.);
      float rim=bell((ribbon-.68)*16.);
      return soft*(.29*shade+.16*rim)+white*(.39*strip+.68*spec);
    }
    void main(){
      vec3 N=normalize(normal);
      vec3 V=vec3(0.,0.,1.);
      vec3 L=normalize(vec3(-.55,-.67,.49));
      vec3 reflection=reflect(-V,N);
      vec3 d=other-point;
      float sep=length(d);
      vec3 axis=d/max(.01,sep);
      float facing=smoothstep(-.41,.86,dot(axis,N));
      float occlusion=facing*bell((sep-.121)*6.);
      float contact=st.w;
      float gain=.5+.5*st.z;
      gain=mix(gain,1.-gain,smoothstep(.016,.69,shade.z)*.97);
      float phase=st.x*TAU+st.z*t*.42;
      float path=.5+.5*cos(phase*2.+N.y*.731);
      float edge=1.-sat(N.z);
      float gloss=edge*edge;
      float front=.5+.5*dot(N,L);
      vec3 glow=mix(soft,tint,gain);
      float rim=bell((N.z-.34)*10.);
      vec3 base=mix(mid,accent,.03+.94*gain);
      float frost=.52+.28*sin(phase+1.2)+.2*cos(3.*phase+1.4*N.x);
      float sorbet=.5+.5*cos(phase+3.6*N.y+N.x+.42*sin(phase+3.77*N.z));
      vec3 c=mix(deep,base,.56+.4*sorbet);
      c=mix(c,glow,.13+.17*path+.46*front*front);
      c=mix(c,mix(accent,mid,gain),.46*sq(sorbet));
      c=mix(c,mix(tint,soft,gain),.44*sq(1.-front));
      c=mix(c,deep,.46*bell((N.z-.34)*5.5)*(.45+.55*frost));
      c=mix(c,glow,.4*bell((N.z-.71)*6.)*(.67+.33*sorbet));
      c=mix(c,white,.27*rim);
      c=mix(c,deep,.42*occlusion);
      c=mix(c,deep,.69*shade.x+.67*shade.y);
      c=mix(c,mix(accent,mid,gain),.18*shade.y);
      // Strands suspended under the clear skin.
      float wave=st.y+st.z*st.x*5./3.+.038*sin(st.x*TAU*2.+.412*t);
      float uv=wave*48.;
      float pitch=fwidth(uv);
      float fiber=bell((fract(uv)-.5)*7.);
      fiber=mix(fiber,.253,smoothstep(.18,.73,pitch));
      float striation=.5+.5*cos(18.*wave*TAU+3.*phase);
      striation=mix(striation,.5,smoothstep(.46,1.2,pitch));
      float inner=bell((N.z-.73)*3.);
      float layer=striation*inner*(.14+.86*frost);
      c=mix(c,glow,.11*layer);
      c=mix(c,white,fiber*layer*.46);
      vec3 env=lights(reflection);
      c=mix(c,min(white,glow*.32+white*.82),sat(max(env.x,env.y)*(1.14+gloss))*(1.-.76*occlusion));
      c=mix(c,glow,.78*gloss);
      vec2 mouse=gl_FragCoord.xy/res-pen.xy;
      float touch=pen.z*bell(length(mouse*vec2(aspect,1.))*4.);
      vec2 grid=vec2(st.x*221.,wave*96.);
      float fleck=bell(length(fract(grid)-.5)*4.3);
      float limit=1.-smoothstep(.25,.93,max(fwidth(grid.x),fwidth(grid.y)));
      float texel=mix(.23,fleck,limit)*(1.-.83*shade.y);
      c=mix(c,white,texel*(.31+.49*contact)*(.36+.64*layer));
      c=mix(c,glow,sat(.16*contact+.21*touch));
      c=mix(c,white,sat((.106+.56*fiber+.31*striation)*contact));
      pixel=vec4(c,.51+point.z*.57);
    }
  `,true,`
    uniform sampler2D lattice;
    uniform ivec2 counts;
    uniform vec3 camera;
    out vec3 normal,point,other;
    out vec4 st;
    out vec3 shade;
    const int n=${n};
    vec4 sampleFrame(int base,int j,int row){
      return texelFetch(lattice,ivec2(base+((j+n)%n),row),0);
    }
    vec4 cubic(int base,int j,int row,float k){
      vec4 a=sampleFrame(base,j-1,row),b=sampleFrame(base,j,row);
      vec4 c=sampleFrame(base,j+1,row),d=sampleFrame(base,j+2,row);
      return b+.5*k*(c-a+k*(2.*a-5.*b+4.*c-d+k*(3.*(b-c)+d-a)));
    }
    void main(){
      int along=counts.x,across=counts.y;
      int span=(along+1)*(across+1);
      int link=gl_VertexID/span;
      int base=link*n;
      int local=gl_VertexID%span;
      vec2 uv=vec2(local/(across+1),local%(across+1))/vec2(counts);
      float h=uv.x*float(n);
      int j=int(h);float k=fract(h);
      vec4 centre=cubic(base,j,0,k);
      vec4 a=cubic(base,j,1,k),b=cubic(base,j,2,k);
      vec4 mate=mix(sampleFrame(base,j,3),sampleFrame(base,j+1,3),k);
      float lift=max(0.,abs(b.w)-1.);
      b.w=sign(b.w);
      float angle=TAU*uv.y;
      float skew=.71*sin(uv.x*TAU*2.+.412*t);
      float twist=3.*angle+TAU*(uv.x*5.+.087*t)*b.w+skew;
      float bulge=sin(twist);
      vec3 radial=normalize(a.xyz*cos(angle)+b.xyz*sin(angle));
      vec3 binormal=normalize(b.xyz*cos(angle)-a.xyz*sin(angle));
      float amplitude=.087+.127*lift;
      vec3 alongAxis=normalize(cross(a.xyz,b.xyz));
      normal=normalize(radial-amplitude*cos(twist)*(3.*binormal+alongAxis*1.54*b.w));
      point=centre.xyz+radial*a.w*(1.+amplitude*(bulge-.985));
      other=mate.xyz;
      vec2 screen=point.xy*camera.z/vec2(aspect,1.)+camera.xy;
      gl_Position=vec4(screen*2.,-.67*point.z,1.);
      st=vec4(uv,b.w,centre.w);
      // Integrate an area light and the share of the sky hidden by
      // the other loop at the mesh vertices, before rasterization.
      float shadow=0.,cover=0.;
      vec3 lamp=normalize(vec3(-.38,-.41,.87));
      vec3 prev=sampleFrame(n-base,0,0).xyz-point;
      for(int i=1;i<=14;i++){
        vec3 d=sampleFrame(n-base,4*i,0).xyz-point;
        vec3 edge=d-prev;
        float dist2=dot(edge,edge);
        vec3 halfEdge=(prev+d)*.5;
        float l2=max(.014,dot(halfEdge,halfEdge));
        float attenuation=sat(.47+.63*dot(halfEdge,normal)*inversesqrt(l2));
        cover+=attenuation*sqrt(dist2)*.025/l2;
        vec3 a=prev-lamp*dot(lamp,prev);
        vec3 q=edge-lamp*dot(lamp,edge);
        float s=sat(-dot(a,q)/max(.000001,dot(q,q)));
        float z=dot(lamp,prev+s*edge);
        float radius=length(a+s*q);
        float blur=.021+.51*max(.0,z);
        float occluder=smoothstep(-.047,.106,z)*(1.-smoothstep(.12-blur,.12+blur,radius));
        shadow=max(shadow,occluder);
        prev=d;
      }
      shade=vec3(1.-exp(-2.76*cover),shadow,mate.w);
    }
  `);
  // Each mote rides its own circuit on the two rings. The pulse
  // increases its orbital radius and lets the light escape the surface.
  const motes=pass(`
    in vec4 flare;
    in vec4 exposure;
    void main(){
      // A short elliptical exposure follows the projected velocity.
      vec2 p=(gl_PointCoord*2.-1.)*vec2(exposure.z,-exposure.z);
      float k=dot(p,exposure.xy);
      p+=k*(exposure.w-1.)*exposure.xy;
      float r=dot(p,p);
      float halo=exp2(-5.*r),core=exp2(-18.*r);
      pixel=flare*(.25*halo+.66*core);
    }
  `,true,`
    uniform vec3 camera;
    uniform sampler2D lattice,previous;
    uniform float intensity,shutter;
    out vec4 flare,exposure;
    const int n=${n};
    vec4 samplePath(sampler2D record,int base,int j,int row,float u){
      vec4 a=texelFetch(record,ivec2(base+j,row),0);
      vec4 b=texelFetch(record,ivec2(base+(j+1)%n,row),0);
      return mix(a,b,u);
    }
    vec3 position(sampler2D record,int base,float k,float angle,float rag,vec4 seed,out float charge){
      int j=int(k);
      vec4 p=samplePath(record,base,j,0,fract(k));
      vec4 a=samplePath(record,base,j,1,fract(k));
      vec4 axis=samplePath(record,base,j,2,fract(k));
      charge=max(0.,abs(axis.w)-1.);
      vec3 outwards=normalize(cos(angle)*a.xyz+sin(angle)*axis.xyz);
      float lift=pow(seed.w,3.)*(.057+.165*charge);
      return p.xyz+outwards*(a.w+.006+lift*(.71+.29*rag));
    }
    void main(){
      float index=float(gl_VertexID);
      int base=(gl_VertexID%2)*n;
      vec2 key=vec2(floor(index/31.),mod(index,31.));
      vec4 seed=vec4(hash21(key),hash21(key+47.1),hash21(key+.371),hash21(key+.83));
      float dir=base==0?1.:-1.;
      float drift=(.013+.018*seed.z)*dir;
      float cycle=seed.x+t*drift;
      float speed=.328+.173*seed.w;
      float angle=TAU*(seed.y+.27*sin(cycle*TAU*4.+seed.x))+t*speed;
      float rag=sin(t*1.85+TAU*seed.x+seed.z*6.);
      float charge,state;
      vec3 pos=position(lattice,base,fract(cycle)*float(n),angle,rag,seed,charge);
      float prior=cycle-drift*dt;
      float a=TAU*(seed.y+.27*sin(prior*TAU*4.+seed.x))+(t-dt)*speed;
      vec3 prev=position(previous,base,fract(prior)*float(n),a,rag,seed,state);
      float diameter=(.009+sq(seed.z)*.014)*res.y;
      float width=max(5.,diameter);
      vec2 screen=(pos.xy*camera.z/vec2(aspect,1.)+camera.xy)*2.;
      vec2 delta=(pos.xy-prev.xy)*camera.z*res.y*shutter;
      float speedPx=length(delta);
      vec2 axis=delta/max(.001,speedPx);
      float stretch=min(2.7,sqrt(1.+7.6*sq(speedPx/width)));
      float value=(.043+.15*sq(seed.y))+.54*sat(charge);
      value*=min(1.,sq(diameter/width))*intensity;
      value*=.41+.59*sq(.53+.47*rag);
      flare=vec4(mix(white,base==0?tint:soft,.39),0.)*(value/stretch);
      exposure=vec4(axis,stretch,1./stretch);
      gl_Position=vec4(screen-delta/res,-.67*pos.z,1.);
      gl_PointSize=width*stretch;
    }
  `);
  const sky=pass(`
    vec3 sky(vec2 uv){
      vec2 p=(uv-.5)*vec2(aspect,1.);
      float g=.5+.5*sin(2.68*p.x-1.5*p.y+.73+.529*sin(.236*t));
      vec3 c=mix(soft,tint,g);
      float sun=bell((p.y+.45*p.x+.22*sin(p.x*3.+.3*t))*3.);
      c=mix(c,mix(mid,accent,g),.72*sun);
      float cloud=bell(length((p+vec2(.28,-.03))*vec2(.57,1.71))*2.);
      c=mix(c,deep,.47*cloud);
      c=mix(c,white,.211*bell((uv.y-.47-.28*sin(p.x*2.25-.31*t))*5.));
      c=mix(c,white,.37*pen.z*bell(length((uv-pen.xy)*vec2(aspect,1.))*3.2));
      return c;
    }
    void main(){pixel=vec4(sky(vTex),0.);}
  `,true);
  const present=pass(`
    uniform sampler2D scene;
    vec3 paint(vec2 uv){
      vec4 here=texture(scene,uv);
      vec3 c=here.rgb;
      vec2 vector=vec2(.86,.5);
      float blur=1.49+min(10.,res.y*.011)*(1.-smoothstep(.22,.54,here.a));
      float count=1.;
      int samples=hero>.5 ? 4 : 9;
      for(int i=0;i<samples;i++){
        float r=(.5+float(i))/float(samples);
        vec4 tex=texture(scene,uv+vector*sqrt(r)*blur/res);
        float a=1.-.76*r;
        c+=a*tex.rgb;
        count+=a;
        vector=mat2(-.73737,.67549,-.67549,-.73737)*vector;
      }
      c/=count;
      if(hero>.5){
        float mobile=1.-step(767.5,cssSize.x);
        float y=uv.y*cssSize.y;
        float centre=mix(157.,119.,mobile);
        float distance=abs(y-centre);
        float title=mix(.28,.505,mobile);
        float mask=bell(sq((uv.x-.5)/(title+.045)))*bell(sq(distance/94.));
        float paragraph=smoothstep(centre-9.,centre+98.,y);
        vec3 peach=mix(soft,tint,smoothstep(.14,.82,uv.x));
        c=mix(c,mix(peach,white,.42),.787*max(mask,paragraph*.92));
      }
      return c;
    }
  `);
  function makeTexture(){
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,total,4);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    return {texture};
  }
  let lattice=makeTexture(),previous=makeTexture(),history=false;
  const depth=gl.createRenderbuffer(),mesh=gl.createVertexArray(),strip=gl.createBuffer();
  let scene,along,across,size;
  function tessellate(q){
    // The projected curvature and screen resolution set the useful
    // tessellation. Keep the extra samples for close and HiDPI views.
    const density=clamp((gl.canvas.height-375)/420);
    along=n*Math.max(1,Math.round((2+density)*q));
    across=4*Math.round(6+(5+7*density)*q);
    const code=new Uint16Array(2*along*(2*(across+1)+1));
    let k=0;
    for(let r=0;r<2;r++){
      for(let i=0;i<along;i++){
        const b=(r*(along+1)+i)*(across+1);
        for(let j=0;j<=across;j++){
          code[k++]=b+j;
          code[k++]=b+across+1+j;
        }
        code[k++]=65535;
      }
    }
    size=k;
    gl.bindVertexArray(mesh);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,strip);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,code,gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }
  return {
    trace,
    resize(f){
      history=false;
      tessellate(f.quality);
      const w=gl.canvas.width,h=gl.canvas.height;
      scene?.destroy();
      scene=surface(w,h,{half:false});
      gl.bindFramebuffer(gl.FRAMEBUFFER,scene.framebuffer);
      gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Missing depth surface");
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindRenderbuffer(gl.RENDERBUFFER,null);
    },
    draw(f){
      animate(f);
      writeFrames();
      sky.into(f,scene);
      sky.draw();
      material.into(f,scene);
      material.input("lattice",0,lattice);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,total,4,gl.RGBA,gl.FLOAT,frame);
      gl.uniform2i(material.loc("counts"),along,across);
      gl.uniform3f(material.loc("camera"),originX,originY,scale);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.bindVertexArray(mesh);
      gl.drawElements(gl.TRIANGLE_STRIP,size,gl.UNSIGNED_SHORT,0);
      gl.bindVertexArray(null);
      motes.into(f,scene);
      motes.input("lattice",0,lattice);
      motes.input("previous",1,history?previous:lattice);
      gl.uniform1f(motes.loc("shutter"),history?Math.min(1.2,.018/Math.max(.001,f.dt)):0);
      const swap=lattice;lattice=previous;previous=swap;history=true;
      gl.uniform3f(motes.loc("camera"),originX,originY,scale);
      gl.uniform1f(motes.loc("intensity"),Math.min(1.68,1/Math.sqrt(f.quality)));
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS,0,Math.round(5220*f.quality));
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      present.use(f);
      present.input("scene",0,scene);
      present.draw();
    },
    destroy(){
      scene?.destroy();
      gl.deleteTexture(lattice.texture);gl.deleteTexture(previous.texture);
      gl.deleteBuffer(strip);gl.deleteVertexArray(mesh);
      gl.deleteRenderbuffer(depth);
    }
  };
});
