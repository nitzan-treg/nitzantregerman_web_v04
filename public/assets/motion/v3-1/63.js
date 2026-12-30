/* 63 · Kaluza · White lines
   Short white strokes travel along the glass on the Fine lights paths. */
NTMotion.palettes.kaluzaLines = ["#59635d", "#acbda7", "#d4dfcd", "#ebccb0", "#c3d3df"];
NTMotion.register(63, "kaluzaLines", ({ pass, gl, mix }) => {
  const memory = new Float32Array(64);
  const profile = `
    uniform vec4 light; // near and far reflections, hand height, presence
    uniform float trail[${memory.length}];

    // Same curve for the glass and the particles, including its local deflection.
    float edge(float x, float phase, float beam, out float pull) {
      float y=.213-.337*(x-.5)-.092*cos(7.77*(x-.233)+.125*sin(phase));
      y+=.013*sin(5.4*x+.81*phase);
      pull=tanh(5.7*(light.z-y));
      return y+.034*beam*pull;
    }
    float afterglow(float x) {
      float u=clamp(x,0.,1.)*float(trail.length()-1);
      int i=min(int(u),trail.length()-2);
      return mix(trail[i],trail[i+1],u-float(i));
    }
  `;
  const glass = pass(profile+`
    // Keep the energy of thin strip lights as their reflections go out of focus.
    float strip(float z, float width, float blur) {
      float scale = inversesqrt(sq(width)+sq(blur));
      return width*scale*bell(z*scale);
    }
    vec3 paint(vec2 uv) {
      float x=uv.x;
      float phase=.194*t;
      float spread=clamp(aspect,1.68,3.15);
      float beam=light.w*bell((x-light.x)*spread*2.46);
      float returnLight=light.w*bell((x-light.y)*spread*2.12);
      float glint=light.w*bell((x-light.x)*spread*7.);
      float wake=afterglow(x);
      float lift=.55*beam+.45*wake;
      float sweep=.48+.31*sin(phase*.73+.64);
      float waist=.362+.019*sin(phase);
      float s=x-waist;
      float pull;
      float d=uv.y-edge(x,phase,beam,pull);
      float open=sin(4.18*s)*(.167+.016*sin(.79*phase+.44));
      // The inclined face bends the light on the opposite surface.
      float bend=.018*returnLight*pull+.015*(wake-beam);
      float rear=d+.88*open+bend;
      float farEdge=d-open*(1.14-.16*cos(x*5.+phase*.64))-.68*bend;

      // A quiet sage ground is visible through a turned champagne face.
      float warm=.5+.42*sin(4.27*s+.23*cos(phase));
      vec3 lamp=mix(tint,accent,warm);
      vec3 c=mix(mid,soft,.42+.28*cos(5.2*x-1.)+.14*uv.y);
      c=mix(c,deep,.205*bell((d+.116)*5.8));
      c=mix(c,lamp,.43*bell((d-.092)*5.1));
      float face=abs(smoothstep(-.045,.045,farEdge)-smoothstep(-.045,.045,d));
      c=mix(c,vec3(.979,.968,.907),.31*face);

      // The back lip stays broad. Its silver reflection sharpens after the near light.
      float a=rear*inversesqrt(1.+sq(dFdx(rear)*res.y));
      float haze=.021-.011*bell(s*3.5)-.006*returnLight+.9/res.y;
      c=mix(c,tint,.26*bell((a+.018)*11.));
      c=mix(c,deep,.32*strip(a+.016,.011,haze));
      c=mix(c,white,(.64+.19*returnLight)*strip(a,.017,haze));
      c+=vec3(.13,.15,.17)*strip(a-.016,.005,haze);
      c=mix(c,white,.37*strip(farEdge,.027,.036));
      c=mix(c,accent,.17*bell((farEdge-.04)*16.));

      // The silver and champagne edges meet the original bevel at both ends.
      // Let their reflections dissolve before the rims coincide.
      float upper=d+.023*lift*(1.+.22*pull);
      float lower=d-.029*lift*(1.-.16*pull);
      float reveal=smoothstep(.12,.85,lift);
      float frost=.92/res.y+.0025+.006*(1.-beam);
      float top=upper*inversesqrt(1.+sq(dFdx(upper)*res.y));
      float bottom=lower*inversesqrt(1.+sq(dFdx(lower)*res.y));
      c=mix(c,tint,.48*reveal*bell((top-.016)*32.));
      c=mix(c,deep,.27*reveal*strip(top+.005,.005,frost));
      c+=vec3(.22,.26,.29)*reveal*strip(top,.0048,frost);
      c=mix(c,accent,.42*reveal*bell((bottom+.018)*31.));
      c=mix(c,deep,.24*reveal*strip(bottom-.006,.005,frost));
      c+=vec3(.27,.24,.20)*reveal*strip(bottom,.0055,frost);

      // Keep the bright centre line unbroken.
      float z=d*inversesqrt(1.+sq(dFdx(d)*res.y));
      float focus=bell((x-sweep)*2.53);
      float blur=.84/res.y+(.003+.013*sq(1.-focus))*(1.-.86*beam);
      float width=.014+.024*bell((s-.25)*3.4);
      vec3 bronze=mix(deep,vec3(.62,.465,.345),warm);
      c=mix(c,lamp,(.47+.29*beam)*bell((z-width*.42)/(.029+width)));
      c=mix(c,bronze,(.39+.22*beam)*strip(z+.46*width,.28*width,blur));
      c+=vec3(.23,.27,.295)*strip(z+.81*width,.084*width,blur);
      c=mix(c,white,.56*strip(z-.76*width,.19*width,blur));
      c=mix(c,bronze,.37*strip(z-width*1.22,.093*width,blur));
      c+=vec3(.98,.95,.89)*(.37+.17*focus+.26*beam)*strip(z,.0042,blur);
      c+=vec3(1.,.955,.89)*(.063+.038*focus+.075*glint)*bell(z/.021);
      // A warm pool of light held inside a cooler, slower reflection.
      float aura=.43*beam+.36*wake+.21*glint;
      vec3 glow=mix(vec3(.54,.9,1.),vec3(1.,.69,.30),warm);
      vec3 bloom=glow*.071*aura*bell((z-.009)*8.6);
      bloom+=vec3(1.,.95,.86)*.057*glint*bell(z*20.);
      bloom+=mix(tint,accent,warm)*.044*wake*bell(a*9.);
      // Roll off the highlights so the thin bands survive the brightest pass.
      c+=bloom*clamp((white-c)*4.6,0.,1.);
      // Give the white strokes a little contrast along the sides of the glass.
      c=mix(c,deep,.072*lift*bell((abs(z)-.063)*20.));
      return c;
    }
  `);
  // The line pass is white with premultiplied alpha. It adds no bloom.
  const strokes = pass(`
    in vec2 local;
    in vec3 stroke; // half length, half width in pixels, opacity
    void main() {
      vec2 delta=vec2(max(abs(local.x)-stroke.x,0.),local.y);
      float coverage=sat(stroke.y+.5-length(delta));
      pixel=vec4(coverage*stroke.z);
    }
  `,true,profile+`
    out vec2 local;
    out vec3 stroke;
    float ribbon(float x) {
      float pull;
      float beam=light.w*bell((x-light.x)*clamp(aspect,1.68,3.15)*2.46);
      return edge(x,.194*t,beam,pull);
    }
    void main() {
      int slot;
      vec2 corner=quadCorner(slot);
      vec2 seed=vec2(slot%53,slot/53);
      float a=hash21(seed+7.), b=hash21(seed+24.), c=hash21(seed+63.);
      float phase=TAU*hash21(seed+93.);
      float big=step(.75,c);
      float direction=b<.14 ? -1. : 1.;
      // Travel continues while the pointer is still.
      float flight=phase+t*(1.74+1.31*a);
      float speed=.148+.192*a;
      float travel=direction*(speed*t+.031*sin(flight)+.018*cos(.61*flight));
      float x=fract(hash21(seed+36.)+travel/(aspect+.28))*(1.+.28/aspect)-.14/aspect;
      float beam=light.w*bell((x-light.x)*clamp(aspect,1.68,3.15)*2.46);
      // Let each stroke drift a short way past the pointer.
      float wake=afterglow(x-direction*speed*.36/aspect);
      float lit=smoothstep(.035,.79,.33*beam+.67*wake);
      // Orient each line along the deformed glass.
      float slope=(ribbon(x+.001)-ribbon(x-.001))/(.002*aspect);
      vec2 tangent=normalize(vec2(1.,slope));
      vec2 normal=vec2(-tangent.y,tangent.x);
      float side=b<.5 ? -1. : 1.;
      float lane=side*(.014+.039*abs(b*2.-1.)+.014*big);
      float bob=.022*sin(flight+6.*x)+.009*cos(.62*flight+14.*x);
      float height=lane+bob;
      vec2 pos=vec2(x,ribbon(x))+normal*height/vec2(aspect,1.);
      float y=pos.y;
      float title=bell((x-.5)*6.8)*bell((y-.43)*10.);
      float left=1.-smoothstep(238.,332.,x*cssSize.x);
      float right=1.-smoothstep(0.,96.,(1.-x)*cssSize.x-(cssSize.x<768. ? 66. : 440.));
      float fade=1.-.58*max(left,right)*bell((y*cssSize.y-59.)/30.);
      float pulse=sq(.5+.5*sin(phase*2.7+t*(2.35+1.62*b)+.53*sin(flight)));
      float pixels=res.y/cssSize.y;
      float scale=clamp(cssSize.y/510.,.78,1.12);
      float halfLength=max(1.65,(2.1+1.8*c+.85*a)*scale*pixels);
      float halfWidth=max(.42,(.43+.13*c)*pixels);
      float opacity=lit*fade*(1.-.92*title)*(.89+.11*pulse);
      stroke=vec3(halfLength,halfWidth,opacity);
      // Include a one-pixel margin for antialiasing at either end.
      local=corner*(vec2(halfLength,0.)+halfWidth+1.);
      float tilt=.14*direction*cos(flight+6.*x);
      vec2 offset=mat2(tangent,normal)*rot(tilt)*local/res;
      gl_Position=vec4((pos+offset)*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      if (lit==0.) gl_Position=vec4(2.,2.,0.,1.);
    }
  `);
  let near=.5, far=.5, height=.5, resting=true;
  return {
    draw(f) {
      // On entry, start both reflections at contact, even after a long pause.
      if (resting) {
        near=far=f.x;
        height=f.y;
      }
      resting=f.active<.01;
      const follow=1-Math.exp(-15*f.dt);
      near=mix(near,f.x,follow);
      far=mix(far,near,1-Math.exp(-6*f.dt));
      height=mix(height,f.y,follow);

      // Track a single opening per point. Repeated passes can hold it
      // open but never stack more layers or increase the maximum lift.
      const spread=Math.max(1.68,Math.min(3.15,f.aspect))*2.85;
      const rise=1-Math.exp(-14*f.dt), fall=1-Math.exp(-2.45*f.dt);
      let peak=0;
      for (let i=0; i<memory.length; i++) {
        const dx=(i/(memory.length-1)-f.x)*spread;
        const target=f.active*Math.pow(2,-dx*dx);
        memory[i]=mix(memory[i],target,target>memory[i] ? rise : fall);
        peak=Math.max(peak,memory[i]);
      }
      glass.use(f);
      gl.uniform4f(glass.loc("light"),near,far,height,f.active);
      gl.uniform1fv(glass.loc("trail[0]"),memory);
      glass.draw();

      if (Math.max(peak,f.active)<.035) return;
      strokes.use(f);
      gl.uniform4f(strokes.loc("light"),near,far,height,f.active);
      gl.uniform1fv(strokes.loc("trail[0]"),memory);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      strokes.quads(Math.round(Math.min(3.6,f.aspect)*110));
      gl.disable(gl.BLEND);
    }
  };
});
