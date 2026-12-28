/* 01 — Afterlight / Showreel 2025
 * Treat the motion of a shutter as thirteen successive exposures.
 * A cascade of damped followers keeps a short, continuous memory of the gesture.
 */
NTMotion.register(1, "showreel-2025", ({gl, pass, mix}) => {
  const count = 13;
  const film = new Float32Array(count*4);
  const hinge = new Float32Array(count);
  const momentum = new Float32Array(count);
  const exposure = pass(`
    uniform vec4 film[13];
    uniform float hinge[13];

    vec3 paint(vec2 uv) {
      vec2 p = uv-.5;
      p.x *= mix(.76, 1.54, smoothstep(.36,2.2,aspect));
      p.y *= mix(1.18, .87, smoothstep(.55,2.4,aspect));
      float wide = smoothstep(1.6,2.4,aspect);
      float title = bell((uv.x-.5)*4.7)*bell((uv.y-.39)*4.9)*hero*wide;
      // In the shallow header the crown is lifted above the title. Leave
      // the tighter mobile fan intact as its title already sits much lower.
      p.y += hero*(.035+.08*bell(p.x*3.2)+wide*(.15*bell((p.x+.12)*3.7)-.003));
      p.x -= hero*wide*.19;
      float time = t*.25 + 3.44;
      float focus = .16 + .14*sin(.62*time) + .13*sin(1.13*time);
      float leak = .45+.45*sin(.79*time-1.6);
      float lean = sin(time*.83);
      vec2 st = rot(.45 + .17*lean) * p;
      float sweep = .62*sin(time+.42);
      float glow = bell((st.y-.22*st.x-sweep)*1.8);
      vec2 gap = (uv-pen.xy)*vec2(min(aspect,2.),1.);
      float lens = pen.z*exp2(-11.*dot(gap,gap));
      // Catch the cursor in the curved surface. A tangential catchlight
      // follows a fast movement, then contracts as the pointer settles.
      vec2 slit = rot(.84+vel.x*.11)*gap;
      float beam = bell(slit.x*(4.7-2.3*vel.z))*bell((slit.y+.5*sq(slit.x))*(13.+6.*pen.w));
      float caustic = pen.z*beam*(.54+.46*vel.z);
      vec3 color = mix(deep,mid,sat(.45+.78*st.x+.26*glow));
      color = mix(color, accent, sat(.3-.55*st.y+.33*glow));
      color = mix(color,tint,.84*bell((st.x-.52)*2.)*bell((st.y+.1)*1.8));
      color = mix(color,white,.67*bell((p.y+.23*p.x-.34)*4.4) * bell((p.x+.51)*2.6));
      color = mix(color,deep,.63*bell((p.x-.15)*2.8) * bell((p.y-.23)*4.6));
      color = mix(color,tint,lens*(.36+.28*pen.w));
      float pulse = .7*sin(1.71*time-.3);
      float filament = 0.;

      for (int i = 12; i >= 0; i--) {
        float a = float(i)/12.;
        float b = a-.5;
        vec4 echo = film[i];
        vec2 delta = uv - echo.xy;
        delta.x *= min(aspect,2.);
        float influence = echo.z * exp2(-5.*dot(delta,delta));
        float contact = echo.z * exp2(-17.*dot(delta,delta));
        float kick = hinge[i];
        float angle = -.62 + b*(1.47+.18*lean) + .16*kick + .23*cos(time*.93+a*.7)
                    + (echo.y-.5)*echo.z*.6;
        vec2 tug = vec2(-delta.y,delta.x) * (.3+.26*echo.w+.24*kick);
        vec2 q = rot(angle)*(p + contact*tug);
        q.x -= .11*sin(time*1.26-a*.94) + .35*echo.z*(echo.x-.5)+.074*kick;
        q.y -= .1*cos(time*.83+1.3*a) + .16*(echo.y-.5)*echo.z;
        float bend = .54 + .32*sin(time*.74 + b) + .22*echo.w;
        float edge = q.x - .065 + sqrt(.018+sq(q.y+.12))*bend
                   + .51*b + .048*sin(5.8*a+time) + .060*sin(4.8*q.y+time-a*2.);
        edge += influence*(.24*delta.y-.26*delta.x-.1*echo.w);
        edge += kick*.035*sin(6.*q.y+9.*a)*influence;
        // The moving plane of focus also controls how wide the coloured
        // rim is and how much light makes it through the next exposure.
        float along = q.y-.32*sin(time*1.74-a*2.5);
        float light = mix(bell(along*4.6),1.,contact);
        float flare = bell((q.y - pulse + b*.49)*8.);
        flare += bell((q.y*1.2+.45*kick+.52*b)*12.) * abs(kick)*1.3;
        float focal = mix(focus,.68-echo.y*.51,.53*influence);
        float blur = .036*sq(a-focal+.35*q.y) + .003*sq(q.y) + .036*sq(title);
        blur *= 1.-.85*contact;
        float sharp = .00035 + blur + .48*fwidth(edge);
        float mask = smoothstep(-sharp,sharp,-edge);
        float shoulder = bell((edge+.012)/(.028+blur+.026*a));
        float thickness = .0065+.011*light+.014*echo.w;
        float rim = bell(edge/sharp);
        float inner = bell((edge+thickness)/(.7*sharp+.0007));
        float magnify = bell((edge+.16)*6.);
        float faint = .22+.42*light+.43*flare;
        // Approximate energy conservation as the edge goes out of focus.
        float specular = inversesqrt(1.+197.*blur);
        float optical = mix(.14,.84,exp2(-sq(edge*18.)));
        vec3 body = mix(deep,mid,.48+.25*light+.27*sin(4.*q.y+a*3.+time));
        body = mix(body,soft,.58*magnify+.11*glow);
        color = mix(color,body,mask*(.21-.11*a));
        float shadow = bell((edge-.019)/(blur+.024+.016*light));
        vec3 shade = mix(deep*vec3(.94,.58,.62),mid, .24*light+.23*glow);
        color = mix(color,shade,(.38+.23*light)*shadow*(1.-mask));
        color = mix(color,mix(accent,tint,light*.9),shoulder*mask*(.30+.42*light));
        color = mix(color,deep,mask*inner*(1.-light)*.48*specular);
        color += (.035+.17*light+.15*flare)*shoulder*vec3(.8,.86,.68)*(.83-.64*a)*(1.-.76*title);
        float glint = (rim + inner*.38) * (1.-.44*a) * faint * specular;
        color += glint*vec3(1.,.95,.87);
        filament += (rim+inner*.35)*flare*(.1+.3*influence)*specular;
        float refracted = bell((edge+.048+blur)/(.048+blur));
        float twin = bell((edge+.042+thickness)/(.002+sharp));
        color += contact * (.34 + .32*echo.w) * twin * vec3(.96,.69,.59);
        color = mix(color, mid, (.05+.1*abs(sin(time+q.y*4.+a))) * refracted);
        color += .065*influence*(echo.w+.67*abs(kick))*optical*vec3(1.,.88,.71);

      }
      color = mix(color,white,.31*bell((st.x+.46)*4.)*glow);
      color = mix(color,tint,.34*bell((p.y+.38-.6*p.x)*4.)*leak);
      color += filament*vec3(.7,.87,1.);
      color = mix(color,tint,.35*lens);
      color += vec3(1.,.94,.85)*(.33+.14*pen.w)*caustic;
      // Soft shoulder preserves the interval between adjacent highlights.
      color = mix(color, 1.-(1.-color)*vec3(.76,1.15,1.22),.72);
      // A shallow depth of field mutes long bright edges under the type.
      color = mix(color,mix(soft,tint,.65),.82*title);
      color = mix(color,mid,hero*(1.-title)*.18*bell((uv.y-.22)*4.)*sat(1.-color.b));
      vec3 hot = max(vec3(0),color-.86);
      color = min(vec3(.86),color) + .14*(1.-exp(-hot/.14));
      return color;
    }
  `);
  for (let i=0;i<count;i++) film.set([.5,.5,0,0],4*i);
  return {
    draw(f) {
      const steps = Math.ceil(f.dt*120);
      for (let step=0;step<steps;step++) {
        const dt = f.dt/steps;
        const gain = 1 - Math.exp(-dt*15);
        // A damped travelling wave runs through the virtual shutters.
        // The driven end follows the stroke. Absorb the pulse at the back.
        hinge[0]=Math.tanh(.65*f.vx-.35*f.vy)*f.active-.54*f.press;
        for (let i=1;i<count;i++) {
          const laplace=hinge[i-1]-2*hinge[i]+(hinge[i+1] ?? hinge[i]);
          const damping=i===count-1 ? 19 : 3;
          momentum[i]+=(440*laplace-16*hinge[i]-damping*momentum[i])*dt;
        }
        for(let i=1;i<count;i++) hinge[i]+=momentum[i]*dt;
        for (let j=film.length-1;j>=4;j--) film[j]=mix(film[j],film[j-4],gain);
        film[0]=f.x; film[1]=f.y; film[2]=f.active; film[3]=f.press+f.energy*.36;
      }
      exposure.use(f);
      gl.uniform4fv(exposure.loc("film[0]"),film);
      gl.uniform1fv(exposure.loc("hinge[0]"),hinge);
      exposure.draw();
    },
  };
});
