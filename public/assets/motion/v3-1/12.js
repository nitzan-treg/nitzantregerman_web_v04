/* 12 · ntLib · Verdigris
   Draw on a sheet of liquid crystal. Two diffusing fields form the relief. */
NTMotion.register(12, "ntlib", ({gl, pass, pair, floating, surface}) => {
  const shape = `
    // Two ribbons act as loose boundaries. The pattern inside them is
    // free to fork, fuse, vanish or wander into unoccupied space.
    vec3 ribbons(vec2 uv, float clock) {
      float x=uv.x-.5;
      float a=clock*.197;
      // On a phone the title sits low in the header. Drop the crest
      // below the brand and let the central field come back into focus.
      float narrow=1.-smoothstep(732.,808.,cssSize.x);
      float y=.5-hero*(.125-.095*narrow)-.29*x+.126*sin(6.3*x+a+.83)
        +.076*cos(10.*x-.79*a+1.8)+.059*sin(.56*a-.8);
      float d=uv.y-y;
      float w=.174+.044*sin(x*9.+.81*a+2.)+.025*cos(17.*x-a);
      return vec3(d,d+.251-.142*sin(4.2*x-.7*a+.6),w);
    }
    float rangeMask(vec3 b) {
      float d=min(abs(b.x)/b.z,abs(b.y)/(.32*b.z+.014));
      return 1.-smoothstep(.72,1.27,d);
    }
  `;
  const start = pass(shape+`
    uniform float unit;
    void main() {
      vec2 p=gl_FragCoord.xy/unit;
      vec3 b=ribbons(vTex,0.);
      // Start near a mature relief so the first frame also works as
      // a still. A few warped contour strokes lead into the solver.
      float h=res.y/unit, x=p.x;
      float y=b.x*h;
      float u=y+1.13*cos(x*.19)+1.83*sin(y*.14+x*.09)+7.4*sin(.077*x-.094*y);
      float q=abs(fract((u+1.5*sin(.052*x+.12*y))/17.)-.5)*17.;
      float breaks=sin(x*.081+y*.041)+.71*sin(.113*x-.12*y+.5)+.6*cos(y*.126);
      float d=length(vec2(q,6.*max(0.,breaks-.02)));
      float echo=h*b.y-3.8*sin(x*.072);
      d=min(d,length(vec2(echo,8.*max(.0,.28+cos(x*.095)))));
      d+=8.*(1.-rangeMask(b));
      pixel=vec4(1.-.71*bell(.177*d),.46*bell(.263*d),0,0);
    }
  `,true);
  const stepper=pass(shape+`
    uniform sampler2D prior;
    uniform float clock;
    uniform vec4 stroke;
    uniform float touch,unit;
    uniform int parts;
    uniform vec4 path[4];
    uniform vec3 paint;
    vec2 at(vec2 d) {return texture(prior,vTex+d/res).rg;}
    void main() {
      vec4 here=texture(prior,vTex);
      vec2 ab=here.rg;
      // Four bilinear samples provide the whole nine-point stencil.
      // Each corner contributes .05 and each cardinal neighbour .20.
      const vec2 ad=vec2(1.,1.)/3.,bd=vec2(1.,-1.)/3.;
      vec2 lap=.45*(at(ad)+at(-ad)+at(bd)+at(-bd)-4.*ab);
      vec2 scale=vec2(aspect,1.);
      vec2 p=(vTex-stroke.xy)*scale, line=(stroke.zw-stroke.xy)*scale;
      vec2 q=p-line*sat(dot(p,line)/max(dot(line,line),1e-8));
      float r=length(q);
      float weight=touch;
      float width=.017+.027*paint.x;
      float mark=0., margin=0.;
      for(int i=0;i<4;i++) {
        if(i>=parts)break;
        vec2 a=(vTex-path[i].xy)*scale;
        vec2 d=(path[i].zw-path[i].xy)*scale;
        float radius=length(a-d*sat(dot(a,d)/max(dot(d,d),1e-10)));
        mark=max(mark,1.-smoothstep(.22*width,width,radius));
        margin=max(margin,bell(radius/(.157+.087*paint.x)));
      }
      // Staying still turns the pen into a compass. A growing spiral
      // writes into the same field as ordinary strokes. Its older turns
      // keep changing while the outermost tip advances.
      if(paint.y>.26&&parts>0) {
        vec2 offset=(vTex-path[0].zw)*scale;
        float age=paint.y-.26;
        float radius=(1.-exp(-.81*age))*(.137+.091*paint.x);
        radius*=.94+.12*cos(1.37*paint.z)+.1*sin(2.65*paint.z);
        float angle=2.61*paint.z+.27*sin(paint.z*1.86);
        vec2 radial=vec2(cos(angle),sin(angle));
        float nib=length(offset-radial*radius);
        float echo=length(offset+radial*radius*.89);
        float d=min(nib,echo);
        float edge=smoothstep(0.,.37,age);
        float quill=.23*edge*(1.-smoothstep(.009,.041,d));
        mark=max(mark*(1.-edge*.97),quill);
        margin=max(margin,edge*bell(6.2*d));
      }
      // The blue channel controls how long new lines can spread after
      // lift. Alpha tracks focus separately so a hover cannot draw.
      float trail=max(here.b-.00143,margin);
      float lamp=max(here.a-.008,weight*bell(4.8*r));
      vec3 b=ribbons(vTex,clock);
      float mask=max(rangeMask(b),smoothstep(.06,.49,trail));
      float a=ab.x,v=ab.y;
      // Gray-Scott reaction and isotropic nine-point diffusion.
      float mode=.5+.5*sin(vTex.x*10.+vTex.y*5.+clock*.38);
      float feed=.036+.011*mode;
      float loss=.0617+.0022*sin(clock*.53+vTex.y*9.)+.003*lamp;
      float change=a*v*v;
      ab+=lap*vec2(.955,.455)*sq(unit)+vec2(feed*(1.-a)-change,change-(feed+loss)*v);
      ab=mix(ab,vec2(1,0),.061*(1.-mask));
      // Replenish the leading edge as it moves into blank areas.
      float x=vTex.x;
      float d=abs(b.x+.06*sin(x*21.+clock*.36));
      float tap=(1.-smoothstep(.009,.026,d))*smoothstep(.952,1.,cos(55.*x+.78*clock+sin(x*11.)));
      ab=mix(ab,vec2(.39,.46),max(.49*mark,.074*tap));
      pixel=vec4(clamp(ab,0.,1.),trail,lamp);
      ${floating?"":"pixel+=(hash21(gl_FragCoord.xy+fract(clock)*211.)-.5)/255.;"}
    }
  `,true);
  const transplant=pass(`
    uniform sampler2D src;
    void main(){pixel=texture(src,vTex);}
  `,true);

  // The field can change substantially in one solver step. Let each pin
  // follow with an independent critically damped spring. Its velocity
  // travels with it through a resize. There is no blur of the final image.
  const follow=pass(`
    uniform sampler2D relief,prior;
    uniform bool first;
    void main() {
      vec4 field=texture(relief,vTex);
      vec4 last=texture(prior,vTex);
      float goal=(1.-field.r)*.57+field.g*.43;
      float x=last.r-goal;
      float velocity=last.g*20.-10.;
      float omega=15.;
      float slope=velocity+omega*x;
      float d=exp(-omega*dt);
      float position=goal+(x+slope*dt)*d;
      velocity=(velocity-omega*slope*dt)*d;
      vec2 result=first ? vec2(goal,.5) : vec2(position,.5+.05*velocity);
      pixel=vec4(result,field.ba);
      ${floating?"":"pixel.rg+=(hash21(vTex*res+fract(t)*321.)-.5)/255.;"}
    }
  `,true);
  const pins=pass(`
    in vec4 col;
    in vec2 local;
    in vec4 beam;
    void main() {
      float root=clamp(local.y,0.,beam.x);
      vec2 offset=local-vec2(0,root);
      float line=exp2(-6.4*dot(offset,offset));
      // Give fast-moving tips a short exposure along their own axis.
      float d=sq(local.x)+sq(local.y/beam.w);
      float endcap=exp2(-5.7*d)/beam.w;
      float height=1.-root/max(beam.x,.001);
      float h=sq(height);
      float shaft=(.047+.087*h)*line;
      vec3 fiber=mix(deep,col.rgb,.29+.61*height);
      float shine=beam.y*exp2(-64.*sq(height-.68));
      fiber=mix(fiber,soft,.39*shine);
      float alpha=col.a*shaft;
      float bead=min(1.,col.a*(1.32+beam.y)*endcap);
      vec3 pearl=mix(col.rgb,white,(.06+.57*beam.y)*beam.z);
      pixel=vec4(fiber*alpha*(1.-bead)+pearl*bead,alpha*(1.-bead)+bead);
    }
  `,true,`
    uniform sampler2D relief;
    uniform vec2 grid;
    uniform float unit;
    out vec4 col;
    out vec2 local;
    out vec4 beam;
    void main(){
      int slot;
      vec2 corner=quadCorner(slot);
      float i=float(slot);
      vec2 cell=vec2(mod(i,grid.x),floor(i/grid.x));
      float salt=hash21(cell);
      float rand=hash21(cell+21.29);
      vec2 uv=(cell+.5+vec2(.5*mod(cell.y,2.)-.25,0.)+.26*(vec2(salt,rand)-.5))/grid;
      vec2 scale=vec2(aspect,1.);
      vec2 delta=(uv-pen.xy)*scale;
      float radius=length(delta);
      vec4 bead=texture(relief,uv);
      float pickup=bead.a;
      float warmth=bead.b;
      float focus=pen.z*bell(3.3*radius);
      float height=bead.r;
      if(height<.026&&pickup<.025) {
        gl_Position=vec4(2.,2.,0.,1.);local=vec2(0);col=vec4(0);beam=vec4(0);return;
      }
      vec2 dim=vec2(textureSize(relief,0));
      vec2 dx=vec2(1./dim.x,0), dy=vec2(0,1./dim.y);
      vec2 grad=vec2(texture(relief,uv-dx).r-texture(relief,uv+dx).r,
                     texture(relief,uv-dy).r-texture(relief,uv+dy).r);
      float level=smoothstep(.002,.54,height);
      float glow=smoothstep(.06,.46,height);
      float nudge=sin(uv.x*19.+uv.y*8.+t*.77);
      vec3 N=normalize(vec3(grad*4.1*unit+(vec2(salt,rand)-.5)*.32,1.));
      vec3 L=normalize(vec3(-.63+.52*sin(t*.4+uv.x*4.),-.36,.81));
      vec3 H=normalize(L+vec3(0,0,1));
      float spec=pow(sat(dot(N,H)),40.);
      float key=dot(N,L);
      float wave=cos(uv.x*16.-uv.y*7.+t*.821);
      float curl=pen.z*bell(radius*5.4)*(1.-.82*pen.w);
      float z=.092*level+.01*pickup+.04*curl;
      z+=.006*level*(salt-.5)+.017*nudge*level;
      z+=.022*wave*level;
      vec2 lean=vec2(.23*sin(t*.28)+.41*(pen.x-.5)*pen.z,0.);
      lean+=delta*curl*2.1;
      vec2 tip=(lean-vec2(0,1))*z;
      float dist=length(tip);
      vec2 axis=tip/max(.00001,dist);
      vec2 ortho=vec2(-axis.y,axis.x);
      vec3 color=mix(deep,mid,.56+.45*N.x+.2*wave);
      color=mix(color,accent,sat(key*.52+.34*nudge+.2*warmth));
      color=mix(color,soft,sat(.25*glow+.62*key+.11*focus+.22*warmth));
      color=mix(color,white,sat(.96*spec+.15*salt*glow+.09*pickup));
      color*=.74+.31*rand+.16*glow;
      float spacing=res.y/grid.y;
      float blur=abs(uv.y-.51+.36*(uv.x-.5)+.13*sin(t*.38)-z*1.1+.08*hero);
      blur=mix(blur,blur*.12,focus);
      float softEdge=smoothstep(.061,.335,blur);
      float nav=hero*(1.-smoothstep(18.,91.,abs((uv.y-z)*cssSize.y-60.)));
      softEdge=mix(softEdge,1.,.51*nav);
      float energy=.83*glow+.105*pickup;
      float diameter=max(2.16,spacing*(1.+.31*rand+.31*spec));
      float width=diameter+min(spacing,res.y/132.)*2.26*softEdge;
      float len=dist*res.y/width;
      float speed=abs(bead.g-.5)*20.;
      float stretch=min(5.,sqrt(1.+sq(.011*speed*res.y/width)));
      beam=vec4(len,spec,1.-softEdge,stretch);
      col=vec4(color,min(.94,energy*pow(diameter/width,1.45)));
      local=vec2(corner.x,mix(-stretch,len+1.,.5+.5*corner.y));
      vec2 p=uv+(tip+(ortho*local.x-axis*local.y)*(width/res.y))/scale;
      gl_Position=vec4(p.x*2.-1.,1.-2.*p.y,0,1);
    }
  `);
  const prism=pass(shape+`
    uniform sampler2D relief,shards;
    uniform vec2 flourish;
    vec3 paint(vec2 uv) {
      vec4 surface=texture(relief,uv);
      vec2 r=(uv-pen.xy)*vec2(aspect,1.);
      float hover=surface.a;
      float stroke=surface.b;
      float touch=pen.z*bell(length(r)*3.89);
      vec2 v=uv+(r*hover*.34+touch*vec2(.015*sin(t),.052+.023*vel.z))/vec2(aspect,1.);
      vec3 b=ribbons(v,t);
      float a=t*.18;
      float u=v.x-.5;
      float curve=.082*sin(u*11.+a*.77+1.2)+.05*sin(u*6.-a*.74);
      float horizon=b.x+.042*sin(3.18*v.y+u*5.2-a*1.2);
      float breeze=horizon+curve;
      float pool=.5+.5*sin(5.8*u+v.y*2.-a-.32);
      vec3 c=mix(deep,mid,smoothstep(.22,1.03,pool));
      c=mix(c,accent,.72*smoothstep(.04,.47,breeze));
      c=mix(c,mid,.78*smoothstep(.0,.51,-breeze+.11*pool));
      float creek=bell((breeze-.305)*6.2);
      c=mix(c,tint,.83*creek*(.68+.3*pool));
      c=mix(c,soft,.86*bell(4.1*(breeze+.35)));
      c=mix(c,deep,.29*bell(5.64*(horizon+.044)));
      c=mix(c,deep,.28*(1.-surface.r));
      // The cursor tilts a moving pool of blue and mint light, even
      // where the field is empty. A hold sends two lights after the nibs.
      float hand=bell(length(r)*6.8)*pen.z;
      float opening=touch*smoothstep(-.19,.13,r.y+.42*r.x);
      c=mix(c,accent,.17*hover);
      c=mix(c,mid,.27*stroke);
      c=mix(c,soft,.52*opening);
      c=mix(c,deep,.48*hand);
      vec2 gleam=rot(-flourish.y)*r;
      float radius=length(r);
      float orbit=pen.w*smoothstep(.15,.95,flourish.x);
      vec2 arms=rot(-radius*9.3)*gleam;
      float caustic=bell(arms.x*13.)*bell((radius-.141)*8.)*orbit;
      c=mix(c,accent,caustic*.79);
      vec4 beads=texture(shards,vTex);
      vec3 glint=mix(tint,white,.31);
      beads.rgb=mix(beads.rgb,glint*beads.a,.72*caustic);
      float nav=hero*(1.-smoothstep(18.,91.,abs(uv.y*cssSize.y-60.)));
      float narrow=hero*(1.-smoothstep(732.,808.,cssSize.x));
      float protect=hero*bell((uv.x-.5)*9.)*bell((uv.y-.39-.42*narrow)*5.);
      c=mix(c,deep,narrow*(.16*stroke+.31*hand));
      float lift=narrow*(.14+.28*hover)*(1.-nav);
      c+=(beads.rgb-c*beads.a)*(1.+lift-.35*nav-.38*protect);
      return c;
    }
  `);

  let sparks,springs,first=true;
  let unit=1,field,hero,age=0,px=.5,py=.5,held=0;
  const pieces=[];
  let last=null, still=0, touchTime=0;
  // A contact is independent from hover. Two quick taps never draw a
  // line across the space between them. Keep up to four pieces per tick.
  const segments=new Float32Array(16);
  function trace(x,y,down,f,pressure) {
    const tip={x,y,p:pressure??last?.p??.55};
    if(down||last) {
      const from=last||tip;
      const d=Math.hypot((x-from.x)*f.aspect,y-from.y);
      if(!last||d>.0005) {
        if(!last)still=touchTime=0;
        else still=Math.max(0,still-d*9.5);
        pieces.push({a:from,b:tip});
        if(pieces.length>48)pieces.shift();
      }
    }
    last=down?tip:null;
  }
  function ink(f,clock) {
    if(last) {
      touchTime+=1/120;
      still=Math.min(6,still+1/120);
    }
    const count=Math.min(4,pieces.length);
    const tip=count?pieces[count-1].b:last;
    const p=tip?.p??0;
    // Project drawn ridges back onto the table below the cursor.
    const z=.093;
    const slope=.23*Math.sin(clock*.28)+.41*(f.x-.5)*f.active;
    function pack(v,i){
      segments[i]=v.x-z*slope/f.aspect;
      segments[i+1]=Math.min(.988,v.y+z);
    }
    for(let j=0;j<count;j++) {
      const {a,b}=pieces[j];
      pack(a,j*4);
      pack(b,j*4+2);
    }
    if(count)pieces.splice(0,count);
    if(!count&&last){
      pack(last,0);
      pack(last,2);
    }
    const n=count||(last?1:0);
    gl.uniform1i(stepper.loc("parts"),n);
    if(n)gl.uniform4fv(stepper.loc("path[0]"),segments);
    gl.uniform3f(stepper.loc("paint"),p,last?still:0,touchTime);
  }
  function advance(f,clock,x,y,weight,boot=false) {
    stepper.into(f,field.write);
    stepper.input("prior",0,field.read);
    gl.uniform1f(stepper.loc("clock"),clock);
    gl.uniform1f(stepper.loc("unit"),unit);
    gl.uniform1f(stepper.loc("touch"),weight);
    if(boot)gl.uniform1i(stepper.loc("parts"),0);
    else ink(f,clock);
    gl.uniform4f(stepper.loc("stroke"),px,py,x,y);
    stepper.draw();
    field.swap();
    px=x;py=y;held=weight;
  }
  return {
    trace,
    resize(f) {
      const {width,height}=gl.canvas;
      if(!sparks||width!==sparks.width||height!==sparks.height){
        sparks?.destroy();
        sparks=surface(width,height,{half:false});
      }
      const full=Math.min(192,680/f.aspect);
      const h=Math.max(32,Math.round(full*(f.quality>.55?1:.716)));
      unit=Math.min(1,h/full);
      const w=Math.max(24,Math.round(h*f.aspect));
      if(field&&w===field.read.width&&h===field.read.height&&hero===f.hero)return;
      const old=field,oldSprings=springs;
      springs=pair(w,h);
      field=pair(w,h);
      if(old&&hero===f.hero&&f.t>0){
        transplant.into(f,field.read);
        transplant.input("src",0,old.read);
        transplant.draw();
        transplant.into(f,springs.read);
        transplant.input("src",0,oldSprings.read);
        transplant.draw();
      }else{
        first=true;
        start.into(f,field.read);
        gl.uniform1f(start.loc("unit"),unit);
        start.draw();
        age=0;
        for(let i=0;i<22;i++)advance(f,0,f.x,f.y,0,true);
      }
      hero=f.hero;
      old?.destroy();
      oldSprings?.destroy();
    },
    draw(f) {
      if(f.dt>0) {
        age+=f.dt*120;
        const steps=Math.floor(age+.000001);
        age-=steps;
        if(held<.012){px=f.x;py=f.y;}
        const x=px, y=py;
        for(let i=1;i<=steps;i++){
          const a=i/steps;
          advance(f,f.t-(steps-i+age)/120,x+(f.x-x)*a,y+(f.y-y)*a,f.active);
        }
      }
      if(first||f.dt>0){
        follow.into(f,springs.write);
        follow.input("relief",0,field.read);
        follow.input("prior",1,springs.read);
        gl.uniform1i(follow.loc("first"),first?1:0);
        follow.draw();
        springs.swap();
        first=false;
      }
      const rows=Math.round(Math.min(164,Math.sqrt(51200/f.aspect))*(.134+.866*f.quality));
      const cols=Math.max(1,Math.round(rows*f.aspect));
      pins.into(f,sparks);
      pins.input("relief",0,springs.read);
      gl.uniform2f(pins.loc("grid"),cols,rows);
      gl.uniform1f(pins.loc("unit"),unit);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      pins.quads(cols*rows);
      gl.disable(gl.BLEND);
      prism.use(f);
      gl.uniform2f(prism.loc("flourish"),still,2.61*touchTime+.27*Math.sin(touchTime*1.86));
      prism.input("shards",1,sparks);
      prism.input("relief",0,field.read);
      prism.draw();
    },
    destroy(){field?.destroy();springs?.destroy();sparks?.destroy();}
  };
});
