/* 41 · Moonshot · First light
   A grazing ray lights the edge of the atmosphere. Drag along the limb
   to shift the sun. A press sends a pair of glints into orbit. */
NTMotion.palettes.moonshot = ["#1a247a", "#39a6ff", "#a4e4ff", "#9864ef", "#ff995c"];
NTMotion.register(41, "moonshot", ({ pass, gl, mix }) => {
  const light = pass(`
    uniform vec2 sun;  // horizontal phase, vertical pull
    uniform vec2 pulse;

    // Fractional lane position within a family of concentric orbits.
    // Each trail has its own exposure, speed, width and point of focus.
    float arcs(float d, float x, float spread, float phase, float flash) {
      float lane = d/spread;
      float id = floor(lane+.5);
      vec2 random = vec2(hash21(vec2(phase,id)),hash21(vec2(id+53.,phase)));
      float footprint = fwidth(lane);
      float w = max(.2,footprint*1.1);
      float z = (lane-id+.39*(random.x-.5))/w;
      float along = fract((x-.5)*.91-t*(.023+.058*random.x)+random.y)-.5;
      float head = bell(256.*along);
      float tail = bell(9.1*along)*(1.-smoothstep(.0,.023,along));
      float focus = bell((x-.23-.5*random.y)*2.8);
      float envelope = bell(id*.115)*(.36+.64*random.x)*focus;
      envelope *= (1.-smoothstep(.34,.79,footprint))*min(1.,.24/w);
      return envelope*(bell(z*2.2)*(.32+head+1.75*tail+1.7*flash)
                  + 2.*head*bell(z*1.12));
    }

    vec3 paint(vec2 uv) {
      float x = uv.x;
      float wide = smoothstep(1.,2.65,aspect);
      float time = t*.184;
      float dx = x-pen.x;
      float brush = pen.z*bell(dx*mix(4.,6.,wide));
      float lift = (.04+pen.w*.1)*brush;
      float offset = x-.59+.072*sin(.67*time);
      float h = .172+.029*sin(time)+.057*(1.-wide)+.09*(1.-hero);
      h += (1.12+.28*wide+.108*cos(.83*time))*sq(offset);
      h += sun.y*(.4+brush) + .029*brush*vel.y;
      float d = uv.y-h;
      float age = pulse.y;
      float front = abs(x-pulse.x)-age*.52;
      float flash = bell(front*16.)*exp(-age*1.36)*smoothstep(0.,.06,age);
      d += .016*flash;
      float orbit = x-sun.x;
      float dusk = bell(orbit*4.9);
      float hot = bell(orbit*13.);
      float sharp = .5+.5*cos(11.*x-.89*time);
      float focus = clamp(.37+.4*sharp+.79*hot+brush,0.,1.);

      // Blue on the night side, lavender in the shadow of the limb.
      vec3 c = mix(deep,mid,.09+.69*bell((x-.083+.1*sin(time))*4.4));
      c = mix(c,accent,.84*bell((x-.76-.08*cos(time))*3.8));
      c = mix(c,mid,.48*bell((d+.109)*7.8));
      c = mix(c,soft,.81*bell((d+.022)*19.));
      vec3 planet = mix(mid,accent,.64+.34*sin(x*8.+.8*time));
      planet = mix(planet,deep,.59*bell((d-.099)*8.6));
      c = mix(c,planet,smoothstep(-.008,.024,d));
      c = mix(c,soft,.54*bell((d-.29)*5.31));
      c += vec3(.43,.11,.08)*dusk*bell(d*5.);
      c = mix(c,tint,(.68*dusk+.29*hot)*bell(d*9.3));
      c = mix(c,white,(.11+.56*hot)*bell(d*26.2));

      // The light separates into warm and cool fringes at grazing incidence.
      float aa = fwidth(d);
      float edge = .0015+.009*(1.-focus)+.52*aa;
      c = mix(c,mix(soft,tint,dusk),.79*bell((d+.012)*65.));
      c = mix(c,mix(soft,tint,dusk),.56*bell((d-.019)*42.));
      float rim = bell(d/edge);
      float core = bell(d/(.0012+aa));
      float flare = bell(orbit*31.)*bell(d*38.);
      float streak = bell(d*116.)*bell(orbit*5.4);
      c = mix(c,white,1.-exp(-1.9*rim-.85*core-4.*flare-streak-.5*flash*bell(16.*d)));

      // Two sheaves share a tangent and fan apart in response to a drag.
      float spread = .011+.005*sharp+.022*lift+.006*flash;
      float a = arcs(d+.069-.22*offset+.45*lift,x,spread,4.,flash);
      float b = arcs(d-.021+.67*offset+.8*lift,x,spread*.83,9.,flash);
      float detail = .86*a+.85*b;
      c = mix(c,white,1.-exp(-detail*(.98+.57*brush)));
      return c;
    }
  `);
  let x = .79, y = 0, velocity = 0, lastTap = -10, at = 0, held = false;
  return {
    trace(u, v, down, f) {
      if (down && !held) {
        lastTap = f.t;
        at = u;
      }
      held = down;
    },
    draw(f) {
      const rest = .75 + .056 * Math.cos(.217*f.t + .75);
      const target = mix(rest, f.x, f.active * (.81 + .19*f.press));
      velocity += (target-x)*f.dt*54;
      velocity *= Math.exp(-f.dt*9);
      x += velocity*f.dt;
      y = mix(y, (f.y-.29)*(.1+.11*f.press)*f.active, 1-Math.exp(-8*f.dt));
      light.use(f);
      gl.uniform2f(light.loc("sun"), x, y);
      gl.uniform2f(light.loc("pulse"), at, f.t-lastTap);
      light.draw();
    },
  };
});
