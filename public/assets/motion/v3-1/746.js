/* Magnum · Warm studio lighting on displaced waffle meshes, 54-second loop. */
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

  // Preserve the five cut planes of each Balanced shard. Each corner is
  // (x, y, dx/dz, dy/dz) so the backing follows the taper of the break.
  const cuts=[
    [[.72277,.31625,.216,-.0994],[.24034,.43899,.164,-.0861],[-.6038,.0114,.0563,-.1406],
     [-.17726,-.44087,.0436,-.1271],[.72925,-.29218,.216,-.0989]],
    [[.27228,.43896,.148,.0885],[-.32785,.54459,.261,.0686],[-.78667,-.01656,.2094,.0055],
     [.06255,-.61164,.2711,-.0377],[.59018,-.39055,.2067,-.0647]]
  ];

  // Make the two closed, indexed meshes once. Slice parallel to the waffle
  // grid so even the crowns of the narrow ridges have an actual vertex row.
  function waferGeometry(which){
    const side=which?1:-1, h=which?.097:.12;
    const seam=which?-.048:.002; // height in wafer-facing coordinates
    const c=Math.cos(.41), s=Math.sin(.41), pitch=1/3.45;
    const samples=20, points=[], indices=[], left=[], right=[];
    const poly=cuts[which].map(([x,y,dx,dy])=>{
      const z=side*h;
      x+=dx*z;y+=dy*z;
      return {u:(c*x-s*y)/pitch,v:(s*x+c*y)/pitch,dx,dy};
    });
    function add(x,y,z,nx,ny,nz,material,relief){
      points.push(x,y,z,nx,ny,nz,material,relief);
      return points.length/8-1;
    }
    function die(u,v){
      // Slightly imperfect die, with rounded crossings and broad shoulders.
      const x=u+.011*Math.sin(v*4+u),y=v+.012*Math.cos(u*3-v);
      const a=Math.abs(x-Math.round(x)), b=Math.abs(y-Math.round(y));
      const d=Math.min(a,b)-Math.max(0,.10-Math.abs(a-b))**2/.40;
      const t=Math.min(1,Math.max(0,(d-.016)/.171));
      return 1-t*t*(3-2*t);
    }
    const lift=.036;
    function face(u,v){
      const d=die(u,v), e=.033;
      const a=(die(u-e,v)-die(u+e,v))*lift/(2*e*pitch);
      const b=(die(u,v-e)-die(u,v+e))*lift/(2*e*pitch);
      const x=(c*u+s*v)*pitch, y=(c*v-s*u)*pitch;
      const z=h+lift*(d-.48)-.014*(x*x+y*y)+.0014*Math.sin(64*x+45*y)*Math.cos(29*x-55*y);
      return add(x,y,side*z,c*a+s*b+.028*x,c*b-s*a+.028*y,side,1,d);
    }
    // Retain every polygon corner alongside the regular grid. Stitch
    // adjacent rows like a zipper, including the two single-vertex tips.
    const rows=poly.map(p=>p.v);
    const min=Math.min(...rows),max=Math.max(...rows);
    for(let i=Math.ceil(min*samples);i<max*samples;i++){
      if(poly.every(p=>Math.abs(i/samples-p.v)>.009)) rows.push(i/samples);
    }
    // A near-horizontal cut crosses several crests between grid rows.
    poly.forEach((a,i)=>{
      const b=poly[(i+1)%poly.length];
      const length=Math.abs(b.u-a.u);
      if(Math.abs(b.v-a.v)>.6*length)return;
      const steps=Math.ceil(length*14);
      for(let j=1;j<steps;j++){
        const v=a.v+(b.v-a.v)*j/steps;
        if(rows.every(y=>Math.abs(y-v)>.004))rows.push(v);
      }
    });
    let prev=[];
    for(const v of rows.sort((a,b)=>a-b)){
      const hits=[];
      for(let i=0;i<poly.length;i++){
        const p=poly[i],q=poly[(i+1)%poly.length];
        if(v<Math.min(p.v,q.v)||v>Math.max(p.v,q.v))continue;
        const t=(v-p.v)/(q.v-p.v);
        hits.push({u:p.u+t*(q.u-p.u),dx:p.dx+t*(q.dx-p.dx),dy:p.dy+t*(q.dy-p.dy)});
      }
      hits.sort((a,b)=>a.u-b.u);
      const a=hits[0],b=hits[hits.length-1], row=[];
      function sample(u){ row.push({u,id:face(u,v)}); }
      sample(a.u);
      a.id=row[0].id;
      left.push(a);
      if(b.u-a.u>1e-6){
        for(let j=Math.ceil((a.u+.008)*samples);j/samples<b.u-.008;j++) sample(j/samples);
        sample(b.u);
        b.id=row[row.length-1].id;
        right.push(b);
      }
      if(prev.length){
        let i=0,j=0;
        while(i+1<prev.length||j+1<row.length){
          if((prev[i+1]?.u??Infinity)<=(row[j+1]?.u??Infinity)){
            indices.push(prev[i].id,prev[i+1].id,row[j].id);i++;
          }else{
            indices.push(prev[i].id,row[j+1].id,row[j].id);j++;
          }
        }
      }
      prev=row;
    }
    // Reuse the entire displaced outline. The broken biscuit, chocolate
    // band, bevel and closed back meet at identical points at every angle.
    const rim=right.concat(left.reverse()), n=rim.length;
    const center=add(0,0,-side*(h+.012),0,0,-side,-1,0);
    const bands=rim.map(({id,dx,dy},i)=>{
      const before=rim[(i+n-1)%n].id*8, after=rim[(i+1)%n].id*8;
      let nx=points[after+1]-points[before+1], ny=points[before]-points[after];
      const inv=1/Math.hypot(nx,ny);
      nx*=inv;ny*=inv;
      const x=points[id*8],y=points[id*8+1],top=points[id*8+2]*side;
      const crack=.004*Math.sin(48*x+17*y)+.002*Math.sin(97*y-29*x);
      const join=seam+crack;
      // Round the five tips into the chocolate coating. Keep the actual
      // biscuit break crisp and the underside continuous around the bevel.
      const ax=x-points[before], ay=y-points[before+1];
      const bx=points[after]-x, by=points[after+1]-y;
      const tip=.012*Math.min(1,1-(ax*bx+ay*by)/(Math.hypot(ax,ay)*Math.hypot(bx,by)));
      const base=-h+.0025*Math.sin(15*x+9*y)*Math.cos(19*y);
      const lip=tip+.003*Math.sin(23*x-17*y);
      function edge(z,inset,angle,kind,shade){
        const r=Math.cos(angle), dz=side*(z-top);
        return add(x*(1-inset)+dx*dz,y*(1-inset)+dy*dz,side*z,
          nx*r,ny*r,side*Math.sin(angle)-r*(nx*dx+ny*dy),kind,shade);
      }
      return [
        edge(top,0,.69,0,1),
        edge(top-.009,crack-.002,0,0,.96),
        edge((top+join)*.5,crack*1.7,0,0,.94),
        edge(join,.006,0,0,.68),
        edge(join,.006,.58,-1,0),
        edge(join-.008,lip-.005,0,-1,0),
        edge(base+.015,lip-.005,-.05,-1,0),
        edge(base+.004,lip+.002,-.77,-1,0),
        edge(base,lip+.023,-Math.PI/2,-1,0)
      ];
    });
    for(let i=0;i<n;i++){
      const a=bands[i],b=bands[(i+1)%n];
      for(let k=0;k<8;k++){
        if(k===3)continue; // material seam, coincident positions
        indices.push(a[k],b[k],a[k+1],a[k+1],b[k],b[k+1]);
      }
      indices.push(center,b[8],a[8]);
    }
    return {points:new Float32Array(points),indices:new Uint16Array(indices)};
  }

  // The live motion shader writes just two rotations to this buffer. Read
  // them as instanced attributes, without synchronizing with the CPU.
  function makeWafers(gl,pass,surface){
    const shade=pass(`
      in vec3 point,localN;
      in vec2 coating;
      flat in mat3 frame;
      float noise2(vec2 p){
        vec2 a=floor(p),b=fract(p);
        b=b*b*(3.-2.*b);
        return mix(mix(hash21(a),hash21(a+vec2(1.,0.)),b.x),
          mix(hash21(a+vec2(0.,1.)),hash21(a+1.),b.x),b.y)-.5;
      }
      void main(){
        vec3 n=normalize(localN);
        bool chocolate=coating.x<-.5;
        bool cut=abs(coating.x)<.5;
        vec2 uv=cut?vec2(atan(point.y,point.x)*.54,point.z):point.xy;
        float px=max(length(dFdx(uv)),length(dFdy(uv)));
        float dough=noise2(uv*10.);
        float fleck=noise2(uv*39.)*(1.-smoothstep(.48,1.35,px*39.));
        float crumb=noise2(uv*92.)*(1.-smoothstep(.48,1.35,px*92.));
        vec3 lamp=normalize(vec3(-.47,-.81,.54));
        vec3 halfVec=normalize(lamp+vec3(0,0,1));
        vec3 norm=normalize(frame*n);
        vec3 col;
        if(chocolate){
          // Satin chocolate has a gently bowed back and a clean rolled lip.
          vec2 curve=point.xy*mix(.12,.52,abs(n.z));
          norm=normalize(frame*(n+vec3(curve,0.)+vec3(fleck,dough,crumb)*vec3(.023,.045,.014)));
          float key=dot(norm,lamp);
          // Reflections from a long softbox above and a broad cream card
          // below travel over the curved chocolate as the piece turns.
          float strip=bell((norm.y-.38*norm.x+.22)*9.)*smoothstep(-.74,.42,norm.x);
          float band=norm.x+.38*norm.y+.47;
          float window=(.17*bell(band*8.)+.22*bell((band+.018)*20.))*bell((norm.y-.12)*2.35);
          float card=bell((norm.y+.26*norm.x-.55)*4.6)*bell((norm.x-.19)*1.45);
          float spec=sat(dot(norm,halfVec));
          col=mix(vec3(.186,.068,.041),vec3(.457,.209,.128),sat(.43+.51*key+.07*point.x));
          col+=vec3(1.,.89,.81)*(.23*strip+window+.17*card
                                +.34*pow(spec,52.)+.13*pow(spec,10.));
          col+=vec3(1.,.68,.43)*.16*bell((norm.x+.8)*8.);
          col*=1.+.044*dough+.031*fleck;
        }else{
          // Geometry supplies the relief. Keep the small pores inside the
          // material, filtered out before they fall below a pixel.
          norm=normalize(frame*(n+vec3(crumb,fleck,dough)*(cut?.42:.18)));
          float key=dot(norm,lamp);
          float ridge=coating.y;
          float pores=.12*dough+.11*fleck+.092*crumb-.07*smoothstep(.27,.47,fleck);
          // Warm bounce inside the stamped pockets. Leave the crests
          // bright but retain enough headroom to see the baked texture.
          float bounce=sat(dot(norm,normalize(vec3(.38,.86,.36))));
          if(cut){
            col=mix(vec3(.735,.398,.17),vec3(1.,.883,.667),sat(.64+.36*key+.12*bounce+pores));
            col*=mix(.16,1.,ridge)*(1.+pores*1.18);
          }else{
            float toast=.35+.46*key+.27*ridge+.125*bounce+pores;
            col=mix(vec3(.665,.286,.068),vec3(1.,.842,.575),sat(toast));
            col*=.861+.139*ridge+.54*pores;
          }
          col+=vec3(1.,.88,.72)*(.069*pow(sat(dot(norm,halfVec)),13.));
        }
        float rim=pow(sat(1.-norm.z),3.);
        float fill=smoothstep(.48,.98,dot(norm,normalize(vec3(.75,-.58,-.1))));
        col+=vec3(1.,.79,.62)*(chocolate?.255*rim+.305*fill:.117*rim+.115*fill);
        pixel=vec4(col,1.);
      }
    `,true,`
      layout(location=0) in vec3 xyz;
      layout(location=1) in vec3 normal;
      layout(location=2) in vec2 material;
      layout(location=3) in vec3 axisX;
      layout(location=4) in vec3 axisY;
      layout(location=5) in vec3 axisZ;
      uniform float tile;
      out vec3 point,localN;
      out vec2 coating;
      flat out mat3 frame;
      void main(){
        point=xyz;localN=normal;coating=material;
        frame=mat3(axisX,axisY,axisZ);
        vec3 v=frame*xyz;
        gl_Position=vec4(.5*v.x/.9+tile,-v.y/.9,-v.z,1.);
      }
    `);
    const rotations=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,rotations);
    gl.bufferData(gl.ARRAY_BUFFER,2*9*4,gl.DYNAMIC_COPY);
    const models=cuts.map((_,i)=>{
      const {points,indices}=waferGeometry(i);
      const vao=gl.createVertexArray(),vertices=gl.createBuffer(),elements=gl.createBuffer();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
      gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
      for(let j=0;j<3;j++){
        gl.enableVertexAttribArray(j);
        gl.vertexAttribPointer(j,j===2?2:3,gl.FLOAT,false,32,j*12);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,rotations);
      for(let j=0;j<3;j++){
        gl.enableVertexAttribArray(j+3);
        gl.vertexAttribPointer(j+3,3,gl.FLOAT,false,36,36*i+12*j);
        gl.vertexAttribDivisor(j+3,1);
      }
      gl.bindVertexArray(null);
      gl.bindBuffer(gl.ARRAY_BUFFER,null);
      return {vao,vertices,elements,count:indices.length};
    });
    let atlas,depth;
    function release(){
      atlas?.destroy();
      if(depth)gl.deleteRenderbuffer(depth);
    }
    return {
      resize(f,height){
        // Two depth-tested tiles, supersampled locally. No full-screen
        // multisample buffer or displacement work on the surrounding dust.
        const size=Math.max(64,Math.ceil(height*.1632*1.8*(f.quality>.92?2:1.35)));
        if(size===atlas?.height)return;
        release();
        atlas=surface(size*2,size,{half:false});
        depth=gl.createRenderbuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER,atlas.framebuffer);
        gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,atlas.width,atlas.height);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
          throw Error('Wafer depth buffer unavailable');
        gl.bindRenderbuffer(gl.RENDERBUFFER,null);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      },
      draw(f,chips){
        chips.input('waferTiles',1,atlas);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,rotations);
        gl.enable(gl.RASTERIZER_DISCARD);
        gl.beginTransformFeedback(gl.POINTS);
        gl.drawArrays(gl.POINTS,8*6,1);
        gl.drawArrays(gl.POINTS,9*6,1);
        gl.endTransformFeedback();
        gl.disable(gl.RASTERIZER_DISCARD);
        gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
        shade.into(f,atlas);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.clearColor(0,0,0,0);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        for(let i=0;i<models.length;i++){
          const model=models[i];
          gl.bindVertexArray(model.vao);
          gl.uniform1f(shade.loc('tile'),i-.5);
          gl.drawElementsInstanced(gl.TRIANGLES,model.count,gl.UNSIGNED_SHORT,0,1);
        }
        gl.bindVertexArray(null);
        gl.disable(gl.DEPTH_TEST);
        gl.enable(gl.BLEND);
      },
      destroy(){
        release();
        gl.deleteBuffer(rotations);
        for(const m of models){
          gl.deleteVertexArray(m.vao);
          gl.deleteBuffer(m.vertices);
          gl.deleteBuffer(m.elements);
        }
      }
    };
  }

  function scene({gl,pass,canvas,pair,surface}){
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
      uniform sampler2D waferTiles;
      flat in int tile;
      flat in vec3 axisX,axisY,axisZ;
      #define basis mat3(axisX,axisY,axisZ)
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
        if(edge < -aa) return vec4(0.);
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
        // Noise belongs inside the cut, never in projected coverage.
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
        // The small chips share the warmer palette without extra light passes.
        vec3 chocolate=mix(vec3(.177,.056,.028),vec3(.47,.206,.112),sat(.43+.53*light+.09*hit.x));
        vec3 bakedColor=mix(vec3(.61,.277,.097),vec3(1.,.826,.554),sat(.34+.49*light+.32*grid));
        bakedColor*=.95+.14*(noise2(tex*6.)-.5)*(1.-smoothstep(.5,1.5,footprint*6.));
        vec3 cutColor=mix(vec3(.69,.354,.133),vec3(1.,.896,.645),.60+.38*light);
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
        if(tile>=0){
          vec2 q=vAt/.9;
          if(max(abs(q.x),abs(q.y))>1.)discard;
          vec2 uvTile=vec2(.5*float(tile)+.25+.25*q.x,.5-.5*q.y);
          // Average four subpixels from the supersampled, premultiplied tile.
          vec2 d=vec2(.25,.50)*(.25*px/.9);
          vec4 sum=texture(waferTiles,uvTile+d)+texture(waferTiles,uvTile-d)
                  +texture(waferTiles,uvTile+vec2(d.x,-d.y))
                  +texture(waferTiles,uvTile+vec2(-d.x,d.y));
          pixel=sum*(mask*.25);
          return;
        }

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
          vec3 dust=mix(vec3(.356,.144,.066),vec3(.954,.635,.317),info.y);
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
      flat out int tile;
      flat out vec3 axisX,axisY,axisZ;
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
        mat3 basis=mat3(ca,sa,0,-sa,ca,0,0,0,1)*mat3(cy,0,-sy,0,1,0,sy,0,cy)*mat3(1,0,0,0,cp,sp,0,-sp,cp);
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
        tile=(slot==8 || slot==9)?slot-8:-1;
        axisX=basis[0];axisY=basis[1];axisZ=basis[2];
        if(!crumb && tile<0){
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
      }`,['axisX','axisY','axisZ']);
    const wafers=makeWafers(gl,pass,surface);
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
      resize(f){
        wafers.resize(f,canvas.height);
        const w=canvas.width, h=canvas.height;
        if(scratch?.read.width===w && scratch.read.height===h) return;
        scratch?.destroy();
        scratch=pair(w,h,{half:false});
      },
      destroy(){ wind.destroy();wafers.destroy(); },
      draw(f){
        const dust=Math.round(crumbs*Math.min(1,f.aspect*.415)*f.quality);
        const width=canvas.width, height=canvas.height;
        air.use(f);air.draw();
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        chips.use(f);
        gl.uniform1i(chips.loc('samples'), f.quality>.92 ? 4 : 1);
        wind.update(f.dt);
        wafers.draw(f,chips);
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
  NTMotion.register(746,"magnumFine",scene);
})();
