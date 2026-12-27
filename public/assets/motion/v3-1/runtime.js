/* Nitzan Tregerman · V3 project motion. The page supplies a responsive still behind the canvas. */
(function (global) {
  "use strict";
  if (global.NTMotion) return;

  // First three are the base ramp, fourth and fifth are the highlight ramp.
  // TLV uses the companion palette from the previous studies.
  const palettes = {
    "showreel-2025": ["#C2410C", "#EA580C", "#FDBA74", "#FE9239", "#FED7AA"],
    "ntlib": ["#1E40AF", "#059669", "#A7F3D0", "#38BDF8", "#BAE6FD"],
    "peres-academy": ["#C2410C", "#F97316", "#FDBA74", "#60A5FA", "#BFDBFE"],
    "pelephone-5g": ["#0C4A6E", "#0EA5E9", "#BAE6FD", "#A78BFA", "#DDD6FE"],
    "cellcom-fiber": ["#4C1D95", "#9333EA", "#DDD6FE", "#A78BFA", "#DDD6FE"],
    "tlv-hug": ["#9A3412", "#F97316", "#FDBA74", "#F472B6", "#FBCFE8"],
    "partner-fiber": ["#2DD4BF", "#5EEAD4", "#CCFBF1", "#FDE047", "#FEF3C7"],
    "whakatane": ["#0EA5E9", "#38BDF8", "#BAE6FD", "#FB923C", "#FED7AA"],
    "meshek-tzuriel": ["#86A947", "#B8CC87", "#E4EBC6", "#EAB308", "#FEF3C7"],
    "paz-charge": ["#854D0E", "#FDE047", "#FEFCE8", "#FFEB3B", "#FEF08A"],
  };
  // WebKit can discard the presented frame when a paused drawing buffer
  // is cleared, and can stop presenting after an in-place buffer resize.
  const webkit = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg\//.test(navigator.userAgent);
  const studies = new Map();
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const mix = (a, b, k) => a + (b - a) * k;
  const rgb = hex => hex.slice(1).match(/../g).map(v => parseInt(v, 16) / 255);
  const vertex = `#version 300 es
    out vec2 vTex;
    void main() {
      vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      vTex = corner;
      gl_Position = vec4(corner * 2. - 1., 0., 1.);
    }`;
  const common = `#version 300 es
    precision highp float;
    precision highp sampler2D;
    // STAGE_IO
    uniform vec2 res, cssSize;
    uniform vec4 pen;   // normalized xy (top left origin), presence, pressure
    uniform vec3 vel;   // filtered pointer velocity in heights/sec, energy
    uniform float t, dt, hero;
    #define aspect (res.x/res.y)
    const float PI = 3.14159265359, TAU = 6.28318530718;
    const vec3 white = vec3(1.);
    float sat(float a) { return clamp(a, 0., 1.); }
    float sq(float x) { return x*x; }
    float bell(float x) { return exp2(-x*x); }
    mat2 rot(float a) { float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
    float hash21(vec2 p) {
      vec3 p3 = fract(p.xyx*vec3(.1031,.1030,.0973));
      p3 += dot(p3, p3.yzx+33.33);
      return fract((p3.x+p3.y)*p3.z);
    }
  `;
  // Batch all quads as triangles. One contiguous vertex stream avoids
  // per-instance overhead on software WebGL implementations.
  const quads = `
    vec2 quadCorner(out int slot) {
      slot=gl_VertexID/6;
      int vertex=gl_VertexID%6;
      int corner=vertex==5?3:(vertex>=3?5-vertex:vertex);
      return vec2(corner&1,corner>>1)*2.-1.;
    }
  `;
  // The crop/fade belongs to the site. Each piece can recompose using hero.
  const finish = `
    void main() {
      vec2 uv = vec2(vTex.x, 1. - vTex.y);
      vec3 c = clamp(paint(uv), 0., 1.);
      float ink = 1.;
      if (hero > .5) {
        float opening = bell((uv.x-.5)*3.4) * bell((uv.y-.4)*3.2);
        // Let the white of the page rise behind the title. Preserve a
        // longer shoulder at the sides, then leave a genuinely white tail.
        float flank = smoothstep(.12,.51,abs(uv.x-.5));
        float paper = 1.-smoothstep(.186+.044*flank,.696+.116*flank,uv.y);
        ink = .92*(1.-.51*opening)*paper;
        // The portfolio nav is white with mix-blend-mode:difference. Keep
        // the inverse legible, using a soft knee only where the nav sits.
        vec3 inv = (white-c)*ink;
        float density = dot(inv*inv,vec3(.2126,.7152,.0722)) / sq(.275);
        float shoulder = inversesqrt(sqrt(sqrt(1. + sq(sq(density)))));
        // Landscape navigation moves to y = 10–35, desktop uses 40–80.
        // Keep contrast all the way up without changing the bottom fade.
        float nav = 1.-smoothstep(81.,182.,uv.y*cssSize.y);
        ink *= mix(1.,shoulder,nav);
      }
      float dither = (hash21(gl_FragCoord.xy)-.5) * .012;
      pixel = vec4(mix(white, c+dither, ink), 1.);
    }
  `;

  function makeGL(canvas, colors) {
    const gl = canvas.getContext("webgl2", {
      alpha: false, antialias: false, depth: false, stencil: false,
      powerPreference: "low-power", preserveDrawingBuffer: webkit,
      failIfMajorPerformanceCaveat: true
    });
    if (!gl) return null;
    const names = ["deep", "mid", "soft", "accent", "tint"];
    const constants = colors.map((color, i) =>
      "const vec3 " + names[i] + " = vec3(" + rgb(color).map(x => x.toFixed(7)).join(",") + ");"
    ).join("\n");
    const programs = [];
    const buffers = new Set();
    const floating = !!(gl.getExtension("EXT_color_buffer_float") ||
                        gl.getExtension("EXT_color_buffer_half_float"));

    // Persistent simulation storage. A pair swaps read and write targets
    // without copying texels or sampling a texture attached for drawing.
    function surface(width, height, { linear = true, half = true } = {}) {
      const texture = gl.createTexture();
      const framebuffer = gl.createFramebuffer();
      const format = half && floating ? gl.RGBA16F : gl.RGBA8;
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texStorage2D(gl.TEXTURE_2D,1,format,width,height);
      const filter = linear ? gl.LINEAR : gl.NEAREST;
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
      const valid = gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,null);
      const target = {
        width, height, texture, framebuffer,
        destroy() {
          if (!buffers.delete(target)) return;
          gl.deleteFramebuffer(framebuffer);
          gl.deleteTexture(texture);
        }
      };
      buffers.add(target);
      if (!valid) {
        target.destroy();
        throw new Error("Unsupported simulation buffer");
      }
      return target;
    }
    function pair(width,height,options) {
      return {
        read:surface(width,height,options), write:surface(width,height,options),
        swap() { const old=this.read; this.read=this.write; this.write=old; },
        destroy() { this.read.destroy(); this.write.destroy(); },
      };
    }
    const compile = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(s);
        gl.deleteShader(s);
        throw new Error(log);
      }
      return s;
    };
    // A raw pass writes offscreen data. A screen pass returns RGB from paint(uv).
    // Optional transform feedback records vertex output as the next frame's
    // particle buffer. It needs no floating render target or CPU readback.
    function pass(source, raw = false, customVertex = null, varyings = null) {
      const program = gl.createProgram();
      programs.push(program);
      const header = common + "\n" + constants + "\n";
      const fragment = header.replace("// STAGE_IO",customVertex ? "out vec4 pixel;" : "in vec2 vTex; out vec4 pixel;")
        + source + (raw ? "" : finish);
      const vs = customVertex ? header + quads + customVertex : vertex;
      for (const [type, src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader = compile(type, src);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
      }
      if (varyings) gl.transformFeedbackVaryings(program,varyings,gl.INTERLEAVED_ATTRIBS);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program));
      }
      const locations = new Map();
      const loc = key => {
        if (!locations.has(key)) locations.set(key,gl.getUniformLocation(program,key));
        return locations.get(key);
      };
      return {
        loc,
        use(f, framebuffer = null, w = canvas.width, h = canvas.height) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
          gl.viewport(0,0,w,h);
          gl.useProgram(program);
          gl.uniform2f(loc("res"), w,h);
          gl.uniform2f(loc("cssSize"),f.w,f.h);
          gl.uniform1f(loc("t"),f.t);
          gl.uniform1f(loc("dt"),f.dt);
          gl.uniform1f(loc("hero"),f.hero ? 1 : 0);
          gl.uniform4f(loc("pen"),f.x,f.y,f.active,f.press);
          gl.uniform3f(loc("vel"),f.vx,f.vy,f.energy);
        },
        into(f,target) { this.use(f,target.framebuffer,target.width,target.height); },
        input(key,unit,target) {
          gl.activeTexture(gl.TEXTURE0+unit);
          gl.bindTexture(gl.TEXTURE_2D,target.texture);
          gl.uniform1i(loc(key),unit);
        },
        draw() { gl.drawArrays(gl.TRIANGLES,0,3); },
        quads(count) { gl.drawArrays(gl.TRIANGLES,0,count*6); },
      };
    }
    function release() {
      buffers.forEach(buffer => buffer.destroy());
      programs.forEach(program => gl.deleteProgram(program));
    }
    return { gl, pass, surface, pair, floating, release };
  }

  function register(id, project, create) {
    if (!palettes[project]) throw new Error("Unknown palette " + project);
    studies.set(Number(id), { project, create });
  }

  function mount(host, id, options = {}) {
    const study = studies.get(Number(id));
    if (!study) throw new Error("Load study " + id + " before mounting.");
    const colors = palettes[study.project];
    let canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "display:block;width:100%;height:100%;pointer-events:none";
    host.appendChild(canvas);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const abort = new AbortController();
    const listen = (target, event, fn, capture = false) =>
      target.addEventListener(event, fn, { passive: true, signal: abort.signal, capture });
    let api, scene, error = null, disposed = false, inView = true;
    let pause = options.paused ?? reduced.matches;
    // Flipbook's multisampling and Tousle's strand count are expensive
    // with a retained WebKit drawing buffer. Use the original renderers'
    // reduced detail settings before allocating those extra surfaces.
    const compact = options.fps === 30;
    const heavy = id === 11 || id === 9;
    const conservative = (webkit || compact) && heavy;
    const interval = 1000 / (conservative ? 30 : options.fps || 60);
    let last = 0, due = 0, raf = 0, dirty = true;
    let budget = options.maxPixels || 1800000;
    if (conservative) budget = Math.min(budget, compact ? 260000 : 560000);
    let sampleLength = 0, frames = 0, slow = 0, poorWindows = 0;
    // Downsample only after a window of persistently slow frames. Ignore
    // isolated stalls and 30 Hz displays. The canvas still fills its CSS box.
    function sample(ms) {
      if (options.adaptive === false || ms<=0) return;
      // Cap individual samples so one tab or driver stall can't skew a
      // whole second. Repeated very long frames must still count.
      sampleLength += Math.min(ms,135);
      frames++;
      if (ms > Math.max(36, interval * 1.45)) slow++;
      // Four consecutive render stalls at startup can otherwise leave
      // someone on a software renderer waiting seconds for input.
      const stalled = frames>=4 && slow===frames && sampleLength/frames>95;
      if (!stalled && sampleLength < 1000) return;
      const pixels = canvas.width*canvas.height;
      // When even the lowest detail level stutters for two windows,
      // release the device and retain the same artwork as a still.
      poorWindows = f.quality<=.28 && sampleLength/frames>75 ? poorWindows+1 : 0;
      if (poorWindows>=2) return fail(new Error("Insufficient frame rate"));
      if (slow > frames*.37 && (pixels > 140000 || f.quality>.28)) {
        const ratio = stalled ? .155 : clamp(27*frames/sampleLength,.28,.8);
        f.quality = Math.max(.28,f.quality*Math.sqrt(ratio));
        budget = Math.min(budget,Math.max(138000,pixels*ratio));
        dirty = true;
      }
      sampleLength = frames = slow = 0;
    }
    const f = {
      t: 0, dt: 0, w: 0, h: 0, aspect: 1, quality: conservative ? .82 : 1, hero: !!options.hero,
      x: .5, y: .5, vx: 0, vy: 0, active: 0, press: 0, energy: 0,
    };
    const target = { x: .5, y: .5, inside: false, pressed: false, impulse: 0 };
    function pointer(e) {
      if (!e.isPrimary || pause || !inView) return;
      const r = host.getBoundingClientRect();
      const x = (e.clientX-r.left)/r.width, y = (e.clientY-r.top)/r.height;
      const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (inside) {
        // A new fingertip starts at its contact point even when a
        // previous touch is still fading. Smooth only continuous strokes.
        const freshTouch = e.type === "pointerdown" && e.pointerType === "touch";
        if (freshTouch || (f.active < .01 && !target.inside)) {
          f.x = x; f.y = y; f.vx = f.vy = 0;
          if (freshTouch) f.energy = 0;
        }
        // A touch or quick click may start and finish before the very
        // next frame. Preserve a small impulse in simulation time.
        if (e.type === "pointerdown" && (e.buttons & 1)) target.impulse = .095;
        target.x = x;
        target.y = y;
      }
      target.inside = inside && !(e.type === "pointerup" && e.pointerType !== "mouse");
      const down = inside && !!(e.buttons & 1);
      // Brush studies need the complete path, including a down/up pair
      // between animation frames. Ordinary fields use the eased input.
      if (down || target.pressed) {
        const pressure = e.pointerType === "pen" && down ? clamp(e.pressure) : null;
        scene?.trace?.(target.x, target.y, down, f, pressure);
      }
      target.pressed = down;
    }
    function leave() {
      if (target.pressed) scene?.trace?.(target.x, target.y, false, f);
      target.inside = target.pressed = false;
      target.impulse = 0;
    }
    function advance(dt) {
      const follow = 1 - Math.exp(-dt*16);
      const ease = 1 - Math.exp(-dt*9);
      const dx = (target.x-f.x)*follow, dy = (target.y-f.y)*follow;
      f.x += dx; f.y += dy;
      f.vx = mix(f.vx, clamp(dx*f.aspect/dt,-3,3),ease);
      f.vy = mix(f.vy, clamp(dy/dt,-3,3),ease);
      const pulse = clamp(target.impulse/dt);
      target.impulse = Math.max(0,target.impulse-dt);
      const presence = target.inside ? 1 : pulse;
      f.active = mix(f.active,presence,1-Math.exp(-dt*(presence ? 8 : 3)));
      f.press = mix(f.press,target.pressed ? 1 : pulse,ease);
      const energy = clamp(Math.hypot(f.vx,f.vy)*.8);
      f.energy = mix(f.energy, energy, 1-Math.exp(-dt*(energy>f.energy ? 12 : 3)));
      f.t += dt;
    }
    function fail(e) {
      error = e;
      canvas.style.visibility = "hidden";
      if (options.onError) options.onError(e);
      else console.error(e);
      schedule();
    }
    function draw(dt) {
      if (disposed || error || !scene) return;
      try {
        if (dirty) {
          const w = Math.max(1,host.clientWidth), h = Math.max(1,host.clientHeight);
          const scale = Math.min(devicePixelRatio || 1, 2, 4096/Math.max(w,h), Math.sqrt(budget/(w*h)));
          const cw = Math.max(1,Math.round(w*scale)), ch = Math.max(1,Math.round(h*scale));
          if (cw !== canvas.width || ch !== canvas.height) {
            if (webkit && f.w) {
              const next = canvas.cloneNode(false);
              next.width = cw; next.height = ch;
              scene.destroy?.();
              api.release();
              canvas.replaceWith(next);
              api.gl.getExtension("WEBGL_lose_context")?.loseContext();
              canvas = next;
              observeContext();
              init();
              return;
            }
            canvas.width = cw; canvas.height = ch;
          }
          f.w = w; f.h = h; f.aspect = w/h;
          dirty = false;
          scene.resize?.(f);
        }
        f.dt = dt;
        if (dt > 0) advance(dt);
        scene.draw(f);
      } catch (e) { fail(e); }
    }
    function tick(now) {
      raf = 0;
      if (now + 1 < due) return schedule();
      due = due && now - due < interval ? due + interval : now + interval;
      if (last) sample(now-last);
      const dt = last ? clamp((now-last)/1000, .001, .067) : 0;
      last = now;
      draw(dt);
      schedule();
    }
    function schedule() {
      const play = !pause && !disposed && !document.hidden && inView && !error && !!scene;
      if (play && !raf) raf = requestAnimationFrame(tick);
      if (!play) {
        if (raf) cancelAnimationFrame(raf);
        raf = last = due = sampleLength = frames = slow = poorWindows = 0;
      }
    }
    function init() {
      error = null;
      try {
        api = makeGL(canvas,colors);
        if (!api) throw new Error("WebGL 2 unavailable. Showing the palette fallback.");
        scene = study.create({...api, canvas, colors, clamp, mix});
        canvas.style.visibility = "";
        dirty = true;
        draw(0);
        schedule();
      } catch (e) { fail(e); }
    }
    function setPaused(value) {
      pause = !!value;
      if (pause) leave();
      schedule();
      options.onPause?.(pause);
    }
    listen(reduced,"change",() => setPaused(reduced.matches));
    listen(document,"visibilitychange",() => { leave(); schedule(); });
    listen(window,"blur",leave);
    listen(window,"scroll",leave,true);
    for (const event of ["pointermove","pointerdown","pointerup"]) listen(window,event,pointer);
    listen(window,"pointercancel",leave);
    listen(window,"pointerout",e => { if (e.pointerType !== "touch" && !e.relatedTarget) leave(); });
    function observeContext() {
      canvas.addEventListener("webglcontextlost",e => {
        if (e.target !== canvas) return;
        e.preventDefault();
        scene = api = null;
        canvas.style.visibility = "hidden";
        schedule();
      },{signal:abort.signal});
      listen(canvas,"webglcontextrestored",e => { if (e.target === canvas) init(); });
    }
    observeContext();
    const resize = new ResizeObserver(() => {
      // The initial observer delivery normally repeats the size from init().
      if (f.w === host.clientWidth && f.h === host.clientHeight) return;
      dirty = true;
      if (!raf && inView && !document.hidden) draw(0);
    });
    resize.observe(host);
    const visibility = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) leave();
      schedule();
    });
    visibility.observe(host);
    init();
    return {
      get paused() { return pause; },
      get error() { return error; },
      setPaused,
      setHero(value) { f.hero = !!value; dirty = true; draw(0); },
      destroy() {
        if (disposed) return;
        disposed = true;
        schedule();
        abort.abort();
        resize.disconnect();
        visibility.disconnect();
        scene?.destroy?.();
        api?.release();
        api?.gl.getExtension("WEBGL_lose_context")?.loseContext();
        canvas.remove();
      }
    };
  }
  global.NTMotion = {register,mount,palettes,has:id => studies.has(Number(id))};
})(window);
