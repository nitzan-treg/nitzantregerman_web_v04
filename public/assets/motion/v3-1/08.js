/* 08 · Aperture — Light Up Whakatāne */
NTMotion.register(8,"whakatane",({gl,pass,surface,mix,clamp})=>{
  // A projector built in polar coordinates. Each slit sends out a straight
  // pencil of light. Where two neighbouring pencils meet, a caustic forms.
  // A turn of the lens can expose light just outside the frame.
  const optics=`
    vec2 field(vec2 p){
      vec2 crop=vec2(aspect,1.);
      return .5+(p-.5)*(crop/(crop+.28));
    }
  `;
  const blades=`
    vec2 orders(float k) {
      return vec2(floor(k), smoothstep(.21,.79,fract(k)));
    }
  `;
  const project=pass(blades+`
    in vec4 ray;
    uniform vec4 lamp;
    void main(){
      float a=ray.x, q=ray.y;
      float d=abs(ray.z);
      float slit=clamp((sqrt(abs(ray.w))+.21)*inversesqrt(res.y)*1.15,.018,.094);
      float feather=smoothstep(0.,slit,d);
      d=sqrt(d*d+.92*sq(slit));
      float gate=.49+.51*sq(cos(2.*a+t*.27+q*1.28));
      float dim=bell(q*1.64);
      float density=.087/(.057+d);
      float edge=1./(1.+sq(d*10.));
      float phase=sin(a-.18*t+.9+q*.52);
      float heat=smoothstep(.34,.78,phase);
      heat+=hero*.46*smoothstep(.76,1.,-phase);
      if (lamp.x>0.) {
        vec2 ka=orders(lamp.x);
        float p=ka.x*a;
        float g=mix(cos(p+.84*t),cos(p+a+.84*t),ka.y);
        heat=.08+.9*smoothstep(.04,.94,g);
        gate=.81+.19*mix(cos(p+q+t),cos(p+a+q+t),ka.y);
      }
      float v=.89*dim*gate*(.68*density+.32*edge)*(.12+.88*feather);
      float glass=sq(d)*(286.+64.*cos(a*4.+.27*t));
      float line=glass-1.21*t;
      float comb=sq(sq(sq(.5+.5*cos(line))));
      // Project a broken line along the ridges. Each segment is a
      // different angular exposure, filtered at the projected pixel size.
      float track=29.*a+42.*q-2.05*t+sin(a*7.+.87*t)*1.3;
      float dash=sq(sq(sq(.5+.5*cos(track))));
      dash*=1.-smoothstep(.45,1.76,fwidth(track));
      float sweep=sq(.5+.5*sin(a*4.-.74*t-3.1*q));
      float flare=bell(d*3.5)*smoothstep(.55,.94,gate)*feather;
      float shine=(.35+1.11*dash)*sweep;
      comb*=.48+shine*1.61;
      flare*=1.-smoothstep(1.1,4.,fwidth(glass));
      v*=.86+.30*sweep;
      pixel=lamp.w*vec4(v*(1.-heat),v*heat,v*bell(d*8.6)*(.74+.62*shine),comb*flare);
    }
  `,true,optics+blades+`
    uniform int slits;
    uniform vec2 harmonics[6];
    uniform vec4 lamp;
    uniform vec2 origin;
    out vec4 ray;
    void main(){
      int slot;
      vec2 c=quadCorner(slot);
      float a=TAU*(float(slot>>3)+.5+.5*c.x)/float(slits);
      float side=(slot&1)==1?1.:-1.;
      float A=2.*a+.16*t+1.28;
      float B=3.*a-.21*t-1.38;
      float C=5.*a-.17*t-2.56;
      float b=.235+.13*sin(A)+.055*sin(B)+.019*sin(C);
      float db=.26*cos(A)+.165*cos(B)+.095*cos(C);
      float bend=b-.52*sin(A)-.495*sin(B)-.475*sin(C);
      if (lamp.x==0.) {
        vec2 axis=vec2(cos(a),sin(a)), wave=axis;
        mat2 next=mat2(axis,-axis.y,axis.x);
        for (int i=0;i<6;i++){
          float k=float(i+1);
          float r=dot(harmonics[i],wave);
          b+=r;
          db+=k*dot(harmonics[i],vec2(-wave.y,wave.x));
          bend+=(1.-k*k)*r;
          wave=next*wave;
        }
      } else {
        vec2 ka=orders(lamp.x);
        vec2 k=vec2(ka.x,ka.x+1.);
        vec2 angle=k*a+.5*sin(t*.87);
        vec2 weight=vec2(1.-ka.y,ka.y)*(.16+.034*sin(t*1.63));
        b=.238+dot(weight,sin(angle)/k);
        db=dot(weight,cos(angle));
        bend=b-dot(weight,sin(angle)*k);
      }
      float v=.25*(float((slot>>1)&3)+.5+.5*c.y);
      float q=mix(-db,side*1.5,v*v);
      // b is the transverse ray offset. The mapping's area derivative
      // is q + db, so split each strip right at q = -db.
      vec2 p=rot(a+lamp.y)*vec2(q,b);
      p=vec2(p.x*mix(.86,1.53,smoothstep(.48,1.6,aspect)),(.88-.17*hero)*p.y);
      p.x*=1.+hero*.34*smoothstep(1.5,3.2,aspect);
      if (lamp.x>0.) p=rot(a+lamp.y)*vec2(q,b)*lamp.z;
      vec2 uv=origin+p/vec2(aspect,1.);
      gl_Position=vec4(field(uv)*2.-1.,0.,1.);
      ray=vec4(a,q,q+db,bend);
    }
  `);
  const soften=pass(`
    uniform sampler2D layer;
    void main(){
      vec2 d=.55/res;
      pixel=.25*(texture(layer,vTex+d)+texture(layer,vTex-d)+
        texture(layer,vTex+vec2(-d.x,d.y))+texture(layer,vTex+vec2(d.x,-d.y)));
    }
  `,true);
  const resolve=pass(optics+`
    uniform sampler2D frame, close, glow, fog;
    uniform vec2 origin;
    vec3 paint(vec2 uv){
      vec2 r=(uv-pen.xy)*vec2(aspect,1.);
      float lens=exp(-dot(r,r)*8.)*pen.z;
      uv+=lens*(rot(.32+.23*pen.w)*r*.81-r-.019*vel.xy)/vec2(aspect,1.);
      vec2 tap=field(uv);
      vec2 dx=.69/res;
      vec2 dy=vec2(-dx.x,dx.y);
      vec4 crisp=.25*(texture(frame,tap+dx)+texture(frame,tap-dx)+
                  texture(frame,tap+dy)+texture(frame,tap-dy));
      vec2 p=(uv-origin)*vec2(aspect,1.);
      vec2 mirror=field(origin+rot(.13+.05*cos(.31*t))*(p*vec2(.77,.89))/vec2(aspect,1.));
      // Average the coarse light field between texels to keep the
      // penumbra soft as the aperture slides over a cell boundary.
      vec2 offset=vec2(.47)/vec2(textureSize(fog,0));
      vec2 crossOffset=vec2(-offset.x,offset.y);
      vec4 air=.25*(texture(fog,tap+offset)+texture(fog,tap-offset)+
                     texture(fog,tap+crossOffset)+texture(fog,tap-crossOffset));
      crisp=mix(crisp,texture(close,tap),.34);
      vec4 l=.58*crisp+.79*texture(glow,tap)+1.07*air;
      vec4 echo=texture(close,mirror)*.7+.85*texture(glow,mirror);
      vec2 inner=min(mirror,1.-mirror);
      echo*=smoothstep(.0,.06,min(inner.x,inner.y));
      l.r+=echo.r*.84+echo.g*.56;
      l.g+=echo.g*.19;
      l.g*=1.+.19*hero;
      l.b+=echo.b*.65;
      float grad=.2+.21*uv.x+.21*sin(p.y*3.65+p.x*1.75-.13*t);
      grad+=.64*dot(p,p)/(dot(p,p)+.35);
      vec2 edge=(uv-vec2(.04,.28))*vec2(1.22,.81);
      float haze=.53*exp(-4.*dot(edge,edge))*sq(cos(3.2*edge.y-2.19*edge.x+.47*sin(.19*t)));
      grad-=.24*haze;
      vec3 c=mix(deep*vec3(.7,.45,.59),mid,sat(grad));
      c=mix(c,soft,haze*.53);
      c=mix(c,mid,1.-exp(-l.r*1.91));
      c=mix(c,soft,1.-exp(-l.r*.87));
      c=mix(c,mix(tint,white,.34),smoothstep(.15,.66,l.g));
      c=mix(c,accent,smoothstep(.31,.91,l.g));
      c=mix(c,tint,smoothstep(1.84,3.88,l.g));
      c=mix(c,white,1.-exp(-1.16*l.b-.57*crisp.a-.15*echo.a));
      return c;
    }
  `);
  let levels=[],active=null;
  const prints=[];
  // Ring vibrations. An off-centre gesture couples to the facing part
  // of the aperture. Each print also drives its own standing wave, using
  // the same angular order as the blades of the smaller projector.
  const shape=new Float32Array(12),speed=new Float32Array(12);
  function resonate(f,x,y,rotation){
    const dx=(f.x-x)*f.aspect,dy=f.y-y;
    const dir=Math.atan2(dy,dx)-rotation-Math.PI*.5;
    const force=clamp(Math.hypot(dx,dy)*3)*f.active*(.34+.39*f.press+.27*f.energy);
    for(let k=1;k<=6;k++){
      const w=1.6+1.47*k,d=3.45+.15*k;
      const cos=Math.cos(f.dt*w),sin=Math.sin(f.dt*w)/w,loss=Math.exp(-d*f.dt);
      for(let j=0;j<2;j++){
        const index=2*k-2+j;
        const phase=Math.PI*.5*j;
        let target=.044*force*Math.cos(dir*k-phase)/(k*k*.64+.36);
        for(const e of prints){
          if(e.k!==k) continue;
          const strength=Math.exp(-3.45*e.free);
          target+=.048*strength*Math.sin(.5*Math.sin(.87*f.t)+k*(rotation-e.angle)+phase)/k;
        }
        const r=shape[index]-target,v=speed[index];
        shape[index]=target+loss*((cos+d*sin)*r+sin*v);
        speed[index]=loss*((cos-d*sin)*v-(w*w+d*d)*sin*r);
      }
    }
    gl.uniform2fv(project.loc("harmonics[0]"),shape);
  }
  function expose(x,y,k,angle,scale,level,count){
    gl.uniform1i(project.loc("slits"),count);
    gl.uniform2f(project.loc("origin"),x,y);
    gl.uniform4f(project.loc("lamp"),k,angle,scale,level);
    project.quads(count*8);
  }
  return {
    trace(x,y,down,f){
      if(down&&!active){
        active={x,y,px:x,py:y,k:3+Math.min(3,Math.floor(x*4)),angle:.32*f.t,age:0,free:0,spin:0};
        prints.push(active);
        if(prints.length>6) prints.shift();
      }
      if(active){
        active.px=x;
        active.py=y;
        if(!down) active=null;
      }
    },
    resize(){
      levels.forEach(level=>level.destroy());
      levels=Array.from({length:6},(_,i)=>surface(
        Math.max(1,Math.round(gl.canvas.width/2**i)),
        Math.max(1,Math.round(gl.canvas.height/2**i))
      ));
    },
    draw(f){
      const count=Math.round(140+f.quality*340);
      const x=(f.hero ? .59 : .5)+.083*Math.sin(.33*f.t);
      const y=f.hero ? .368+.034*Math.cos(.42*f.t) : .5+.07*Math.cos(.42*f.t);
      project.into(f,levels[0]);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE);
      const rotation=-.82+.34*Math.sin(.18*f.t);
      resonate(f,x,y,rotation);
      expose(x,y,0,rotation,1,1,count);
      const small=Math.round(count*.61);
      const hover=.62*f.active*(1.-f.press);
      if(hover>.005) {
        // Preview the next blade count as the pen crosses a quarter line.
        const k=clamp(2.5+4*f.x,3,6);
        expose(f.x,f.y,k,f.t*.32,.31+.075*f.energy,hover,small);
      }
      for(let i=prints.length-1;i>=0;i--){
        const e=prints[i],dt=f.dt;
        e.age+=dt;
        if(e!==active) e.free+=dt*(1+.76*(prints.length-1-i));
        if(e.free>=1.85){ prints.splice(i,1);continue; }
        const u=1.-Math.exp(-18*dt);
        const dx=(e.px-e.x)*f.aspect,dy=e.py-e.y;
        e.spin=mix(e.spin,clamp((dx-dy)*13,-3,3),1-Math.exp(-6*dt));
        e.angle+=dt*(.47+e.spin+e.free*.35);
        e.x=mix(e.x,e.px,u);
        e.y=mix(e.y,e.py,u);
        const opening=1-Math.exp(-e.age*5.6);
        const scale=.235+(.475-.20*e.y)*opening+.31*e.free;
        const strength=opening*(1.-e.free/1.85)**2;
        expose(e.x,e.y,e.k,e.angle,scale,.97*strength,small);
      }
      gl.disable(gl.BLEND);
      for(let i=1;i<levels.length;i++){
        soften.into(f,levels[i]);
        soften.input("layer",0,levels[i-1]);
        soften.draw();
      }
      resolve.use(f);
      resolve.input("frame",0,levels[0]);
      resolve.input("close",3,levels[1]);
      resolve.input("glow",1,levels[3]);
      resolve.input("fog",2,levels[5]);
      gl.uniform2f(resolve.loc("origin"),x,y);
      resolve.draw();
    }
  };
});
