/* 11 · Flipbook — Showreel 2025 */
NTMotion.register(11,"showreel-2025",({gl,pass,surface,clamp,mix})=>{
  // Four readings per frame at 30 fps. The video is never loaded here.
  // Mean light, contrast, scene change and edge activity. See review/reel.py.
  const readings=atob("DUPjNQ1DAjUORBk1D0UZNQ9FAzUPSBs3EUscOhJOHD0STgI9E1IdQBNSBEAVWSdFFlsdRhdeHkgYYB1JGmQpSxpkA0sbZh5LHGcfTBxoHk0dah9NH2wqTx9sBU8hbitQIm8fUSJxIFQkdCxWJXYsWiV2A1omeC5dJ3khXSd6ImEpezBhKn41Yyp+BWMqfy1iK4EmYSuBLWEshTZiLIUuYyyFAmM2jYXeNo1H3DaNR902jEfaNoxG2jaMBdo2jAPaNoxG2TeMR9o3jEfbOIxH3DiMBdw4jEfZOItI3DmKR905ikjgOYpI4zmKBeI5ikjlOopJ5TqLSOg7jEjqO41J7TuNBe08jUnuPI5J8D2OSvA9jkryPo9K8T6PBfE+j0rvPo9L7D+PSes/j0ruP49K7T+QBO0/jwbtP49J7T+QSew/kUnpP5FJ7D+RBexAkknsQZJK60GSSuxBkkrtQpJL9EKSBfRCkkv0Q5NM9UOTTfVDk0z1Q5NM9kOTBfZDk0z17ZfqMu6WGDLulhoz75YgNO+WBTTvlh008JYeNPGWKjXxlhw18pYdNvKWBjbylh8285YjNfOVJDbzlRo285UbNvOVBjb0lBo29JQaNvSUJDb0kxo29JMaNvSTBzb0kxo29JMbNvSSJDf0kho39JIaN/SSBzf0kRo39JEaN/ORJDjzkRs485AbOfOQCDnzkBs585AbOvKQJTvyjxs78o8aO/KPBjvyjxo78o8bO/KOIzvyjho78o4aO/KOBzvyjhk68o4aOvKNIDryjRc6KlP5KypTAispUSMqKVAgKihOJCknTCQpJ0ogKCdKBikmSSQnJkgjJiZHHyUlRyIkJkciIyZHBCMmSB4jJkkjJCZJIyQmSiMkJ0ofJCdKBSQnSyMkJ0wjJCdMICQnTSMkJ00jJCdNBSQnTSAjJ04jIydOIiMnTx4jKE8iIyhPBSMoTyIjKFAkIyhQHiMoUSIkKVEiJClRBSQpUR4kKVIiJClSISUpUh4lKVIhJSlSBSUpUiImKVIeJilSIiYqUyInKlMeJypTBCcqUyInfcqvSHjlcVBw7k5PaPBJTmjwBk5h8ENNW+1ATU3jU1FH2j1QQc08T0HNB047vzpNNrQ0SjKmMEgtljtEK5AmQiuQCEIqjCNAKYkhPymGHj8ogiU/KIEXQCiBCEAogRNAKIASQCh/E0EnfR1AJ3sWQSd7CEAnehdAJ3kZQCd4G0AndSZAJ3QePyd0CD8ncx89KHMgOyh1IjkpdyM4KW41NSluBjUpaiwzKWcuMStpMS8wcDUuO4BFLTuABC1BgzsvSotFMVqdUjGPt6A9kbYhPZG2BD2TtiU9lrQzPpeyIz6bsDM/nK8jQJyvBECerSRAoakyQaOnJEGmozJBp6EkQqehBUKoniVCq5kzQ6yXJEOukjNDr5EjRK+RBUSvkCRDsI0xRLGNI0SyjDJEsosjRLKLBkSziyRDs4sxQ7OLI0O0izJEtIskRLSLBES0iyVDtIwxQ7SMI0O1jTFDtI0jQ7SNBUO1jiNDtY4yRLWOIkS1kDFDtZAjQ7WQBUO2kSNDtZIwQ7WTI0S0lDFGtJQjRrSUBUa0lCRG");
  const reel=new Float32Array(1200);
  // Give each sharp change a few frames of lead-in and a longer tail.
  // The wrap from frame 299 to 0 is a cut too.
  const cues=new Float32Array(300);
  for(let i=0;i<300;i++){
    let weight=0;
    for(let j=-16;j<=16;j++){
      const k=Math.exp(-j*j/58);
      const index=(300+i+j)%300;
      for(let c=0;c<4;c++) reel[4*i+c]+=k*readings.charCodeAt(4*index+c);
      const cut=readings.charCodeAt(4*index+2);
      if(cut>=126){
        const pulse=Math.exp(-j*j/(j>0?24:85))*(.58+.42*cut/255);
        cues[i]=Math.max(cues[i],pulse);
      }
      weight+=k;
    }
    for(let c=0;c<4;c++)reel[4*i+c]/=weight*255;
  }
  const shared=`
    uniform sampler2D panels;
    uniform float pitch, roll;
    uniform vec2 span;
    float ratio(){return clamp(cssSize.x/cssSize.y,.43,5.4);}
    vec3 view(vec3 p){
      p.yz=rot(pitch)*p.yz;
      p.xy=rot(roll)*p.xy;
      return p;
    }
  `;
  const casting=`
    uniform vec2 lampSize;
    vec3 world(vec3 p){
      p.xy=rot(-roll)*p.xy;
      p.yz=rot(-pitch)*p.yz;
      return p;
    }
    vec2 offsetToLight(){return vec2(.76+.16*sin(.21*t),.57);}
    vec3 project(vec3 p){
      vec2 offset=offsetToLight();
      return vec3(2.*(p.xy+offset*p.z)/lampSize,-p.z*1.92);
    }
  `;
  const transmission=shared+casting+`
    uniform highp sampler2DShadow lightMap;
    float visible(vec3 p,float radius){
      vec3 q=.5+.5*project(p);
      q.z-=.006;
      vec2 e=vec2(1.,.32)*radius;
      float shade=0.;
      for(int i=0;i<7;i++){
        shade+=texture(lightMap,q+vec3(e/lampSize,0.));
        e=mat2(-.737369,.67549,-.67549,-.737369)*e*.85;
      }
      return shade/7.;
    }
  `;
  const geometry=shared+casting+`
    out vec2 st;
    flat out vec4 exposure;
    out vec3 object;
    flat out vec3 face,along,across;
    flat out vec3 centre;
    flat out float glass,reverse,cut;
    void main(){
      int q;
      vec2 corner=quadCorner(q);
      int id=q/3;
      int side=q%3;
      ivec2 sz=textureSize(panels,0);
      ivec2 cell=ivec2(id%sz.x,id/sz.x);
      vec4 setting=texelFetch(panels,cell,0);
      vec2 pos=(vec2(cell)+.5-.5*vec2(sz))*span;
      vec3 c=view(vec3(pos,setting.x));
      float yaw=.29*sin(pos.x*1.72+.34*t+pos.y*1.4)+.16*setting.z;
      vec3 X=vec3(cos(yaw),0.,-sin(yaw));
      vec3 Y=vec3(sin(yaw)*sin(setting.y),cos(setting.y),cos(yaw)*sin(setting.y));
      vec3 Z=cross(X,Y);
      X=view(X); Y=view(Y); Z=view(Z);
      vec3 dim=vec3(span*.454,span.y*.069);
      #ifdef SHADOWS
        vec3 eye=view(vec3(-offsetToLight(),1.));
      #else
        vec3 eye=vec3(0.,0.,1.);
      #endif
      float signZ=dot(Z,eye)<0.?-1.:1.;
      float signY=dot(Y,eye)<0.?-1.:1.;
      float signX=dot(X,eye)<0.?-1.:1.;
      vec3 a,b,n;
      if(side==0){
        a=X*dim.x; b=Y*dim.y; n=Z*signZ*dim.z;
      } else if(side==1){
        a=X*dim.x; b=Z*dim.z; n=Y*signY*dim.y;
      } else {
        a=Y*dim.y; b=Z*dim.z; n=X*signX*dim.x;
      }
      vec3 p=c+a*corner.x+b*corner.y+n;
      object=world(p);
      #ifdef SHADOWS
        gl_Position=vec4(project(object),1.);
      #else
        gl_Position=vec4(p.xy/vec2(ratio(),1.)*2.,-p.z*.34,1.);
      #endif
      face=normalize(n);
      along=normalize(a);
      across=normalize(b);
      centre=c;
      st=corner;
      // Integer steps carry the cut light. The lower unit carries the
      // continuous response to the hand. One RGBA fetch per vertex.
      cut=floor(setting.w*.5)/255.;
      exposure=vec4(setting.xyz,mod(setting.w,2.));
      glass=side==0?1.:0.;
      reverse=step(signZ,0.)*glass;
    }
  `;
  const shadow=pass("void main(){pixel=vec4(0.);}",true,"#define SHADOWS\n"+geometry);
  const layer=pass(transmission+`
    in vec3 object;
    in vec2 st;
    flat in vec4 exposure;
    flat in vec3 face,along,across;
    flat in vec3 centre;
    flat in float glass,reverse,cut;
    void main(){
      float openness=visible(object,.005);
      vec3 c=centre;
      vec2 p=c.xy;
      vec2 edge=(1.-abs(st))*vec2(1.7778,1.);
      vec2 aa=min(vec2(.3),fwidth(st))*vec2(1.7778,1.);
      vec2 bevel=1.-smoothstep(vec2(.0),.115+.65*aa,edge);
      float border=sat(max(bevel.x,bevel.y));
      vec3 n=normalize(face+glass*.12*(bevel.x*sign(st.x)*along+bevel.y*sign(st.y)*across));
      vec3 ray=reflect(vec3(0.,0.,-1.),n);
      // Wide peach softbox and narrow sliver of white light on the rim.
      float key=.5+.5*sin(3.21*p.x+.34*t+1.93*p.y+1.82*exposure.x);
      float angle=ray.z+.36*p.x-.19*p.y+.14*sin(.21*t);
      float broad=bell((angle-.3)*1.9);
      float strip=bell((angle+.32+.22*ray.x)*8.6);
      float fine=bell((angle+.4+.22*ray.x)*16.5);
      float veil=bell((ray.x-.14*p.y+.4*cos(.33*t-.6*p.x))*3.);
      float sheen=pow(sat(1.-n.z),2.);
      float lift=sat(.46+exposure.x*2.32+.13*exposure.z);
      float ember=sat(.46+.66*key-.14*p.y-.41*ray.z+.32*exposure.z);
      vec3 body=mix(deep*vec3(.75,.42,.52),mid,sat(.19+.57*ember+.28*lift));
      body=mix(body,accent,sat(.66*ember+.63*lift+.3*key-.67));
      body=mix(body,soft,.44*broad+.16*lift);
      body=mix(body,tint,sat(.52*strip+.21*sheen+.17*veil+.11*exposure.w));
      vec3 shade=mix(deep*vec3(.43,.32,.48),mid,sat(.36+.52*ray.y+.25*key));
      body=mix(body,shade,(1.-glass)*.72);
      body=mix(body,deep,sat(.23*st.y+.14*st.x+.15*(1.-lift)));
      // A second, pale coating on the reverse face. The slant and the
      // density of each small reflection follow its own sample of film.
      float pitchLine=st.y+.38*st.x+.21*sin(st.x*2.4+exposure.z*3.);
      float line=bell((pitchLine+.55-1.37*exposure.z+.64*ray.x)*3.);
      float backing=reverse*(.48+.41*exposure.w);
      float bright=sat(.52+.27*ray.z+.15*line-.17*st.y);
      vec3 foil=mix(accent,mix(tint,white,.71),bright);
      body=mix(body,foil,backing);
      body=mix(body,tint,glass*line*(.15+.21*exposure.w));
      body=mix(body,deep,glass*bell((pitchLine-.09+ray.x+.3*exposure.z)*4.)*.13);
      float glint=(.16+.25*broad+.49*strip)*(.55-.27*clamp(st.y,-1.,1.));
      body=mix(mix(deep*vec3(.64,.38,.31),body,.43),body,.22+.78*openness);
      body+=tint*border*(glint+.32*exposure.w)*glass*(.43+.57*openness);
      body+=vec3(1.,.83,.6)*(.22*fine+.2*strip+.14*veil*broad)*(.2+.8*openness);
      float filmEdge=bell((edge.y-.165)*7.1);
      float streak=.74+.26*sin(5.*p.y-4.*p.x+t*.51);
      float lace=bell((st.x-.13*st.y+ray.x*.45-.1)*3.);
      float signal=cut*streak*(.55+.45*openness)*glass;
      body=mix(body,mix(tint,white,.48),signal*(.55+.34*lace));
      body+=signal*tint*(.25*filmEdge+.11*border);
      float second=bell((min(edge.x,edge.y)-.14)*9.);
      body+=tint*second*glass*(.065+.12*exposure.w)*openness;
      pixel=vec4(body,.5+.32*c.z);
    }
  `,true,geometry);
  const backdrop=pass(transmission+`
    void main(){
      vec2 p=(vTex-.5)*vec2(ratio(),1.);
      float pools=.5+.42*sin(3.9*p.x+1.71*p.y+.18*t);
      vec2 q=rot(-roll)*p;
      float y=(q.y-.24*sin(pitch))/cos(pitch);
      float pattern=visible(vec3(q.x,y,-.24),.021);
      vec3 c=mix(deep*vec3(.72,.41,.26),accent,.14+.24*pools+.38*pattern);
      pixel=vec4(c,.5+p.y*.23);
    }
  `,true);
  const soften=pass(`
    uniform sampler2D src;
    void main(){
      vec2 a=.45/res,b=vec2(a.x,-a.y);
      pixel=.25*(texture(src,vTex+a)+texture(src,vTex-a)+texture(src,vTex+b)+texture(src,vTex-b));
    }
  `,true);
  const screen=pass(`
    uniform sampler2D clearImage,midImage,farImage;
    uniform float shuttle;
    vec3 paint(vec2 uv){
      vec2 p=(uv-.5)*vec2(clamp(aspect,.43,5.4),1.);
      vec2 a=.35/res,b=vec2(a.x,-a.y);
      vec4 raw=.25*(texture(clearImage,uv+a)+texture(clearImage,uv-a)+texture(clearImage,uv+b)+texture(clearImage,uv-b));
      vec3 blurred=texture(midImage,uv).rgb;
      vec3 farColor=texture(farImage,uv).rgb;
      float focus=.5+.036*sin(.3*t);
      vec2 gap=(uv-pen.xy)*vec2(clamp(aspect,.43,5.4),1.);
      float cursor=pen.z*bell(length(gap)*3.55);
      float blur=smoothstep(.006,.144,abs(.55*raw.a+.45*texture(midImage,uv).a-focus));
      blur*=1.-.98*cursor;
      vec3 c=mix(raw.rgb,blurred,.08+.87*smoothstep(.08,.75,blur));
      c=mix(c,farColor,.83*smoothstep(.36,1.,blur));
      // A fast horizontal pull spans several exposures per display frame.
      // Let the highlights diffuse rather than strobe at a cut.
      vec2 trail=vec2(.014*shuttle/aspect,-.006*shuttle);
      vec3 smear=.5*(texture(midImage,uv-trail).rgb+texture(midImage,uv+trail).rgb);
      c=mix(c,mix(smear,farColor,.36),shuttle*(.54-.26*cursor));
      c+=.085*farColor*farColor;
      c=mix(c,tint,.11*cursor);
      float warm=bell(2.*(p.y+.24*sin(2.3*p.x-.33*t)-.36));
      float cold=bell(2.6*(p.y-.2*cos(3.*p.x+.18*t)+.35));
      c=mix(c,accent,warm*.18);
      c=mix(c,mix(tint,white,.38),cold*.32);
      vec2 type=(uv-vec2(.5,.39))*vec2(4.,3.7);
      c=mix(c,farColor,.72*hero*exp2(-dot(type,type))*(1.-cursor));
      vec3 hot=max(vec3(0.),c-.81);
      c=min(c,vec3(.81))+.19*(1.-exp(-hot/.19));
      return c;
    }
  `);
  const lamp={texture:gl.createTexture(),framebuffer:gl.createFramebuffer()};
  let lampSide;
  function lighting(size){
    if(lampSide===size)return;
    lampSide=size;
    gl.bindTexture(gl.TEXTURE_2D,lamp.texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.LINEAR);
    for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER,lamp.framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,lamp.texture,0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw new Error("Light map unavailable");
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.bindTexture(gl.TEXTURE_2D,null);
  }
  let cols,rows,dx,dy,map,layers=[],camera,ratio;
  const multisample=gl.createFramebuffer();
  const color=gl.createRenderbuffer(),depth=gl.createRenderbuffer();
  const formats=fmt=>gl.getInternalformatParameter(gl.RENDERBUFFER,fmt,gl.SAMPLES);
  const depths=formats(gl.DEPTH_COMPONENT24);
  const supported=formats(gl.RGBA8).find(n=>n<=4&&depths.includes(n));
  function photograph(w,h,quality){
    // Resolve the subpixel bevels before the lens blur uses the depth.
    const n=quality>.83&&supported?supported:0;
    camera=n?multisample:layers[0].framebuffer;
    gl.bindFramebuffer(gl.FRAMEBUFFER,camera);
    function add(buffer,fmt,attachment){
      gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,fmt,w,h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attachment,gl.RENDERBUFFER,buffer);
    }
    if(n)add(color,gl.RGBA8,gl.COLOR_ATTACHMENT0);
    else{
      gl.bindRenderbuffer(gl.RENDERBUFFER,color);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.RGBA8,1,1);
    }
    add(depth,gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT);
    const ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.bindRenderbuffer(gl.RENDERBUFFER,null);
    if(!ready){
      if(n)photograph(w,h,0);
      else throw new Error("Panel depth buffer unavailable");
    }
  }
  const panels=gl.createTexture();
  let position=58,pitch,roll,hand=null,velocity=0;
  const taps=[];
  let deflection,rates;
  function trace(x,y,down,f,pressure){
    if(down){
      if(!hand){
        hand={x,origin:x,at:position};
        taps.push({x,y,time:f.t,strength:.75+.4*(pressure??.61)});
        if(taps.length>4)taps.shift();
      }
      hand.x=x;
      hand.pressure=pressure??.61;
    } else {
      hand=null;
    }
  }
  function transport(f){
    // A full-width drag covers all 300 frames. While the hand rests,
    // hold the edit. On release coast toward the nearest running loop.
    const h=f.dt/Math.max(1,Math.ceil(f.dt*160));
    if(h===0)return;
    for(let i=0;i<Math.ceil(f.dt*160);i++){
      const natural=58+7.5*(f.t-f.dt+(i+1)*h);
      const goal=hand?hand.at+(hand.x-hand.origin)*300:
        natural+300*Math.round((position-natural)/300);
      const k=hand?31:1.95;
      const target=hand?0:7.5;
      velocity+=h*((goal-position)*k*k+2*k*(target-velocity));
      velocity=clamp(velocity,-212,212);
      position+=velocity*h;
    }
  }
  function bind(program){
    gl.uniform2f(program.loc("span"),dx,dy);
    gl.uniform1f(program.loc("pitch"),pitch);
    gl.uniform1f(program.loc("roll"),roll);
    gl.uniform2f(program.loc("lampSize"),cols*dx+.62,rows*dy+.62);
    if(program!==backdrop)program.input("panels",0,{texture:panels});
    if(program!==shadow)program.input("lightMap",1,lamp);
  }
  function layout(f){
    const time=f.t;
    pitch=.69+.092*Math.sin(time*.34);
    roll=-.49+.102*Math.sin(time*.197);
    transport(f);
    while(taps.length&&f.t-taps[0].time>1.55)taps.shift();
    const co=Math.cos(roll),si=Math.sin(roll),flat=Math.cos(pitch),up=Math.sin(pitch);
    const steps=Math.max(1,Math.ceil(f.dt*100)),h=f.dt/steps;
    const raise=up*f.active*(.056+f.press*.107);
    const x0=(f.x-.5)*ratio-si*raise,y0=f.y-.5+co*raise;
    const power=hand?.pressure??.61;
    for(let j=0;j<rows;j++){
      const y=(j+.5-.5*rows)*dy;
      for(let i=0;i<cols;i++){
        const k=(j*cols+i)*4;
        const x=(i+.5-.5*cols)*dx;
        const ph=3.84*x+2.68*y-.33*time;
        const frame=position+92*x-32*y+16*Math.sin(3.84*x+2.68*y);
        const u=frame-Math.floor(frame/300)*300;
        const a=Math.floor(u)*4,b=(a+4)%1200;
        const blend=u-Math.floor(u);
        const lum=mix(reel[a],reel[b],blend);
        const contrast=mix(reel[a+1],reel[b+1],blend);
        const speed=mix(reel[a+2],reel[b+2],blend);
        const detail=mix(reel[a+3],reel[b+3],blend);
        const cue=mix(cues[a/4],cues[b/4],blend);
        const z=.174*(lum-.43)+.072*Math.sin(ph)+.04*Math.cos(x*3.2-y*4.4+time*.24);
        const angle=.31*cue+.44*Math.sin(ph+1.2)+.43*(contrast-.52)+2.19*(speed-.18)+.19*Math.sin(x*5.2-y*2.1-.23*time);
        const v=y*flat-z*up;
        const px=x*co-v*si,py=x*si+v*co;
        const rx=px-x0,ry=py-y0;
        const influence=f.active*Math.exp(-(rx*rx+ry*ry)*(22-9*f.press));
        let drive=influence*(-.61-.29*angle+.13*f.vx+f.press*(2.43+.86*power));
        for(const tap of taps){
          const ax=px-(tap.x-.5)*ratio,ay=py-tap.y+.5;
          const age=f.t-tap.time;
          const offset=Math.sqrt(ax*ax+ay*ay)-age*.94;
          drive+=tap.strength*1.7*Math.exp(-age*2.9-62*offset*offset);
        }
        const slot=k/4;
        let a0=deflection[slot],w=rates[slot];
        for(let iter=0;iter<steps;iter++){
          w+=h*(318*(drive-a0)-24*w);
          a0+=h*w;
        }
        deflection[slot]=a0;
        rates[slot]=w;
        map[k]=z+.041*a0+.074*influence;
        map[k+1]=angle+a0;
        map[k+2]=lum+.19*detail;
        map[k+3]=2*Math.round(cue*255)+Math.min(1,Math.abs(a0)*.64+influence*.56);
      }
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D,panels);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,cols,rows,gl.RGBA,gl.FLOAT,map);
  }
  return {
    trace,
    resize(f){
      // Keep one hinge exactly at the centre. Grow the array outwards in
      // pairs, copying every surviving spring including its momentum.
      ratio=clamp(f.aspect,.43,5.4);
      dx=.079*clamp(.45+.35*ratio,.73,1.18);
      dy=dx*9/16;
      const nextCols=1+2*Math.ceil((ratio+.71)/(2*dx));
      const nextRows=1+2*Math.ceil((2.02+.83*ratio)/(2*dy));
      if(nextCols!==cols||nextRows!==rows){
        function extend(old){
          const fresh=new Float32Array(nextCols*nextRows);
          if(!old)return fresh;
          const width=Math.min(cols,nextCols),height=Math.min(rows,nextRows);
          for(let y=0;y<height;y++){
            const a=(y+(rows-height)/2)*cols+(cols-width)/2;
            const b=(y+(nextRows-height)/2)*nextCols+(nextCols-width)/2;
            fresh.set(old.subarray(a,a+width),b);
          }
          return fresh;
        }
        rates=extend(rates);
        deflection=extend(deflection);
        cols=nextCols; rows=nextRows;
        map=new Float32Array(cols*rows*4);
        gl.bindTexture(gl.TEXTURE_2D,panels);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,cols,rows,0,gl.RGBA,gl.FLOAT,null);
        for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
      }
      lighting(Math.round(1024*Math.max(.52,f.quality)));
      layers.forEach(m=>m.destroy());
      const w=gl.canvas.width,h=gl.canvas.height;
      layers=Array.from({length:5},(_,i)=>surface(Math.max(1,w>>i),Math.max(1,h>>i),{half:false}));
      photograph(w,h,f.quality);
    },
    draw(f){
      layout(f);
      shadow.use(f,lamp.framebuffer,lampSide,lampSide);
      bind(shadow);
      gl.enable(gl.DEPTH_TEST);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      shadow.quads(rows*cols*3);
      gl.disable(gl.DEPTH_TEST);
      backdrop.use(f,camera);
      bind(backdrop);
      backdrop.draw();
      layer.use(f,camera);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      bind(layer);
      layer.quads(rows*cols*3);
      gl.disable(gl.DEPTH_TEST);
      if(camera===multisample){
        const w=gl.canvas.width,h=gl.canvas.height;
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,layers[0].framebuffer);
        gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      }
      for(let j=1;j<layers.length;j++){
        soften.into(f,layers[j]);
        soften.input("src",0,layers[j-1]);
        soften.draw();
      }
      screen.use(f);
      gl.uniform1f(screen.loc("shuttle"),clamp((Math.abs(velocity)-15)/148));
      screen.input("clearImage",0,layers[0]);
      screen.input("midImage",1,layers[2]);
      screen.input("farImage",2,layers[4]);
      screen.draw();
    },
    destroy(){
      gl.deleteTexture(lamp.texture);
      gl.deleteFramebuffer(lamp.framebuffer);
      gl.deleteTexture(panels);
      gl.deleteRenderbuffer(depth);
      gl.deleteRenderbuffer(color);
      gl.deleteFramebuffer(multisample);
    }
  };
});
