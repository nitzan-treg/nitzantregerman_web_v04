/* 17 · Partner Fiber · Glissando
 * Each guide is a pair of one-dimensional delay lines. A pluck drives
 * both ways. Displacement inverts at a fixed end and light reflects. */
NTMotion.register(17,"partner-fiber",({gl,pass,surface,clamp,mix})=>{
  const count=61,span=144,rows=span+1,stride=rows*count;
  const rate=144,dt=1/rate;
  const send=new Float32Array(stride),back=new Float32Array(stride);
  const hammer=new Float32Array(stride);
  const rise=new Float32Array(stride),fall=new Float32Array(stride);
  const last=new Float32Array(count).fill(-5);
  const path=new Float32Array(stride*4);
  const lastBend=new Float32Array(stride);
  let time=0,frac=0,held=false,target=-1,pressure=.65,u=.5,v=.5;
  let age=0,side=1;
  const events=[];
  let sleeping=true,silence=0;
  // Fixed phases for the three curves. During playback only their
  // coefficients change. Hit testing still accepts a continuous height.
  const basis=new Float32Array(6*stride);
  for(let j=0;j<count;j++){
    const a=j/(count-1)-.5;
    for(let k=0;k<=span;k++){
      const y=height(k),offset=6*(j*rows+k);
      const bend=4.13*y+3.97*a;
      const gather=6.7*a+2.75*y;
      const ripple=20.57*a-4.11*y;
      basis[offset]=Math.sin(bend);basis[offset+1]=Math.cos(bend);
      basis[offset+2]=Math.cos(gather);basis[offset+3]=Math.sin(gather);
      basis[offset+4]=Math.sin(ripple);basis[offset+5]=Math.cos(ripple);
    }
  }
  function trace(x,y,down,f,power){
    events.push({x,y,down,power:power??.65});
  }
  function pose(f){
    const m=f.t*.224,view=Math.min(1,f.aspect*.78);
    return {m,aspect:f.aspect,bow:view*(.204+.067*Math.cos(.73*m)),
      tilt:view*(.43+.217*Math.sin(.91*m)),slide:.12*view*Math.sin(.71*m)};
  }
  // A set of moving rails spans the whole viewport. The picking and
  // geometry paths share this projection, even during a camera change.
  function rail(c,j,y){
    const a=j/(count-1)-.5;
    const x=a*(c.aspect+1.17);
    const bend=Math.sin(4.13*y+3.97*a+c.m);
    const gather=Math.cos(6.7*a-.82*c.m+2.75*y);
    const ripple=.056*Math.sin(20.57*a-4.11*y-.49*c.m);
    const sway=c.slide+1.19*c.bow*bend+.189*gather+.81*c.tilt*(.49-y)+ripple;
    return x+offset(a,sway);
  }
  function offset(a,sway){
    // The margin is .585 heights. Bend the outer guides back gently
    // when the camera would otherwise expose the end of the bank.
    const edge=clamp((Math.abs(a)-.31)/.19);
    const beyond=Math.max(0,Math.abs(sway)-.38);
    const bendBack=beyond-beyond/(1+beyond/.164);
    return sway-Math.sign(sway)*bendBack*edge*edge*(3-2*edge);
  }
  function height(k){return k/span*1.22-.11;}
  function sample(ary,j,k){return ary[j*rows+Math.max(0,Math.min(span,k))];}
  function project(c,j,y){
    const k=Math.round((y+.11)*span/1.22);
    return rail(c,j,y)+sample(send,j,k)+sample(back,j,k);
  }
  function nearest(c,x,y){
    let index=0,best=1e6;
    for(let j=0;j<count;j++){
      const d=Math.abs((x-.5)*c.aspect-project(c,j,y));
      if(d<best){best=d;index=j;}
    }
    return index;
  }
  function excite(j,y,direction,strength,single=false){
    if(!single&&time-last[j]<.11)return;
    last[j]=time;
    const centre=(y+.11)*span/1.22;
    const d=direction*strength;
    for(let k=1;k<span;k++){
      const i=j*rows+k;
      const near=(k-centre)/4.2;
      const flash=strength*Math.exp(-near*near);
      const shape=Math.min(k/centre,(span-k)/(span-centre));
      // Distribute tension over a short attack. Light travels immediately.
      const pull=.036*d*shape*shape*shape;
      hammer[i]=clamp(hammer[i]+pull,-.064,.064);
      rise[i]=Math.max(rise[i],flash);
      fall[i]=Math.max(fall[i],flash);
    }
  }
  // Store a stroke in fibre coordinates. Bends written on the same
  // strand occupy separate cells, so a loop can cross itself.
  const score=new Float32Array(stride);
  let distance=0;
  function dot(j,y,power){
    const k=(y+.11)*span/1.22;
    const w=1.36+power*1.8;
    for(let i=Math.max(0,Math.floor(k-3*w));i<=Math.min(span,k+3*w);i++){
      const d=(i-k)/w;
      score[rows*j+i]=Math.max(score[rows*j+i],(.68+.52*power)*Math.exp(-d*d));
    }
  }
  function mark(c,x,y,power,length){
    const steps=Math.max(1,Math.ceil(length/.011));
    for(let i=1;i<=steps;i++){
      const a=mix(u,x,i/steps),b=mix(v,y,i/steps);
      let best=1e7,j=0;
      for(let s=0;s<count;s++){
        const d=Math.abs((a-.5)*c.aspect-rail(c,s,b));
        if(d<best){j=s;best=d;}
      }
      dot(j,b,power);
    }
  }
  function release(){
    if(distance<.068){
      if(distance<.017){score.fill(0);dot(target,v,pressure);}
      // A short pluck raises the sympathetic fibres on either side.
      for(let j=-3;j<=3;j++){
        if(!j||target+j<0||target+j>=count)continue;
        const strength=(1.-Math.abs(j)*.22)*(.6+.49*pressure);
        excite(j+target,v+j*j*.008,j>0?1:-1,strength,true);
      }
    }
    for(let i=0;i<stride;i++){
      const power=score[i];
      if(power>0){
        rise[i]=Math.max(rise[i],power);
        fall[i]=Math.max(fall[i],power);
        score[i]=0;
      }
    }
  }
  function input(c){
    for(const event of events){
      const {x,y,down,power}=event;
      if(down){
        const j=nearest(c,x,y);
        if(!held){
          side=x>.5?-1:1;
          excite(j,y,side,.71+.55*power,true);
          target=j;age=0;
          distance=0;
          dot(j,y,power);
        }else{
          const length=Math.hypot((x-u)*c.aspect,y-v);
          const speed=clamp(length*16);
          if(length>.0001){
            distance+=length;
            mark(c,x,y,power,length);
            side=x-u>.0001?1:x-u<-.0001?-1:side;
            for(let i=0;i<count;i++){
              const a=(u-.5)*c.aspect-project(c,i,v);
              const b=(x-.5)*c.aspect-project(c,i,y);
              if(a*b>0||Math.abs(a-b)<1e-6)continue;
              const k=clamp(a/(a-b));
              excite(i,mix(v,y,k),Math.sign(b-a),.34+.34*power+.14*speed);
            }
          }
          if(j!==target){age=0;target=j;}
        }
        u=x;v=y;pressure=power;
      }else if(held){
        const length=Math.hypot((x-u)*c.aspect,y-v);
        if(length>.0001){mark(c,x,y,pressure,length);distance+=length;}
        release();
        target=-1;age=0;
      }
      held=down;
    }
    events.length=0;
  }
  function advance(c){
    time+=dt;
    if(sleeping)return;
    if(!held&&(silence+=dt)>11){
      // Even the strongest reflected lights are now below one code.
      for(const line of [send,back,hammer,fall,rise])line.fill(0);
      sleeping=true;
      return;
    }
    if(held){
      age+=dt;
      if(age>.52){
        target=nearest(c,u,v);
        excite(target,v,side,.53+.4*pressure,true);
        age=0;side=-side;
      }
    }
    for(let j=0;j<count;j++){
      const a=j*rows,b=a+span;
      const lo=back[a+1],hi=send[b-1];
      const low=fall[a+1],high=rise[b-1];
      for(let i=b;i>a;i--){
        send[i]=send[i-1]*.993;
        rise[i]=rise[i-1]*.995;
      }
      for(let i=a;i<b;i++){
        back[i]=back[i+1]*.993;
        fall[i]=fall[i+1]*.995;
      }
      send[a]=-.86*lo;back[b]=-.86*hi;
      if(time-last[j]<.73){
        for(let i=a+1;i<b;i++){
          const kick=hammer[i]*.092;
          hammer[i]-=kick;
          send[i]=clamp(send[i]+kick,-.078,.078);
          back[i]=clamp(back[i]+kick,-.078,.078);
        }
      }
      rise[a]=.81*low;fall[b]=.81*high;
    }
  }
  function bake(f){
    const c=pose(f);
    if(events.length){sleeping=false;silence=0;}
    input(c);
    frac+=f.dt;
    while(frac+1e-8>=dt){advance(c);frac-=dt;}
    const phase=clamp(frac/dt);
    const mx=(f.x-.5)*f.aspect;
    const sa=1.19*c.bow*Math.cos(c.m),ca=1.19*c.bow*Math.sin(c.m);
    const sb=.189*Math.cos(.82*c.m),cb=.189*Math.sin(.82*c.m);
    const sc=.056*Math.cos(.49*c.m),cc=-.056*Math.sin(.49*c.m);
    const idle=sleeping&&f.active<.00001;
    for(let j=0;j<count;j++){
      const a=j/(count-1)-.5;
      const bx=a*(c.aspect+1.17);
      for(let k=0;k<=span;k++){
        const y=height(k);
        const i=j*rows+k,q=i*6;
        const swing=sa*basis[q]+ca*basis[q+1]+sb*basis[q+2]+cb*basis[q+3]+sc*basis[q+4]+cc*basis[q+5];
        const x=bx+offset(a,swing+c.slide+.81*c.tilt*(.49-y));
        if(idle){
          path[i*4]=x;
          path[i*4+1]=path[i*4+2]=path[i*4+3]=lastBend[i]=0;
          continue;
        }
        const up=i-(k>0?1:0),down=i+(k<span?1:0);
        const change=mix(send[i]+back[i],send[up]+back[down],phase);
        const pulse=mix(rise[i]+fall[i],rise[up]+fall[down],phase);
        const dx=x-mx,dy=y-f.y;
        const touch=f.active*Math.exp(-(dx*dx+dy*dy)*16.);
        const pick=held&&distance<=.017?Math.exp(-((y-v)**2+((u-.5)*f.aspect-x)**2)*187.):0;
        const bend=touch*(dx*(.49-.68*f.press)+f.vx*.025);
        const local=change+bend;
        path[i*4]=x+local;
        // Fast lateral bends leave a wider, dimmer reflection.
        path[i*4+1]=f.dt?Math.min(.014,Math.abs(local-lastBend[i])*.012/f.dt):0;
        lastBend[i]=local;
        path[i*4+2]=clamp(pulse,0,1.7);
        path[i*4+3]=distance>.017?score[i]:pick*(.47+.32*pressure);
      }
    }
  }
  const sky=pass(`
    void main(){
      vec2 p=(vTex-.5)*vec2(aspect,1.);
      vec2 d=(vTex-pen.xy)*vec2(aspect,1.);
      float touch=pen.z*bell(length(d)*3.);
      p-=.34*touch*d;
      float a=p.x+.47*p.y+.29*cos(2.6*p.y+.38*t+p.x*.62);
      float b=p.y-.36*p.x+.31*cos(3.13*p.x-.24*t);
      float level=.5+.5*cos(a*5.+.31*t);
      vec3 c=mix(deep*.61,mid,.16+.79*level);
      c=mix(c,soft,.68*bell((b-.24)*3.));
      c=mix(c,deep*.37,.72*bell((a+.34)*8.));
      c=mix(c,deep*.54,.54*bell((b-.01)*7.9));
      c=mix(c,soft,.75*bell((b+.19)*9.));
      c=mix(c,accent,.35*bell((a-.27)*6.));
      c=mix(c,tint,.38*bell((b+.49)*6.));
      c=mix(c,soft,.42*touch);
      pixel=vec4(c,1.);
    }
  `,true);
  const depth=`
    float distanceLayer(float u,float y){
      float a=.224*t;
      return .54+.35*sin(u*6.32+y*3.47-a)+.13*cos(u*17.4+y*3.+a*.78);
    }
  `;
  const ribbons=pass(`
    in vec4 lane;
    in vec4 glow;
    in vec3 key;
    in float exposureSize;
    void main(){
      float x=lane.x,y=lane.y;
      float z=lane.z,focus=lane.w;
      float energy=glow.x,light=glow.y,memory=glow.z;
      float touch=bell(length((gl_FragCoord.xy/res-pen.xy)*vec2(aspect,1.))*4.45)*pen.z;
      float uv=glow.w;
      float fade=1.-focus;
      float blur=fade*fade*.012+.84/res.y;
      blur=sqrt(blur*blur+sq(exposureSize*.69));
      float radius=.00071+.0019*sq(key.y);
      float strip=bell(x/(radius+blur));
      float core=strip*radius/(radius+.71*blur);
      float left=bell((x-.006)/(blur+.0017))*.0017/(.0017+.7*blur);
      float shadow=bell((x+.007)/(.005+blur));
      float body=bell(x*42.);
      float pulse=sat(1.16*energy+.38*touch+.72*memory);
      float dotLight=bell(memory*2.-1.94);
      float lit=sat(.75*light+.21*touch);
      float ray=bell((x-.002)*54.);
      float shade=bell((x-.014)*31.);
      float exposure=.28+.62*focus;
      float iron=smoothstep(.31,.93,key.x);
      float warm=smoothstep(.76,.93,key.z);
      float twist=.5+.5*sin(15.*uv+5.*y+.17*t);
      vec3 c=mix(deep*.45,mid,twist*.56+.36*z);
      c=mix(c,deep*.33,.73*shadow);
      c=mix(c,soft,.39*ray);
      c=mix(c,deep*.26,.84*iron*strip);
      c=mix(c,accent,.68*lit*ray+.22*warm*strip);
      c=mix(c,mix(soft,white,.53),sat(1.36*core*(1.-iron)+.44*left));
      c=mix(c,white,.46*lit*strip);
      c=mix(c,accent,pulse*ray);
      c=mix(c,tint,pulse*(.98*strip));
      c=mix(c,white,memory*.77*bell(x*118.));
      c=mix(c,tint,.36*dotLight*ray);
      float alpha=body*.28+strip*.19+shade*.075+.82*core+.38*left+.31*shadow;
      alpha*=exposure*mix(.32,1.,key.y);
      alpha+=ray*(.83*pulse+.27*lit+.42*memory);
      pixel=vec4(c,sat(alpha));
    }
  `,true,depth+`
    uniform sampler2D track;
    out float exposureSize;
    out vec4 lane;
    out vec4 glow;
    out vec3 key;
    const int rows=${rows};
    void main(){
      int vertex=gl_VertexID/2;
      int j=vertex/rows,k=vertex%rows;
      vec4 p=texelFetch(track,ivec2(k,j),0);
      int left=max(0,k-1),right=min(rows-1,k+1);
      float a=texelFetch(track,ivec2(left,j),0).x,b=texelFetch(track,ivec2(right,j),0).x;
      float u=float(j)/${count-1}.;
      float y=1.22*float(k)/${span}.-.11;
      key=vec3(hash21(vec2(j,4)),hash21(vec2(j,2)),hash21(vec2(j,6)));
      float slant=(b-a)*${span}./(1.22*float(right-left));
      float side=(gl_VertexID&1)==1?1.:-1.;
      float x=side*.069;
      float z=distanceLayer(u,y);
      float focus=bell((z-.69+pen.z*.11)*2.81);
      exposureSize=p.y*inversesqrt(1.+slant*slant);
      float hot=cos(TAU*(y*.567-.25*t*(.76+.44*key.y)+1.75*u+.48*key.z));
      float beam=pow(.5+.5*hot,9.);
      float width=sqrt(1.+slant*slant);
      gl_Position=vec4((p.x+x*width)*2./aspect,2.*y-1.,0.,1.);
      lane=vec4(x,y,z,focus);
      glow=vec4(p.z,beam,p.w,u);
    }
  `);
  // Short signals in the caustic layer follow the same bent coordinates
  // as the long guides. Each message has a bright head and a weaker tail.
  const packets=pass(`
    in vec2 local;
    in vec4 color;
    void main(){
      float x=local.x,y=local.y;
      float beam=bell(x*4.8);
      float head=bell((y-.36)*2.64);
      float taper=smoothstep(-1.,.28,y)*(1.-smoothstep(.49,1.,y));
      float glow=bell(x*1.9);
      float light=(.21*glow+.43*beam)*taper+.45*head*beam;
      pixel=vec4(color.rgb,light*color.a);
    }
  `,true,depth+`
    uniform sampler2D track;
    uniform float power;
    out vec2 local;
    out vec4 color;
    const int rows=${rows};
    const int num=${count};
    vec4 at(int j,float k){
      int i=clamp(int(k),0,rows-2);
      return mix(texelFetch(track,ivec2(i,j),0),texelFetch(track,ivec2(i+1,j),0),fract(k));
    }
    void main(){
      int id;
      local=quadCorner(id);
      int j=id%num;
      float lane=float(j);
      int index=id/num;
      float group=floor(float(index)*.2);
      float order=mod(float(index),5.);
      vec2 seed=vec2(lane,group);
      float direction=hash21(seed+.22)>.5?1.:-1.;
      float a=hash21(seed+4.81);
      float b=hash21(seed+13.91);
      float rate=.086+.19*b;
      float t0=fract(hash21(seed+1.77)+rate*t-.016*order);
      float k=(.5+direction*(t0-.5))*float(rows-1);
      vec4 p=at(j,k);
      float y=k/float(rows-1)*1.22-.11;
      float slope=(at(j,k+1.).x-at(j,k-1.).x)*float(rows-1)/2.44;
      vec2 line=direction*normalize(vec2(slope,1.));
      vec2 orth=vec2(line.y,-line.x);
      vec2 origin=vec2(p.x,y-.5);
      float focus=bell((distanceLayer(lane/float(num-1),y)-.69+pen.z*.11)*2.81);
      float exposure=(.16+.84*focus)*(.43+.57*a);
      float width=(.016+.007*a)+.022*(1.-focus);
      float extent=(order==0.?.032:.012)*(.69+.61*a)+.005*(1.-focus);
      float flight=.025*rate*sqrt(1.+slope*slope);
      vec2 delta=orth*(local.x*width+.0038*sin(7.*k/float(rows)+3.*a));
      delta+=line*(extent+flight)*local.y;
      vec3 tinting=mix(white,accent,.77*step(.62,a));
      color=vec4(tinting,exposure*power*(1.-.19*order)*extent/(extent+flight));
      gl_Position=vec4((origin+delta)*2./vec2(aspect,1.),0.,1.);
    }
  `);
  const present=pass(`
    uniform sampler2D scene;
    vec3 paint(vec2 uv){
      vec2 stepUV=vec2(2.45)/res;
      vec3 c=texture(scene,uv).rgb;
      vec3 b=texture(scene,uv+stepUV).rgb+texture(scene,uv-stepUV).rgb;
      b+=texture(scene,uv+vec2(-stepUV.x,stepUV.y)).rgb;
      b+=texture(scene,uv+vec2(stepUV.x,-stepUV.y)).rgb;
      vec3 shine=b*.25;
      c=mix(c,shine,.147)+.047*shine*shine;
      if(hero>.5){
        float mobile=1.-step(767.5,cssSize.x);
        float height=mix(.39,.86,mobile);
        float radius=mix(.219,.42,mobile);
        float quiet=bell(sq((uv.x-.5)/radius))*bell((uv.y-height)*5.7);
        vec3 wash=mix(soft,mid,.36+.153*cos(5.*uv.x+uv.y*2.8+.23*t));
        c=mix(c,wash,.74*quiet);
      }
      return c;
    }
  `);
  const track={texture:gl.createTexture()};
  gl.bindTexture(gl.TEXTURE_2D,track.texture);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,rows,count);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  const mesh=gl.createVertexArray(),indices=gl.createBuffer();
  const commands=new Uint16Array((rows*2+1)*count);
  let index=0;
  for(let j=0;j<count;j++){
    for(let i=0;i<rows*2;i++)commands[index++]=j*rows*2+i;
    commands[index++]=65535;
  }
  gl.bindVertexArray(mesh);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,commands,gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  let scene;
  return {
    trace,
    resize(){
      scene?.destroy();
      scene=surface(gl.canvas.width,gl.canvas.height,{half:false});
    },
    draw(frame){
      // Slow only the surrounding current on the page. Use the real
      // frame interval for the hand and both wave directions.
      const f=frame.hero?{...frame,t:frame.t*.61}:frame;
      bake(f);
      sky.into(f,scene);
      sky.draw();
      ribbons.into(f,scene);
      ribbons.input("track",0,track);
      gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,rows,count,gl.RGBA,gl.FLOAT,path);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(mesh);
      gl.drawElements(gl.TRIANGLE_STRIP,index,gl.UNSIGNED_SHORT,0);
      gl.bindVertexArray(null);
      packets.into(f,scene);
      packets.input("track",0,track);
      gl.uniform1f(packets.loc("power"),f.hero?.73:.91);
      packets.quads(count*5*Math.max(1,Math.round(f.quality*3)));
      gl.disable(gl.BLEND);
      present.use(f);
      present.input("scene",0,scene);
      present.draw();
    },
    destroy(){
      gl.deleteBuffer(indices);gl.deleteVertexArray(mesh);
      gl.deleteTexture(track.texture);scene?.destroy();
    }
  };
});
