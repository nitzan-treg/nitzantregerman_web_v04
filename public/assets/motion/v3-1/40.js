/* 40 · Paz Charge · Induction
   A stroke is a line of dipoles. Its winding potential charges the
   enclosed area. Positive and negative turns lift different colours. */
NTMotion.register(40,"paz-charge",({gl,pass,surface,pair,clamp,floating})=>{
  // Integrate a softened double layer. Parameterising each segment by
  // its midpoint makes reversal exact, even when pressure has changed.
  const tau=2*Math.PI;
  function charge(){
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D,key,gl.LINEAR);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
      gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    return {texture,line:[],dirty:false,birth:-10,letGo:-10,length:0};
  }
  let front=charge(),echo=charge(),active=null;
  let w,h,aspect;
  function resize(c){
    // Preserve the deposited charge across a viewport change without
    // having to retain or replay the pointer's history.
    if(c.width===w)return;
    const prev=c.data;
    c.data=new Float32Array(w*h*4);
    if(c.width)for(let i=0;i<w;i++){
      const x=clamp((i+.5)*c.width/w-.5,0,c.width-1);
      const l=Math.floor(x),r=Math.min(c.width-1,l+1),u=x-l;
      for(let j=0;j<h;j++)for(let k=0;k<4;k++)
        c.data[4*(i+j*w)+k]=(1-u)*prev[4*(l+j*c.width)+k]+u*prev[4*(r+j*c.width)+k];
    }
    c.width=w;
    gl.bindTexture(gl.TEXTURE_2D,c.texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.FLOAT,null);
    c.dirty=true;
  }
  function integrate(c){
    const data=c.data;
    const sx=aspect/w,sy=1/h;
    // A quick backtrack cancels the signed part. Long scribbles discharge
    // slowly with distance so no single pixel can store unlimited energy.
    for(let index=1;index<c.line.length;index++){
      const a=c.line[index-1],b=c.line[index];
      const dx=(b.x-a.x)*aspect,dy=b.y-a.y;
      const d=Math.hypot(dx,dy);
      if(!d)continue;
      const n=Math.ceil(d/.043);
      if(c.written>3.6){
        const decay=Math.exp(-.51*d);
        for(let i=0;i<data.length;i++)data[i]*=decay;
      }
      c.written+=d;
      const force=(a.p+b.p)*.5;
      for(let i=0;i<n;i++){
        const u=(i+.5)/n,cx=aspect*a.x+u*dx,cy=a.y+u*dy;
        const x0=dx/(tau*n),y0=dy/(tau*n);
        const edge=.051*d/(tau*n);
        for(let j=0,k=0;j<h;j++){
          const y=cy-(j+.5)*sy;
          for(let x=cx-.5*sx;k<(j+1)*w*4;k+=4,x-=sx){
            const v=y0*x-x0*y;
            const r=x*x+y*y;
            const near=1/(r+.0016),far=1/(r+.0144);
            data[k]+=v*near;
            data[k+1]+=v*far;
            data[k+2]+=edge*(near-far);
            data[k+3]+=force*edge*(near-far);
          }
        }
      }
    }
    if(c.line.length>1)c.line=[c.line.at(-1)];
    c.dirty=false;
    gl.bindTexture(gl.TEXTURE_2D,c.texture);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.FLOAT,data);
  }
  function trace(x,y,down,f,p){
    if(!down){if(active)active.letGo=f.t;active=null;return;}
    const point={x,y,p:p??.59};
    if(!active){
      [front,echo]=[echo,front];
      active=front;
      front.data.fill(0);
      Object.assign(front,{start:point,line:[point],length:0,written:0,dirty:true,
        birth:f.t,letGo:Infinity,force:point.p});
      return;
    }
    const q=front.line.at(-1);
    const span=Math.hypot((x-q.x)*f.aspect,y-q.y);
    front.force=point.p;
    if(span<.007)return;
    front.length+=span;
    front.line.push(point);
    if(front.line.length>96)front.line=front.line.filter((_,i)=>!(i%2));
    front.dirty=true;
  }
  const make=pass(`
    uniform sampler2D a,b;
    uniform vec4 arcA,arcB,flowA,flowB;
    vec4 brush(vec2 uv,sampler2D field,vec4 arc,vec4 flow){
      if(flow.x<.0001)return vec4(0.);
      vec2 local=(uv-arc.xy)*vec2(aspect,1.);
      float dist=length(local);
      float lift=flow.z;
      vec2 drift=vec2(.018*sin(local.y*19.+t),.018*cos(local.x*24.-t));
      vec2 q=uv+(drift-.27*local*exp(-sq(1.8*dist)))*lift/vec2(aspect,1.);
      vec4 c=texture(field,q);
      float theta=atan(local.y,local.x+.00001);
      float ring=dist-(.108+.07*arc.z+.023*cos(3.*theta+t)+.012*sin(5.*theta-.61*t))*(1.+.33*lift);
      float core=1.-smoothstep(-.065,.067,ring);
      float fil=exp(-sq(19.*ring));
      float autoLoop=1.-smoothstep(.012,.196,arc.w);
      c+=autoLoop*vec4(core,.71*core,fil*.42,fil*.42*arc.z);
      return c*flow.x;
    }
    void main(){
      vec2 uv=vTex;
      vec4 c=brush(uv,a,arcA,flowA)+brush(uv,b,arcB,flowB);
      vec2 p=(uv-vec2(.5,.48-.26*hero))*vec2(aspect,1.);
      vec2 r=(uv-pen.xy)*vec2(aspect,1.);
      float touch=exp(-dot(r,r)*10.)*pen.z;
      p+=touch*(.36*r-.029*vel.xy);
      p/=mix(.98,1.48,hero);
      float s=t*.18+2.93;
      p=rot(.35+.23*sin(s*.77))*p;
      vec2 z=p+.099*sin(p.yx*3.54+vec2(.77,-.81)*s)+.069*cos(p*4.2+s);
      z+=.126*vec2(cos(z.y*5.-.4*s),sin(z.x*4.+.56*s));
      float v=z.y+.16*sin(3.59*z.x-.71*s)+.123*cos(4.68*z.x+.68*s)+.047*cos(9.*z.x+3.*z.y-.67*s);
      float dip=.85*exp(-sq(v*4.78))-.46*exp(-sq((v-.28)*3.8));
      float volts=dip+.27*sin(4.7*z.x+2.31*z.y+1.04*s);
      float level=volts*.64+.7*c.x-.23*c.y+.18*touch;
      float charge=sat(.92*c.z+.73*c.w);
      float glow=exp(-sq((v+.038)*5.44))*(.74+.19*cos(z.x*5.-s*.92));
      glow+=.17*touch;
      float marks=c.x*.57+c.y*.32;
      pixel=vec4(.5+.24*level,.5+.35*marks,sat(glow+charge),charge);
    }`,true);
  const base=pass(`
    uniform sampler2D field;
    void main(){
      vec4 c=texture(field,vec2(vTex.x,1.-vTex.y));
      float v=(c.x-.5)/.24;
      float q=(c.y-.5)/.35;
      float a=t*.19;
      float phase=4.9*v+.85*sin(v*3.+a*.79)+.4*sin(3.3*v-.38*a);
      float shine=.5+.5*cos(phase);
      float drape=.5+.5*sin(phase*2.1-.46*a);
      float veil=pow(.5+.5*cos(phase*3.46-.5*sin(a)),4.);
      vec3 hue=mix(mid,tint,.38+.29*cos(3.*v+.24*a));
      hue=mix(hue,soft,.14+.36*shine);
      hue=mix(hue,accent,.37*drape+.35*c.z);
      float amber=smoothstep(.18,.86,c.z)*(.39+.31*shine+.19*drape);
      hue=mix(hue,deep,amber);
      hue=mix(hue,deep,.13*pow(1.-shine,3.)+.065*veil);
      hue=mix(hue,white,.32*pow(drape,5.)+.14*veil);
      hue=mix(hue,mix(white,mid,smoothstep(-.28,.42,q)),.9*smoothstep(.12,.9,abs(q)));
      hue=mix(hue,deep,.36*max(q,0.)*(1.-drape));
      float thread=cos(v*33.+sin(v*14.-a*.73)+a*.54);
      hue+=tint*(.067*thread+.053*pow(sat(.5+.5*thread),4.))*(.3+.7*c.z);
      // A band of hot light runs along a slowly moving change of field.
      float hot=pow(sat(.5+.5*sin(v*16.71+1.32*a+sin(v*5.))),8.);
      hue=mix(hue,soft,.58*hot*c.z);
      pixel=vec4(hue*.62,1.);
    }`,true);
  // Project strands into the electric field. Each strand has a stable
  // root, a charged tip, and a pulse running up its length.
  const dust=pass(`
    in vec3 glow;
    void main(){
      vec2 r=2.*gl_PointCoord-1.;
      pixel=vec4(glow*exp2(-dot(r,r)*5.27),0.);
    }`,true,`
    uniform sampler2D field;
    uniform float gain;
    out vec3 glow;
    void main(){
      float seed=float(gl_VertexID/10);
      float u=float(gl_VertexID%10)/9.;
      vec2 id=vec2(mod(seed,137.),floor(seed/137.));
      vec2 p=vec2(hash21(id+4.27),hash21(id+17.67));
      float salt=hash21(id+66.1);
      float flare=hash21(id+102.);
      vec2 h=vec2(.008/aspect,.008);
      vec4 c=texture(field,p);
      vec2 g=vec2(texture(field,p+vec2(h.x,0.)).r-texture(field,p-vec2(h.x,0.)).r,
        texture(field,p+vec2(0.,h.y)).r-texture(field,p-vec2(0.,h.y)).r);
      g*=87.;
      vec2 fieldDir=g*inversesqrt(.19+dot(g,g));
      float wave=sin(5.*p.x*aspect+7.*p.y+.58*t);
      vec2 dir=rot(.65+.89*wave+.57*u+.09*salt)*fieldDir;
      float flight=(.157+.195*salt*salt)*(.28+.72*c.z+.53*c.w);
      vec2 uv=p+dir*flight*u/vec2(aspect,1.);
      gl_Position=vec4(uv*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      float tip=smoothstep(.84,1.,u);
      float fire=pow(.5+.5*cos(.98*t+TAU*flare+4.15*u),8.);
      float energy=sq(c.z)+c.w*.25;
      float radius=(.0037+.0031*salt+.0067*tip*fire)*res.y;
      gl_PointSize=max(1.45,radius);
      float light=gain*energy*(.116+.193*fire+.35*tip*fire)*sq(radius/gl_PointSize);
      glow=light*mix(vec3(1.,.62,.22),white,.52*tip+.41*flare);
    }`);
  const expose=pass(`
    uniform sampler2D fresh,prior;
    uniform float fade,jitter;
    void main(){
      vec3 prev=texture(prior,vTex).rgb;
      vec3 next=texture(fresh,vTex).rgb/.62;
      vec3 extra=max(vec3(0.),next-.84);
      next-=extra*extra/(extra+.218);
      next.r+=.044*smoothstep(.56,1.,next.r);
      next.g+=.025*smoothstep(.46,1.,next.g);
      vec2 uv=vec2(vTex.x,1.-vTex.y);
      float title=hero*bell((uv.x-.5)*3.54)*bell((uv.y-.4)*2.61);
      float top=hero*(1.-smoothstep(74.,178.,uv.y*cssSize.y));
      next=mix(next,mix(tint,soft,.44),.42*title+.13*top);
      pixel=vec4(mix(prev,next,fade)+jitter*(hash21(gl_FragCoord.xy+mod(t*77.,57.))-.5),1.);
    }`,true);
  const show=pass(`
    uniform sampler2D film;
    vec3 paint(vec2 uv){
      vec3 col=texture(film,vTex).rgb;
      return col+(hash21(gl_FragCoord.xy*1.17)-.5)*.044;
    }`);
  let field,plate,film,clear=true;
  function upload(c,f,name,slot){
    const start=c.start||{x:0,y:0};
    if(c.dirty)integrate(c);
    const age=f.t-c.birth,air=Math.max(0,f.t-c.letGo);
    const power=clamp(age/.153)*Math.exp(-1.62*air);
    make.input(name.toLowerCase(),slot,c);
    gl.uniform4f(make.loc("arc"+name),start.x,start.y,c.force??0,c.length);
    gl.uniform4f(make.loc("flow"+name),power,age,1-Math.exp(-2.65*air),0);
  }
  function reset(){field?.destroy();plate?.destroy();film?.destroy();}
  return {
    trace,
    resize(f){
      reset();clear=true;
      h=116;aspect=f.aspect;w=clamp(Math.round(h*aspect),28,464);
      resize(front);resize(echo);
      const cw=gl.canvas.width,ch=gl.canvas.height;
      const scale=Math.min(1,272/ch,1260/cw);
      field=surface(Math.max(1,Math.round(cw*scale)),Math.max(1,Math.round(ch*scale)));
      plate=surface(cw,ch);film=pair(cw,ch);
    },
    draw(f){
      make.into(f,field);
      gl.activeTexture(gl.TEXTURE0);upload(front,f,"A",0);
      gl.activeTexture(gl.TEXTURE1);upload(echo,f,"B",1);
      make.draw();
      base.into(f,plate);base.input("field",0,field);base.draw();
      dust.into(f,plate);dust.input("field",0,field);
      const count=Math.max(3150,Math.round(20500*f.quality**1.65));
      gl.uniform1f(dust.loc("gain"),.95*20500/count);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
      gl.drawArrays(gl.POINTS,0,count*10);
      gl.disable(gl.BLEND);
      expose.into(f,film.write);
      expose.input("fresh",0,plate);expose.input("prior",1,film.read);
      gl.uniform1f(expose.loc("fade"),clear||!f.dt?1:1-Math.exp(-f.dt*(f.hero?8.6:11.15)));
      gl.uniform1f(expose.loc("jitter"),floating?0:1/255);
      expose.draw();
      film.swap();clear=false;
      show.use(f);show.input("film",0,film.read);show.draw();
    },
    destroy(){reset();gl.deleteTexture(front.texture);gl.deleteTexture(echo.texture);}
  };
});
