/* 107 · Tapuzina · Morph
   Echo with one shape. A bottle lies across the page, the title on it like the name on its label, and its
   outline is repeated outward in fine ridges of light. The change runs along it from the bottom to the cap:
   the waist fills, the shoulder comes up, the cap spreads into a lid, and it is a can. Later it runs back.
   A hand pushes the change ahead of it and never has to go all the way: past the middle the can is done, and
   a hand that stops anywhere lets it finish by itself. It is also wind for the ridges. */
NTMotion.palettes.tapuzinaSoft = ["#ef9a4a", "#fbbb6c", "#ffd9a0", "#c3dc92", "#fff4da"];
NTMotion.register(107, "tapuzinaSoft", ({ gl, pass, surface, floating, canvas, clamp, mix }) => {
  if (!floating) throw new Error("This header needs half float surfaces. The still stays.");
  // Pictures arrive after the scene is made. Until then the still behind the canvas stays in view.
  const gone = { now: false };
  function picture(src, wrap = gl.CLAMP_TO_EDGE, tiles = false) {   // tiles: a sheet of many small pictures, gray or "color"
    const art = { texture: gl.createTexture(), ready: false, width: 1, height: 1 };
    const im = new Image();
    im.decoding = "async";
    im.onload = () => {
      if (gone.now || gl.isContextLost()) return;
      gl.bindTexture(gl.TEXTURE_2D, art.texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      if (tiles === true) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, im);
      else { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im); if (!tiles) gl.generateMipmap(gl.TEXTURE_2D); }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, tiles ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
      if (sharp && !tiles) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      gl.bindTexture(gl.TEXTURE_2D, null);
      art.width = im.naturalWidth; art.height = im.naturalHeight; art.ready = true;
    };
    im.src = src;
    return art;
  }
  // Numbers the shaders read back one by one, written fresh every frame.
  function table(width, height) {
    const texture = gl.createTexture(), data = new Float32Array(width * height * 4);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, null);
    return { texture, data, send() {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.FLOAT, data);
      gl.bindTexture(gl.TEXTURE_2D, null);
    } };
  }
  // True once everything needed is there. Before that the canvas is kept out of the way.
  function waiting(...arts) {
    const wait = arts.some(art => !art.ready);
    if (wait) canvas.style.visibility = "hidden";
    else if (canvas.style.visibility === "hidden") canvas.style.visibility = "";
    canvas.dataset.wait = wait ? "1" : "";
    return wait;
  }
  const random = seed => { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let r = Math.imul(s ^ s >>> 15, 1 | s); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; }; };
  // The real outlines: how wide the bottle and the can are at 161 even heights, in tenths of a film pixel.
  const BODY = {
    bottle: { high: 10026, wide: [1120,1332,1427,1499,1548,1594,1622,1647,1672,1689,1702,1715,1728,1736,1743,1750,1754,1754,1754,1745,1734,1713,1684,1679,1698,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1712,1713,1715,1711,1703,1680,1654,1605,1550,1506,1500,1523,1571,1614,1648,1678,1694,1708,1716,1718,1717,1709,1699,1714,1735,1750,1750,1749,1741,1733,1725,1716,1707,1698,1688,1675,1662,1644,1626,1605,1583,1560,1535,1508,1478,1447,1413,1377,1335,1292,1239,1181,1115,1047,987,951,936,932,943,1077,1094,1013,1025,1027,1018,1040,1040,1040,1040,1040,1040,1038,1018,900] },
    can: { high: 7990, wide: [1260,1356,1377,1437,1516,1565,1596,1607,1616,1619,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1620,1619,1618,1616,1613,1608,1603,1596,1587,1578,1565,1550,1535,1521,1509,1503,1503,1515,1542,1544,1504] },
  };
  const smoothstep = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  // Points along the side, from the bottom (0) to the cap (1): many where something happens. Lengths are in
  // whole bottles. The can is drawn as long as the bottle.
  const at = [0, 1, 2, 3, 4]; for (let i = 6; i < 90; i += 2) at.push(i); for (let i = 90; i < 112; i++) at.push(i); for (let i = 112; i < 130; i += 2) at.push(i); for (let i = 130; i <= 160; i++) at.push(i);
  // The bottle's neck is drawn a little thinner than it is and its cap a little wider, or this large and this
  // soft nobody would see them. The can has a short plain shoulder at both ends: its real neck and rim make a
  // small dip there, and that looks like a rest of the bottle.
  const bottle = BODY.bottle.wide.map((v, i) => i > 145 ? v + 85 : v - 75 * smoothstep(134, 142, i)).map((v, i, r) => i && i < 160 ? (r[i - 1] + v * 2 + r[i + 1]) / 4 : v);
  const can = bottle.map((_, i) => 1620 - 330 * smoothstep(11, -2, i) - 260 * smoothstep(150, 162, i));
  const END = 9, P = at.length + END * 2, rim = table(P, 1), COLS = 30, ROWS = 10, air = table(COLS, ROWS), WIDE = .24;
  function trace(front, push) {
    const line = [];
    for (let k = 0; k < P; k++) {
      const n = clamp(k - END, 0, at.length - 1), i = at[n], z = i / 160, m = 1 - smoothstep(front - WIDE, front + WIDE, z);
      const lid = k < END ? k / END : k >= END + at.length ? 1 - (k - END - at.length + 1) / END : 1;
      // The change swells the shape a little where it passes, like a breath going through.
      line.push([z, (mix(bottle[i] / 10026, can[i] / 8400, m) + push * Math.exp(-(((z - front - .05) / .15) ** 2)) * smoothstep(0, .12, z) * smoothstep(1, .90, z)) * lid]);
    }
    // Round the corners at both ends.
    for (let n = 0; n < 5; n++) for (const [from, to] of [[2, END + 6], [P - END - 5, P - 2]]) {
      const was = line.map(p => p.slice()); for (let k = from; k < to; k++) for (let o = 0; o < 2; o++) line[k][o] = (was[k - 1][o] + was[k][o] * 2 + was[k + 1][o]) / 4;
    }
    line.forEach((p, k) => rim.data.set(p, k * 4));
  }
  // How far every place is from the outline as it is now: exact, and with the corners rounded more and more
  // the further out one goes. Measured again only while it changes.
  const W = 480, H = 144, map = surface(W, H);
  const measure = pass(`
    uniform sampler2D rim;
    float seg(vec2 q, vec2 a, vec2 b) { vec2 d = b-a; return length(q-a-d*clamp(dot(q-a,d)/max(dot(d,d),1e-9),0.,1.)); }
    void main() {
      float v = vTex.x*1.7-.35, l = max(-v,0.), r = max(v-1.,0.);
      vec2 q = vec2(v-2.2*l*l+2.2*r*r,.62*vTex.y), mirror = vec2(q.x,-q.y); float near = 9., sum = 0., width = 0.;
      vec2 a = texelFetch(rim,ivec2(0),0).xy;
      for (int i=1;i<${P};i++) {
        vec2 b = texelFetch(rim,ivec2(i,0),0).xy; near = min(near,seg(q,a,b));
        if (q.x>=a.x && q.x<b.x) width = mix(a.y,b.y,(q.x-a.x)/(b.x-a.x));
        a = b;
      }
      float k = .012+.30*near; a = texelFetch(rim,ivec2(0),0).xy;
      for (int i=1;i<${P};i++) {
        vec2 b = texelFetch(rim,ivec2(i,0),0).xy;
        sum += (exp((near-distance(q,.5*(a+b)))/k)+exp((near-distance(mirror,.5*(a+b)))/k))*distance(a,b); a = b;
      }
      pixel = vec4(near*(1.-2.*step(q.y,width)),near-k*log(max(sum,1e-6)/sqrt(4.*k*k+TAU*k*near)),0.,1.);
    }
  `, true);

  const field = pass(`
    uniform sampler2D map, air;
    uniform vec4 body;                 // middle, tilt, length
    uniform vec4 now;                  // how far the ridges have walked, light, the two seams of the can
    // Where the words of the page are: 1 behind them, 0 away from them.
    float titleZone(vec2 uv) {
      float phone = 1.-step(768.,cssSize.x), size = mix(clamp(.05*cssSize.x,28.,72.),clamp(.076*cssSize.x,25.6,40.),phone);
      vec2 d = max(abs((uv-vec2(.5,.43))*cssSize)-size*vec2(1.86,.42),0.)/size;
      return hero*(1.-smoothstep(.10,1.10,length(d)));
    }
    float menuZone(vec2 uv) {
      float px = uv.x*cssSize.x, phone = 1.-step(768.,cssSize.x);
      float band = 1.-smoothstep(mix(14.,20.,phone),mix(44.,46.,phone),abs(uv.y*cssSize.y-mix(59.,66.,phone)));
      return hero*band*(1.-smoothstep(0.,mix(110.,40.,phone),min(px-mix(262.,232.,phone),cssSize.x-px-mix(456.,84.,phone))));
    }
    vec4 cubic(float x) { float a=x*x, b=a*x; return vec4(1.-3.*x+3.*a-b,4.-6.*a+3.*b,1.+3.*x+3.*a-3.*b,b)/6.; }
    vec4 smooth4(sampler2D s, vec2 uv, vec2 n) {           // soft reading, so no ridge shows a corner
      vec2 p = uv*n-.5, i = floor(p), f = p-i; vec4 x = cubic(f.x), y = cubic(f.y);
      vec4 g = vec4(x.x+x.y,x.z+x.w,y.x+y.y,y.z+y.w), o = (vec4(i.xx,i.yy)+vec4(-.5,1.5,-.5,1.5)+vec4(x.y,x.w,y.y,y.w)/g)/n.xxyy;
      return (texture(s,o.xz)*g.x+texture(s,o.yz)*g.y)*g.z+(texture(s,o.xw)*g.x+texture(s,o.yw)*g.y)*g.w;
    }
    vec3 wind(vec2 p) {                                    // which way, and how much it lifts the ridges into the light
      vec2 g = clamp(vec2(p.x/aspect,p.y/.80),0.,1.)*vec2(${COLS - 1}.,${ROWS - 1}.); vec3 r = vec3(0.); ivec2 i = ivec2(floor(g)); vec4 x = cubic(g.x-float(i.x)), y = cubic(g.y-float(i.y));
      for (int k=0;k<16;k++) r += x[k&3]*y[k>>2]*texelFetch(air,clamp(i+ivec2((k&3)-1,(k>>2)-1),ivec2(0),ivec2(${COLS - 1},${ROWS - 1})),0).xyz;
      return r;
    }
    vec2 reach(vec2 p) {
      vec2 q = rot(-body.z)*(p-body.xy)/body.w; q = vec2(q.x+.5,abs(q.y));
      vec2 c = clamp(q,vec2(-.60,0.),vec2(1.60,.61)); float l = max(-c.x,0.), r = max(c.x-1.,0.);
      float v = clamp(c.x,0.,1.)-(sqrt(1.+8.8*l)-1.)/4.4+(sqrt(1.+8.8*r)-1.)/4.4;
      return (smooth4(map,vec2((v+.35)/1.7,c.y/.62),vec2(${W}.,${H}.)).xy+abs(q.x-c.x)+q.y-c.y)*body.w;
    }
    vec3 paint(vec2 uv) {
      vec2 p = vec2(uv.x*aspect,uv.y); vec3 gust = wind(p); p -= gust.xy;
      float x = (uv.x-.5)*min(aspect,2.8)/2.8, quiet = (1.-.80*titleZone(uv))*(1.-.50*menuZone(uv));
      vec2 both = reach(p); float d = both.x, away = max(both.y,0.);
      vec2 way = vec2(dFdx(away),-dFdy(away))*res.y, edge = vec2(dFdx(d),-dFdy(d));      // which way is out
      vec3 c = mix(vec3(.988,.725,.440),vec3(1.,.835,.565),smoothstep(-.45,.35,x+.30*uv.y));
      c = mix(c,vec3(1.,.900,.670),.60*exp(-sq((x-.08)*3.0))*exp(-sq((uv.y+.10)*2.6)));
      c = mix(c,vec3(.855,.890,.620),.58*exp(-sq((x-.50)*3.2))*exp(-sq((uv.y+.02)*2.2)));
      // The echoes: close and crisp by the shape, wide and soft further away. Each is a copy of the outline
      // with light gathered along its inner side.
      float ring = 12.4*log(1.+away*2.5)-now.x, dense = 31./(1.+away*2.5)*clamp(length(way),.35,1.6);
      vec2 sun = vec2(sin(now.y),-cos(now.y));
      float after = fract(ring), before = 1.-after, lit = .5+.5*dot(normalize(way+1e-5),sun);
      float fade = quiet*smoothstep(.0,.035,d)*exp(-away*(1.5-.9*gust.z)), thin = (.0013+.010*away)*(1.+.5*gust.z), up = 1.+1.1*gust.z;
      c = mix(c,vec3(1.,.975,.890),sat(up*fade*exp(-before/dense/(.012+.02*away))*(.20+.50*lit)));
      c = mix(c,vec3(.960,.640,.380),fade*exp(-after/dense/.014)*smoothstep(0.,.25,after)*(1.-.6*lit)*.30*up);
      c = mix(c,vec3(1.,.998,.970),sat(up*up*fade*exp(-sq(min(after,before)/dense/thin))*.0013/thin*1.4*(.35+.65*lit)));
      // The shape itself stays calm: light that gathers along the edge it comes in through.
      float in_ = smoothstep(.0012,-.0012,d); lit = .5+.5*dot(normalize(edge+1e-7),sun);
      c = mix(c,mix(vec3(1.,.900,.700),vec3(1.,.945,.800),sat(1.6*(uv.y+.05))),in_*.75);
      c = mix(c,vec3(1.,.990,.935),in_*exp(min(d,0.)/.040)*(.25+.70*lit));
      // What finishes a can: the seams where the foot and the lid meet the body.
      vec2 q = rot(-body.z)*(p-body.xy)/body.w; float side = q.x<0. ? -1. : 1., seam = (q.x*side-(side<0. ? .438 : .449)-.011*sqrt(max(0.,1.-sq(q.y/.193))))*body.w;
      float on = smoothstep(-.001,-.022,d)*(side<0. ? now.z : now.w);
      c = mix(c,vec3(.965,.690,.420),sat(on)*smoothstep(.001,-.001,seam)*exp(min(seam,0.)/.016)*.24);
      c = mix(c,vec3(1.,1.,.985),sat(on*exp(-sq(seam/.0017))));
      return mix(c,vec3(1.,.998,.970),exp(-sq(d/.0021))*(.50+.50*lit)*(1.-.50*menuZone(uv)));
    }
  `);
  const sway = { x: 0, vx: 0, a: 0, va: 0 }, gale = new Float32Array(COLS * ROWS * 2), rush = new Float32Array(COLS * ROWS * 2), lift = new Float32Array(COLS * ROWS);
  let t = 0, clock = 0, front = -.35, pace = 0, held = 0, walk = 0, sun = 0, shown = 9, swell = 0, was = false, still = 0, last = 0, flash = 0;
  return {
    draw(f) {
      t += f.dt;
      canvas.dataset.wait = "";
      const A = f.aspect, D = air.data, gust = Math.min(1, 2.6 / Math.max(Math.hypot(f.vx, f.vy), 1e-3)) * f.active, wx = f.vx * gust, wy = f.vy * gust;
      const n = Math.max(1, Math.ceil(f.dt / .02)), h = f.dt / n, page = smoothstep(1.3, 2.3, A), L = Math.min(mix(.86, .61, page) * A, 1.75), cx = A * .5, cy = mix(.505, .54, page);
      // By itself: three seconds a bottle, then the change runs along it, a rest as a can, and back again.
      const touched = f.active > .2;
      held += ((touched ? 1 : 0) - held) * (1 - Math.exp(-f.dt * (touched ? 5 : .8)));
      // Where along the shape the hand is. The change runs ahead of it: just past the middle the can is done.
      const u = (f.x * A - cx) / L + .5, hand = mix(-.35, 1.32, clamp((u - .08) / .52));
      // And when the hand stops, the change goes on to whichever end is closer, so nothing stays half done.
      still = touched ? clamp(still + (Math.hypot(f.vx, f.vy) < .16 ? f.dt * 1.7 : 0) - Math.abs(u - last) * 3.5) : 0; last = u;
      // Left alone again, it first rests as what it is.
      if (was && !touched) clock = 27 * (front > .45 ? .41 : .93);
      was = touched; if (!touched) clock += f.dt;
      const turn = clock / 27 % 1, alone = mix(-.35, 1.32, smoothstep(.10, .40, turn) - smoothstep(.65, .92, turn));
      const goal = mix(alone, mix(hand, u > .32 ? 1.32 : -.35, smoothstep(.2, 1, still)), held), before = front;
      for (let k = 0; k < n; k++) { pace += (15 * (goal - front) - 6.9 * pace) * h; front += pace * h; }
      // The lid closes with a little light.
      if (before < 1.12 && front >= 1.12) flash = 1; flash *= Math.exp(-f.dt * 1.5);
      swell += (Math.min(1, Math.abs(pace) * 2.2) * .016 - swell) * (1 - Math.exp(-f.dt * 4));
      // A gust: it starts at the hand and travels on over the surface, weaker and weaker.
      const ax = .30 * ((COLS - 1) / A) ** 2, ay = .30 * ((ROWS - 1) / .8) ** 2;
      for (let k = 0; k < n; k++) {
        for (let i = 0; i < COLS * ROWS; i++) {
          const c = i % COLS, r = (i - c) / COLS, x = c / (COLS - 1) * A - f.x * A, y = r / (ROWS - 1) * .8 - f.y, near = Math.exp(-x * x / .07 - y * y / .20);
          const l = (c ? i - 1 : i) * 2, q = (c < COLS - 1 ? i + 1 : i) * 2, u = (r ? i - COLS : i) * 2, d = (r < ROWS - 1 ? i + COLS : i) * 2;
          const here_ = c / (COLS - 1) * A - cx - (front - .45) * L, passing = Math.exp(-here_ * here_ / .05) * Math.min(1, Math.abs(pace) * 2.5) * 1.1;
          lift[i] += ((near * Math.min(1, Math.hypot(wx, wy) * .9) * 7 + passing) * (1 - lift[i]) - 1.0 * lift[i]) * h;
          for (let o = 0; o < 2; o++) {
            const at = i * 2 + o, here = gale[at];
            rush[at] += (near * (o ? wy : wx) * 3.0 + ax * (gale[l + o] + gale[q + o] - 2 * here) + ay * (gale[u + o] + gale[d + o] - 2 * here) - 2.6 * here - 2.1 * rush[at]) * h;
          }
        }
        for (let i = 0; i < gale.length; i++) gale[i] += rush[i] * h;
      }
      walk += f.dt * .20;
      sun += (.5 * Math.sin(t * .12) - sun) * (1 - Math.exp(-f.dt * 1.5));
      if (Math.abs(front - shown) + swell > 2e-4) {
        trace(front, swell); rim.send(); shown = front;
        measure.into(f, map); measure.input("rim", 0, rim); measure.draw();
      }
      // It lies on the page like on water: the wind moves it a little, and a push on one end dips that end.
      for (let k = 0; k < n; k++) {
        sway.vx += (wx * .30 - 2.3 * sway.vx - 4.2 * sway.x) * h; sway.x += sway.vx * h;
        sway.va += ((f.x * A - cx) * wy * .16 - 2.0 * sway.va - 4.6 * sway.a) * h; sway.a += sway.va * h;
      }
      const px = cx + sway.x, py = cy + .004 * Math.sin(t * .5), tilt = clamp(sway.a, -.06, .06) + .003 * Math.sin(t * .33);
      // It is solid. The further from it, the more the ridges give way.
      for (let i = 0; i < COLS * ROWS; i++) {
        const c = i % COLS, x = c / (COLS - 1) * A, y = (i - c) / COLS / (ROWS - 1) * .8;
        const free = smoothstep(0, .20, Math.hypot(Math.max(0, Math.abs(x - px) - .5 * L), Math.max(0, Math.abs(y - py) - .17 * L)));
        for (let o = 0; o < 2; o++) D[i * 4 + o] = clamp(gale[i * 2 + o], -.22, .22) * (.07 + .93 * free);
        D[i * 4 + 2] = lift[i];
      }
      air.send();
      field.use(f); field.input("map", 0, map); field.input("air", 1, air); gl.uniform4f(field.loc("body"), px, py, tilt, L); gl.uniform4f(field.loc("now"), walk, sun, .62 * smoothstep(.15, .55, front), smoothstep(1.02, 1.24, front) * (.62 + .75 * flash));
      field.draw();
    },
    destroy() { gone.now = true; gl.deleteTexture(rim.texture); gl.deleteTexture(air.texture); },
  };
});
