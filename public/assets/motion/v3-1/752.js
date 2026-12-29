/* Magnum · Three distinct fracture profiles and a swirling wake, 54-second loop. */
(() => {
  NTMotion.palettes.magnumFine = ["#34150d", "#77331a", "#c07434", "#efe5d7", "#fffcf6"];
  const waferScale=.75;

  // Strokes shed small paired vortices into the air. Only the moving cursor
  // feeds the wake. A stroke is sampled in scene heights so touch, mouse and
  // high-DPI screens move the fragments by comparable amounts.
  const maxTrail=24;
  function breeze(canvas,gl,motion){
    const host=canvas.parentElement, abort=new AbortController();
    const packets=[], trail=new Float32Array(maxTrail*4);
    let pointer=null,x=0,y=0,dx=0,dy=0;
    function track(e){
      if(!e.isPrimary)return;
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

    function update(dt,aspectChange){
      if(dt<=0 || aspectChange!==1){ dx=dy=0; reset(); }
      for(const p of packets){
        p.x*=aspectChange;
        p.age+=dt;
        const drift=.35*Math.exp(-p.age/.32)*dt/(.00001+Math.hypot(p.dx,p.dy));
        p.x+=p.dx*drift;
        p.y+=p.dy*drift;
      }
      if(dx||dy){
        const box=host.getBoundingClientRect(), h=Math.max(1,box.height);
        const u=(x-box.left)/h,v=(y-box.top)/h,mx=dx/h,my=dy/h;
        const distance=Math.hypot(mx,my);
        const steps=Math.min(4,Math.ceil(distance/.175));
        const weight=1/(steps*Math.sqrt(1+Math.pow(distance/(dt*6.8),2)));
        for(let j=0;j<steps;j++){
          const r=(j+.5)/steps;
          packets.unshift({x:u-r*mx,y:v-r*my,dx:mx*weight,dy:my*weight,age:0});
        }
        dx=dy=0;
      }
      while(packets.length>maxTrail || packets.length && packets[packets.length-1].age>2.95)packets.pop();
      for(let i=0;i<packets.length;i++){
        const p=packets[i],s=(Math.exp(-p.age/.405)-Math.exp(-p.age/.062))/.343;
        trail[4*i]=p.x;trail[4*i+1]=p.y;
        trail[4*i+2]=p.dx*s;trail[4*i+3]=p.dy*s;
      }
      gl.uniform1i(motion.loc('strokes'),packets.length);
      if(packets.length)gl.uniform4fv(motion.loc('trail[0]'),trail,0,packets.length*4);
    }
    return {update,destroy};
  }

  // Two detailed foreground pieces and three smaller blanks. Each corner is
  // (x, y, dx/dz, dy/dz) so the backing follows the taper of the break.
  const cuts=[
    [[.72277,.31625,.216,-.0994],[.24034,.43899,.164,-.0861],[-.6038,.0114,.0563,-.1406],
     [-.17726,-.44087,.0436,-.1271],[.72925,-.29218,.216,-.0989]],
    [[.27228,.43896,.148,.0885],[-.32785,.54459,.261,.0686],[-.78667,-.01656,.2094,.0055],
     [.06255,-.61164,.2711,-.0377],[.59018,-.39055,.2067,-.0647]],
    // A heavy triangular corner, a thin strip along the cone, and a flake
    // with a quadrant snapped off. Coordinates follow the perimeter CCW.
    [[.695,-.168,.15,.09],[.045,.335,.04,.12],[-.308,.581,-.11,.19],
     [-.538,.375,-.14,.07],[-.491,-.444,-.18,-.08],[-.317,-.514,-.11,-.14]],
    [[.674,.16,.05,.19],[.297,.135,.07,.15],[-.359,.158,.09,.12],
     [-.571,.176,-.13,-.02],[-.715,.041,-.08,-.09],[-.644,-.099,.03,.08],
     [.039,-.216,.09,-.08],[.58,-.146,-.05,.08],[.681,-.087,.02,-.09],
     [.597,.018,.04,-.05]],
    [[.624,-.024,.14,.04],[.069,-.09,.13,-.03],[.013,.543,.15,.13],
     [-.296,.595,-.13,.09],[-.565,.346,-.11,-.08],[-.516,-.378,-.21,.07],
     [.273,-.555,.10,-.14],[.577,-.364,.08,-.13]]
  ];

  // The silhouette also needs to read in profile. Form each piece in
  // object space once, with the same deformation on both sides of a seam.
  const profiles=[
    {half:.174, seam:-.019, anchor:[-.128,-.022], grain:.91},
    {half:.096, seam:-.025, anchor:[-.05,-.008], grain:.72},
    {half:.135, seam:-.055, anchor:[-.164,-.22], grain:.92}
  ];

  function shapeBlank(which,points){
    for(let i=0;i<points.length;i+=8){
      const x=points[i],y=points[i+1],z=points[i+2];
      const nz=points[i+5];
      if(which===2){
        // The coating tapers with the wafer towards the point.
        const depth=1.08-.58*x;
        points[i+2]=z*depth+.066*y*y;
        points[i+3]+=.58*z*nz/depth;
        points[i+4]-=.132*y*nz/depth;
      }else if(which===3){
        // A strip that still follows the curve of the original cone.
        points[i+2]=z+.285*x*x-.067+.16*x*y;
        points[i+3]-=(.57*x+.16*y)*nz;
        points[i+4]-=.16*x*nz;
      }
    }
  }

  // Displace in object space before uploading the static meshes. Each
  // lattice corner stores a vector. The three components are independent of
  // the surface normal, and a cut samples new cells through its thickness.
  function fractureField(which){
    const vector=new Float64Array(3);
    const grain=profiles[which-2]?.grain;
    function corner(x,y,z,w){
      let k=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^(which+1);
      k=Math.imul(k^(k>>>16),0x45d9f3b);
      k=Math.imul(k^(k>>>16),0x45d9f3b);
      k^=k>>>16;
      vector[0]+=((k&1023)-511.5)*w;
      vector[1]+=(((k>>>10)&1023)-511.5)*w;
      vector[2]+=(((k>>>20)&1023)-511.5)*w;
    }
    function warp(p,index,frequency,amount,depth){
      const x=p[index],y=p[index+1],z=p[index+2];
      // Rotate the sampling volume off the waffle grid. Linear interpolation
      // leaves angular changes of slope at different scales in the break.
      const f=frequency/3;
      const u=f*(2*x+2*y-z)+.23,v=f*(2*y+2*z-x)+.71,w=f*(2*z+2*x-y)+.48;
      const i=Math.floor(u),j=Math.floor(v),k=Math.floor(w);
      const a=u-i,b=v-j,c=w-k;
      vector.fill(0);
      // Four vector samples in the tetrahedron surrounding this point.
      // Piecewise planar interpolation keeps the chips angular.
      const high=Math.max(a,b,c), low=Math.min(a,b,c), mid=a+b+c-high-low;
      corner(i,j,k,1-high);
      corner(i+(a===high),j+(b===high),k+(c===high),high-mid);
      corner(i+(a>low),j+(b>low),k+(c>low),mid-low);
      corner(i+1,j+1,k+1,low);
      const gain=amount/511.5;
      p[index]+=vector[0]*gain;
      p[index+1]+=vector[1]*gain;
      p[index+2]+=vector[2]*gain*depth;
    }
    // Broad damage reaches across about one waffle cell. Tiny chips stop
    // sooner. The smooth falloff has zero slope at both ends of each band.
    function fade(distance,reach){
      const t=Math.min(1,distance/reach);
      return (1-t)*(1-t)*(1+2*t);
    }
    return (p,index,distance)=>{
      // Evaluate each finer break at the position left by the previous one.
      const weight=fade(distance,.26);
      if(which>=2){
        // Tiny fragments need broader bites, visible even edge-on. Move
        // the coating seam in all three dimensions along with the crust.
        if(weight){
          warp(p,index,5.3,.102*weight*grain,.56);
          warp(p,index,11.7,.052*weight*grain,.71);
        }
        return weight;
      }
      if(weight)warp(p,index,7.3,.036*weight,.74);
      if(distance<.165)warp(p,index,17.1,.018*fade(distance,.165),.91);
      if(distance<.098)warp(p,index,34.2,.010*fade(distance,.098),1);
      if(distance<.056)warp(p,index,68.6,.0055*fade(distance,.056),1);
      return weight;
    };
  }

  function waferGeometry(which){
    const compact=profiles[which-2], side=which?1:-1;
    const h=compact?.half ?? (which?.097:.12), seam=compact?.seam ?? (which?-.048:.002);
    const c=Math.cos(.41), s=Math.sin(.41), pitch=1/3.45;
    const points=[], indices=[], rim=[], distances=[], seams=[];
    const poly=cuts[which].map(([x,y,dx,dy])=>({x:x+dx*side*h,y:y+dy*side*h,dx,dy}));
    // Use a fan origin visible from the whole rim, including the notch.
    const cx=compact?.anchor[0] ?? poly.reduce((sum,p)=>sum+p.x,0)/poly.length;
    const cy=compact?.anchor[1] ?? poly.reduce((sum,p)=>sum+p.y,0)/poly.length;
    // Distance to the closest cut in the intact blank. Compute it before
    // warping and account for the taper between the front and back planes.
    function distanceAt(z){
      const loop=cuts[which].map(([x,y,dx,dy])=>[x+dx*z,y+dy*z]);
      // A concave break needs distances to finite edges. Extending the
      // two inner cuts into planes would roughen the entire flat face.
      if(compact)return (x,y)=>{
        let nearest=Infinity;
        for(let i=0;i<loop.length;i++){
          const a=loop[i],b=loop[(i+1)%loop.length];
          const u=b[0]-a[0],v=b[1]-a[1],dx=x-a[0],dy=y-a[1];
          const t=Math.min(1,Math.max(0,(dx*u+dy*v)/(u*u+v*v)));
          nearest=Math.min(nearest,(dx-t*u)**2+(dy-t*v)**2);
        }
        return Math.sqrt(nearest);
      };
      const planes=loop.map(([x,y],i)=>{
        const [u,v]=loop[(i+1)%loop.length];
        const inv=1/Math.hypot(u-x,v-y);
        return [(y-v)*inv,(u-x)*inv,(x*v-y*u)*inv];
      });
      return (x,y)=>{
        let d=Infinity;
        for(let i=0;i<planes.length;i++){
          const p=planes[i];
          d=Math.min(d,x*p[0]+y*p[1]+p[2]);
        }
        return Math.max(0,d);
      };
    }
    const frontDistance=distanceAt(side*h), backDistance=distanceAt(-side*h);
    function add(x,y,z,nx,ny,nz,material,relief,distance=0){
      points.push(x,y,z,nx,ny,nz,material,relief);
      return distances.push(distance)-1;
    }
    function tri(a,b,c){
      if(side>0)indices.push(a,b,c);
      else indices.push(a,c,b);
    }
    // Connect a skewed cell across the shorter diagonal. In particular, at
    // a sharp corner the long diagonal can span two nearly flat triangles.
    function span(a,b){
      const x=points[a*8]-points[b*8],y=points[a*8+1]-points[b*8+1],z=points[a*8+2]-points[b*8+2];
      return x*x+y*y+z*z;
    }
    function quad(a,b,c,d){
      if(span(a,c)<span(b,d)){
        tri(a,b,c);tri(a,c,d);
      }else{
        tri(a,b,d);tri(d,b,c);
      }
    }
    function die(u,v){
      const x=u+.011*Math.sin(v*4+u),y=v+.012*Math.cos(u*3-v);
      const a=Math.abs(x-Math.round(x)), b=Math.abs(y-Math.round(y));
      const d=Math.min(a,b)-Math.max(0,.10-Math.abs(a-b))**2/.40;
      const t=Math.min(1,Math.max(0,(d-.016)/.171));
      return 1-t*t*(3-2*t);
    }
    function face(x,y,tip=false){
      const u=(c*x-s*y)/pitch,v=(s*x+c*y)/pitch;
      // The smaller chips spend their vertices on the silhouette. Shade
      // the fine grid per pixel, retaining only broad curvature here.
      if(compact)return add(x,y,side*(h-(tip?.014:0)-.036*(x*x+y*y)),
        .072*x,.072*y,side,1,.5,frontDistance(x,y));
      const d=die(u,v), e=.033, lift=.036;
      const a=(die(u-e,v)-die(u+e,v))*lift/(2*e*pitch);
      const b=(die(u,v-e)-die(u,v+e))*lift/(2*e*pitch);
      const z=h-(tip?.013:0)+lift*(d-.48)-.014*(x*x+y*y)+.0014*Math.sin(64*x+45*y)*Math.cos(29*x-55*y);
      return add(x,y,side*z,c*a+s*b+.028*x,c*b-s*a+.028*y,side,1,d,frontDistance(x,y));
    }

    // Build a clean stamped wafer. Only the outer rows take part in the
    // fracture. The undamaged centre retains its original crests and normals.
    const counts=poly.map((p,i)=>{
      const q=poly[(i+1)%poly.length];
      return Math.ceil(Math.hypot(q.x-p.x,q.y-p.y)/(compact?.099:.014));
    });
    const rings=compact?2:39, margin=compact?0:7;
    let prev=[{id:face(cx,cy),t:0}];
    for(let k=1;k<=rings;k++){
      const row=[], r=k/rings;
      for(let i=0;i<poly.length;i++){
        const a=poly[i], b=poly[(i+1)%poly.length];
        const count=Math.ceil(counts[i]*Math.min(1,k/(rings-margin)));
        for(let j=0;j<count;j++){
          const t=j/count, x=a.x+(b.x-a.x)*t, y=a.y+(b.y-a.y)*t;
          const id=face(cx+(x-cx)*r,cy+(y-cy)*r,k===rings);
          row.push({id,t:i+t});
          if(k===rings)rim.push({id,dx:a.dx+(b.dx-a.dx)*t,dy:a.dy+(b.dy-a.dy)*t});
        }
      }
      if(k===1){
        for(let i=0;i<row.length;i++)tri(prev[0].id,row[i].id,row[(i+1)%row.length].id);
      }else if(prev.length===row.length){
        for(let i=0;i<row.length;i++){
          const j=(i+1)%row.length;
          quad(prev[i].id,row[i].id,row[j].id,prev[j].id);
        }
      }else{
        let i=0,j=0;
        while(i<prev.length||j<row.length){
          const a=prev[i%prev.length].id,b=row[j%row.length].id;
          const ta=i===prev.length-1?poly.length:prev[i+1]?.t??Infinity;
          const tb=j===row.length-1?poly.length:row[j+1]?.t??Infinity;
          if(ta<tb){
            i++;
            tri(a,b,prev[i%prev.length].id);
          }else{
            j++;
            tri(a,b,row[j%row.length].id);
          }
        }
      }
      prev=row;
    }

    // Give the fracture wall roughly square cells all the way down to the
    // chocolate. Duplicate the seam for the two materials at identical XYZ.
    const center=add(cx,cy,-side*(h+.012),0,0,-side,-1,0,backDistance(cx,cy));
    const waferSteps=compact?2:which?9:8, chocolateSteps=compact?1:which?4:8, backSteps=compact?1:10;
    const lip=waferSteps+1+chocolateSteps, shell=lip+1;
    const bands=rim.map(({id,dx,dy})=>{
      const x=points[id*8],y=points[id*8+1],z=points[id*8+2];
      const band=[add(x,y,z,0,0,0,0,1)];
      seams.push([band[0],id]);
      const sx=x+dx*side*(seam-h),sy=y+dy*side*(seam-h);
      for(let j=1;j<waferSteps;j++){
        const t=j/waferSteps;
        band.push(add(x+(sx-x)*t,y+(sy-y)*t,z+(side*seam-z)*t,0,0,0,0,.98-.24*t*t));
      }
      band.push(add(sx,sy,side*seam,0,0,0,0,.70));
      band.push(add(sx,sy,side*seam,0,0,0,-1,1));
      seams.push([band[waferSteps+1],band[waferSteps]]);
      const bx=x-2*dx*side*h,by=y-2*dy*side*h;
      for(let j=1;j<=chocolateSteps;j++){
        const t=j/chocolateSteps;
        const bevel=j===chocolateSteps?(compact?.065:.016):0;
        band.push(add(sx+(bx-sx)*t+(cx-bx)*bevel,sy+(by-sy)*t+(cy-by)*bevel,
          side*(seam-(h+seam)*t),0,0,0,-1,j===chocolateSteps?.12:1));
      }
      // The chipped wall and the satin shell meet at a crease. Keep the
      // position welded, but give the polished face its own normal.
      const p=band[lip]*8;
      band.push(add(points[p],points[p+1],points[p+2],0,0,-side,-1,0));
      seams.push([band[shell],band[lip]]);
      for(let j=1;j<=backSteps;j++){
        const t=j/backSteps, r=compact?.67:.984-.20*t-.56*t*t;
        const u=cx+(bx-cx)*r,v=cy+(by-cy)*r;
        band.push(add(u,v,-side*(h+.007*t),0,0,-side,-1,0,backDistance(u,v)));
      }
      return band;
    });
    for(let i=0;i<bands.length;i++){
      const a=bands[i],b=bands[(i+1)%bands.length];
      for(let k=0;k<a.length-1;k++){
        if(k===waferSteps||k===lip)continue;
        quad(a[k],a[k+1],b[k+1],b[k]);
      }
      tri(center,b[shell+backSteps],a[shell+backSteps]);
    }

    if(compact)shapeBlank(which,points);
    const weights=displaceBreak(which,points,indices,distances,seams);
    updateNormals(points,indices,weights,side);
    // Roll just the last strip of the cut toward the shell so its bevel
    // still catches a fine line of light as the piece rotates.
    for(const band of bands)points[band[lip]*8+5]-=.72*side;
    return {points:new Float32Array(points),indices:new Uint16Array(indices)};
  }

  function displaceBreak(which,points,indices,distances,seams){
    const displace=fractureField(which), rest=new Float64Array(points);
    const weights=new Float32Array(distances.length);
    // Keep one displacement per physical vertex, even at hard shading seams.
    const vertex=new Uint32Array(weights.length);
    for(let i=0;i<weights.length;i++)vertex[i]=i*8;
    for(const [copy,original] of seams)vertex[copy]=original*8;
    for(let i=0;i<weights.length;i++){
      if(vertex[i]===i*8)weights[i]=displace(points,i*8,distances[i]);
    }

    // Where three offsets would collapse a small triangle, relax their
    // differences locally. Retain the mean translation of the whole chip.
    for(let pass=0;pass<4;pass++){
      let adjusted=0;
      for(let i=0;i<indices.length;i+=3){
        const a=vertex[indices[i]],b=vertex[indices[i+1]],c=vertex[indices[i+2]];
        const x=rest[b]-rest[a],y=rest[b+1]-rest[a+1],z=rest[b+2]-rest[a+2];
        const u=rest[c]-rest[a],v=rest[c+1]-rest[a+1],w=rest[c+2]-rest[a+2];
        const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u;
        const dx=points[b]-points[a],dy=points[b+1]-points[a+1],dz=points[b+2]-points[a+2];
        const du=points[c]-points[a],dv=points[c+1]-points[a+1],dw=points[c+2]-points[a+2];
        const area=nx*(dy*dw-dz*dv)+ny*(dz*du-dx*dw)+nz*(dx*dv-dy*du);
        if(area>.245*(nx*nx+ny*ny+nz*nz))continue;
        for(let j=0;j<3;j++){
          const ma=points[a+j]-rest[a+j],mb=points[b+j]-rest[b+j],mc=points[c+j]-rest[c+j];
          const mean=(ma+mb+mc)/3;
          points[a+j]+=.45*(mean-ma);
          points[b+j]+=.45*(mean-mb);
          points[c+j]+=.45*(mean-mc);
        }
        adjusted++;
      }
      if(!adjusted)break;
    }
    for(const [copy,original] of seams){
      weights[copy]=weights[original];
      for(let j=0;j<3;j++)points[copy*8+j]=points[original*8+j];
    }
    return weights;
  }

  function updateNormals(points,indices,weights,side){
    // Rebuild the shading from displaced triangles. Keep the material split
    // sharp and blend back to the analytic ridge normals away from the break.
    const sum=new Float32Array(weights.length*3);
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i]*8,b=indices[i+1]*8,c=indices[i+2]*8;
      const ux=points[b]-points[a],uy=points[b+1]-points[a+1],uz=points[b+2]-points[a+2];
      const vx=points[c]-points[a],vy=points[c+1]-points[a+1],vz=points[c+2]-points[a+2];
      const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
      const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz);
      for(let j=0;j<3;j++){
        const q=indices[i+j]*3;
        sum[q]+=nx*inv;sum[q+1]+=ny*inv;sum[q+2]+=nz*inv;
      }
    }
    for(let i=0;i<weights.length;i++){
      const p=i*8,q=i*3;
      if(!weights[i])continue;
      // Let the glossy shell pick up a little damage close to the break,
      // with a shorter falloff than the rough wafer and the fracture wall.
      const shell=points[p+6]===-1 && points[p+5]===-side;
      const mix=points[p+6]===1 ? weights[i] : shell ? .092*weights[i]**3 : 1;
      const gain=mix/Math.sqrt(sum[q]**2+sum[q+1]**2+sum[q+2]**2);
      for(let j=0;j<3;j++)points[p+3+j]=points[p+3+j]*(1-mix)+sum[q+j]*gain;
    }
  }

  // One sheet of independently lit, depth-tested instances. The two heroes
  // get 6x6 cells, the next eight get 3x3. Only mid-plane fragments are
  // sharp enough to need 2x2. The other 120 defocused chips use one each.
  const atlasGLSL=`
    const vec2 sheet=vec2(24.,25.);
    vec3 locate(int slot,float radius){
      vec2 xy;
      float cells;
      if(slot==8 || slot==9){
        xy=vec2(float(slot-8)*6.+3.,3.);
        cells=6.;
      }else if(slot<8){
        xy=vec2(12.,0.)+(vec2(slot%4,slot/4)+.5)*3.;
        cells=3.;
      }else if(slot>=72 && slot<146){
        int q=slot-72;
        xy=vec2(0.,6.)+(vec2(q%12,q/12)+.5)*2.;
        cells=2.;
      }else{
        int q=slot<72?slot-10:slot-84;
        xy=vec2(q%24,q/24+20)+.5;
        cells=1.;
      }
      // Fit even the closest tilt. Don't shade a whole tile for a tiny speck.
      float mobile=1.-smoothstep(1.,2.18,cssSize.x/cssSize.y);
      return vec3(xy,min(cells/1.8,radius*28./(1.-.34*mobile)));
    }
  `;
  // Transform feedback stores three axes, centre/radius/slot, material
  // and integrated motion (xy offset, xy velocity), all on the GPU.
  const stride=18*4;
  function makeWafers(gl,pass,surface,buffers,solids){
    const shade=pass(`
      in vec3 point,localN;
      in vec2 coating;
      flat in mat3 frame;
      flat in float kind; // -1 hero, 0 chocolate throughout, 1 coated wafer
      float noise2(vec2 p){
        vec2 a=floor(p),b=fract(p);
        b=b*b*(3.-2.*b);
        return mix(mix(hash21(a),hash21(a+vec2(1.,0.)),b.x),
          mix(hash21(a+vec2(0.,1.)),hash21(a+1.),b.x),b.y)-.5;
      }
      void main(){
        vec3 n=normalize(localN);
        bool chocolate=coating.x<-.5 || kind==0.;
        bool cut=abs(coating.x)<.5;
        vec2 uv=cut?vec2(atan(point.y,point.x)*.54,point.z):point.xy;
        if(chocolate)uv+=point.z*vec2(.98,-.71);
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
          // The fresh break scatters more light than the glossy outer shell.
          float cracked=kind==0. && coating.x>=0. ? (cut?1.:0.) : coating.y;
          col+=vec3(1.,.89,.81)*(.23*strip+window+.17*card
                                +.34*pow(spec,52.)+.13*pow(spec,10.))*(1.-.68*cracked);
          col+=vec3(1.,.68,.49)*cracked*(.036+.054*fleck+.037*crumb);
          col+=vec3(1.,.68,.43)*.16*bell((norm.x+.8)*8.);
          col*=1.+.044*dough+.031*fleck;
        }else{
          // Geometry supplies the relief. Keep the small pores inside the
          // material, filtered out before they fall below a pixel.
          float ridge=coating.y;
          if(kind>0. && !cut){
            // Filter the relief on the small facets as they go edge-on.
            vec2 d=fract(rot(.41)*point.xy*2.68+.5)-.5;
            vec2 line=exp2(-d*d*64.);
            float keep=1.-smoothstep(.12,.59,px*2.68);
            ridge=mix(.46,1.-(1.-line.x)*(1.-line.y),keep);
            n.xy+=rot(-.41)*(d*line*(1.-line.yx))*(15.*keep);
          }
          norm=normalize(frame*(n+vec3(crumb,fleck,dough)*(cut?.42:.18)));
          float key=dot(norm,lamp);
          float pores=.12*dough+.11*fleck+.092*crumb-.07*smoothstep(.27,.47,fleck);
          // Warm bounce inside the stamped pockets. Leave the crests
          // bright but retain enough headroom to see the baked texture.
          float bounce=sat(dot(norm,normalize(vec3(.38,.86,.36))));
          if(cut){
            col=mix(vec3(.735,.398,.17),vec3(1.,.883,.667),sat(.64+.36*key+.12*bounce+pores));
            col*=mix(.16,1.,ridge)*(1.+pores*1.45);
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
    `,true,atlasGLSL+`
      layout(location=0) in vec3 xyz;
      layout(location=1) in vec3 normal;
      layout(location=2) in vec2 material;
      layout(location=3) in vec3 axisX;
      layout(location=4) in vec3 axisY;
      layout(location=5) in vec3 axisZ;
      layout(location=6) in vec4 placement;
      layout(location=7) in float wafer;
      out vec3 point,localN;
      out vec2 coating;
      flat out mat3 frame;
      flat out float kind;
      void main(){
        point=xyz;localN=normal;coating=material;
        frame=mat3(axisX,axisY,axisZ);
        int slot=int(placement.w);
        vec3 tile=locate(slot,placement.z);
        kind=(slot==8 || slot==9)?-1.:wafer;
        if(kind>=0.){
          // Vary width, thickness, grid origin and taper independently.
          float a=hash21(vec2(float(slot),4.1)),b=hash21(vec2(2.5,float(slot)));
          vec3 scale=vec3(.85+.224*a,1.062-.23*b,.80+.42*b);
          point=xyz*scale;
          localN/=scale;
          point.x+=xyz.y*(b-.5)*.22;
          localN.y-=localN.x*(b-.5)*.22;
        }
        vec3 v=frame*point;
        if(kind>=0.)point.xy+=.26*vec2(fract(placement.w*.63),fract(placement.w*.37));
        vec2 pos=tile.xy+vec2(v.x,-v.y)*tile.z;
        gl_Position=vec4(2.*pos/sheet-1.,-v.z,1.);
        if(placement.x < -placement.z || placement.x > cssSize.x/cssSize.y+placement.z ||
           placement.y < -placement.z || placement.y > .83+placement.z)
          gl_Position=vec4(2.,2.,2.,1.);
      }
    `);
    const models=cuts.map((_,i)=>{
      const {points,indices}=waferGeometry(i);
      const vertices=gl.createBuffer(), elements=gl.createBuffer();
      // The two hero records come first. Each small mesh takes every third
      // instance, so we can render all 202 in just three indexed draws.
      const step=i<2?1:3, instances=i<2?1:Math.ceil((solids-i)/step);
      gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
      gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,null);
      const arrays=buffers.map(buffer=>{
        const vao=gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
        gl.bindBuffer(gl.ARRAY_BUFFER,vertices);
        for(let j=0;j<3;j++){
          gl.enableVertexAttribArray(j);
          gl.vertexAttribPointer(j,j===2?2:3,gl.FLOAT,false,32,j*12);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
        instanceLayout(gl,3,i,step);
        gl.bindVertexArray(null);
        return vao;
      });
      gl.bindBuffer(gl.ARRAY_BUFFER,null);
      return {arrays,vertices,elements,count:indices.length,instances};
    });
    // MSAA only on the tightly packed fragments. Bound the working set
    // and drop the multisample target when adaptive quality steps down.
    const supports4x=[gl.RGBA8,gl.DEPTH_COMPONENT16].every(format=>
      gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)?.includes(4));
    let atlas,depth,msaa,color;
    function release(){
      atlas?.destroy();
      if(depth)gl.deleteRenderbuffer(depth);
      if(msaa){
        gl.deleteRenderbuffer(color);
        gl.deleteFramebuffer(msaa);
        msaa=color=null;
      }
    }
    return {
      resize(f,height){
        const t=Math.max(0,Math.min(1,(2.18-f.aspect)/1.18));
        const scale=1.-.34*t*t*(3.-2.*t);
        const full=f.quality>.92;
        const unit=Math.max(12,Math.min(80,Math.ceil(height*scale*(full?.0735:.059))));
        const smooth=!!(full && supports4x && unit<=48);
        if(unit*25===atlas?.height && smooth===!!msaa)return;
        release();
        atlas=surface(24*unit,25*unit,{half:false});
        function attach(format,attachment){
          const buffer=gl.createRenderbuffer();
          gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);
          gl.renderbufferStorageMultisample(gl.RENDERBUFFER,smooth?4:0,format,atlas.width,atlas.height);
          gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attachment,gl.RENDERBUFFER,buffer);
          return buffer;
        }
        if(smooth)msaa=gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER,msaa||atlas.framebuffer);
        if(smooth)color=attach(gl.RGBA8,gl.COLOR_ATTACHMENT0);
        depth=attach(gl.DEPTH_COMPONENT16,gl.DEPTH_ATTACHMENT);
        if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)
          throw Error('Wafer depth buffer unavailable');
        gl.bindRenderbuffer(gl.RENDERBUFFER,null);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      },
      draw(f,index){
        shade.use(f,msaa||atlas.framebuffer,atlas.width,atlas.height);
        gl.disable(gl.BLEND);
        gl.enable(gl.DEPTH_TEST);
        gl.clearColor(0,0,0,0);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        for(const model of models){
          gl.bindVertexArray(model.arrays[index]);
          gl.drawElementsInstanced(gl.TRIANGLES,model.count,gl.UNSIGNED_SHORT,0,model.instances);
        }
        gl.bindVertexArray(null);
        gl.disable(gl.DEPTH_TEST);
        if(msaa){
          const {width:w,height:h}=atlas;
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,atlas.framebuffer);
          gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
          gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0,gl.DEPTH_ATTACHMENT]);
        }
        return atlas;
      },
      destroy(){
        release();
        for(const m of models){
          for(const vao of m.arrays)gl.deleteVertexArray(vao);
          gl.deleteBuffer(m.vertices);
          gl.deleteBuffer(m.elements);
        }
      }
    };
  }

  function instanceLayout(gl,first,start,step){
    const sizes=[3,3,3,4,1];
    let offset=start*stride;
    for(let j=0;j<sizes.length;j++){
      const loc=first+j;
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,sizes[j],gl.FLOAT,false,step*stride,offset);
      gl.vertexAttribDivisor(loc,1);
      offset+=sizes[j]*4;
    }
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
    // One point per particle updates the wake and all rotations once per
    // frame. The state moves directly between two GPU buffers. No readback.
    const motion=pass('void main(){pixel=vec4(0.);}',true,common+`
      layout(location=0) in vec4 state;
      uniform vec4 trail[${maxTrail}];
      uniform float aspectChange;
      uniform int strokes;
      out vec3 axisX,axisY,axisZ;
      out vec4 placement,travel;
      out float coating;
      float rand(float k,float i){return hash21(vec2(i,23.16*k));}
      void main(){
        int id=gl_VertexID;
        int slot=id<2?id+8:id<10?id-2:id;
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
        float wafer=step(.34,rand(6.,i));
        float roll=k*TAU, yaw=1.2*sin(phase+1.3),pitch=1.55*cos(j*TAU);
        // Every crumb is already in the air at frame zero. The seed fixes
        // its starting position, with no births or launch velocity.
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

        // Each moving stroke feeds two opposing curls alongside its path.
        // Drag dissipates velocity only. Keep the accumulated displacement.
        // Keep drift proportional to the header width across orientation
        // changes. Retain speed in scene heights per second.
        vec2 offset=vec2(state.x*aspectChange,state.y);
        vec2 p=center+offset;
        float mass = smoothstep(.007,.156,size);
        float lightness = crumb ? .99+.12*k : mix(.79,.20,sqrt(mass))*(.77+.35*z);
        if(slot==8||slot==9) lightness=.162;
        vec2 flow=vec2(0.);
        for(int b=0;b<${maxTrail};++b){
          if(b>=strokes)break;
          vec4 parcel=trail[b];
          vec2 q=(p-parcel.xy)/(.228+.032*(z-.5));
          vec2 d=parcel.zw;
          float perp = d.x*q.y-d.y*q.x;
          flow+=(d+2.*vec2(-q.y,q.x)*perp)*exp(-dot(q,q));
        }
        flow*=1.02*inversesqrt(1.+dot(flow,flow)/2.0);
        vec2 v=mix(state.zw,lightness*flow,1.-exp(-dt/(.089+.195*sqrt(mass)+.047*l)));
        if(slot<10){
           // Steer large pieces away from the outer border and the type.
           // No home point, and no steering when a chip is still.
           float mx=slot>=8?.075:.024;
           float lo=mx;
           float hi=aspect-mx;
           if(slot>=8){
              if(slot==8)lo=aspect*.69;
              else hi=aspect*.31;
           }
           v.x*=smoothstep(.0,.128,v.x<0.?p.x-lo:hi-p.x);
           v.y*=smoothstep(.0,.095,v.y<0.?p.y-.012:.660-p.y);
        }
        vec2 delta=offset+v*dt;
        if(slot>=10){
           // Wrap beyond the visible edges only after a stroke.
           vec2 nextPos=delta+center;
           vec2 span=vec2(aspect+.16,.985);
           if(nextPos.x<-.08 && p.x>=-.08)delta.x+=span.x;
           if(nextPos.x>aspect+.08 && p.x<=aspect+.08)delta.x-=span.x;
           if(nextPos.y<-.08 && p.y>=-.08)delta.y+=span.y;
           if(nextPos.y>.905 && p.y<=.905)delta.y-=span.y;
        }
        travel=vec4(delta,v);
        center+=delta;
        roll+=dot(v,vec2(.54*(j-.5),.82*(k-.5)))+.115*sin(5.*(delta.x-delta.y));
        yaw+=v.x*.65;
        pitch-=v.y*.62;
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

        axisX=basis[0];axisY=basis[1];axisZ=basis[2];
        float radiusScreen=size*scale*((slot==8 || slot==9)?${waferScale}:1.);
        placement=vec4(center,radiusScreen,float(slot));
        coating=wafer;
        gl_Position=vec4(0.,0.,0.,1.);
      }`,['axisX','axisY','axisZ','placement','coating','travel']);
    const wind=breeze(canvas,gl,motion);
    const buffers=[0,1].map(()=>{
      const buffer=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,stride*(solids+crumbs),gl.DYNAMIC_COPY);
      return buffer;
    });
    const states=buffers.map(buffer=>{
      const vao=gl.createVertexArray();
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0,4,gl.FLOAT,false,stride,14*4);
      gl.bindVertexArray(null);
      return vao;
    });
    let current=0,previousAspect=0;
    function advance(f){
      motion.use(f);
      const ratio=previousAspect ? f.aspect/previousAspect : 1;
      previousAspect=f.aspect;
      gl.uniform1f(motion.loc('aspectChange'),ratio);
      wind.update(f.dt,ratio);
      gl.bindVertexArray(states[current]);
      current=1-current;
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,buffers[current]);
      gl.enable(gl.RASTERIZER_DISCARD);
      gl.beginTransformFeedback(gl.POINTS);
      gl.drawArrays(gl.POINTS,0,solids+crumbs);
      gl.endTransformFeedback();
      gl.disable(gl.RASTERIZER_DISCARD);
      gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER,0,null);
      gl.bindVertexArray(null);
    }

    const wafers=makeWafers(gl,pass,surface,buffers,solids);
    // Composite the tiles into the same five depth layers as the dust.
    // The tiny airborne crumbs keep analytic, antialiased coverage.
    const chips=pass(common+atlasGLSL+`
      uniform sampler2D waferTiles;
      in vec2 vAt,local;
      flat in vec3 tile,face;
      flat in vec3 dust;
      void main(){
        vec2 uv=vec2(gl_FragCoord.x/res.x,1.-gl_FragCoord.y/res.y);
        float mask=(1.-.93*navigation(uv))*(1.-opening(uv))*(1.-smoothstep(.615,.824,uv.y));
        float px=length(dFdx(vAt));
        if(mask<.002)discard;
        if(tile.z>0.){
          vec2 q=(tile.xy+vec2(vAt.x,-vAt.y)*tile.z)/sheet;
          // Keep the sample footprint inside the transparent tile border.
          vec2 d=.25*min(px*tile.z,2.*sheet.x/float(textureSize(waferTiles,0).x))/sheet;
          vec4 sum=texture(waferTiles,q+d)+texture(waferTiles,q-d)
                  +texture(waferTiles,q+vec2(d.x,-d.y))
                  +texture(waferTiles,q+vec2(-d.x,d.y));
          pixel=sum*(mask*.25);
          return;
        }
        // Smallest crumbs have a clipped tip and a bite in the side.
        // Fade the notch out as the whole flake becomes subpixel.
        vec2 p=local;
        p.x*=dust.z<.5?-1.:1.;
        float notch=max(0.,.09-abs(p.y-.13*dust.z))*(1.-smoothstep(.09,.38,px));
        float cut=max(abs(p.x-.30*p.y)+notch,abs(p.y+.14*p.x));
        cut=max(cut,max(.72*p.x+p.y,-p.x-.58*p.y)+.07*dust.z);
        float d=max(length(vec2(.63*length(vAt),1.27*dot(face.xy,vAt))),cut*1.31);
        float aa=sqrt(sq(px*.69)+sq(.032));
        float a=(1.-smoothstep(.50-aa,.50+aa,d))*dust.y;
        vec3 tintDust=mix(vec3(.356,.144,.066),vec3(.954,.635,.317),dust.x);
        tintDust+=vec3(.41,.31,.222)*(.36+face.x*.3-local.y);
        pixel=vec4(clamp(tintDust,0.,1.),1.)*(mask*a*.984);
      }
    `,true,atlasGLSL+`
      layout(location=0) in vec2 corner;
      layout(location=1) in vec3 axisX;
      layout(location=2) in vec3 axisY;
      layout(location=3) in vec3 axisZ;
      layout(location=4) in vec4 placement;
      layout(location=5) in float coating;
      out vec2 vAt,local;
      flat out vec3 tile,face;
      flat out vec3 dust;
      void main(){
        int slot=int(placement.w);
        bool crumb=slot>=${solids};
        float r=placement.z*res.y;
        face=axisZ;
        dust=vec3(coating,sq(min(1.,r/1.58)),fract(placement.w*.618034));
        tile=crumb?vec3(0.):locate(slot,placement.z);
        vAt=corner*(crumb?.852+.8/max(1.58,r):.895);
        local=vec2(dot(axisX.xy,vAt),dot(axisY.xy,vAt));
        vec2 p=placement.xy+vAt*(crumb?max(1.58,r):r)/res.y;
        gl_Position=vec4(p.x*2.*cssSize.y/cssSize.x-1.,1.-2.*p.y,0.,1.);
      }
    `);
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
    // Each depth has three ranges. Keep their layouts until a resize or
    // a quality change moves a dust boundary.
    // Keep a real per-vertex stream for instancing on ANGLE / D3D.
    const corners=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,corners);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,null);
    const ranges=buffers.map(()=>[]);
    let range;
    function drawRange(start,count){
      if(start<10)start=(start+2)%10;
      const list=ranges[current];
      let binding=list[range];
      if(!binding || binding.start!==start){
        if(binding)gl.deleteVertexArray(binding.vao);
        binding=list[range]={vao:gl.createVertexArray(),start};
        gl.bindVertexArray(binding.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER,corners);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
        gl.bindBuffer(gl.ARRAY_BUFFER,buffers[current]);
        instanceLayout(gl,1,start,1);
        gl.bindBuffer(gl.ARRAY_BUFFER,null);
      }else gl.bindVertexArray(binding.vao);
      gl.drawArraysInstanced(gl.TRIANGLES,0,6,count);
      range++;
    }
    return {
      resize(f){
        wafers.resize(f,canvas.height);
        const w=canvas.width, h=canvas.height;
        if(scratch?.read.width===w && scratch.read.height===h) return;
        scratch?.destroy();
        scratch=pair(w,h,{half:false});
      },
      destroy(){
        wind.destroy();wafers.destroy();
        gl.deleteBuffer(corners);
        for(const list of ranges)for(const item of list)gl.deleteVertexArray(item.vao);
        for(const vao of states)gl.deleteVertexArray(vao);
        for(const buffer of buffers)gl.deleteBuffer(buffer);
      },
      draw(f){
        const dust=Math.round(crumbs*Math.min(1,f.aspect*.415)*f.quality);
        const width=canvas.width, height=canvas.height;
        advance(f);
        const atlas=wafers.draw(f,current);
        air.use(f);air.draw();
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        chips.use(f);
        chips.input('waferTiles',1,atlas);
        range=0;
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
          gl.bindVertexArray(null);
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
  NTMotion.register(752,"magnumFine",scene);
})();
