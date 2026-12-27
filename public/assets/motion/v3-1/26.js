/* 26 · Tel Aviv Houdini Group · Undertow
   The halftone and flow studies meet in a moving screen of warm ink.
   Two families of grains share a velocity field. A press shears them apart. */
NTMotion.register(26,"tlv-hug",({gl,pass,surface,floating,clamp})=>{
  const field=`
    uniform vec4 eddy;
    uniform vec2 axis;
    vec2 normal(vec2 d){return vec2(-d.y,d.x);}
    vec2 twist(vec2 d,float radius,float angle){
      float w=exp(-dot(d,d)/(radius*radius));
      return rot(angle*w)*d-d;
    }
    vec2 bend(vec2 p){
      vec2 d=p-(pen.xy-.5)*vec2(aspect,1.);
      p+=twist(d,.29,.64*pen.z);
      p-=.38*d*pen.z*exp(-dot(d,d)*12.);
      vec2 m=eddy.xy;
      p+=twist(p-m-.117*axis,.29,eddy.z);
      p+=twist(p-m+.117*axis,.31,-.93*eddy.z);
      return p;
    }
    // Coordinates in the moving folds, independent of screen resolution.
    vec2 mapPaper(vec2 p){
      float a=.226*t;
      p.x+=.173*sin(4.11*p.y-.92*a)+.11*cos(3.16*p.x+1.16*a);
      p.y+=.225*sin(3.64*p.x+.77*a-.16)+.063*cos(6.7*p.x-.84*a);
      p.x+=.098*cos(4.31*p.y+1.6*a);
      return p;
    }
    float crease(vec2 q){
      return q.y+.12*q.x+.071*cos(5.8*q.x+2.9*q.y-.39*t)+.036*sin(7.76*q.y+.18*t);
    }
  `;
  const powder=pass(`
    in vec4 light;
    void main(){
      vec2 r=gl_PointCoord*2.-1.;
      pixel=light*exp2(-dot(r,r)*5.42);
    }
  `,true,field+`
    precision highp int;
    layout(location=0) in vec4 previous;
    uniform float density,seedPass,stepSize;
    out vec4 state,light;
    void main(){
      uint k=uint(gl_VertexID)+1u;
      vec3 seed=vec3(uvec3(3242174889u,2447445414u,1882397351u)*k)/4294967296.;
      float side=seed.z<.5?1.:-1.;
      float life=3.84+2.6*seed.z;
      float age=seedPass>.5?seed.y:previous.z+stepSize/life;
      float generation=seedPass>.5?0.:previous.w;
      vec2 p=previous.xy;
      if(age>=1.||seedPass>.5){
        if(age>=1.){generation+=1.;age=fract(age);}
        p=vec2((fract(seed.x+.618*generation)-.5)*(aspect+.66),fract(seed.z*7.13+.43*generation)-.5);
        p.y+=.17*sin(p.x*2.9+.31*t);
      }
      vec2 d=p-(pen.xy-.5)*vec2(aspect,1.);
      vec2 m=p-eddy.xy;
      float a=t*.226;
      float spin=sin(3.64*p.x+.77*a);
      vec2 q=mapPaper(p);
      float z=crease(q)+side*.072;
      vec2 speed=vec2(.181*side+.19*sin(q.y*4.2+.73*a),-.26*cos(3.64*p.x+.77*a)*side);
      speed+=vec2(.078*cos(p.y*8.3-.95*a+spin),.085*sin(7.4*q.x+1.27*a));
      speed.y-=.43*z;
      speed+=pen.z*exp(-dot(d,d)*14.)*(3.51*normal(d)-1.11*d+.26*vel.xy);
      speed+=eddy.z*exp(-dot(m,m)*10.)*(2.4*side*normal(m)+.3*axis);
      p+=speed*stepSize;
      state=vec4(p,age,generation);
      float exposure=smoothstep(.0,.071,age)*(1.-smoothstep(.68,1.,age));
      float w=1.7+res.y*(.0021+.006*sq(seed.y));
      float flux=exposure*res.x*res.y/(w*w*density);
      flux*=.16+.67*sq(seed.x)+.71*bell(z*8.);
      light=vec4(step(0.,side),step(side,0.),sq(seed.z),1.)*flux;
      gl_Position=vec4(p/vec2(aspect,1.)*2.,0.,1.);
      gl_PointSize=w;
    }
  `,["state"]);
  const exposure=pass(`
    uniform sampler2D fresh;
    void main(){pixel=texture(fresh,vTex);}
  `,true);
  const compose=pass(field+`
    uniform sampler2D grains,echo;
    uniform float gain;
    vec3 paint(vec2 uv){
      vec2 p=(uv-.5)*vec2(aspect,1.);
      vec2 b=bend(p),q=mapPaper(b);
      float z=crease(q);
      float a=t*.226;
      float path=z+.093*sin(5.21*q.x-.83*a+.61*q.y);
      float split=.5+.5*sin(2.01*q.x+2.82*z+.72*a);
      vec3 c=mix(mid,accent,smoothstep(.02,.97,split));
      c=mix(c,deep,.44*bell((z+.23)*4.65));
      c=mix(c,soft,.74*bell((z-.16)*3.15));
      c=mix(c,tint,.54*bell((path-.092)*6.46));
      c=mix(c,accent,.62*bell((path+.064)*6.81));
      c=mix(c,mid,.38*bell((path-.37)*5.87));
      c=mix(c,deep,.26*bell((path-.234)*8.3));
      c=mix(c,soft,.61*bell((z+.016)*12.));
      // Two travelling folds collect the flecks in a narrow caustic.
      float capillary=bell((path-.033)*20.);
      float joint=.18+.82*bell(q.x*1.59-.5*sin(a));
      float rim=z+.081*sin(4.6*q.x-.63*a)+.04*cos(5.9*q.y+1.1*a);
      float turn=rim+.107*sin(q.x*5.4+.68*a)+.073*cos(6.3*q.x-.63*a);
      c=mix(c,deep,joint*.61*bell((turn+.027)*16.7));
      c=mix(c,accent,.67*bell((rim-.094)*13.6));
      c=mix(c,tint,.64*bell((rim-.046)*27.9));
      c=mix(c,deep,.49*bell((rim+.042)*20.7));
      c=mix(c,soft,.76*bell(turn*39.6));
      c=mix(c,white,joint*.59*bell((turn-.012)*132.));
      c=mix(c,white,(1.-.71*joint)*.63*bell((rim-.038)*112.));
      c=mix(c,tint,.51*capillary);
      vec4 mass=texture(echo,uv)*gain;
      vec4 dust=texture(grains,uv)*gain;
      c=mix(c,deep,.46*(1.-exp(-1.34*mass.g)));
      c=mix(c,accent,.51*(1.-exp(-2.4*mass.g)));
      c=mix(c,soft,.51*(1.-exp(-1.7*mass.r)));
      float sheen=1.-exp(-.83*mass.a-.063*dust.a);
      c=mix(c,mix(tint,white,.68),sheen);
      float base=bell(7.3*path)*.75+bell(22.*turn)*.25;
      vec2 screen=(q+.012*sin(b*19.))*min(res.y*.151,89.);
      float lens=sat(1.-1.56*length(fwidth(screen)));
      float ink=bell(4.36*length(fract(screen)-.5));
      c=mix(c,white,ink*lens*(.11+.43*base));
      float strand=bell(sin(z*129.+a+.73*sin(11.*q.x))*5.17);
      float fade=1.-smoothstep(.002,.011,fwidth(z));
      c=mix(c,white,strand*fade*base*.24);
      return c;
    }
  `);
  const total=56000;
  function stream(){
    const buffer=gl.createBuffer(),vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,16*total,gl.DYNAMIC_COPY);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
    return {buffer,vao};
  }
  let last=stream(),next=stream(),specks,trail,reset=true,amount=0;
  let u=.5,v=.5,focusX=.5,focusY=.5,weight=.62,down=false,charge=0,speed=0,angle=.54;
  function connect(shader,f){
    gl.uniform4f(shader.loc("eddy"),(focusX-.5)*f.aspect,focusY-.5,charge,weight);
    gl.uniform2f(shader.loc("axis"),Math.cos(angle),Math.sin(angle));
  }
  function step(f,seconds,initial,render){
    powder.into(f,specks);connect(powder,f);
    gl.uniform1f(powder.loc("density"),amount*(floating?1:8));
    gl.uniform1f(powder.loc("seedPass"),initial?1:0);
    gl.uniform1f(powder.loc("stepSize"),seconds);
    gl.bindVertexArray(last.vao);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,next.buffer);
    if(!render)gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS,0,amount);
    gl.endTransformFeedback();
    if(!render)gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
    gl.bindVertexArray(null);
    [next,last]=[last,next];
  }
  return {
    trace(x,y,held,f,pressure){
      if(held){
        if(!down){
          speed=8;angle=.71+1.11*x-.61*y;
          if(Math.abs(charge)<.13){focusX=x;focusY=y;}
        }
        else if(Math.hypot((x-u)*f.aspect,y-v)>.001){
          const dir=Math.atan2(y-v,(x-u)*f.aspect);
          angle+=.129*Math.atan2(Math.sin(dir-angle),Math.cos(dir-angle));
        }
        u=x;v=y;weight=pressure??.62;
      }
      down=held;
    },
    resize(){
      const {width:w,height:h}=gl.canvas;
      if(specks&&specks.width===w&&specks.height===h)return;
      specks?.destroy();trail?.destroy();
      specks=surface(w,h);trail=surface(w,h);reset=true;
    },
    draw(f){
      const n=Math.max(6500,Math.round(total*f.quality*f.quality));
      if(amount!==n){amount=n;reset=true;}
      if(f.dt>0){
        const follow=1.-Math.exp(-18*f.dt);
        focusX+=(u-focusX)*follow;focusY+=(v-focusY)*follow;
        const force=down?1.29+.59*weight:0;
        speed+=(force-charge)*f.dt*41.;
        speed*=Math.exp(-f.dt*7.1);
        charge=clamp(charge+speed*f.dt,-.27,2.34);
        angle+=f.dt*.53;
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE);
      if(reset){
        const rounds=f.quality>.62?15:5;
        for(let i=0;i<rounds;i++)step(f,.071,i===0,false);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,specks.framebuffer);
      gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
      step(f,f.dt,false,true);
      exposure.into(f,trail);exposure.input("fresh",0,specks);
      gl.blendColor(0,0,0,reset?1:1-Math.exp(-f.dt*5.91));
      gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA);
      exposure.draw();
      gl.disable(gl.BLEND);
      compose.use(f);connect(compose,f);
      compose.input("grains",0,specks);compose.input("echo",1,trail);
      gl.uniform1f(compose.loc("gain"),floating?1:8);
      compose.draw();
      reset=false;
    },
    destroy(){
      specks.destroy();trail.destroy();
      for(const s of [last,next]){gl.deleteBuffer(s.buffer);gl.deleteVertexArray(s.vao);}
    }
  };
});
