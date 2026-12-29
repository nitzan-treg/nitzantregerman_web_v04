/* Magnum · Fine fragments with a balanced depth of field, 54-second loop. */
(() => {
  NTMotion.palettes.magnumFine = ["#34150d", "#77331a", "#c07434", "#efe5d7", "#fffcf6"];

  // A stroke gives the air momentum along its path. Each cell stores a
  // fast response for crumbs and a more delayed one for heavy fragments.
  const cols=19, rows=8;
  function breeze(canvas,gl,location){
    const host=canvas.parentElement;
    const abort=new AbortController();
    const field=new Float32Array(cols*rows*4);
    const air=new Float32Array(cols*rows*2);
    const push=new Float32Array(air.length);
    let pointer=null, x=0, y=0, dx=0, dy=0, remaining=0;
    function track(e){
      if(!e.isPrimary) return;
      if(e.type==='pointermove' && pointer===e.pointerId){
        dx+=e.clientX-x;
        dy+=e.clientY-y;
      }else dx=dy=0;
      pointer=e.pointerId;
      x=e.clientX;
      y=e.clientY;
    }
    const reset=()=>{pointer=null;};
    const destroy=()=>abort.abort();
    const listen=(node,event,fn)=>node.addEventListener(event,fn,{passive:true,signal:abort.signal});
    for(const event of ['pointerenter','pointerdown','pointermove']) listen(host,event,track);
    for(const event of ['pointerleave','pointercancel']) listen(host,event,reset);
    listen(window,'blur',reset);
    listen(window,'scroll',reset);
    listen(canvas,'webglcontextlost',destroy);

    function inject(dt){
      const box=host.getBoundingClientRect();
      if(!box.height) return;
      // Use the actual surface height so scaling the preview or increasing
      // device pixel ratio never changes the strength of the breeze.
      const u=(x-box.left)/box.height, v=(y-box.top)/box.height;
      const mx=dx/box.height, my=dy/box.height;
      const distance=Math.hypot(mx,my);
      const amount=.52/Math.sqrt(1+Math.pow(distance/(dt*5),2));
      const steps=Math.min(10,Math.ceil(distance/.14));
      const stepX=box.width/box.height/(cols-1);
      // Sample through the stroke so fast swipes do not skip a patch of air.
      for(let s=0;s<steps;s++){
        const t=(s+.5)/steps;
        const cx=u-mx*t, cy=v-my*t;
        for(let i=0;i<cols*rows;i++){
          const a=(i%cols)*stepX-cx, b=Math.floor(i/cols)/(rows-1)-cy;
          const weight=amount/steps*Math.exp(-9*(a*a+b*b));
          push[i*2]+=mx*weight;
          push[i*2+1]+=my*weight;
        }
      }
    }

    function update(dt){
      if(dt<=0){ dx=dy=0;reset();return; }
      if(dx||dy){
        inject(dt);
        dx=dy=0;
        remaining=3.5;
      }else if(remaining<=0) return;
      remaining-=dt;
      // Air accelerates smoothly, then coasts and loses energy. The two
      // follow times are independent of event frequency and display refresh.
      const rise=1-Math.exp(-dt/.084), decay=Math.exp(-dt/.38);
      const follow=1-Math.exp(-dt/.125), lag=1-Math.exp(-dt/.20);
      for(let i=0;i<air.length;i++){
        const j=(i>>1)*4+(i&1);
        air[i]=air[i]*decay+push[i]*rise;
        push[i]*=1-rise;
        field[j]+=(air[i]-field[j])*follow;
        field[j+2]+=(field[j]-field[j+2])*lag;
      }
      if(remaining<=0){ push.fill(0); air.fill(0); field.fill(0); }
      gl.uniform4fv(location,field);
    }
    return {update,destroy};
  }

  function scene({gl,pass,canvas,pair}){
    const aperture=.0069; // Relative to the projected height of the scene.
    const solids=204, crumbs=756;
    const common = `
      // Render targets are rounded to whole pixels. Use one projection for
      // all depths so changing aperture never moves the fragments.
      #undef aspect
      #define aspect (cssSize.x/cssSize.y)
      #define clock (fract(t/18.)*TAU)
      // The upper corners carry the portfolio navigation.
      float navigation(vec2 uv) {
        float px=uv.x*cssSize.x;
        float span=cssSize.x<768.?88.:458.;
        float phone=1.-step(768.,cssSize.x);
        float band=abs(uv.y*cssSize.y-mix(57.,68.,phone));
        return (1.-smoothstep(21.,mix(99.,61.,phone),band))*
               (1.-smoothstep(0.,154.,min(px-254.,cssSize.x-px-span)));
      }
      float opening(vec2 uv){
        float mobile=1.-smoothstep(1.25,2.18,aspect);
        return (1.-smoothstep(.11+.038*mobile,.182+.05*mobile,abs(uv.x-.5)))*
               (1.-smoothstep(.087,.192,abs(uv.y-.43)));
      }
    `;

    // Broad, gently moving bands of studio light across a vanilla backdrop.
    // These curves run edge to edge. There is no radial vignette or pointer light.
    const air = pass(common + `
      void main(){
        vec2 uv=vec2(vTex.x,1.-vTex.y);
        float x=uv.x, y=uv.y;
        float sweep=.115+.120*sin(5.25*x+.66*sin(clock))-.21*(x-.5)
                    +.041*sin(9.*x-clock)+.035*cos(clock+.3);
        float ribbon=y-sweep;
        float light=bell((ribbon+.036)*8.);
        float bounce=bell((ribbon-.127)*7.3);
        float glint=bell((ribbon-.019)*24.)*(.63+.31*sin(5.2*x-clock));
        vec3 col=mix(vec3(.875,.835,.798),vec3(1.,.983,.915),.48+.225*cos(5.*x-1.6*y+.59*sin(clock)));
        col-=vec3(.045,.050,.047)*bounce;
        col+=vec3(.071,.075,.084)*light+vec3(.069,.070,.074)*glint;
        col=mix(col,vec3(1.,.987,.96),smoothstep(.20,.60,y)*.88);
        float grain=(hash21(gl_FragCoord.xy)-.5)*.013;
        pixel=vec4(mix(col+grain,white,smoothstep(.41,.80,y)),1.);
      }
    `,true);
    const chips = pass(common + `
      in vec2 vAt;
      flat in mat3 basis;
      flat in vec4 info;
      flat in vec4 planes[7];
      float noise2(vec2 x){
        vec2 a=floor(x), b=fract(x);
        b=b*b*(3.-2.*b);
        return mix(mix(hash21(a),hash21(a+vec2(1,0)),b.x),
                   mix(hash21(a+vec2(0,1)),hash21(a+1.),b.x),b.y);
      }

      uniform int samples;
      // Trace the convex cut at a subpixel position. Accumulate premultiplied
      // samples so a missed ray contributes no colour to a thin silhouette.
      vec4 traceChip(vec2 at, float px, float aa){
        float id=info.x, wafer=abs(info.y), blur=info.z, h=info.w;
        vec3 eye=transpose(basis)*vec3(0.,0.,1.);
        vec3 p=transpose(basis)*vec3(at,0.);
        float front=1e5,back=-1e5,next=1e5;
        vec3 top=vec3(0), second=vec3(0), bottom=vec3(0);
        float z[7];
        for(int i=0;i<7;i++){
          vec4 plane=planes[i];
          z[i]=plane.w-dot(p,plane.xyz);
          if(plane.w>0.){
            if(z[i]<front){ next=front;second=top;front=z[i];top=plane.xyz; }
            else if(z[i]<next){next=z[i];second=plane.xyz;}
          }else if(z[i]>back){back=z[i];bottom=plane.xyz;}
        }
        float edge=1e4;
        for(int i=0;i<7;i++){
          bool positive=planes[i].w>0.;
          vec3 delta=planes[i].xyz-(positive?bottom:top);
          float span=positive?z[i]-back:front-z[i];
          edge=min(edge,span*inversesqrt(max(1e-6,dot(delta,delta))));
        }
        if(edge < -aa-.03) return vec4(0.);
        vec3 n=normalize(top), other=next<1e5?normalize(second):n, clipN=-normalize(bottom);
        vec3 hit=p+eye*front;
        vec2 tex=hit.xy+hit.z*vec2(1.3,.6)+id;
        float crisp=1.-smoothstep(.007,.18,blur);
        // A pixel covers more of the local surface as it turns edge-on.
        // Fade each octave to its mean before it starts sparkling in motion.
        float footprint=px/max(.045,dot(n,eye));
        float grain=.5+(noise2(tex*55.)-.5)*(1.-smoothstep(.45,1.6,footprint*55.));
        float chunk=.5+(noise2(tex*25.)-.5)*(1.-smoothstep(.45,1.6,footprint*25.));
        float rough=((chunk-.5)*.026+(grain-.5)*.013)*crisp;
        edge+=rough*mix(.23,1.15,wafer);
        float alpha=smoothstep(-aa,aa,edge);
        // The two principal shards show opposite sides of the layered shell.
        float side=info.y<0.?-1.:1.;
        float face=step(.99,side*n.z);
        float layer=side*hit.z+h*(side<0.?-.38:.53)+rough*.8;
        float width=max(.05*h,.53*px*length(n.xy)/max(.12,dot(n,eye)));
        float crust=wafer*smoothstep(-width,width,layer);
        float baked=face*crust;
        float bevel=1.-smoothstep(0.,.046,(next-front)*max(.001,dot(other,eye)));
        vec3 normal=normalize(mix(n,other,bevel*.5));
        normal=normalize(mix(normal,clipN,.4*(1.-smoothstep(.0,.042,edge))));
        // Soft, uneven raised squares. Shade the slope of the baked ridges.
        vec2 u=rot(.41)*hit.xy*3.45+(chunk-.5)*.013;
        vec2 d=fract(u+.5)-.5;
        vec2 ridges=exp2(-d*d*68.);
        float detail=1.-smoothstep(.09,.51,footprint*3.45);
        vec2 slope=d*ridges*(1.-ridges.yx)*detail;
        float grid=mix(.45,1.-(1.-ridges.x)*(1.-ridges.y),detail);
        normal.xy+=(rot(-.41)*slope*16.)*baked*crisp;
        normal.xy+=crust*crisp*vec2(grain-.5,chunk-.5)*.32;
        normal.xy+=hit.xy*(.57-.48*crust);
        normal=normalize(basis*normal);
        vec3 lamp=normalize(vec3(-.47,-.81,.54));
        float light=dot(normal,lamp);
        float rim=pow(sat(1.-normal.z),3.);
        float spec=dot(normal,normalize(lamp+vec3(0,0,1)));
        vec3 chocolate=mix(vec3(.093,.024,.016),vec3(.41,.16,.085),.39+.55*light+.09*hit.x);
        vec3 bakedColor=mix(vec3(.45,.179,.058),vec3(.995,.764,.48),sat(.28+.56*light+.34*grid));
        bakedColor*=.93+.14*(noise2(tex*6.)-.5)*(1.-smoothstep(.5,1.5,footprint*6.));
        vec3 cutColor=mix(vec3(.58,.27,.098),vec3(1.,.89,.61),.55+.42*light);
        vec3 col=mix(chocolate,mix(cutColor,bakedColor,face),crust);
        col+=crust*crisp*((grain-.5)*.16+(chunk-.55)*.12-.095*smoothstep(.78,.95,grain));
        col+=vec3(1.,.79,.54)*(.26*rim+(.52-.38*crust)*pow(sat(spec),48.)+(.25-.18*crust)*pow(sat(spec),11.));
        float strip=bell((normal.y-.38*normal.x+.22)*8.)*smoothstep(-.87,.42,normal.x);
        col+=(1.-crust)*vec3(1.,.68,.5)*(.30*strip+.18*bell((normal.x+.8)*8.));
        col+=vec3(1.,.72,.44)*smoothstep(.48,.98,dot(normal,normalize(vec3(.75,-.58,-.1))))*(.69-.49*crust);
        col=mix(mix(vec3(.41,.196,.088),vec3(.96,.64,.34),max(info.y,0.)),col,.20+.8*crisp);
        return vec4(clamp(col,0.,1.)*alpha,alpha);
      }

      void main(){
        float blur=info.z;
        vec2 uv=vec2(gl_FragCoord.x/res.x,1.-gl_FragCoord.y/res.y);
        float mask=(1.-.93*navigation(uv))*(1.-opening(uv))*(1.-smoothstep(.615,.824,uv.y));
        float px=length(dFdx(vAt));
        if(mask<.002) discard;

        // Project a small faceted flake with a finite thickness. Its projected
        // area changes smoothly even for crumbs narrower than one screen pixel.
        if(info.w<=0.){
          vec3 face=basis[2];
          vec2 q=(transpose(basis)*vec3(vAt,0.)).xy;
          float along=dot(face.xy,vAt);
          float d=max(length(vec2(.63*length(vAt),1.27*along)),
                      max(abs(q.x-.33*q.y),abs(q.y+.12*q.x)*1.37));
          float aa=sqrt(sq(px*.69)+sq(blur));
          float a=(1.-smoothstep(.50-aa,.50+aa,d))*(-info.w);
          vec3 dust=mix(vec3(.31,.119,.05),vec3(.938,.592,.253),info.y);
          dust+=vec3(.41,.31,.222)*(.36+face.x*.3-q.y);
          pixel=vec4(clamp(dust,0.,1.),1.)*(mask*a*(1.-.5*blur));
          return;
        }
        if(dot(vAt,vAt)>sq(1.29+blur+px)) discard;
        // Sample the procedural faces as well as their outer edges. Rotate the
        // four sample points off axis to cover narrow glints at shallow angles.
        vec2 offset=samples==4?vec2(.375,.125)*px:vec2(0.);
        float aa=max(px*(samples==4?.365:.72),blur);
        vec4 sum=vec4(0.);
        for(int j=0;j<samples;j++){
          sum+=traceChip(vAt+offset,px,aa);
          offset=vec2(-offset.y,offset.x);
        }
        pixel=sum*(mask*(1.-.24*blur)/float(samples));
      }
    `, true, common + `
      uniform vec4 wind[${cols*rows}];
      vec4 sampleWind(vec2 point){
        vec2 uv=clamp(point/vec2(aspect,1.),0.,.99999)*vec2(${cols-1}.,${rows-1}.);
        ivec2 cell=ivec2(uv);
        vec2 w=fract(uv);
        int i=cell.y*${cols}+cell.x;
        return mix(mix(wind[i],wind[i+1],w.x),
                   mix(wind[i+${cols}],wind[i+${cols+1}],w.x),w.y);
      }
      out vec2 vAt;
      flat out mat3 basis;
      flat out vec4 info; // seed, wafer side, blur, half thickness or negative crumb coverage
      flat out vec4 planes[7];
      float rand(float k,float i){return hash21(vec2(i,23.16*k));}
      void main(){
        int slot;
        vec2 corner=quadCorner(slot);
        bool crumb=slot>=${solids};
        // Start each detail level at the same seed in every comparison.
        // Extra solids get their own seeds, outside the original crumb range.
        int seed=crumb ? slot-${solids}+115 : (slot<115 ? slot : slot+1000);
        float i=float(seed)+12.1;
        float k=rand(1.,i), j=rand(2.,i), l=rand(3.,i), m=rand(4.,i), z=rand(5.,i);
        float mob=1.-smoothstep(1.,2.18,aspect);
        float side=mod(float(seed),2.)*2.-1.;
        float phase=k*6.28;
        float wave=clock+phase;
        float size=.0022+.011*pow(m,4.);
        float blur=crumb?.032:.004;
        float wafer=step(.34,rand(6.,i));
        float roll=k*TAU, yaw=1.2*sin(phase+1.3),pitch=1.55*cos(j*TAU);
        // Every crumb is already in the air at frame zero. The seed fixes
        // its resting position, with no births or launch velocity.
        float x=.5+side*(.028+.51*pow(j,.77));
        float y=.142+(l-.42)*(.44+.22*z)+.32*pow(abs(x-.5)*2.,1.35);
        if(!crumb){
          size=.014+.053*m*m*m;
        }else{
          float angle=TAU*rand(8.,i);
          float reach=k*(.23+.63*j);
          x=.5+side*(.27+.074*k)+cos(angle)*reach/aspect;
          y=.34+sin(angle)*reach-.24*k+.32*k*k;
          size*=.03+1.84*smoothstep(.0,.21,k)*(1.-smoothstep(.76,1.,k));
        }
        if(slot<10){
          vec4 places[10]=vec4[10](
            vec4(.063,.418,.078,0.),vec4(.943,.565,.095,1.),
            vec4(.508,.084,.068,1.),vec4(.073,.564,.057,0.),
            vec4(.376,.141,.108,1.),vec4(.679,.211,.072,0.),
            vec4(.293,.559,.108,0.),vec4(.7,.531,.127,1.),
            vec4(.825,.357,.256,0.),vec4(.189,.368,.272,1.));
          vec4 q=places[slot];
          x=q.x+(q.x-.5)*mob*(slot<3?.035:.17); y=q.y+.054*mob;
          size=q.z;wafer=q.w;
          roll=phase+.34*cos(phase*.75);
          yaw=.76*cos(phase*3.51);
          pitch=.62*sin(phase*.91);
          if(slot==8){yaw+=.39;pitch-=.37;roll-=.55;wafer=-1.;}
        }else{
          roll+=phase*.79;
          if(!crumb)x+=.036*side*.1413;
        }
        float radius=slot<10?.026:.061;
        vec2 center=vec2(x*aspect,y)+radius*vec2(cos(phase*.93)+side*.1413,sin(phase));
        size*=crumb?.82:slot>=10?.94:slot>=8?.60:.71;
        float scale=1.-.34*mob;
        float drift=slot<10?.014:.027+.012*z;
        // Periodic motion with independent phase, depth and direction. No
        // finite lifetime, so the same pieces drift through every cycle.
        float m1=sin(wave)-sin(phase);
        float m2=cos(wave)-cos(phase);
        float m3=sin(2.*clock+TAU*l)-sin(TAU*l);
        center+=drift*vec2(.73*m2+.12*m3,.83*m1+.08*m3);
        // Keep the tilt small and independent of the drift. Fragments near
        // one another can be at completely different points in their turns.
        float spin=fract(t/54.)*TAU;
        float tiltPhase=TAU*rand(11.,i);
        float tilt=(slot<10?.11:crumb?.31:.21)*(.60+.65*z);
        float lean=sin(2.*spin+tiltPhase)-sin(tiltPhase);
        float nod=cos(3.*spin+TAU*m)-cos(TAU*m);
        roll+=tilt*(.7*lean+.2*nod);
        yaw+=tilt*(.65*nod-.16*lean);
        pitch+=tilt*(.55*lean+.36*nod);

        // Fine crumbs catch the gust early. A heavy piece rolls more slowly
        // and travels a shorter distance through that same patch of air.
        vec4 current=sampleWind(center);
        float mass=smoothstep(.006,.157,size);
        vec2 gust=mix(current.xy,current.zw,.12+.68*mass+.18*k);
        gust*=inversesqrt(1.+dot(gust,gust)/.046);
        gust*=mix(1.,.46,mass)*(.69+.42*l);
        vec2 crosswind=vec2(-gust.y,gust.x);
        center+=gust+crosswind*(.23*sin(phase+clock)+.15*(z-.5));
        roll+=dot(gust,vec2(3.6*(j-.5),4.1*(k-.5)));
        yaw+=gust.x*(2.8+1.7*l);
        pitch-=gust.y*(2.6+1.6*j);
        float ca=cos(roll),sa=sin(roll),cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
        basis=mat3(ca,sa,0,-sa,ca,0,0,0,1)*mat3(cy,0,-sy,0,1,0,sy,0,cy)*mat3(1,0,0,0,cp,sp,0,-sp,cp);
        // The longer cycle allows slow full turns at different rates. A
        // seeded pair of gentle speed variations keeps equal rates out of sync.
        float azimuth=TAU*rand(9.,i);
        vec3 axis=normalize(vec3(cos(azimuth),sin(azimuth),.84*(z-.5)));
        float speed=rand(10.,i);
        float turns=1.+floor((crumb?5.:slot<10?3.:4.)*speed*(.67+.33*speed));
        float lag=TAU*rand(12.,i);
        float sweep=spin+(.18+.16*l)*(sin(spin+lag)-sin(lag))
                        +.065*(sin(2.*spin+phase)-sin(phase));
        float angle=sweep*turns*(j<.5?-1.:1.);
        // The chocolate rolls twice while the larger wafer turns once.
        if(slot==8){
          axis=normalize(vec3(.95,.36,-.23));
          // Let the second turn linger so the two edges pass at different times.
          angle=-2.*spin-.16*sin(2.*spin)+.26*(1.-cos(spin))*(1.-sin(spin));
        }
        if(slot==9){
          axis=normalize(vec3(.24,.97,.18));
          angle=-spin+.24*sin(spin);
        }
        float c=cos(angle), s=sin(angle);
        mat3 crossAxis=mat3(0.,axis.z,-axis.y,-axis.z,0.,axis.x,axis.y,-axis.x,0.);
        basis=basis*(mat3(c)+(1.-c)*outerProduct(axis,axis)+s*crossAxis);
        float radiusPx=size*scale*res.y;
        float coverage=sq(min(1.,radiusPx/1.58));
        info=vec4(i,wafer,blur,crumb?-coverage:.089+.071*k);
        // Project the planes once per vertex. Their w signs distinguish
        // incoming from outgoing faces of the same convex shard.
        if(!crumb){
          vec3 eye=transpose(basis)*vec3(0.,0.,1.);
          for(int idx=0;idx<7;idx++){
            float u=float(idx);
            float a=(u-2.)*1.256637+.34*hash21(vec2(i,u))+.3*i;
            vec3 normal=idx<2?vec3(0.,0.,u*2.-1.):
              vec3(cos(a)*.93,sin(a)*(1.01+.64*z),.21*sin(i+11.*u));
            float span=idx<2?info.w:.32+.41*hash21(vec2(i+2.,u+19.));
            float rate=dot(eye,normal);
            planes[idx]=vec4(normal,span)/((rate<0.?-1.:1.)*max(abs(rate),.00001));
          }
        }
        // Pad the geometry so the AA fringe cannot be cut off by the quad.
        float radiusPxPadded=crumb?max(1.58,radiusPx):radiusPx;
        vAt=corner*((crumb?.82:1.29)+blur+.8/radiusPxPadded);
        vec2 pos=center+vAt*radiusPxPadded/res.y;
        gl_Position=vec4(pos.x*2./aspect-1.,1.-pos.y*2.,0,1);
      }`);
    // Filter the premultiplied colour AND coverage of each depth separately.
    // This lets foreground blur overlap the focus plane without bleeding any
    // sharp detail back into the distance. Five linear taps per axis.
    const filter=pass(`
      uniform sampler2D source;
      uniform vec2 direction, extent;
      vec4 readAt(vec2 p){
        vec2 halfTexel=.5/vec2(textureSize(source,0));
        return texture(source,clamp(p,halfTexel,extent-halfTexel));
      }
      void main(){
        vec2 uv=vTex*extent;
        vec2 a=1.3846154*direction, b=3.2307692*direction;
        pixel=readAt(uv)*.2270270+(readAt(uv+a)+readAt(uv-a))*.3162162
              +(readAt(uv+b)+readAt(uv-b))*.0702703;
      }
    `,true);
    // Resample only after both axes have been filtered at texel centres.
    // Combining the vertical pass and upsampling would leave visible bands.
    const composite=pass(`
      uniform sampler2D source;
      uniform vec2 extent;
      void main(){
        vec2 halfTexel=.5/vec2(textureSize(source,0));
        pixel=texture(source,clamp(vTex*extent,halfTexel,extent-halfTexel));
      }
    `,true);
    const wind=breeze(canvas,gl,chips.loc('wind[0]'));
    // Signed Z, range of small solids, pair of larger pieces and the
    // cumulative fraction of dust at that depth. Zero is halfway to the lens.
    const layers=[
      [-1,   10, 42,0,.09],
      [-.40, 42, 72,4,.23],
      [ 0,   72,146,8,.77],
      [ .40,146,176,6,.91],
      [ 1,  176,204,2,1],
    ];
    let scratch;
    function filterLayer(f,src,framebuffer,w,h,x,y){
      filter.use(f,framebuffer,w,h);
      filter.input('source',0,src);
      gl.uniform2f(filter.loc('extent'),w/src.width,h/src.height);
      gl.uniform2f(filter.loc('direction'),x/src.width,y/src.height);
      filter.draw();
    }
    function drawRange(start,count){
      gl.drawArrays(gl.TRIANGLES,start*6,count*6);
    }
    return {
      resize(){
        const w=canvas.width, h=canvas.height;
        if(scratch?.read.width===w && scratch.read.height===h) return;
        scratch?.destroy();
        scratch=pair(w,h,{half:false});
      },
      destroy: wind.destroy,
      draw(f){
        const dust=Math.round(crumbs*Math.min(1,f.aspect*.415)*f.quality);
        const width=canvas.width, height=canvas.height;
        air.use(f);air.draw();
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        chips.use(f);
        gl.uniform1i(chips.loc('samples'), f.quality>.92 ? 4 : 1);
        wind.update(f.dt);
        let start=0;
        for(const [z,first,last,large,fraction] of layers){
          // Circle of confusion from distance to the middle plane, with a
          // slightly larger footprint on the camera side of the lens.
          const sigma=aperture*height*Math.abs(z)/(1-.22*z);
          const scale=Math.min(f.quality,1.69/Math.max(.01,sigma));
          const w=Math.max(1,Math.round(width*scale)), h=Math.max(1,Math.round(height*scale));
          if(z===0){
            chips.use(f);
          }else{
            chips.use(f,scratch.read.framebuffer,w,h);
            gl.clearColor(0,0,0,0);
            gl.clear(gl.COLOR_BUFFER_BIT);
          }
          drawRange(first,last-first);
          drawRange(large,2);
          const end=Math.round(dust*fraction);
          drawRange(solids+start,end-start);
          start=end;
          if(z!==0){
            // Compensate for bilinear filtering. Below one texel its own
            // variance matters, especially on the lightly defocused planes.
            const r=sigma*scale;
            const step=r<.64 ? r*r/1.33 : Math.sqrt(r*r-.16)/1.69;
            gl.disable(gl.BLEND);
            filterLayer(f,scratch.read,scratch.write.framebuffer,w,h,step,0);
            if(w===width && h===height){
              gl.enable(gl.BLEND);
              filterLayer(f,scratch.write,null,w,h,0,step);
              continue;
            }
            filterLayer(f,scratch.write,scratch.read.framebuffer,w,h,0,step);
            gl.enable(gl.BLEND);
            composite.use(f);
            composite.input('source',0,scratch.read);
            gl.uniform2f(composite.loc('extent'),w/scratch.read.width,h/scratch.read.height);
            composite.draw();
          }
        }
        gl.disable(gl.BLEND);
      }
    };
  }
  NTMotion.register(742,"magnumFine",scene);
})();
