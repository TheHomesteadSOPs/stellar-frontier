/* The walkable station deck for the VRoid creator.
   A round deck with stalls, terminals, a mission desk and an airlock (from the Dec 20 test station),
   walked by your own VRoid captain and staffed by VRoid people in their own colours.
   The page hands in: three.js, the VRoid helpers, who staffs which stall, and what to do at a counter. */
export function createDeck(o) {
  const { THREE, V, host, phone } = o;
  o.peopleKey = JSON.stringify([(o.staff || []).map(x => x.mk), (o.walkers || []).map(x => x.mk)]);
  const TAU = Math.PI * 2, deg = Math.PI / 180, R0 = 12.5, H0 = 6.6, TQ = phone ? 1024 : 2048;
  const renderer = new THREE.WebGLRenderer({ antialias: !phone, powerPreference: "high-performance" });
  const DPR_MAX = Math.min(devicePixelRatio || 1, phone ? 1.25 : 1.5); let dpr = DPR_MAX; renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const cv = renderer.domElement; cv.className = "deckcv"; host.prepend(cv);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x02040a); scene.fog = new THREE.Fog(0x0a0f18, 18, 70);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 300);
  const hemi = new THREE.HemisphereLight(0xb4c8ff, 0x2a1d14, 1.1); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff0dc, 2.4); key.position.set(4, 12, 7); key.castShadow = true; key.shadow.mapSize.set(phone ? 512 : 1024, phone ? 512 : 1024);
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 }); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; scene.add(key); scene.add(key.target);
  const rim = new THREE.DirectionalLight(0x7fc0ff, 1.2); rim.position.set(-6, 5, -7); scene.add(rim);
  const cnv = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const ctex = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const hsh = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

  /* ---------- stalls: each faces the centre; ang 0 is south, where the airlock is ---------- */
  const BR = 9.2;
  const SPOTS = [
    { id: "airlock", name: "Airlock", kind: "airlock", ang: 0, r: 12.15, col: "#5fd8e8" },
    { id: "arms", name: "Arms and shields", kind: "vendor", ang: 52, col: "#e0504a", holo: ["weapon", "shield"] },
    { id: "drives", name: "Drives and reactors", kind: "vendor", ang: 88, col: "#f0903a", holo: ["engine", "reactor"] },
    { id: "mining", name: "Mining supply", kind: "vendor", ang: 124, col: "#4ac46e", holo: ["miner"] },
    { id: "shipyard", name: "Shipyard", kind: "vendor", ang: 162, col: "#b07ae8", holo: ["ship"] },
    { id: "refinery", name: "Refinery", kind: "terminal", ang: 206, col: "#5fe8c0" },
    { id: "forge", name: "Forge", kind: "terminal", ang: 244, col: "#ff7a3a" },
    { id: "ore", name: "Ore exchange", kind: "vendor", ang: 290, col: "#ffd25a", holo: ["ore"] },
    { id: "missions", name: "Mission desk", kind: "desk", x: 0, z: -3.0, col: "#8fd0ff" }
  ];

  /* ---------- the room itself, in one of six looks ----------
     Each race's stations take their look from that race's creator art: Kahn is black iron, basalt and lava under a cracked
     burning planet; Veil is violet crystal and teal aurora around a moon in orbit rings; Meridian is a gold-lit night port
     under a ringed gas giant. Stations outside every race's space get one of two neutral looks: a rough frontier outpost
     in an asteroid field, or a glasshouse garden under a dome. "default" is the plain deck the creator page shows.
     setTheme() takes the old room away and builds the new one; the stalls keep their places, so people and paths stay. */
  const RNG = s => { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  const obstacles = [], spinners = [], anims = [], camBlocks = [];  /* camBlocks: spheres the camera keeps out of */
  let env = null, T = null, lastAcc = "#5fd8e8";
  const floorCanvas = cnv(TQ, TQ), floorGlow = cnv(TQ, TQ);
  const floorMap = ctex(floorCanvas), floorGlowTex = ctex(floorGlow);
  const glowLine = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false });
  const metal = (c, r = 0.35, m = 0.75) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r });
  const glow = c => new THREE.MeshBasicMaterial({ color: c });
  const add = (m, p) => { (p || env).add(m); return m; };
  const at = (m, x, y, z, p) => { m.position.set(x, y, z); return add(m, p); };
  const FC = () => ({ C: TQ / 2, k: TQ / (2 * R0), lw: TQ / 1024 });
  const pol = (C, k, r, a) => [C + Math.sin(a) * r * k, C + Math.cos(a) * r * k];   /* floor canvas point: r metres out, a radians, 0 = the airlock */
  const GAPS = [26, 70, 106, 143, 184, 225, 267, 325].map(a => a * deg);            /* the spaces between the stalls, by the wall */
  const gapSpots = () => GAPS.filter((a, i) => !phone || i % 2 === 0);
  const placeAt = (g, a, r) => { g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); g.rotation.y = a + Math.PI; return g; };
  const block = (x, z, r) => obstacles.push({ x, z, r });
  const inWalk = (px, pz) => Math.abs(px) < 1.0 && pz > 2.2;
  const strokePasses = (x, path, passes) => { for (const [w, c] of passes) { x.lineWidth = w; x.strokeStyle = c; x.stroke(path); } };
  const dots = (x, C, k, r, n, rad, col, off = 0) => { x.fillStyle = col; for (let i = 0; i < n; i++) { const [px, py] = pol(C, k, r, (i + off) / n * TAU); x.beginPath(); x.arc(px, py, rad * k, 0, TAU); x.fill(); } };
  const circle = (x, C, k, r) => { x.beginPath(); x.arc(C, C, r * k, 0, TAU); };
  const noise = (x, rr, n, a0, a1, w = TQ, h = TQ, sz = 3) => { for (let q = 0; q < n; q++) { x.fillStyle = `rgba(${rr() < 0.5 ? "255,255,255" : "0,0,0"},${a0 + rr() * a1})`; const s = 1 + rr() * sz; x.fillRect(rr() * w, rr() * h, s, s); } };

  /* the sky outside the windows: a painted sphere (2048 x 1024, wraps left to right; row 512 is eye level) */
  function sky(paint) {
    const W = phone ? 1024 : 2048, c = cnv(W, W / 2), x = c.getContext("2d"); x.scale(W / 2048, W / 2048); paint(x);
    add(new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), new THREE.MeshBasicMaterial({ map: ctex(c), side: THREE.BackSide, fog: false })));
  }
  const clouds = (x, rr, n, y0, y1, cols, r0, r1) => {
    for (let i = 0; i < n; i++) { const cx = rr() * 2048, cy = y0 + rr() * (y1 - y0), r = r0 + rr() * (r1 - r0), col = cols[i % cols.length];
      for (const dx of [-2048, 0, 2048]) { if (cx + dx + r < 0 || cx + dx - r > 2048) continue; const g = x.createRadialGradient(cx + dx, cy, 0, cx + dx, cy, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(cx + dx - r, cy - r, 2 * r, 2 * r); } }
  };
  const starfield = (x, rr, n, tint, y0 = 0, y1 = 1024) => { for (let i = 0; i < n; i++) { const b = rr() ** 3, s = 0.6 + b * 2.2; x.fillStyle = `rgba(${tint(b)},${0.35 + b * 0.65})`; x.fillRect(rr() * 2048, y0 + rr() * (y1 - y0), s, s); } };
  const vgrad = (x, stops) => { const g = x.createLinearGradient(0, 0, 0, 1024); for (const [t, c] of stops) g.addColorStop(t, c); x.fillStyle = g; x.fillRect(0, 0, 2048, 1024); };
  function haloTex(r, g, b, edge = 0.62) {
    const c = cnv(256, 256), x = c.getContext("2d"), gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, `rgba(${r},${g},${b},0.6)`); gr.addColorStop(edge, `rgba(${r},${g},${b},0.42)`); gr.addColorStop(edge + 0.08, `rgba(${r},${g},${b},0.16)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256); return ctex(c);
  }
  function planet({ r, pos, paint, w = 1024, glowPaint, ei = 1.4, halo, tilt = 0.3, spin = 0.004, rough = 0.95 }) {
    const c = cnv(w, w / 2), x = c.getContext("2d"); paint(x, w, w / 2);
    const mat = new THREE.MeshStandardMaterial({ map: ctex(c), roughness: rough, metalness: 0, fog: false });
    if (glowPaint) { const e = cnv(w, w / 2), y = e.getContext("2d"); y.fillStyle = "#000"; y.fillRect(0, 0, w, w / 2); glowPaint(y, w, w / 2); mat.emissiveMap = ctex(e); mat.emissive = new THREE.Color(0xffffff); mat.emissiveIntensity = ei; }
    const p = at(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), mat), ...pos); p.rotation.z = tilt;
    if (halo) { const s = at(new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(...halo), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })), ...pos); s.scale.setScalar(r * 3.2); }
    if (spin) anims.push(dt => { p.rotation.y += dt * spin; });
    return p;
  }
  function sun(col, n, target) { const s = add(new THREE.DirectionalLight(col, n)); s.position.set(40, 30, 40); if (target) s.target = target; return s; }
  /* a ring around a planet, with its texture running from the inner edge to the outer one */
  function planetRing(p, r0, r1, paint, tiltX, tiltY, op = 0.85) {
    const geo = new THREE.RingGeometry(r0, r1, 128, 1), uv = geo.attributes.uv, pa = geo.attributes.position;
    for (let i = 0; i < uv.count; i++) { const rr = Math.hypot(pa.getX(i), pa.getY(i)); uv.setXY(i, (rr - r0) / (r1 - r0), 0.5); }
    const c = cnv(512, 4), x = c.getContext("2d"); paint(x);
    const m = at(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: ctex(c), transparent: true, opacity: op, side: THREE.DoubleSide, fog: false, depthWrite: false })), p.position.x, p.position.y, p.position.z);
    m.rotation.set(Math.PI / 2 - tiltX, tiltY, 0); return m;
  }
  const crackWalk = (x, rr, w, h, n, steps, len, wide) => {   /* lava cracks on a planet map */
    for (let i = 0; i < n; i++) { let px = rr() * w, py = h * 0.1 + rr() * h * 0.8, a = rr() * TAU; x.beginPath(); x.moveTo(px, py);
      for (let s = 0; s < steps; s++) { a += (rr() - 0.5) * 1.1; px += Math.cos(a) * len; py += Math.sin(a) * len * 0.7; x.lineTo(px, py); if (rr() < 0.08) { x.moveTo(px, py); a += (rr() < 0.5 ? 1 : -1) * 1.2; } }
      x.lineWidth = wide * (0.5 + rr()); x.stroke(); }
  };
  const craters = (x, rr, w, h, n, dark, light) => { for (let i = 0; i < n; i++) { const cx = rr() * w, cy = h * 0.1 + rr() * h * 0.8, r = 3 + rr() ** 2 * w * 0.05; x.fillStyle = dark; x.beginPath(); x.ellipse(cx, cy, r, r * 0.8, 0, 0, TAU); x.fill(); x.strokeStyle = light; x.lineWidth = Math.max(1, r * 0.18); x.beginPath(); x.ellipse(cx - r * 0.1, cy - r * 0.1, r, r * 0.8, 0, Math.PI * 0.9, Math.PI * 1.9); x.stroke(); } };
  const ceilingDisc = col => { const c = at(new THREE.Mesh(new THREE.CircleGeometry(R0, 96), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0.6, side: THREE.DoubleSide })), 0, H0, 0); c.rotation.x = Math.PI / 2; return c; };
  const ribs = (mat, n = 16, w = 0.18, h = 0.28) => { const geo = new THREE.BoxGeometry(w, h, R0 - 3.4); for (let i = 0; i < n; i++) { const a = i / n * TAU, rib = at(new THREE.Mesh(geo, mat), Math.sin(a) * (R0 + 3.4) / 2, H0 - h / 2, Math.cos(a) * (R0 + 3.4) / 2); rib.rotation.y = a; } };
  const hoop = (r, tube, mat, y, seg = 120) => { const t = at(new THREE.Mesh(new THREE.TorusGeometry(r, tube, 8, seg), mat), 0, y, 0); t.rotation.x = Math.PI / 2; return t; };
  /* a cloth banner on the window band, facing the room, swaying a little */
  function banner(a, paint, w = 0.95, h = 2.5, y = 4.75) {
    const c = cnv(128, 336), x = c.getContext("2d"); paint(x);
    const g = placeAt(new THREE.Group(), a, R0 - 0.38); g.position.y = y + h / 2; add(g);
    const rod = add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, w + 0.25, 8), metal(0x2a201c)), g); rod.rotation.z = Math.PI / 2;
    const cl = add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: ctex(c), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 })), g); cl.position.y = -h / 2;
    const ph = a * 3.1; anims.push((dt, now) => { g.rotation.x = Math.sin(now / 1400 + ph) * 0.035; });
    return g;
  }
  const crate = (paint, s) => { const c = cnv(128, 128), x = c.getContext("2d"); paint(x); return new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ map: ctex(c), roughness: 0.8, metalness: 0.2 })); };
  function crateStack(a, paints, r = 11.0) {
    const g = add(placeAt(new THREE.Group(), a, r)); const rr = RNG(Math.round(a * 100));
    const spots = [[-0.45, 0.4, 0, 0.8], [0.42, 0.35, 0.1, 0.7], [-0.1, 1.15, 0.05, 0.7]];
    spots.forEach(([lx, ly, lz, s], i) => { const m = at(crate(paints[i % paints.length], s), lx, ly, lz, g); m.rotation.y = (rr() - 0.5) * 0.4; });
    block(g.position.x, g.position.z, 0.95); return g;
  }

  /* ---------- the six looks ---------- */
  const THEMES = {
    default: {
      bg: 0x02040a, fog: [0x0a0f18, 18, 70], hemi: [0xb4c8ff, 0x2a1d14, 1.1], key: [0xfff0dc, 2.4], rim: [0x7fc0ff, 1.2],
      floorMat: { roughness: 0.34, metalness: 0.55, ei: 1.4 },
      floor(x, C, k, lw, rr) {
        x.fillStyle = "#121722"; x.fillRect(0, 0, TQ, TQ);
        const rings = [0, 1.1, 2.6, 4.3, 6.2, 7.7, 10.4, 12.6];
        for (let i = 0; i < rings.length - 1; i++) {
          const r0 = rings[i] * k, r1 = rings[i + 1] * k, n = i === 0 ? 1 : Math.max(6, Math.round((rings[i] + rings[i + 1]) * Math.PI / 1.7));
          for (let j = 0; j < n; j++) {
            const a0 = j / n * TAU, a1 = (j + 1) / n * TAU, v = 30 + ((i + j) % 2) * 6 + hsh(i, j) * 6;
            const gr = x.createRadialGradient(C, C, r0, C, C, Math.max(r1, 1)); gr.addColorStop(0, `rgb(${v + 4},${v + 10},${v + 22})`); gr.addColorStop(1, `rgb(${v - 4},${v + 1},${v + 11})`);
            x.fillStyle = gr; x.beginPath(); x.arc(C, C, r1, a0, a1); if (r0 > 0) x.arc(C, C, r0, a1, a0, true); else x.lineTo(C, C); x.closePath(); x.fill();
            if (i > 0) { x.strokeStyle = "rgba(5,8,13,.9)"; x.lineWidth = 3 * lw; x.beginPath(); x.moveTo(C + Math.cos(a0) * r0, C + Math.sin(a0) * r0); x.lineTo(C + Math.cos(a0) * r1, C + Math.sin(a0) * r1); x.stroke(); }
          }
          x.strokeStyle = "rgba(5,8,13,.95)"; x.lineWidth = 4 * lw; x.beginPath(); x.arc(C, C, r1, 0, TAU); x.stroke();
        }
        for (let q = 0; q < 2600; q++) { const r = Math.sqrt(rr()) * R0 * k, a = rr() * TAU; x.fillStyle = `rgba(${rr() < 0.5 ? "255,255,255" : "0,0,0"},${0.025 + rr() * 0.04})`; x.fillRect(C + Math.cos(a) * r, C + Math.sin(a) * r, (1 + rr() * 3) * lw, (1 + rr() * 3) * lw); }
        const ww = 1.5 * k; x.fillStyle = "rgba(80,95,120,.22)"; x.fillRect(C - ww / 2, C + 2.6 * k, ww, (R0 - 2.6) * k);
        x.strokeStyle = "rgba(5,8,13,.9)"; x.lineWidth = 3 * lw; x.strokeRect(C - ww / 2, C + 2.6 * k, ww, (R0 - 2.6) * k);
      },
      glow(x, C, k, lw, acc) {
        x.strokeStyle = acc; x.fillStyle = acc;
        for (const [r, w, al] of [[1.1, 3, 0.9], [2.6, 5, 0.85], [6.2, 2.5, 0.35], [12.55, 8, 0.7]]) { x.globalAlpha = al; x.lineWidth = w * lw; circle(x, C, k, r); x.stroke(); }
        x.globalAlpha = 0.55; x.lineWidth = 2.5 * lw; x.beginPath();
        for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU - Math.PI / 2, b = (i + 0.5) / 6 * TAU - Math.PI / 2; x[i ? "lineTo" : "moveTo"](C + Math.cos(a) * 0.95 * k, C + Math.sin(a) * 0.95 * k); if (i < 6) x.lineTo(C + Math.cos(b) * 0.45 * k, C + Math.sin(b) * 0.45 * k); }
        x.stroke();
        x.globalAlpha = 0.9; for (let z = 3.2; z < 12; z += 0.9) for (const sd of [-1, 1]) { x.beginPath(); x.arc(C + sd * 0.78 * k, C + z * k, 0.06 * k, 0, TAU); x.fill(); }
        x.globalAlpha = 0.28; x.lineWidth = 3 * lw;
        for (const s of SPOTS) if (s.ang !== undefined && s.kind !== "airlock") { const a = s.ang * deg; x.beginPath(); x.moveTo(...pol(C, k, 2.7, a)); x.lineTo(...pol(C, k, 7.2, a)); x.stroke(); }
      },
      wall: { emissive: 0x9fd8ff, ei: 1.2, paint(x, e) {
        x.fillStyle = "#1a2231"; x.fillRect(0, 0, 512, 512);
        const panel = (px, py, w, h, v) => { const g = x.createLinearGradient(px, py, px, py + h); g.addColorStop(0, `rgb(${v + 10},${v + 18},${v + 32})`); g.addColorStop(1, `rgb(${v - 4},${v + 2},${v + 14})`); x.fillStyle = g; x.fillRect(px, py, w, h); x.strokeStyle = "#0b0f17"; x.lineWidth = 4; x.strokeRect(px, py, w, h); };
        panel(10, 10, 492, 150, 34); panel(10, 200, 236, 230, 30); panel(266, 200, 236, 230, 30); panel(10, 448, 492, 54, 24);
        for (let i = 0; i < 9; i++) { x.fillStyle = "#0c1018"; x.fillRect(380, 236 + i * 16, 90, 7); }
        e.fillStyle = "#fff"; e.fillRect(0, 170, 512, 12); x.fillStyle = "#cfe9ff"; x.fillRect(0, 170, 512, 12);
        e.globalAlpha = 0.6; e.fillRect(40, 466, 30, 18); e.fillRect(442, 466, 30, 18); e.globalAlpha = 1;
      } },
      up: 0x161d2a, dark: 0x1c2433, sill: 0x8fdcff, glass: 0x9fc4ff,
      sky() {
        sky(x => { const rr = RNG(5); x.fillStyle = "#02040a"; x.fillRect(0, 0, 2048, 1024);
          for (const [cx, cy, r, col] of [[520, 380, 420, "rgba(60,40,120,.22)"], [1400, 560, 520, "rgba(20,90,120,.18)"], [1800, 300, 300, "rgba(140,50,80,.12)"]]) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 2048, 1024); }
          starfield(x, rr, 2600, b => `${200 + b * 55},${210 + b * 45},255`); });
        const p = planet({ r: 26, pos: [-55, 22, -70], w: 512, tilt: 0.35, spin: 0, rough: 0.9, paint(x, w, h) { for (let y = 0; y < h; y++) { const v = Math.sin(y * 0.09) * 0.5 + Math.sin(y * 0.23 + 1) * 0.3; x.fillStyle = `rgb(${120 + v * 40},${90 + v * 30},${150 + v * 35})`; x.fillRect(0, y, w, 1); } } });
        planetRing(p, 34, 46, x => { x.fillStyle = "#c9b6e8"; x.fillRect(0, 0, 512, 4); }, 0.35, 0.25, 0.35);
        sun(0xfff2e0, 1.2, p);
      },
      ceiling(dark) {
        ceilingDisc(0x121824); ribs(dark);
        hoop(3.4, 0.07, glow(0xdff2ff), H0 - 0.3); hoop(8.2, 0.04, glow(0xbfe4ff), H0 - 0.2, 160);
        at(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 0.5, 48), dark), 0, H0 - 0.25, 0);
        const cg = at(new THREE.Mesh(new THREE.CircleGeometry(1.15, 48), glow(0xffffff)), 0, H0 - 0.51, 0); cg.rotation.x = Math.PI / 2;
      },
      lights: [[0xcfe8ff, 30], [0xd6c8ff, 18]],
      stall: { counter: 0x2a3446, back: 0x1e2736, bg: "#0b1018", fg: "#e9eef7" }
    },

    /* KAHN: black iron and basalt over lava, red banners, braziers, a crown of spikes; outside, the burning cracked world */
    kahn: {
      bg: 0x080204, fog: [0x1c0705, 16, 62], hemi: [0xff9f78, 0x1e0806, 0.85], key: [0xffb48a, 2.1], rim: [0xff4a24, 1.5],
      floorMat: { roughness: 0.72, metalness: 0.25, ei: 1.9 },
      floor(x, C, k, lw, rr) {
        x.fillStyle = "#0e0908"; x.fillRect(0, 0, TQ, TQ);
        const c = 1.3, n = Math.ceil(R0 / c) + 1, G = []; this.G = G; this.n = n;
        for (let i = 0; i <= 2 * n; i++) { G[i] = []; for (let j = 0; j <= 2 * n; j++) G[i][j] = [(i - n) * c + (rr() - 0.5) * c * 0.6, (j - n) * c + (rr() - 0.5) * c * 0.6]; }
        const q = (px, pz) => [C + px * k, C + pz * k];
        for (let i = 0; i < 2 * n; i++) for (let j = 0; j < 2 * n; j++) {
          const v = 20 + rr() * 13, cs = [G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]];
          x.fillStyle = `rgb(${v + 7},${v},${v - 2})`; x.beginPath(); cs.forEach((p, m) => x[m ? "lineTo" : "moveTo"](...q(...p))); x.closePath(); x.fill();
          x.strokeStyle = "#040202"; x.lineWidth = 3 * lw; x.stroke();
        }
        noise(x, rr, 5000, 0.02, 0.05, TQ, TQ, 3 * lw);
        /* the iron walkway from the airlock, with rivets and cross seams */
        x.fillStyle = "#1b1514"; x.fillRect(C - 0.8 * k, C + 2.5 * k, 1.6 * k, (R0 - 2.5) * k);
        x.strokeStyle = "#070404"; x.lineWidth = 3 * lw; for (let z = 2.5; z < R0; z += 1.2) { x.beginPath(); x.moveTo(C - 0.8 * k, C + z * k); x.lineTo(C + 0.8 * k, C + z * k); x.stroke(); }
        x.fillStyle = "#3a2d28"; for (let z = 2.8; z < R0; z += 0.6) for (const s of [-0.68, 0.68]) { x.beginPath(); x.arc(C + s * k, C + z * k, 0.045 * k, 0, TAU); x.fill(); }
        /* the forge sigil plate in the middle */
        x.fillStyle = "#140d0c"; circle(x, C, k, 2.3); x.fill(); x.strokeStyle = "#2c1d18"; x.lineWidth = 6 * lw; x.stroke();
      },
      glow(x, C, k, lw, acc, rr) {
        const G = this.G, n = this.n, path = new Path2D(), q = (px, pz) => [C + px * k, C + pz * k];
        const edge = (a, b) => { const mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, r = Math.hypot(mx, mz); if (r > R0 + 0.1 || r < 2.6 || inWalk(mx, mz)) return;
          const jx = mx + (rr() - 0.5) * 0.25, jz = mz + (rr() - 0.5) * 0.25; path.moveTo(...q(...a)); path.lineTo(...q(jx, jz)); path.lineTo(...q(...b)); };
        for (let i = 0; i < 2 * n; i++) for (let j = 0; j < 2 * n; j++) { if (rr() < 0.27) edge(G[i][j], G[i + 1][j]); if (rr() < 0.27) edge(G[i][j], G[i][j + 1]); }
        x.lineCap = "round"; x.lineJoin = "round";
        strokePasses(x, path, [[9 * lw, "rgba(255,50,10,.16)"], [4 * lw, "rgba(255,95,25,.6)"], [1.6 * lw, "rgba(255,200,120,.95)"]]);
        /* the sigil: two rings and eight spikes */
        const sig = new Path2D(); for (const r of [1.15, 2.25]) { sig.moveTo(C + r * k, C); sig.arc(C, C, r * k, 0, TAU); }
        strokePasses(x, sig, [[10 * lw, "rgba(255,60,10,.2)"], [4 * lw, "rgba(255,110,30,.8)"], [1.5 * lw, "rgba(255,220,160,1)"]]);
        x.fillStyle = "rgba(255,120,40,.9)";
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, b = 0.1; x.beginPath(); x.moveTo(...pol(C, k, 1.2, a - b)); x.lineTo(...pol(C, k, 2.15, a)); x.lineTo(...pol(C, k, 1.2, a + b)); x.fill(); }
        x.fillStyle = "rgba(255,170,90,1)"; circle(x, C, k, 0.28); x.fill();
        /* ember lamps along the walkway */
        for (let z = 3.0; z < R0 - 0.3; z += 0.9) for (const s of [-0.86, 0.86]) { const g = x.createRadialGradient(C + s * k, C + z * k, 0, C + s * k, C + z * k, 0.16 * k); g.addColorStop(0, "rgba(255,190,110,1)"); g.addColorStop(1, "rgba(255,60,10,0)"); x.fillStyle = g; x.fillRect(C + (s - 0.16) * k, C + (z - 0.16) * k, 0.32 * k, 0.32 * k); }
      },
      wall: { emissive: 0xffffff, ei: 1.5, rough: 0.85, metal: 0.2, paint(x, e, rr) {
        x.fillStyle = "#0e0908"; x.fillRect(0, 0, 512, 512);
        for (let y = 0; y < 512; y += 32) { const off = (y / 32) % 2 ? 0 : 32; for (let bx = -off; bx < 512; bx += 64) { const v = 22 + rr() * 14; x.fillStyle = `rgb(${v + 8},${v + 1},${v - 2})`; x.fillRect(bx + 2, y + 2, 60, 28); } }
        x.fillStyle = "#080505"; x.fillRect(0, 158, 512, 42); x.fillRect(0, 430, 512, 20);
        x.fillStyle = "#ff8040"; x.fillRect(0, 173, 512, 9); e.fillStyle = "#ff5a18"; e.fillRect(0, 171, 512, 13);
        x.fillStyle = "#1c1311"; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(i * 64, 506); x.lineTo(i * 64 + 32, 454); x.lineTo(i * 64 + 64, 506); x.fill(); }
        e.strokeStyle = "rgba(255,90,20,.9)"; e.lineCap = "round";
        for (let i = 0; i < 7; i++) { let px = 20 + rr() * 470, py = 210 + rr() * 200; e.lineWidth = 1.5 + rr() * 2; e.beginPath(); e.moveTo(px, py); for (let s = 0; s < 6; s++) { px += (rr() - 0.5) * 30; py += 6 + rr() * 14; e.lineTo(px, py); } e.stroke(); }
      } },
      up: 0x120b0a, dark: 0x1a1210, sill: 0xff6a2a, glass: 0xff9a70,
      mullion(a, dark, i) {
        const g = add(new THREE.Group()); g.position.set(Math.sin(a) * (R0 - 0.16), 0, Math.cos(a) * (R0 - 0.16)); g.rotation.y = a;
        at(new THREE.Mesh(this.geo.col || (this.geo.col = new THREE.BoxGeometry(0.3, 2.1, 0.38)), dark), 0, 4.35, 0, g);
        at(new THREE.Mesh(this.geo.spike || (this.geo.spike = new THREE.ConeGeometry(0.22, 1.15, 4)), dark), 0, 5.97, 0, g);
        if (i % 2 === 0) at(new THREE.Mesh(this.geo.slit || (this.geo.slit = new THREE.BoxGeometry(0.05, 1.4, 0.02)), glow(0xff5a1e)), 0, 4.35, -0.2, g);
      },
      sky() {
        sky(x => { const rr = RNG(31);
          vgrad(x, [[0, "#040102"], [0.3, "#1c0404"], [0.44, "#4a0c06"], [0.5, "#8c2a0c"], [0.54, "#b8420e"], [0.58, "#3a0a06"], [1, "#080202"]]);
          clouds(x, rr, 90, 220, 560, ["rgba(255,70,20,.10)", "rgba(170,20,10,.14)", "rgba(255,150,50,.07)", "rgba(30,0,0,.3)"], 50, 230);
          starfield(x, rr, 700, b => `255,${150 + b * 90},${120 + b * 80}`, 0, 420);
          x.fillStyle = "rgba(255,140,60,.8)"; for (let i = 0; i < 260; i++) { const s = 1 + rr() * 2; x.fillRect(rr() * 2048, 420 + rr() * 170, s, s); }
          /* far black spires on the horizon, like the Kahn citadels */
          x.fillStyle = "#070202"; x.beginPath(); x.moveTo(0, 1024); let px = 0;
          while (px < 2048) { const w = 10 + rr() * 40, hgt = rr() < 0.18 ? 40 + rr() * 90 : 6 + rr() * 22; x.lineTo(px, 556); x.lineTo(px + w / 2, 556 - hgt); x.lineTo(px + w, 556); px += w; }
          x.lineTo(2048, 1024); x.fill();
        });
        const p = planet({ r: 30, pos: [-58, 24, -74], w: phone ? 1024 : 2048, tilt: 0.2, halo: [255, 70, 20], ei: 1.3, rough: 1,
          paint(x, w, h) { const rr = RNG(77); x.fillStyle = "#241210"; x.fillRect(0, 0, w, h); clouds2(x, rr, w, h, 140, ["rgba(60,25,18,.5)", "rgba(10,4,3,.5)", "rgba(90,40,25,.25)"]); x.strokeStyle = "#5a1a08"; crackWalk(x, RNG(9), w, h, 46, 34, w / 70, 6); },
          glowPaint(x, w, h) { x.strokeStyle = "rgba(255,80,20,.22)"; crackWalk(x, RNG(9), w, h, 46, 34, w / 70, 4.5); x.strokeStyle = "rgba(255,170,80,.95)"; crackWalk(x, RNG(9), w, h, 46, 34, w / 70, 1.2); } });
        sun(0xff9a60, 1.0, p);
      },
      ceiling(dark) {
        ceilingDisc(0x0c0807); ribs(dark, 16, 0.3, 0.42);
        const cr = add(new THREE.Group()); cr.position.y = H0 - 0.42;
        at(new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.13, 8, 64), dark), 0, 0, 0, cr).rotation.x = Math.PI / 2;
        const cone = new THREE.ConeGeometry(0.11, 0.6, 5), tip = new THREE.SphereGeometry(0.045, 8, 6), ember = glow(0xff6a24);
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, m = at(new THREE.Mesh(cone, dark), Math.sin(a) * 3, -0.32, Math.cos(a) * 3, cr); m.rotation.x = Math.PI; at(new THREE.Mesh(tip, ember), Math.sin(a) * 3, -0.63, Math.cos(a) * 3, cr); }
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.4; at(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.45, 6), dark), Math.sin(a) * 3, 0.22, Math.cos(a) * 3, cr); }
        at(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.6, 0.6, 8), dark), 0, H0 - 0.3, 0);
        const cg = at(new THREE.Mesh(new THREE.CircleGeometry(0.58, 24), glow(0xff7a30)), 0, H0 - 0.61, 0); cg.rotation.x = Math.PI / 2;
        hoop(8.2, 0.05, glow(0xff5a1e), H0 - 0.2, 160);
        for (const a of GAPS) banner(a, x => {   /* war banners: deep red, a black spiked crest, a dark gold edge */
          x.clearRect(0, 0, 128, 336); const g = x.createLinearGradient(0, 0, 0, 336); g.addColorStop(0, "#6a110b"); g.addColorStop(1, "#2a0605"); x.fillStyle = g;
          x.beginPath(); x.moveTo(4, 0); x.lineTo(124, 0); x.lineTo(124, 270); x.lineTo(64, 332); x.lineTo(4, 270); x.closePath(); x.fill();
          x.strokeStyle = "#a86a28"; x.lineWidth = 4; x.beginPath(); x.moveTo(12, 0); x.lineTo(12, 264); x.lineTo(64, 318); x.lineTo(116, 264); x.lineTo(116, 0); x.stroke();
          x.fillStyle = "#0b0404"; x.beginPath(); x.moveTo(64, 70); x.lineTo(96, 120); x.lineTo(80, 118); x.lineTo(84, 200); x.lineTo(64, 230); x.lineTo(44, 200); x.lineTo(48, 118); x.lineTo(32, 120); x.closePath(); x.fill();
          x.strokeStyle = "#ff6a24"; x.lineWidth = 2.5; x.stroke(); x.fillStyle = "#ff8a3a"; x.beginPath(); x.arc(64, 150, 7, 0, TAU); x.fill();
        });
      },
      props() {
        const dark = metal(0x1a1210, 0.6, 0.6), obsid = metal(0x0d0909, 0.15, 0.35), flameA = new THREE.MeshBasicMaterial({ color: 0xff6a1e, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), flameB = new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
        gapSpots().forEach((a, i) => {
          const g = add(placeAt(new THREE.Group(), a, 11.0));
          if (i % 2 === 0) {   /* a brazier on three legs, burning */
            for (let l = 0; l < 3; l++) { const b = l / 3 * TAU, leg = at(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 1.2, 6), dark), Math.sin(b) * 0.28, 0.55, Math.cos(b) * 0.28, g); leg.rotation.set(Math.cos(b) * 0.25, 0, -Math.sin(b) * 0.25); }
            at(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.26, 0.36, 10), dark), 0, 1.2, 0, g);
            const coal = at(new THREE.Mesh(new THREE.CircleGeometry(0.46, 10), glow(0xff4a14)), 0, 1.37, 0, g); coal.rotation.x = -Math.PI / 2;
            const fl = []; for (let f = 0; f < 4; f++) { const m = at(new THREE.Mesh(new THREE.ConeGeometry(0.16 - f * 0.02, 0.7, 7), f % 2 ? flameB : flameA), (f - 1.5) * 0.1, 1.7, (f % 2 - 0.5) * 0.12, g); fl.push(m); }
            const ph = a * 7; anims.push((dt, now) => { fl.forEach((m, f) => { const s = 0.8 + 0.3 * Math.sin(now / 90 + ph + f * 1.7) + 0.15 * Math.sin(now / 37 + f); m.scale.set(1, s, 1); m.position.y = 1.37 + 0.35 * s; }); });
          } else {   /* an obsidian obelisk with a burning rune line */
            at(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.42, 2.8, 4), obsid), 0, 1.4, 0, g).rotation.y = Math.PI / 4;
            at(new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.7, 0.02), glow(0xff6a24)), 0, 1.2, 0.2, g);
            at(new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.22, 8), dark), 0, 0.11, 0, g);
          }
          block(g.position.x, g.position.z, 0.8);
        });
      },
      lights: [[0xff8a4a, 32], [0xff5a3a, 18]],
      stall: { counter: 0x231917, back: 0x170f0e, bg: "#120807", fg: "#ffe4cc" }
    },

    /* VEIL: polished violet stone with orbit-ring inlays, crystal pillars, aurora curtains, a little moon in orbit overhead */
    veil: {
      bg: 0x07041a, fog: [0x140c2c, 18, 72], hemi: [0xcbb8ff, 0x1a1036, 1.15], key: [0xf2eaff, 2.2], rim: [0x5ff0e0, 1.5],
      floorMat: { roughness: 0.24, metalness: 0.5, ei: 1.5 },
      floor(x, C, k, lw, rr) {
        const g = x.createRadialGradient(C, C, 0, C, C, R0 * k); g.addColorStop(0, "#2e2354"); g.addColorStop(0.55, "#1d1640"); g.addColorStop(1, "#130d2a"); x.fillStyle = g; x.fillRect(0, 0, TQ, TQ);
        for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(225,205,255,${0.03 + rr() * 0.07})`; x.lineWidth = (1 + rr() * 3) * lw; const p = () => [rr() * TQ, rr() * TQ]; x.beginPath(); x.moveTo(...p()); x.bezierCurveTo(...p(), ...p(), ...p()); x.stroke(); }
        x.strokeStyle = "rgba(220,200,255,.2)"; x.lineWidth = 2 * lw;
        const rings = [1.1, 2.6, 4.3, 6.2, 7.7, 10.4]; for (const r of rings) { circle(x, C, k, r); x.stroke(); }
        for (let i = 1; i < rings.length; i++) { const n = Math.round(rings[i] * 2.2); for (let j = 0; j < n; j++) { const a = (j + 0.5 * (i % 2)) / n * TAU; x.beginPath(); x.moveTo(...pol(C, k, rings[i - 1], a)); x.lineTo(...pol(C, k, rings[i], a)); x.stroke(); } }
        x.fillStyle = "rgba(210,190,255,.07)"; x.fillRect(C - 0.75 * k, C + 2.6 * k, 1.5 * k, (R0 - 2.6) * k);
        noise(x, rr, 3000, 0.015, 0.03, TQ, TQ, 3 * lw);
      },
      glow(x, C, k, lw) {
        [[1.25, "#c8a6ff"], [2.2, "#62f0e0"], [3.4, "#c8a6ff"], [4.8, "#62f0e0"], [6.9, "#c8a6ff"], [10.7, "#62f0e0"]].forEach(([r, c], i) => {
          x.strokeStyle = c; x.globalAlpha = 0.55; x.lineWidth = 2.6 * lw; circle(x, C, k, r); x.stroke(); x.globalAlpha = 0.9; dots(x, C, k, r, Math.round(r * 3), 0.045, c, i * 0.37); });
        x.globalAlpha = 0.75; x.fillStyle = "#d8c4ff"; x.beginPath();
        for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 0.32 : (i % 4 ? 0.7 : 1.05); x[i ? "lineTo" : "moveTo"](...pol(C, k, r, a)); } x.fill();
        x.globalAlpha = 1; x.fillStyle = "#ffffff"; circle(x, C, k, 0.12); x.fill();
        x.globalAlpha = 0.9; x.fillStyle = "#7ff6ea"; for (let z = 2.9; z < R0 - 0.2; z += 0.45) { x.beginPath(); x.arc(C, C + z * k, (z % 1.8 < 0.45 ? 0.07 : 0.04) * k, 0, TAU); x.fill(); }
        x.globalAlpha = 1;
      },
      wall: { emissive: 0xffffff, ei: 1.3, rough: 0.3, metal: 0.4, paint(x, e, rr) {
        const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "#3a2c60"); g.addColorStop(1, "#1e163a"); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(220,200,255,${0.03 + rr() * 0.06})`; x.beginPath(); x.moveTo(rr() * 512, rr() * 150); x.lineTo(rr() * 512, rr() * 150); x.lineTo(rr() * 512, rr() * 150); x.fill(); }
        for (const cx of [128, 384]) {   /* two pointed arches per panel, like the Veil temple doors */
          const arch = p => { p.beginPath(); p.moveTo(cx - 92, 432); p.lineTo(cx - 92, 300); p.quadraticCurveTo(cx - 90, 238, cx, 205); p.quadraticCurveTo(cx + 90, 238, cx + 92, 300); p.lineTo(cx + 92, 432); };
          arch(x); x.fillStyle = "#18112e"; x.fill(); x.strokeStyle = "rgba(215,195,255,.55)"; x.lineWidth = 4; x.stroke();
          arch(e); e.strokeStyle = "rgba(120,240,225,.45)"; e.lineWidth = 3; e.stroke();
          x.fillStyle = "rgba(200,170,255,.5)"; x.beginPath(); x.arc(cx, 290, 10, 0, TAU); x.fill(); e.fillStyle = "rgba(200,170,255,.6)"; e.beginPath(); e.arc(cx, 290, 8, 0, TAU); e.fill();
        }
        x.fillStyle = "#0f0a20"; x.fillRect(0, 448, 512, 64);
        x.fillStyle = "#8ff6ea"; x.fillRect(0, 172, 512, 8); e.fillStyle = "#62f0e0"; e.fillRect(0, 170, 512, 12);
      } },
      up: 0x1a1336, dark: 0x2a2148, sill: 0x62f0e0, glass: 0xc8b0ff,
      crystal: () => new THREE.MeshStandardMaterial({ color: 0xcdb6ff, emissive: 0x5a30c0, emissiveIntensity: 0.65, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.86 }),
      mullion(a, dark, i) {
        const m = this.mat || (this.mat = this.crystal()), geo = this.geo.sh || (this.geo.sh = new THREE.OctahedronGeometry(0.3, 0));
        const s = at(new THREE.Mesh(geo, m), Math.sin(a) * (R0 - 0.2), 4.35, Math.cos(a) * (R0 - 0.2)); s.scale.set(0.55, 4.3, 0.55); s.rotation.y = a + Math.PI / 4;
        if (i % 3 === 0) { const t = at(new THREE.Mesh(geo, m), Math.sin(a) * (R0 - 0.3), 0.5, Math.cos(a) * (R0 - 0.3)); t.scale.set(0.6, 2.2, 0.6); t.rotation.set(0.2, a, 0.15); }
      },
      sky() {
        sky(x => { const rr = RNG(12);
          vgrad(x, [[0, "#06031a"], [0.35, "#140a3a"], [0.5, "#2d1a62"], [0.56, "#1e1248"], [1, "#07041a"]]);
          /* the milky band, sweeping down from the left */
          for (let i = 0; i < 160; i++) { const t = rr(), cx = t * 2048, cy = 150 + t * 330 + (rr() - 0.5) * 140; const r = 30 + rr() * 110, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, i % 3 ? "rgba(170,130,255,.08)" : "rgba(240,220,255,.08)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
          for (let i = 0; i < 1600; i++) { const t = rr(), s = 0.5 + rr() ** 3 * 2; x.fillStyle = `rgba(235,225,255,${0.3 + rr() * 0.7})`; x.fillRect(t * 2048, 150 + t * 330 + (rr() - 0.5) * 120, s, s); }
          starfield(x, rr, 1500, b => `${225 + b * 30},${215 + b * 35},255`, 0, 600);
          /* aurora curtains in teal */
          for (const x0 of [180, 1180, 1660]) for (let i = 0; i < 150; i++) { const px = x0 + i * 3 + Math.sin(i * 0.07) * 60, top = 150 + Math.sin(i * 0.05 + x0) * 50, g = x.createLinearGradient(0, top, 0, top + 300); g.addColorStop(0, "rgba(80,240,220,0)"); g.addColorStop(0.35, "rgba(90,245,225,.10)"); g.addColorStop(1, "rgba(60,200,200,0)"); x.fillStyle = g; x.fillRect(px, top, 3, 300); }
          /* crystal spires along the horizon */
          x.fillStyle = "#130c2c"; for (let i = 0; i < 90; i++) { const px = rr() * 2048, w = 6 + rr() * 14, hgt = 10 + rr() ** 2 * 110; x.beginPath(); x.moveTo(px - w, 560); x.lineTo(px, 560 - hgt); x.lineTo(px + w, 560); x.fill(); }
          x.fillStyle = "#0c0820"; x.fillRect(0, 558, 2048, 466);
        });
        const p = planet({ r: 15, pos: [8, 24, -84], w: 512, tilt: 0.1, halo: [215, 200, 255], spin: 0.002, rough: 1,
          paint(x, w, h) { const rr = RNG(4); x.fillStyle = "#cdc4e4"; x.fillRect(0, 0, w, h); clouds2(x, rr, w, h, 60, ["rgba(150,135,190,.35)", "rgba(255,255,255,.25)"]); craters(x, rr, w, h, 90, "rgba(140,125,175,.5)", "rgba(250,245,255,.5)"); } });
        /* the orbit rings drawn around the moon in the Veil art */
        const ringsMat = r => new THREE.MeshBasicMaterial({ color: 0xf2ecff, transparent: true, opacity: 0.3 - r * 0.004, side: THREE.DoubleSide, fog: false, depthWrite: false });
        for (const r of [20, 24, 28.5, 33, 38]) { const m = at(new THREE.Mesh(new THREE.RingGeometry(r, r + 0.18, 128), ringsMat(r)), ...p.position.toArray()); m.lookAt(0, 3, 0); }
        const beam = at(new THREE.Mesh(new THREE.PlaneGeometry(0.25, 70), new THREE.MeshBasicMaterial({ color: 0xf2ecff, transparent: true, opacity: 0.18, fog: false, depthWrite: false })), p.position.x, p.position.y - 30, p.position.z); beam.lookAt(0, beam.position.y, 0);
        sun(0xe8dcff, 1.0, p);
      },
      ceiling(dark) {
        ceilingDisc(0x140e2a); ribs(metal(0x3a2e66, 0.3, 0.6), 16, 0.12, 0.2);
        const orb = add(new THREE.Group()); orb.position.y = H0 - 0.95;
        at(new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 20), glow(0xefe6ff)), 0, 0, 0, orb);
        const halo = at(new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(200, 170, 255, 0.3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })), 0, 0, 0, orb); halo.scale.setScalar(2.2);
        const rings = [[0.8, 0x62f0e0, 0.4], [1.15, 0xc8a6ff, -0.7], [1.5, 0x62f0e0, 1.1]].map(([r, c, t]) => { const m = at(new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 6, 96), glow(c)), 0, 0, 0, orb); m.rotation.set(Math.PI / 2 + t * 0.3, t, 0); return m; });
        const moonlet = at(new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), glow(0xffffff)), 1.15, 0, 0, orb);
        anims.push((dt, now) => { rings.forEach((m, i) => { m.rotation.z += dt * (0.2 + i * 0.12) * (i % 2 ? -1 : 1); }); const t = now / 2600; moonlet.position.set(Math.cos(t) * 1.15, Math.sin(t) * 0.3, Math.sin(t) * 1.15); });
        at(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.55, 4), glow(0xc8a6ff)), 0, H0 - 0.3, 0);
        hoop(8.2, 0.035, glow(0xc8a6ff), H0 - 0.2, 160); hoop(4.0, 0.03, glow(0x62f0e0), H0 - 0.15, 120);
        const m = this.mat || (this.mat = this.crystal()), geo = new THREE.OctahedronGeometry(0.22, 0), fl = [];
        for (let i = 0; i < (phone ? 3 : 7); i++) { const c = at(new THREE.Mesh(geo, m), 0, 0, 0); c.scale.set(0.7, 1.8, 0.7); fl.push([c, i / (phone ? 3 : 7) * TAU]); }
        anims.push((dt, now) => { for (const [c, a0] of fl) { const a = a0 + now / 26000; c.position.set(Math.sin(a) * 5.6, 5.95 + Math.sin(now / 1500 + a0 * 3) * 0.14, Math.cos(a) * 5.6); c.rotation.y += dt * 0.6; } });
      },
      props() {
        const m = this.mat || (this.mat = this.crystal()), geo = new THREE.OctahedronGeometry(0.3, 0), rock = metal(0x2a1f48, 0.5, 0.3);
        const veilMat = new THREE.MeshBasicMaterial({ map: (() => { const c = cnv(64, 256), x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "rgba(80,240,220,0)"); g.addColorStop(0.3, "rgba(90,240,225,.55)"); g.addColorStop(0.7, "rgba(170,130,255,.4)"); g.addColorStop(1, "rgba(170,130,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 256); return ctex(c); })(), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false });
        gapSpots().forEach((a, i) => {
          const g = add(placeAt(new THREE.Group(), a, 11.05)), rr = RNG(i * 13 + 3);
          const base = at(new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), rock), 0, 0.05, 0, g); base.scale.set(1, 0.4, 1);
          const n = phone ? 3 : 5; for (let c = 0; c < n; c++) { const h = 0.8 + rr() * 1.6, s = at(new THREE.Mesh(geo, m), (rr() - 0.5) * 0.6, h * 0.45, (rr() - 0.5) * 0.5, g); s.scale.set(0.55 + rr() * 0.3, h * 1.6, 0.55 + rr() * 0.3); s.rotation.set((rr() - 0.5) * 0.6, rr() * 3, (rr() - 0.5) * 0.6); }
          if (i % 2) { const f = at(new THREE.Mesh(geo, m), 0, 2.9, 0, g); f.scale.set(0.6, 1.3, 0.6); spinners.push(f); const pr = at(new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.02, 6, 48), glow(0x62f0e0)), 0, 2.9, 0, g); pr.rotation.x = Math.PI / 2; }
          block(g.position.x, g.position.z, 0.8);
          /* a soft aurora curtain on the window above */
          const v = placeAt(new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.1), veilMat), a, R0 - 0.3); v.position.y = 4.35; v.rotation.y = a; add(v);
        });
        anims.push((dt, now) => { veilMat.opacity = 0.38 + 0.14 * Math.sin(now / 1700); });
      },
      lights: [[0xd8c4ff, 30], [0x7ff0e0, 18]],
      stall: { counter: 0x3a2f5c, back: 0x271f46, bg: "#1b1434", fg: "#f2eaff" }
    },

    /* MERIDIAN: a gold-lit trade hall, navy marble with gold inlay, light lines across the ceiling, a market ticker,
       and the dockyard towers and ringed gas giant outside */
    meridian: {
      bg: 0x02040c, fog: [0x0a0e1a, 18, 72], hemi: [0xffe2b4, 0x10141e, 1.0], key: [0xfff0d2, 2.4], rim: [0xffb44a, 1.1],
      floorMat: { roughness: 0.42, metalness: 0.22, ei: 1.35 },
      floor(x, C, k, lw, rr) {
        x.fillStyle = "#0b1120"; x.fillRect(0, 0, TQ, TQ);
        x.save(); x.translate(C, C); x.rotate(Math.PI / 4); const s = 1.5 * k, n = Math.ceil(R0 * 1.5 * k / s);
        for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) { const v = (i + j) & 1 ? 30 : 21, d = rr() * 6; x.fillStyle = `rgb(${v + d},${v + 8 + d},${v + 26 + d})`; x.fillRect(i * s, j * s, s, s); }
        x.strokeStyle = "rgba(160,120,55,.4)"; x.lineWidth = 2 * lw; for (let i = -n; i <= n; i++) { x.beginPath(); x.moveTo(i * s, -n * s); x.lineTo(i * s, n * s); x.stroke(); x.beginPath(); x.moveTo(-n * s, i * s); x.lineTo(n * s, i * s); x.stroke(); }
        x.restore();
        for (let i = 0; i < 50; i++) { x.strokeStyle = `rgba(255,215,140,${0.02 + rr() * 0.05})`; x.lineWidth = (1 + rr() * 2) * lw; const p = () => [rr() * TQ, rr() * TQ]; x.beginPath(); x.moveTo(...p()); x.bezierCurveTo(...p(), ...p(), ...p()); x.stroke(); }
        x.fillStyle = "#0a0f1c"; circle(x, C, k, 2.6); x.fill();
        x.fillStyle = "rgba(20,28,48,.9)"; x.fillRect(C - 0.8 * k, C + 2.6 * k, 1.6 * k, (R0 - 2.6) * k);
      },
      glow(x, C, k, lw) {
        const gold = "#ffc860"; x.strokeStyle = gold; x.fillStyle = gold;
        x.globalAlpha = 0.85; x.beginPath();   /* the compass rose */
        for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, r = i % 8 === 0 ? 2.35 : i % 4 === 0 ? 1.7 : i % 2 === 0 ? 1.2 : 0.85, w = 0.09; x.moveTo(...pol(C, k, 0.2, a - w)); x.lineTo(...pol(C, k, r, a)); x.lineTo(...pol(C, k, 0.2, a + w)); }
        x.fill();
        for (const [r, w, al] of [[2.45, 2, 0.8], [2.62, 5, 0.9], [6.9, 1.5, 0.35], [10.45, 4, 0.7], [12.5, 6, 0.6]]) { x.globalAlpha = al; x.lineWidth = w * lw; circle(x, C, k, r); x.stroke(); }
        x.globalAlpha = 0.3; x.lineWidth = 2.5 * lw; for (const s of SPOTS) if (s.ang !== undefined && s.kind !== "airlock") { const a = s.ang * deg; x.beginPath(); x.moveTo(...pol(C, k, 2.7, a)); x.lineTo(...pol(C, k, 7.3, a)); x.stroke(); }
        x.globalAlpha = 0.75; x.lineWidth = 2.5 * lw; for (const sd of [-0.8, 0.8]) { x.beginPath(); x.moveTo(C + sd * k, C + 2.62 * k); x.lineTo(C + sd * k, C + R0 * k); x.stroke(); }
        x.globalAlpha = 0.9; for (let i = 0; i < 40; i++) { const [px, py] = pol(C, k, 6.9, i / 40 * TAU), d = 0.07 * k; x.beginPath(); x.moveTo(px, py - d); x.lineTo(px + d, py); x.lineTo(px, py + d); x.lineTo(px - d, py); x.fill(); }
        x.globalAlpha = 1;
      },
      wall: { emissive: 0xffffff, ei: 1.3, rough: 0.35, metal: 0.7, paint(x, e) {
        x.fillStyle = "#0e1526"; x.fillRect(0, 0, 512, 512);
        const panel = (px, py, w, h) => { const g = x.createLinearGradient(px, py, px, py + h); g.addColorStop(0, "#1c2640"); g.addColorStop(1, "#111a2e"); x.fillStyle = g; x.fillRect(px, py, w, h); x.strokeStyle = "#9c7634"; x.lineWidth = 4; x.strokeRect(px + 6, py + 6, w - 12, h - 12); };
        panel(8, 8, 496, 152); panel(8, 200, 240, 230); panel(264, 200, 240, 230);
        x.fillStyle = "#0a0f1c"; x.fillRect(0, 446, 512, 66); x.fillStyle = "#9c7634"; x.fillRect(0, 446, 512, 5);
        x.fillStyle = "#ffd27a"; x.fillRect(0, 172, 512, 8); e.fillStyle = "#ffbe50"; e.fillRect(0, 170, 512, 12);
        for (const cx of [128, 384]) { x.fillStyle = "#ffd890"; x.fillRect(cx - 14, 300, 28, 40); e.fillStyle = "#ffc860"; e.fillRect(cx - 12, 302, 24, 36); e.globalAlpha = 0.3; e.fillRect(cx - 30, 290, 60, 60); e.globalAlpha = 1; }
        e.fillStyle = "rgba(255,190,80,.35)"; e.fillRect(0, 446, 512, 4);
      } },
      up: 0x0e1526, dark: 0x1a2236, sill: 0xffc860, glass: 0xffd8a0,
      mullion(a, dark, i) {
        const brass = this.brass || (this.brass = metal(0xb08a40, 0.3, 0.9));
        const c = at(new THREE.Mesh(this.geo.col || (this.geo.col = new THREE.CylinderGeometry(0.09, 0.09, 2.1, 10)), brass), Math.sin(a) * (R0 - 0.12), 4.35, Math.cos(a) * (R0 - 0.12)); c.rotation.y = a;
        if (i % 2 === 0) at(new THREE.Mesh(this.geo.cap || (this.geo.cap = new THREE.SphereGeometry(0.06, 8, 6)), glow(0xffd27a)), Math.sin(a) * (R0 - 0.22), 5.25, Math.cos(a) * (R0 - 0.22));
      },
      sky() {
        sky(x => { const rr = RNG(21);
          vgrad(x, [[0, "#01030a"], [0.4, "#040a1c"], [0.53, "#0c1630"], [0.6, "#050912"], [1, "#020409"]]);
          for (let i = 0; i < 70; i++) { const t = rr(), cx = t * 2048, cy = 520 - t * 360 + (rr() - 0.5) * 90, r = 40 + rr() * 120, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, "rgba(160,170,210,.06)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
          starfield(x, rr, 2600, b => `${235 + b * 20},${235 + b * 20},${220 + b * 35}`, 0, 620);
          /* the golden light lines of the trade lanes */
          x.lineCap = "round";
          for (let i = 0; i < 26; i++) { const y0 = 120 + rr() * 380, y1 = 120 + rr() * 380, x0 = rr() * 2048, len = 500 + rr() * 900; x.strokeStyle = `rgba(255,200,100,${0.18 + rr() * 0.3})`; x.lineWidth = 0.8 + rr() * 1.6;
            x.beginPath(); x.moveTo(x0, y0); x.quadraticCurveTo(x0 + len / 2, (y0 + y1) / 2 - 80 + rr() * 160, x0 + len, y1); x.stroke();
            x.fillStyle = "rgba(255,225,150,.95)"; for (let d = 0; d < 6; d++) { const t = rr(), px = x0 + len * t, py = y0 + (y1 - y0) * t; x.beginPath(); x.arc(px, py, 1.6 + rr() * 1.6, 0, TAU); x.fill(); } }
          /* a gold-lit city of towers and cranes on the horizon */
          let px = 0; while (px < 2048) { const w = 8 + rr() * 26, hgt = 14 + rr() ** 2 * 150; x.fillStyle = "#04070f"; x.fillRect(px, 560 - hgt, w, hgt + 4); if (rr() < 0.35) { x.beginPath(); x.moveTo(px, 560 - hgt); x.lineTo(px + w / 2, 560 - hgt - 30 - rr() * 40); x.lineTo(px + w, 560 - hgt); x.fill(); }
            x.fillStyle = "rgba(255,200,90,.85)"; for (let q = 0; q < hgt / 6; q++) if (rr() < 0.45) x.fillRect(px + 2 + rr() * (w - 4), 560 - hgt + rr() * hgt, 1.6, 1.6); px += w + rr() * 6; }
          for (let c = 0; c < 9; c++) { const cx = rr() * 2048, h = 90 + rr() * 60; x.strokeStyle = "rgba(255,190,90,.7)"; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, 562); x.lineTo(cx, 562 - h); x.lineTo(cx + 70 + rr() * 50, 562 - h + 8); x.moveTo(cx, 562 - h); x.lineTo(cx - 25, 562 - h + 6); x.stroke(); }
          x.fillStyle = "#03060d"; x.fillRect(0, 560, 2048, 464);
          for (let i = 0; i < 400; i++) { x.fillStyle = `rgba(255,200,100,${rr() * 0.25})`; x.fillRect(rr() * 2048, 566 + rr() ** 2 * 200, 1 + rr() * 8, 1); }
        });
        const p = planet({ r: 32, pos: [56, 25, -82], tilt: -0.25, halo: [255, 190, 100], rough: 1, spin: 0.003,
          paint(x, w, h) { const rr = RNG(8), pal = ["#e8b25a", "#c98a3a", "#f2cf88", "#a86a2a", "#dca050", "#b8783a", "#f0c070"];
            for (let y = 0; y < h; y++) { const t = y / h, b = Math.floor((t * 22 + Math.sin(t * 40) * 0.6)); x.fillStyle = pal[(b % pal.length + pal.length) % pal.length]; x.fillRect(0, y, w, 1); }
            for (let i = 0; i < 900; i++) { const y = rr() * h, l = 20 + rr() * 160; x.strokeStyle = `rgba(${rr() < 0.5 ? "255,235,190" : "120,70,30"},${0.08 + rr() * 0.12})`; x.lineWidth = 1 + rr() * 3; x.beginPath(); x.moveTo(rr() * w, y); x.bezierCurveTo(rr() * w, y + (rr() - 0.5) * 8, rr() * w, y + (rr() - 0.5) * 8, rr() * w, y); x.stroke(); }
            const sx = w * 0.62, sy = h * 0.6; for (let r = 40; r > 2; r -= 3) { x.strokeStyle = r % 6 ? "rgba(255,230,170,.35)" : "rgba(150,90,40,.45)"; x.lineWidth = 2; x.beginPath(); x.ellipse(sx, sy, r * 1.5, r * 0.75, 0, 0, TAU); x.stroke(); } } });
        planetRing(p, 41, 66, x => { const rr = RNG(3); for (let i = 0; i < 512; i++) { const a = (0.25 + rr() * 0.6) * (i < 40 || i > 490 ? 0.3 : 1) * (i > 250 && i < 270 ? 0.15 : 1); x.fillStyle = `rgba(${230 + rr() * 25},${180 + rr() * 50},${100 + rr() * 60},${a})`; x.fillRect(i, 0, 1, 4); } }, -0.25, 0.5, 0.9);
        sun(0xffe0b0, 1.1, p);
        /* dockyard towers in space, lit gold */
        const twMat = (() => { const c = cnv(64, 256), x = c.getContext("2d"), rr = RNG(2); x.fillStyle = "#070b16"; x.fillRect(0, 0, 64, 256); for (let i = 0; i < 160; i++) { x.fillStyle = `rgba(255,${190 + rr() * 50},90,${0.5 + rr() * 0.5})`; x.fillRect(4 + Math.floor(rr() * 7) * 8, Math.floor(rr() * 42) * 6, 4, 2); } return new THREE.MeshBasicMaterial({ map: ctex(c), fog: false }); })();
        for (const [a, d, h] of [[-0.5, 72, 30], [-0.15, 88, 44], [0.35, 80, 26], [2.2, 75, 38], [3.0, 90, 50], [4.2, 70, 28]]) { const t = at(new THREE.Mesh(new THREE.BoxGeometry(3, h, 3), twMat), Math.sin(a) * d, h / 2 - 12, -Math.cos(a) * d); t.rotation.y = a; }
      },
      ceiling(dark) {
        ceilingDisc(0x0a1020); const brass = metal(0xb08a40, 0.3, 0.9); ribs(brass, 16, 0.12, 0.2);
        hoop(4.2, 0.06, brass, H0 - 0.12); hoop(8.4, 0.06, brass, H0 - 0.12, 160); hoop(8.25, 0.025, glow(0xffc860), H0 - 0.22, 160);
        /* golden light lines from wall to wall, with bright beads */
        const rr = RNG(44), pts = [], beads = [];
        for (let i = 0; i < 20; i++) { const a = rr() * TAU, b = a + 1.6 + rr() * 2.6, ya = H0 - 0.05 - rr() * 0.4, yb = H0 - 0.05 - rr() * 0.4, A = [Math.sin(a) * (R0 - 0.3), ya, Math.cos(a) * (R0 - 0.3)], B = [Math.sin(b) * (R0 - 0.3), yb, Math.cos(b) * (R0 - 0.3)]; pts.push(...A, ...B); for (let d = 0; d < 2; d++) { const t = rr(); beads.push(A.map((v, m) => v + (B[m] - v) * t)); } }
        const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffc860, transparent: true, opacity: 0.85 })));
        const bg = new THREE.SphereGeometry(0.045, 8, 6), bm = glow(0xfff0c0); for (const b of beads) at(new THREE.Mesh(bg, bm), ...b);
        /* the market ticker, turning slowly */
        const c = cnv(2048, 64), x = c.getContext("2d"); x.fillStyle = "#0a1020"; x.fillRect(0, 0, 2048, 64); x.font = "700 34px system-ui, sans-serif"; x.textBaseline = "middle";
        const items = [["COBALT", "34", 1], ["IRIDIUM", "212", 0], ["HELIUM-3", "88", 1], ["NEUTRONIUM", "940", 1], ["TITANIUM", "41", 0], ["VOID SILK", "1,320", 1], ["CRYO ICE", "12", 0], ["PLATINUM", "175", 1]];
        let px = 20; for (const [n, v, up] of items) { x.fillStyle = "#ffe2a0"; x.fillText(n, px, 34); px += x.measureText(n).width + 14; x.fillStyle = up ? "#7fe39a" : "#ff8a7a"; const t = v + (up ? " ▲" : " ▼"); x.fillText(t, px, 34); px += x.measureText(t).width + 18; x.fillStyle = "#9c7634"; x.fillText("◆", px, 34); px += 44; }
        x.fillStyle = "#ffc860"; x.fillRect(0, 0, 2048, 3); x.fillRect(0, 61, 2048, 3);
        const tt = ctex(c); tt.wrapS = THREE.RepeatWrapping; tt.repeat.x = 2;
        const tk = at(new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.42, 64, 1, true), new THREE.MeshBasicMaterial({ map: tt, side: THREE.DoubleSide })), 0, H0 - 0.62, 0);
        anims.push(dt => { tt.offset.x = (tt.offset.x + dt * 0.012) % 1; });
        for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.3; at(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 6), brass), Math.sin(a) * 2.3, H0 - 0.2, Math.cos(a) * 2.3); }
        at(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 0.4, 32), brass), 0, H0 - 0.2, 0);
        const cg = at(new THREE.Mesh(new THREE.CircleGeometry(0.85, 32), glow(0xffe2a0)), 0, H0 - 0.41, 0); cg.rotation.x = Math.PI / 2;
        tk.renderOrder = 1;
      },
      props() {
        const brass = metal(0xb08a40, 0.3, 0.9), lamp = glow(0xffe0a0);
        const stencil = (bg, fg, word) => x => { x.fillStyle = bg; x.fillRect(0, 0, 128, 128); x.strokeStyle = "#b08a40"; x.lineWidth = 8; x.strokeRect(4, 4, 120, 120); x.lineWidth = 3; x.beginPath(); x.moveTo(8, 8); x.lineTo(120, 120); x.stroke(); x.fillStyle = fg; x.font = "700 17px system-ui, sans-serif"; x.textAlign = "center"; x.fillText(word, 64, 70); };
        gapSpots().forEach((a, i) => {
          if (i % 2 === 0) crateStack(a, [stencil("#13304a", "#ffd27a", "MERIDIAN"), stencil("#3a2a14", "#ffe6b0", "VALDORO"), stencil("#1d2b24", "#ffd27a", "FRAGILE")]);
          else { const g = add(placeAt(new THREE.Group(), a, 11.1));   /* a brass lamp post */
            at(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.6, 10), brass), 0, 1.3, 0, g); at(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.14, 12), brass), 0, 0.07, 0, g);
            at(new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 10), lamp), 0, 2.72, 0, g); at(new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 6, 24), brass), 0, 2.72, 0, g).rotation.x = Math.PI / 2;
            const h = at(new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(255, 200, 110, 0.2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })), 0, 2.72, 0, g); h.scale.setScalar(0.9);
            block(g.position.x, g.position.z, 0.45); }
        });
      },
      lights: [[0xffd590, 30], [0xffc070, 18]],
      stall: { counter: 0x1b2438, back: 0x131a2c, bg: "#0b1120", fg: "#ffe6b0" }
    },

    /* NEUTRAL 1, THE FRONTIER OUTPOST: tread-plate steel, hazard stripes, pipes and cables, crates and barrels, a big fan,
       and an asteroid field outside */
    outpost: {
      bg: 0x050605, fog: [0x111511, 16, 66], hemi: [0xdce8da, 0x2a2418, 1.0], key: [0xf4ffe8, 2.3], rim: [0x9ad0a6, 0.9],
      floorMat: { roughness: 0.5, metalness: 0.72, ei: 1.25 },
      floor(x, C, k, lw, rr) {
        x.fillStyle = "#2a2e32"; x.fillRect(0, 0, TQ, TQ);
        const s = 2 * k, n = Math.ceil(TQ / s);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 40 + rr() * 9; x.fillStyle = `rgb(${v},${v + 3},${v + 6})`; x.fillRect(i * s, j * s, s, s); }
        x.strokeStyle = "rgba(0,0,0,.28)"; x.lineWidth = 2.2 * lw; const d = 0.22 * k;
        for (let px = 0; px < TQ; px += d) for (let py = 0; py < TQ; py += d) { const f = ((px / d | 0) + (py / d | 0)) & 1; x.beginPath(); if (f) { x.moveTo(px + d * 0.2, py + d * 0.5); x.lineTo(px + d * 0.5, py + d * 0.2); } else { x.moveTo(px + d * 0.5, py + d * 0.8); x.lineTo(px + d * 0.8, py + d * 0.5); } x.stroke(); }
        x.strokeStyle = "#15181b"; x.lineWidth = 4 * lw; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, TQ); x.stroke(); x.beginPath(); x.moveTo(0, i * s); x.lineTo(TQ, i * s); x.stroke(); }
        x.fillStyle = "#5a6066"; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) for (const [ox, oy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { x.beginPath(); x.arc(i * s + ox * 0.12 * k, j * s + oy * 0.12 * k, 0.03 * k, 0, TAU); x.fill(); }
        for (let i = 0; i < 26; i++) { const cx = rr() * TQ, cy = rr() * TQ, r = (0.3 + rr() * 0.9) * k, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, "rgba(10,8,5,.35)"); g.addColorStop(1, "rgba(10,8,5,0)"); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); }
        const stripes = (clip, ang = Math.PI / 4) => { x.save(); clip(); x.clip(); x.translate(C, C); x.rotate(ang); const w = 0.25 * k; for (let i = -TQ; i < TQ; i += 2 * w) { x.fillStyle = "#e0b422"; x.fillRect(i, -TQ, w, 2 * TQ); x.fillStyle = "#16171a"; x.fillRect(i + w, -TQ, w, 2 * TQ); } x.restore(); };
        for (const sd of [-1, 1]) stripes(() => { x.beginPath(); x.rect(C + (sd > 0 ? 0.62 : -0.92) * k, C + 2.6 * k, 0.3 * k, (R0 - 2.6) * k); });
        stripes(() => { x.beginPath(); x.arc(C, C, 2.55 * k, 0, TAU); x.arc(C, C, 2.25 * k, 0, TAU, true); });
        x.fillStyle = "#24282c"; circle(x, C, k, 2.25); x.fill();
        x.fillStyle = "#e0b422"; x.font = `700 ${0.42 * k}px system-ui, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("BAY 07", C, C + 1.6 * k);
      },
      glow(x, C, k, lw) {
        x.fillStyle = "#a8ff7a";
        for (let z = 3.0; z < R0 - 0.3; z += 0.8) for (const sd of [-0.48, 0.48]) x.fillRect(C + (sd - 0.06) * k, C + (z - 0.03) * k, 0.12 * k, 0.06 * k);
        x.globalAlpha = 0.8; dots(x, C, k, 6.9, 36, 0.035, "#a8ff7a"); dots(x, C, k, 10.6, 40, 0.04, "#ffb040", 0.5);
        x.globalAlpha = 0.5; x.strokeStyle = "#a8ff7a"; x.lineWidth = 2 * lw; circle(x, C, k, 2.2); x.stroke(); x.globalAlpha = 1;
      },
      wall: { emissive: 0xffffff, ei: 1.2, rough: 0.55, metal: 0.7, paint(x, e, rr) {
        x.fillStyle = "#3a3f45"; x.fillRect(0, 0, 512, 512);
        for (const [y0, y1] of [[0, 160], [200, 446]]) for (let y = y0; y < y1; y += 62) { const v = 52 + rr() * 10; x.fillStyle = `rgb(${v},${v + 4},${v + 9})`; x.fillRect(2, y + 2, 508, Math.min(58, y1 - y - 4)); x.fillStyle = "#6a7178"; for (let bx = 12; bx < 512; bx += 50) { x.beginPath(); x.arc(bx, y + 8, 3, 0, TAU); x.fill(); } }
        x.fillStyle = "#24282d"; x.fillRect(0, 160, 512, 40);
        x.save(); x.beginPath(); x.rect(0, 452, 512, 60); x.clip(); for (let i = -64; i < 576; i += 64) { x.fillStyle = "#e0b422"; x.beginPath(); x.moveTo(i, 512); x.lineTo(i + 32, 512); x.lineTo(i + 92, 452); x.lineTo(i + 60, 452); x.fill(); } x.restore();
        x.fillStyle = "#16181b"; x.fillRect(0, 446, 512, 6);
        x.fillStyle = "#e4ffd8"; x.fillRect(0, 173, 512, 7); e.fillStyle = "#cfffc0"; e.fillRect(0, 171, 512, 11);
        x.fillStyle = "#2a2e33"; x.fillRect(360, 230, 110, 70); x.fillStyle = "#e0b422"; x.font = "700 18px system-ui, sans-serif"; x.save(); x.scale(-1, 1); x.fillText("⚠ AIRTIGHT", -462, 270); x.restore();   /* the wall is seen from inside, so its writing is drawn mirrored */
        for (const [cx, c] of [[380, "#ff4a3a"], [400, "#6aff5a"], [420, "#6aff5a"]]) { e.fillStyle = c; e.fillRect(cx, 310, 8, 8); x.fillStyle = c; x.fillRect(cx, 310, 8, 8); }
      } },
      up: 0x23272b, dark: 0x30353a, sill: 0xb8ff9a, glass: 0xc8e0c8,
      mullion(a, dark, i) {
        const g = add(new THREE.Group()); g.position.set(Math.sin(a) * (R0 - 0.14), 0, Math.cos(a) * (R0 - 0.14)); g.rotation.y = a;
        const box = this.geo.ib || (this.geo.ib = new THREE.BoxGeometry(0.34, 2.1, 0.08)); at(new THREE.Mesh(box, dark), 0, 4.35, -0.13, g); at(new THREE.Mesh(box, dark), 0, 4.35, 0.13, g);
        at(new THREE.Mesh(this.geo.web || (this.geo.web = new THREE.BoxGeometry(0.08, 2.1, 0.26)), dark), 0, 4.35, 0, g);
        if (i % 2 === 0) at(new THREE.Mesh(this.geo.y || (this.geo.y = new THREE.BoxGeometry(0.35, 0.12, 0.3)), metal(0xe0b422, 0.5, 0.4)), 0, 3.6, 0, g);
      },
      sky() {
        sky(x => { const rr = RNG(66);
          vgrad(x, [[0, "#040504"], [0.42, "#0e110e"], [0.52, "#1c1a14"], [0.6, "#0a0b0a"], [1, "#040404"]]);
          clouds(x, rr, 70, 200, 620, ["rgba(150,110,60,.08)", "rgba(60,120,110,.07)", "rgba(110,80,50,.1)", "rgba(0,0,0,.2)"], 80, 260);
          starfield(x, rr, 2000, b => `${220 + b * 35},${225 + b * 30},${210 + b * 30}`);
        });
        planet({ r: 20, pos: [-52, 20, -76], w: 512, tilt: 0.4, halo: [200, 180, 150], spin: 0.002,
          paint(x, w, h) { const rr = RNG(15); x.fillStyle = "#6a6058"; x.fillRect(0, 0, w, h); clouds2(x, rr, w, h, 80, ["rgba(90,75,60,.4)", "rgba(140,125,110,.3)"]); craters(x, rr, w, h, 140, "rgba(60,52,46,.6)", "rgba(170,160,145,.5)"); } });
        sun(0xfff0d8, 1.1);
        /* the asteroid field, drifting */
        const n = phone ? 60 : 150, geo = new THREE.IcosahedronGeometry(1, 0), mat = new THREE.MeshStandardMaterial({ color: 0x6e645a, roughness: 1, flatShading: true, fog: false });
        const ast = add(new THREE.InstancedMesh(geo, mat, n)), rr = RNG(5), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
        for (let i = 0; i < n; i++) { const a = rr() * TAU, d = 34 + rr() * 60; v.set(Math.sin(a) * d, -8 + rr() * 36, Math.cos(a) * d); e.set(rr() * 3, rr() * 3, rr() * 3); q.setFromEuler(e); const sc = 0.5 + rr() ** 2 * 3.2; s.set(sc, sc * (0.6 + rr() * 0.6), sc * (0.7 + rr() * 0.5)); m4.compose(v, q, s); ast.setMatrixAt(i, m4); }
        anims.push(dt => { ast.rotation.y += dt * 0.006; });
      },
      ceiling(dark) {
        ceilingDisc(0x191c1f); ribs(dark, 16, 0.22, 0.36);
        for (let i = 0; i < 16; i++) { const a = (i + 0.5) / 16 * TAU, b = at(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 4.2), dark), Math.sin(a) * 6.5, H0 - 0.5, Math.cos(a) * 6.5); b.rotation.y = a; }
        /* a big fan in the middle */
        at(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.3, 32, 1, true), metal(0x30353a, 0.4, 0.8)), 0, H0 - 0.25, 0).material.side = THREE.DoubleSide;
        const fan = add(new THREE.Group()); fan.position.y = H0 - 0.32;
        for (let b = 0; b < 5; b++) { const bl = at(new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.03, 0.34), metal(0x4a5056, 0.4, 0.7)), Math.cos(b / 5 * TAU) * 0.75, 0, Math.sin(b / 5 * TAU) * 0.75, fan); bl.rotation.y = -b / 5 * TAU; bl.rotation.x = 0.35; }
        at(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 16), metal(0xe0b422, 0.5, 0.4)), 0, 0, 0, fan);
        anims.push(dt => { fan.rotation.y += dt * 2.4; });
        /* strip lights, two of them a bit tired */
        const tube = new THREE.BoxGeometry(0.1, 0.06, 2.4), tubes = [];
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.2, m = at(new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ color: 0xeaffea })), Math.sin(a) * 4.8, H0 - 0.55, Math.cos(a) * 4.8); m.rotation.y = a; tubes.push(m); }
        anims.push((dt, now) => { for (const i of [2, 5]) { const on = Math.sin(now / 53 + i) + Math.sin(now / 410 + i * 3) > -1.2; tubes[i].material.color.setHex(on ? 0xeaffea : 0x445044); } });
        /* sagging cables */
        const cm = metal(0x141618, 0.7, 0.3);
        for (let i = 0; i < (phone ? 3 : 6); i++) { const a = i / 6 * TAU + 0.5, b = a + 0.8, A = new THREE.Vector3(Math.sin(a) * (R0 - 0.4), H0 - 0.1, Math.cos(a) * (R0 - 0.4)), B = new THREE.Vector3(Math.sin(b) * 2, H0 - 0.1, Math.cos(b) * 2), M = A.clone().lerp(B, 0.5); M.y -= 0.9;
          add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, M, B), 20, 0.035, 5), cm)); }
        /* pipes along the wall */
        hoop(R0 - 0.28, 0.075, metal(0x6a7076, 0.4, 0.8), 0.35); hoop(R0 - 0.3, 0.06, metal(0xb8743a, 0.35, 0.85), 3.12); hoop(R0 - 0.34, 0.05, metal(0x4a7a5a, 0.5, 0.6), 3.0);
      },
      props() {
        const sten = (bg, fg, word) => x => { x.fillStyle = bg; x.fillRect(0, 0, 128, 128); x.strokeStyle = "rgba(0,0,0,.45)"; x.lineWidth = 6; x.strokeRect(3, 3, 122, 122); x.fillStyle = "rgba(0,0,0,.2)"; for (let i = 0; i < 4; i++) x.fillRect(0, 20 + i * 28, 128, 4); x.fillStyle = fg; x.font = "700 22px system-ui, sans-serif"; x.textAlign = "center"; x.fillText(word, 64, 72); };
        const bar = [0xb83a2a, 0x2a5aa8, 0xd8a420, 0x4a8a4a].map(c => metal(c, 0.45, 0.55)), band = metal(0x2a2d30, 0.5, 0.7);
        gapSpots().forEach((a, i) => {
          if (i % 2 === 0) crateStack(a, [sten("#5a6a3a", "#f0e8c8", "ORE"), sten("#b8642a", "#1a1a1a", "FRAGILE"), sten("#3a4a5a", "#e0b422", "07-B")]);
          else { const g = add(placeAt(new THREE.Group(), a, 11.0)), rr = RNG(i * 7);
            [[-0.35, 0], [0.32, 0.12], [0, -0.38], [0.1, 0.42]].forEach(([lx, lz], n) => { const tip = n === 3 && rr() < 0.7; const b = at(new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.85, 14), bar[(i + n) % 4]), lx, tip ? 0.26 : 0.425, lz, g); if (tip) b.rotation.z = Math.PI / 2;
              for (const y of [-0.25, 0.25]) { const r2 = at(new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.02, 4, 20), band), 0, y, 0, b); r2.rotation.x = Math.PI / 2; } });
            block(g.position.x, g.position.z, 0.85); }
        });
      },
      lights: [[0xe8ffe0, 30], [0xfff0c0, 18]],
      stall: { counter: 0x4a5056, back: 0x353a40, bg: "#1b1f22", fg: "#f2f5e8" }
    },

    /* NEUTRAL 2, THE GLASSHOUSE: pale stone, a boardwalk ring, planters and a tree in the middle, hanging gardens,
       and a glass dome to the stars over an icy world */
    glass: {
      bg: 0x020814, fog: [0x0c1828, 28, 90], hemi: [0xeaf6ff, 0x6a7a68, 1.25], key: [0xffffff, 2.5], rim: [0x8fe8ff, 1.0],
      floorMat: { roughness: 0.5, metalness: 0.05, ei: 1.0 },
      floor(x, C, k, lw, rr) {
        x.fillStyle = "#9aa6b0"; x.fillRect(0, 0, TQ, TQ);
        const s = 1.2 * k, n = Math.ceil(TQ / s);
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const v = 172 + rr() * 16; x.fillStyle = `rgb(${v},${v + 6},${v + 12})`; x.fillRect(i * s + 2 * lw, j * s + 2 * lw, s - 4 * lw, s - 4 * lw); }
        noise(x, rr, 4000, 0.02, 0.04, TQ, TQ, 3 * lw);
        /* the boardwalk ring where people stroll */
        const r0 = 6.35 * k, r1 = 7.45 * k, nb = 120;
        for (let b = 0; b < nb; b++) { const a0 = b / nb * TAU, a1 = (b + 1) / nb * TAU, v = rr() * 18; x.fillStyle = `rgb(${150 + v},${112 + v},${78 + v})`; x.beginPath(); x.arc(C, C, r1, a0, a1); x.arc(C, C, r0, a1, a0, true); x.closePath(); x.fill(); x.strokeStyle = "rgba(60,40,25,.6)"; x.lineWidth = 1.5 * lw; x.stroke(); }
        x.fillStyle = "#dfe6ec"; x.fillRect(C - 0.8 * k, C + 2.6 * k, 1.6 * k, (R0 - 2.6) * k);
        x.fillStyle = "#5a4630"; circle(x, C, k, 1.25); x.fill();
      },
      glow(x, C, k, lw) {
        x.strokeStyle = "#5fe6ff"; x.globalAlpha = 0.6; x.lineWidth = 2.5 * lw; for (const r of [1.35, 2.6, 10.5]) { circle(x, C, k, r); x.stroke(); }
        x.globalAlpha = 0.8; for (const sd of [-0.82, 0.82]) { x.beginPath(); x.moveTo(C + sd * k, C + 2.6 * k); x.lineTo(C + sd * k, C + R0 * k); x.stroke(); }
        x.globalAlpha = 0.85; dots(x, C, k, 6.25, 48, 0.035, "#9ff4ff"); dots(x, C, k, 7.55, 52, 0.035, "#9ff4ff", 0.5); x.globalAlpha = 1;
      },
      wall: { emissive: 0xffffff, ei: 1.0, rough: 0.5, metal: 0.1, paint(x, e, rr) {
        x.fillStyle = "#b8c4ce"; x.fillRect(0, 0, 512, 512);
        const panel = (px, py, w, h) => { const g = x.createLinearGradient(px, py, px, py + h); g.addColorStop(0, "#eef3f7"); g.addColorStop(1, "#d6dee5"); x.fillStyle = g; x.beginPath(); x.roundRect(px, py, w, h, 14); x.fill(); };
        panel(8, 8, 496, 152); panel(8, 200, 240, 236); panel(264, 200, 240, 236);
        for (let v = 0; v < 5; v++) { let px = 30 + rr() * 450, py = 440; x.strokeStyle = "#3f7a3a"; x.lineWidth = 3; x.beginPath(); x.moveTo(px, py); const pts = []; for (let s = 0; s < 9; s++) { px += (rr() - 0.5) * 34; py -= 20 + rr() * 10; x.lineTo(px, py); pts.push([px, py]); } x.stroke();
          for (const [lx, ly] of pts) for (const sd of [-1, 1]) { x.fillStyle = rr() < 0.5 ? "#4f9a46" : "#62b056"; x.beginPath(); x.ellipse(lx + sd * 9, ly + 4, 9, 5, sd * 0.6, 0, TAU); x.fill(); } }
        x.fillStyle = "#c9d2da"; x.fillRect(0, 446, 512, 66);
        x.fillStyle = "#a6f2ff"; x.fillRect(0, 173, 512, 7); e.fillStyle = "#5fe6ff"; e.fillRect(0, 171, 512, 11);
      } },
      up: 0xdfe6ec, dark: 0xe8eef3, sill: 0x5fe6ff, glass: 0xdff6ff,
      mullion(a, dark) { const m = at(new THREE.Mesh(this.geo.col || (this.geo.col = new THREE.BoxGeometry(0.14, 2.1, 0.2)), dark), Math.sin(a) * (R0 - 0.1), 4.35, Math.cos(a) * (R0 - 0.1)); m.rotation.y = a; },
      sky() {
        sky(x => { const rr = RNG(91);
          vgrad(x, [[0, "#01040c"], [0.4, "#04122a"], [0.52, "#0b2a4a"], [0.58, "#061630"], [1, "#02060e"]]);
          clouds(x, rr, 80, 80, 600, ["rgba(60,150,255,.08)", "rgba(80,230,255,.06)", "rgba(140,120,255,.05)"], 60, 240);
          starfield(x, rr, 3200, b => `${215 + b * 40},${230 + b * 25},255`);
        });
        const p = planet({ r: 26, pos: [34, 52, -62], tilt: 0.35, halo: [120, 220, 255], spin: 0.004,
          paint(x, w, h) { const rr = RNG(30); const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#f2faff"); g.addColorStop(0.15, "#9fd6f0"); g.addColorStop(0.5, "#3f8ec4"); g.addColorStop(0.85, "#9fd6f0"); g.addColorStop(1, "#f2faff"); x.fillStyle = g; x.fillRect(0, 0, w, h);
            for (let i = 0; i < 160; i++) { const cx = rr() * w, cy = h * 0.15 + rr() * h * 0.7, rx = 20 + rr() * 90; x.fillStyle = `rgba(255,255,255,${0.1 + rr() * 0.25})`; x.beginPath(); x.ellipse(cx, cy, rx, rx * 0.22, (rr() - 0.5) * 0.4, 0, TAU); x.fill(); } } });
        planet({ r: 6, pos: [-62, 16, -66], w: 256, tilt: 0, halo: [200, 220, 240], spin: 0, paint(x, w, h) { const rr = RNG(6); x.fillStyle = "#b4bcc6"; x.fillRect(0, 0, w, h); craters(x, rr, w, h, 60, "rgba(120,128,140,.6)", "rgba(240,245,250,.5)"); } });
        sun(0xffffff, 1.0, p);
      },
      ceiling(dark) {
        /* a glass dome on white ribs, open to the stars */
        const dome = at(new THREE.Mesh(new THREE.SphereGeometry(R0, 48, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd8f2ff, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.6, side: THREE.DoubleSide, depthWrite: false })), 0, H0, 0); dome.scale.y = 0.42;
        const white = metal(0xf0f4f7, 0.4, 0.2);
        for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, pts = []; for (let t = 0; t <= 10; t++) { const th = t / 10 * (Math.PI / 2 - 0.12); pts.push(new THREE.Vector3(Math.sin(a) * Math.cos(th) * (R0 - 0.05), H0 + Math.sin(th) * R0 * 0.42, Math.cos(a) * Math.cos(th) * (R0 - 0.05))); }
          add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.05, 5), white)); }
        hoop(R0 - 0.05, 0.12, white, H0); hoop(1.5, 0.08, white, H0 + R0 * 0.42 - 0.02, 48); hoop(R0 * 0.72, 0.04, white, H0 + R0 * 0.42 * 0.69, 120);
        /* hanging gardens */
        const leaf = new THREE.MeshStandardMaterial({ color: 0x4f9a46, roughness: 0.8, flatShading: true }), vine = new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.8 });
        for (let i = 0; i < (phone ? 3 : 6); i++) { const a = i / (phone ? 3 : 6) * TAU + 0.3, g = add(new THREE.Group()); g.position.set(Math.sin(a) * 5.0, 6.75, Math.cos(a) * 5.0);
          at(new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 3.0, 3), white), 0, 1.5, 0, g); at(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.24, 0.26, 12), white), 0, 0, 0, g);
          at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), leaf), 0, 0.22, 0, g);
          for (let v = 0; v < 5; v++) { const b = v / 5 * TAU, c = at(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.6 + (v % 3) * 0.25, 5), vine), Math.sin(b) * 0.28, -0.4 - (v % 3) * 0.12, Math.cos(b) * 0.28, g); c.rotation.x = Math.PI; }
          const ph = a; anims.push((dt, now) => { g.rotation.z = Math.sin(now / 2300 + ph) * 0.03; }); }
        /* the tree in the middle: a slender trunk and a crown above head height (the camera keeps out of it) */
        at(new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.45, 32), white), 0, 0.225, 0); const soil = at(new THREE.Mesh(new THREE.CircleGeometry(0.8, 32), metal(0x3a2a1c, 0.95, 0)), 0, 0.455, 0); soil.rotation.x = -Math.PI / 2;
        const bark = metal(0x6a4a30, 0.9, 0); at(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.17, 3.9, 8), bark), 0, 2.4, 0);
        for (const [bx, by, bz, r] of [[0, 4.3, 0, 1.15], [0.8, 3.95, 0.3, 0.8], [-0.75, 4.0, -0.35, 0.85], [0.25, 4.9, -0.3, 0.75], [-0.3, 3.75, 0.7, 0.7], [0.45, 3.7, -0.75, 0.65]]) { const m = at(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), new THREE.MeshStandardMaterial({ color: 0x5fae52, roughness: 0.85, flatShading: true })), bx, by, bz); m.rotation.set(bx, by, bz); }
        camBlocks.push({ x: 0, y: 4.2, z: 0, r: 1.9 });
        block(0, 0, 1.0);
      },
      props() {
        const white = metal(0xf0f4f7, 0.4, 0.2), soil = metal(0x3a2a1c, 0.95, 0), leaf = new THREE.MeshStandardMaterial({ color: 0x5aa84e, roughness: 0.85, flatShading: true });
        const petals = [0xff7a9a, 0xffd25a, 0xb88aff, 0xffffff].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
        gapSpots().forEach((a, i) => {
          const g = add(placeAt(new THREE.Group(), a, 11.0)), rr = RNG(i * 5 + 1);
          at(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.9), white), 0, 0.275, 0, g); at(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.02, 0.8), soil), 0, 0.56, 0, g);
          if (i % 2 === 0) { at(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.2, 6), metal(0x6a4a30, 0.9, 0)), 0, 1.15, 0, g); at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 1), leaf), 0, 1.95, 0, g); at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), leaf), 0.4, 1.6, 0.1, g); }
          else for (let f = 0; f < (phone ? 7 : 14); f++) { const fx = (rr() - 0.5) * 1.5, fz = (rr() - 0.5) * 0.65; at(new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.35, 4), leaf), fx, 0.72, fz, g); at(new THREE.Mesh(new THREE.IcosahedronGeometry(0.08, 0), petals[f % 4]), fx, 0.92, fz, g); }
          block(g.position.x, g.position.z, 1.0);
        });
      },
      lights: [[0xeaf8ff, 30], [0xc8f0ff, 18]],
      stall: { counter: 0xdfe6ee, back: 0xc9d3dd, bg: "#f4f8fb", fg: "#1c2a36" }
    }
  };
  function clouds2(x, rr, w, h, n, cols) { for (let i = 0; i < n; i++) { const cx = rr() * w, cy = rr() * h, r = 8 + rr() * w * 0.08, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, cols[i % cols.length]); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); } }

  function paintFloorGlow(acc) {
    if (acc) lastAcc = acc; if (!T) return;
    const { C, k, lw } = FC(), x = floorGlow.getContext("2d"); x.save(); x.globalAlpha = 1; x.fillStyle = "#000"; x.fillRect(0, 0, TQ, TQ);
    T.glow(x, C, k, lw, lastAcc, RNG(T.seed + 1)); x.restore(); floorGlowTex.needsUpdate = true;
  }

  /* ---------- the stalls, in the room's own materials ---------- */
  function buildStalls() {
    const S = T.stall;
    const signTex = (text, col) => {
      const c = cnv(512, 128), x = c.getContext("2d");
      x.fillStyle = S.bg; x.fillRect(0, 0, 512, 128); x.fillStyle = col; x.fillRect(0, 112, 512, 16);
      x.font = "700 52px system-ui, sans-serif"; x.fillStyle = S.fg; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text.toUpperCase(), 256, 58, 480);
      return ctex(c);
    };
    const counterM = metal(S.counter), backM = metal(S.back);
    const holo = { weapon: () => new THREE.CylinderGeometry(0.05, 0.08, 0.6, 16), shield: () => new THREE.TorusGeometry(0.22, 0.04, 10, 32), engine: () => new THREE.ConeGeometry(0.18, 0.4, 20), reactor: () => new THREE.IcosahedronGeometry(0.2, 1), miner: () => new THREE.OctahedronGeometry(0.22), ship: () => new THREE.ConeGeometry(0.2, 0.55, 3), ore: () => new THREE.DodecahedronGeometry(0.2) };
    for (const s of SPOTS) {
      const g = new THREE.Group();
      if (s.ang !== undefined) { const a = s.ang * deg, r = s.r || BR; g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); g.rotation.y = a + Math.PI; }
      else g.position.set(s.x, 0, s.z);
      const fwd = new THREE.Vector3(0, 0, 1).applyEuler(g.rotation);
      s.pos = g.position.clone(); s.fwd = fwd; s.stand = g.position.clone().addScaledVector(fwd, s.kind === "terminal" ? 1.15 : 1.5);
      if (s.kind === "vendor") {
        const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 0.6), counterM); counter.position.set(0, 0.5, 0.55); g.add(counter);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.05, 0.62), glow(s.col)); trim.position.set(0, 1.0, 0.55); g.add(trim);
        const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.9, 0.15), backM); back.position.set(0, 1.45, -0.9); g.add(back);
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: signTex(s.name, s.col) })); sign.position.set(0, 3.25, -0.8); g.add(sign);
        const pl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), glow(s.col)); pl.position.set(-1.45, 1.8, -0.8); g.add(pl); const pr2 = pl.clone(); pr2.position.x = 1.45; g.add(pr2);
        (s.holo || []).forEach((sl, n, all) => { const h = new THREE.Mesh(holo[sl](), new THREE.MeshBasicMaterial({ color: s.col, transparent: true, opacity: 0.75, wireframe: true })); h.position.set(all.length > 1 ? (n ? 0.75 : -0.75) : 0.6, 1.45, 0.55); g.add(h); spinners.push(h); });
        const rt = new THREE.Vector3(fwd.z, 0, -fwd.x), ob = (lx, lz, r) => obstacles.push({ x: g.position.x + rt.x * lx + fwd.x * lz, z: g.position.z + rt.z * lx + fwd.z * lz, r });
        for (const lx of [-0.75, 0, 0.75]) ob(lx, 0.5, 0.58);
        for (const lx of [-1.4, 1.4]) ob(lx, -0.1, 0.5);
        for (const lx of [-1, 0, 1]) ob(lx, -0.95, 0.55);
        s.staffAt = g.position.clone().addScaledVector(fwd, -0.2); s.staffFace = fwd.clone();
      } else if (s.kind === "terminal") {
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.0, 24), counterM); base.position.y = 0.5; g.add(base);
        const scr = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.06), backM); scr.position.set(0, 1.35, 0.1); scr.rotation.x = -0.35; g.add(scr);
        const face = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.6), new THREE.MeshBasicMaterial({ map: signTex(s.name, s.col) })); face.position.set(0, 1.36, 0.14); face.rotation.x = -0.35; g.add(face);
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 40), glowLine(s.col, 0.8)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; g.add(ring);
        obstacles.push({ x: g.position.x, z: g.position.z, r: 0.65 });
        const rt = new THREE.Vector3(fwd.z, 0, -fwd.x);
        s.staffAt = g.position.clone().addScaledVector(rt, 1.05).addScaledVector(fwd, -0.15); s.staffFace = fwd.clone().addScaledVector(rt, -0.6).normalize();
        obstacles.push({ x: s.staffAt.x, z: s.staffAt.z, r: 0.45 });
      } else if (s.kind === "desk") {
        const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 0.7), counterM); desk.position.set(0, 0.42, 0.3); g.add(desk);
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.04, 0.72), glow(s.col)); top.position.set(0, 0.86, 0.3); g.add(top);
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: signTex(s.name, s.col), side: THREE.DoubleSide })); sign.position.set(0, 2.35, -0.3); g.add(sign);
        obstacles.push({ x: g.position.x + fwd.x * 0.3, z: g.position.z + fwd.z * 0.3, r: 0.95 });
        s.staffAt = g.position.clone().addScaledVector(fwd, -0.3); s.staffFace = fwd.clone(); s.stand = g.position.clone().addScaledVector(fwd, 1.5);
      } else {
        const frame = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.14, 12, 48, Math.PI), counterM); frame.scale.y = 1.85; g.add(frame);
        const edge = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.03, 8, 48, Math.PI), glow(s.col)); edge.scale.y = 1.95; edge.position.z = 0.08; g.add(edge);
        const dc = cnv(256, 256), dx = dc.getContext("2d"); dx.fillStyle = "#0d1a22"; dx.fillRect(0, 0, 256, 256); dx.fillStyle = "#1c3340"; dx.fillRect(124, 0, 8, 256);
        for (let i = 0; i < 6; i++) { dx.fillStyle = i % 2 ? "#e8c83a" : "#111"; dx.beginPath(); dx.moveTo(i * 48 - 40, 256); dx.lineTo(i * 48, 220); dx.lineTo(i * 48 + 24, 220); dx.lineTo(i * 48 - 16, 256); dx.fill(); }
        const door = new THREE.Mesh(new THREE.CircleGeometry(1.2, 40, 0, Math.PI), new THREE.MeshStandardMaterial({ map: ctex(dc), metalness: 0.7, roughness: 0.4 })); door.scale.y = 1.95; door.position.z = 0.02; g.add(door);
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: signTex("Airlock", s.col) })); sign.position.set(0, 2.95, 0.1); g.add(sign);
        s.stand = g.position.clone().addScaledVector(fwd, 1.4);
      }
      s.group = g; env.add(g);
      g.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
    }
  }

  /* ---------- put a room together ---------- */
  function freeRoom() {
    if (!env) return; scene.remove(env);
    const seen = new Set();
    env.traverse(m => { if (m.geometry && !m.isSprite && !seen.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); }
      for (const q of [].concat(m.material || [])) { if (seen.has(q)) continue; seen.add(q); for (const t of ["map", "emissiveMap"]) if (q[t] && q[t] !== floorMap && q[t] !== floorGlowTex && !seen.has(q[t])) { seen.add(q[t]); q[t].dispose(); } q.dispose(); } });
    env = null;
  }
  function setTheme(name) {
    if (!THEMES[name]) name = "default";
    if (T && T.id === name && env) return false;
    freeRoom(); obstacles.length = 0; spinners.length = 0; anims.length = 0; camBlocks.length = 0;
    T = THEMES[name]; T.id = name; T.seed = T.seed || [...name].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9973; T.geo = {}; T.mat = null; T.brass = null;
    env = new THREE.Group(); scene.add(env);
    scene.background = new THREE.Color(T.bg); scene.fog = new THREE.Fog(...T.fog);
    hemi.color.setHex(T.hemi[0]); hemi.groundColor.setHex(T.hemi[1]); hemi.intensity = T.hemi[2];
    key.color.setHex(T.key[0]); key.intensity = T.key[1]; rim.color.setHex(T.rim[0]); rim.intensity = T.rim[1];
    /* floor */
    const { C, k, lw } = FC(), fx = floorCanvas.getContext("2d"); fx.save(); T.floor(fx, C, k, lw, RNG(T.seed)); fx.restore(); floorMap.needsUpdate = true; paintFloorGlow();
    const fm = T.floorMat, deck = add(new THREE.Mesh(new THREE.CircleGeometry(R0 + 0.2, 96), new THREE.MeshStandardMaterial({ map: floorMap, emissiveMap: floorGlowTex, emissive: 0xffffff, emissiveIntensity: fm.ei, roughness: fm.roughness, metalness: fm.metalness })));
    deck.rotation.x = -Math.PI / 2; deck.receiveShadow = true;
    /* walls: lower panels with a light strip, the window band, an upper band */
    const W = T.wall, wc = cnv(512, 512), wg = cnv(512, 512), wx = wc.getContext("2d"), we = wg.getContext("2d");
    we.fillStyle = "#000"; we.fillRect(0, 0, 512, 512); W.paint(wx, we, RNG(T.seed + 2));
    const wm = ctex(wc), wgt = ctex(wg); wm.wrapS = wgt.wrapS = THREE.RepeatWrapping; wm.repeat.x = wgt.repeat.x = 24;
    at(new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, 3.3, 96, 1, true), new THREE.MeshStandardMaterial({ map: wm, emissiveMap: wgt, emissive: W.emissive, emissiveIntensity: W.ei, roughness: W.rough ?? 0.45, metalness: W.metal ?? 0.6, side: THREE.BackSide })), 0, 1.65, 0);
    const dark = metal(T.dark, 0.35, 0.8);
    at(new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, H0 - 5.4, 96, 1, true), new THREE.MeshStandardMaterial({ color: T.up, roughness: 0.5, metalness: 0.7, side: THREE.BackSide })), 0, (5.4 + H0) / 2, 0);
    for (const y of [3.3, 5.4]) hoop(R0 - 0.06, 0.09, dark, y);
    hoop(R0 - 0.16, 0.025, glow(T.sill), 3.36);
    const mg = new THREE.BoxGeometry(0.22, 2.1, 0.3);
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; if (T.mullion) T.mullion(a, dark, i); else { const m = at(new THREE.Mesh(mg, dark), Math.sin(a) * (R0 - 0.1), 4.35, Math.cos(a) * (R0 - 0.1)); m.rotation.y = a; } }
    at(new THREE.Mesh(new THREE.CylinderGeometry(R0 + 0.05, R0 + 0.05, 2.1, 96, 1, true), new THREE.MeshStandardMaterial({ color: T.glass, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.9, side: THREE.BackSide, depthWrite: false })), 0, 4.35, 0);
    T.sky(); T.ceiling(dark); buildStalls(); T.props?.();
    T.lights.forEach(([c, n], i) => { if (phone && i) return; at(new THREE.PointLight(c, n, 16, 1.6), 0, 5.2, i ? -6 : 0); });
    return true;
  }
  setTheme(o.theme || "default");

  /* ---------- people ---------- */
  const me = { cp: null, pos: new THREE.Vector3(), heading: 0, target: null, run: false, waveUntil: 0, arriveOpen: null, spd: 0 };
  const staff = [], walkers = [];
  const lean = cp => { cp.root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } }); return cp; };
  let built = false;
  async function buildPeople(progress) {
    if (built) return; built = true;
    const list = o.staff || [];
    for (let i = 0; i < list.length; i++) {
      const st = list[i], s = SPOTS.find(q => q.id === st.spot); if (!s || !s.staffAt) continue;
      progress?.(i + 1, list.length);
      const cp = lean(await o.spawn(st.look, st.mk)); cp.look = st.look; cp.root.position.copy(s.staffAt); const h = Math.atan2(s.staffFace.x, s.staffFace.z); cp.root.rotation.y = h; scene.add(cp.root);
      staff.push({ cp, spot: s, heading: h, waveUntil: 0, greeted: false, expr: st.look.expr, talkUntil: 0 });
      await new Promise(r => setTimeout(r, 0));
    }
    /* other captains strolling the outer ring */
    for (const w of (o.walkers || [])) {
      const cp = lean(await o.spawn(w.look, w.mk)); cp.look = w.look; scene.add(cp.root);
      walkers.push({ cp, a: w.a, dir: w.dir || 1, r: 6.9, expr: w.look.expr, pause: 0, name: w.name });
      await new Promise(r => setTimeout(r, 0));
    }
  }

  /* ---------- HUD ---------- */
  const hud = document.createElement("div"); hud.className = "deckhud";
  hud.innerHTML = `<button class="btn primary dprompt" style="display:none"></button><div class="dhint"></div><button class="btn drun" aria-pressed="false">Run: off</button>`;
  host.appendChild(hud);
  const promptB = hud.querySelector(".dprompt"), hintB = hud.querySelector(".dhint"), runB = hud.querySelector(".drun");
  hintB.textContent = phone ? "Tap the floor to walk, tap a stall to use it. Drag to look around." : "Click the floor to walk, click a stall to use it, or use WASD and press E at a stall. Drag to look around, scroll to zoom.";
  let runOn = false; const setRun = v => { runOn = v; runB.setAttribute("aria-pressed", String(v)); runB.textContent = v ? "Run: on" : "Run: off"; };
  runB.onclick = () => setRun(!runOn);

  /* ---------- camera and input ---------- */
  const cam = { yaw: 0, pitch: 0.3, dist: 5.5, tgt: new THREE.Vector3(0, 1.2, 0) };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ptrs = new Map(); let down = null, pinch0 = 0, lastTap = 0, active = false, busy = false;
  cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0 }; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); if (down) down.moved = 99; } });
  cv.addEventListener("pointermove", e => { const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1 && down) { down.moved += Math.abs(dx) + Math.abs(dy); if (down.moved > 6) { cam.yaw -= dx * 0.008; cam.pitch = Math.min(0.9, Math.max(-0.15, cam.pitch + dy * 0.004)); } }
    else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) cam.dist = Math.min(12, Math.max(1.4, cam.dist * pinch0 / d)); pinch0 = d; } });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size === 0 && down) { if (down.moved < 8 && performance.now() - down.t < 450) tap(e.clientX, e.clientY); down = null; } if (ptrs.size < 2) pinch0 = 0; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", e => { e.preventDefault(); cam.dist = Math.min(12, Math.max(1.4, cam.dist * (1 + Math.sign(e.deltaY) * 0.1))); }, { passive: false });
  const keys = new Set();
  addEventListener("keydown", e => { if (!active || e.target.tagName === "INPUT") return; const k = e.key.toLowerCase(); keys.add(k); if (k === "r" && !e.repeat) setRun(!runOn); if ((k === "e" || k === "enter") && near && !busy && !e.repeat && performance.now() - shownAt > 600) open(near); });   /* not the key press that brought you back from a panel */
  addEventListener("keyup", e => keys.delete(e.key.toLowerCase())); addEventListener("blur", () => keys.clear());
  const spotOf = obj => SPOTS.find(q => { let p = obj; while (p) { if (p === q.group) return true; p = p.parent; } return false; });
  function tap(x, y) {
    if (!active || busy) return;
    const r = cv.getBoundingClientRect(); ndc.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(SPOTS.map(s => s.group), true);
    if (hits.length) { const s = spotOf(hits[0].object); if (s) return walkTo(s); }
    const st = staff.find(p => ray.ray.distanceToPoint(p.cp.root.position.clone().setY(1.2)) < 0.45); if (st) return walkTo(st.spot);
    const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(floor, p)) return; if (p.length() > 11.4) p.setLength(11.4);
    const now = performance.now(); me.target = p; me.arriveOpen = null; me.run = now - lastTap < 320 || me.pos.distanceTo(p) > 5; lastTap = now;
  }
  function walkTo(s) { me.target = s.stand.clone(); me.arriveOpen = s; me.run = me.pos.distanceTo(s.stand) > 5; }
  function open(s) { me.target = null; me.arriveOpen = null; const st = staff.find(p => p.spot === s); if (st) { st.waveUntil = performance.now() + 1500; st.talkUntil = performance.now() + 2600; } o.onOpen?.(s.id); }
  promptB.onclick = () => { if (near) open(near); };

  /* ---------- loop ---------- */
  const clock = new THREE.Clock(), tmp = new THREE.Vector3(), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const camFwd = new THREE.Vector3(), camRight = new THREE.Vector3(); let near = null, lastNear;
  function resize() { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < 700 ? 52 : 40; camera.updateProjectionMatrix(); }
  addEventListener("resize", resize);
  function step(dt, now) {
    for (const h of spinners) { h.rotation.y += dt * 0.8; h.rotation.x = Math.sin(now / 900) * 0.3; }
    for (const f of anims) f(dt, now);
    if (!me.cp?.vrm) return;
    const g = me.cp.gait; let speed = 0, want = null;
    if (!busy) {
      camFwd.set(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)); camRight.set(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)); tmp.set(0, 0, 0);
      if (keys.has("w") || keys.has("arrowup")) tmp.add(camFwd); if (keys.has("s") || keys.has("arrowdown")) tmp.sub(camFwd);
      if (keys.has("d") || keys.has("arrowright")) tmp.add(camRight); if (keys.has("a") || keys.has("arrowleft")) tmp.sub(camRight);
      if (tmp.lengthSq() > 0) { me.target = null; me.arriveOpen = null; tmp.normalize(); want = Math.atan2(tmp.x, tmp.z); speed = (keys.has("shift") !== runOn) ? g.run : g.walk; }
      if (me.target && want === null) {
        tmp.subVectors(me.target, me.pos); tmp.y = 0; const dist = tmp.length();
        if (dist < 0.1) { me.target = null; if (me.arriveOpen) { const s = me.arriveOpen; me.arriveOpen = null; me.heading = Math.atan2(-s.fwd.x, -s.fwd.z); open(s); } }
        else { want = Math.atan2(tmp.x, tmp.z); speed = (me.run || runOn ? g.run : g.walk) * Math.min(1, dist / 0.6 + 0.3); }
      }
    }
    me.spd += (speed - me.spd) * Math.min(1, dt * (speed > me.spd ? 6 : 9)); speed = me.spd < 0.03 && !speed ? 0 : me.spd; if (want === null && speed > 0) want = me.heading;
    if (want !== null) { const dh = wrap(want - me.heading); me.heading += dh * Math.min(1, dt * 9); if (speed > 0) { speed *= Math.max(0, Math.cos(dh)); me.pos.x += Math.sin(me.heading) * speed * dt; me.pos.z += Math.cos(me.heading) * speed * dt; } }
    const bodies = [...obstacles, ...walkers.map(w => ({ x: w.cp.root.position.x, z: w.cp.root.position.z, r: 0.5 }))];
    for (const ob of bodies) { const dx = me.pos.x - ob.x, dz = me.pos.z - ob.z, d = Math.hypot(dx, dz); if (d < ob.r && d > 1e-4) { me.pos.x = ob.x + dx / d * ob.r; me.pos.z = ob.z + dz / d * ob.r; } }
    if (me.pos.length() > 11.6) me.pos.setLength(11.6);
    near = null; let best = 1.6;
    if (!busy) for (const s of SPOTS) { const d = Math.hypot(me.pos.x - s.stand.x, me.pos.z - s.stand.z); if (d < best) { best = d; near = s; } }
    if (near !== lastNear) { lastNear = near; promptB.style.display = near ? "block" : "none"; if (near) promptB.textContent = (near.kind === "airlock" ? "Undock at the " : "Use the ") + near.name + (phone ? "" : "  [E]"); }
    me.cp.root.position.copy(me.pos); me.cp.root.rotation.y = me.heading;
    o.setExpr(me.cp, o.playerExpr?.() || "happy");
    V.animateVRM(me.cp, dt, { speed, waving: now < me.waveUntil });
    for (const p of staff) {   /* staff turn to look at you when you come close, and wave once */
      const dx = me.pos.x - p.cp.root.position.x, dz = me.pos.z - p.cp.root.position.z, d = Math.hypot(dx, dz);
      let ly = 0; if (d < 4.5) ly = Math.max(-1, Math.min(1, wrap(Math.atan2(dx, dz) - p.heading) / 1.1));
      if (d < 2.8 && !p.greeted) { p.greeted = true; p.waveUntil = now + 1700; } if (d > 5.5) p.greeted = false;
      p.acc = (p.acc || 0) + dt; const every = d > 8 ? 1 / 15 : d > 4.5 ? 1 / 30 : 0; if (p.acc < every) continue;
      o.setExpr(p.cp, p.expr); V.animateVRM(p.cp, p.acc, { speed: 0, waving: now < p.waveUntil, talking: now < p.talkUntil, lookYaw: ly }); p.acc = 0;
    }
    for (const w of walkers) {   /* stroll, stop now and then to look around */
      let sp = 0;
      if (w.pause > 0) w.pause -= dt; else { sp = Math.min(1.1, w.cp.gait.walk); w.a += w.dir * sp * dt / w.r; if (Math.random() < dt * 0.06) w.pause = 2 + Math.random() * 3; }
      /* step aside for you */
      const x = Math.sin(w.a) * w.r, z = Math.cos(w.a) * w.r, dme = Math.hypot(me.pos.x - x, me.pos.z - z);
      if (dme < 1.2 && w.pause <= 0) w.pause = 1.2;
      w.cp.root.position.set(x, 0, z); w.cp.root.rotation.y = w.a + w.dir * Math.PI / 2;
      w.acc = (w.acc || 0) + dt; const d = me.pos.distanceTo(w.cp.root.position), every = d > 8 ? 1 / 15 : d > 4.5 ? 1 / 30 : 0; if (w.acc < every) continue;
      o.setExpr(w.cp, w.expr); V.animateVRM(w.cp, w.acc, { speed: w.pause > 0 ? 0 : sp, lookYaw: w.pause > 0 ? Math.sin(now / 1200) : 0 }); w.acc = 0;
    }
    const focus = tmp.copy(me.pos).setY(1.25);
    cam.tgt.lerp(focus, Math.min(1, dt * 5));
    const cp2 = Math.cos(cam.pitch);
    let cd = cam.dist; const camAt = d => camera.position.set(cam.tgt.x + Math.sin(cam.yaw) * d * cp2, cam.tgt.y + Math.sin(cam.pitch) * d + 0.2, cam.tgt.z + Math.cos(cam.yaw) * d * cp2);
    camAt(cd); while (cd > 0.8 && (Math.hypot(camera.position.x, camera.position.z) > R0 - 0.6 || camera.position.y > H0 - 0.6 || camBlocks.some(b => Math.hypot(camera.position.x - b.x, camera.position.y - b.y, camera.position.z - b.z) < b.r))) camAt(cd *= 0.92);
    /* the camera comes in at once when a wall is behind it, but eases back out, so it doesn't jump when you walk away from one */
    cam.cur = cam.cur === undefined || cd < cam.cur ? cd : cam.cur + (cd - cam.cur) * Math.min(1, dt * 2.2); if (cam.cur < cd) camAt(cam.cur);
    camera.lookAt(cam.tgt);
    key.target.position.set(cam.tgt.x, 0, cam.tgt.z); key.position.set(cam.tgt.x + 4, 12, cam.tgt.z + 7);
  }
  let ftAvg = 16, ftN = 0, shownAt = 0;
  renderer.setAnimationLoop(() => {
    const raw = clock.getDelta(); if (!active) return; const dt = Math.min(0.05, raw), now = performance.now();
    step(dt, now); renderer.render(scene, camera);
    ftAvg += (raw * 1000 - ftAvg) * 0.05; if (++ftN > 90) { ftN = 0;
      if (ftAvg > 24 && dpr > 0.6) { dpr = Math.max(0.6, dpr - 0.15); renderer.setPixelRatio(dpr); resize(); }
      else if (ftAvg < 13 && dpr < DPR_MAX) { dpr = Math.min(DPR_MAX, dpr + 0.1); renderer.setPixelRatio(dpr); resize(); } }
  });

  return {
    SPOTS, staff, walkers, me, cam, camera, scene, renderer, stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, dpr, ft: Math.round(ftAvg) }),
    build: buildPeople,
    /* the room's look: default, kahn, veil, meridian, outpost or glass (people stay; true if the room was rebuilt) */
    setTheme, theme: () => T.id,
    staffAt: id => staff.find(p => p.spot.id === id)?.cp || null,
    donor: race => [...staff, ...walkers].map(p => p.cp).find(c => c.look?.race === race) || null,
    usesModel: mk => [...staff, ...walkers].some(p => p.cp.mk === mk),
    /* new people (after your captain changes): the old ones go, and build() makes the new ones */
    clearPeople() { for (const p of [...staff, ...walkers]) { scene.remove(p.cp.root); o.dispose?.(p.cp); } staff.length = 0; walkers.length = 0; built = false; },
    setPeople(st, wk) { const key = JSON.stringify([st.map(x => x.mk), wk.map(x => x.mk)]); if (key !== o.peopleKey) { this.clearPeople(); o.staff = st; o.walkers = wk; o.peopleKey = key; } },
    /* bring your captain aboard at the airlock (or where you left off) */
    show(playerCp, accent, fresh) {
      me.cp = playerCp; me.cp.root.rotation.set(0, 0, 0); scene.add(me.cp.root); paintFloorGlow(accent);
      if (fresh || !me.placed) { const a = SPOTS[0]; me.pos.copy(a.stand).addScaledVector(a.fwd, 1.6).setY(0); me.heading = Math.PI; cam.yaw = 0; cam.pitch = 0.3; cam.dist = 5.5; me.placed = true; }
      cam.tgt.copy(me.pos).setY(1.25); cam.cur = undefined;   /* start framed on your captain, not swinging over from the middle */
      me.target = null; me.spd = 0; active = true; busy = false; shownAt = performance.now(); resize(); clock.getDelta();
      me.cp.vrm?.springBoneManager?.reset();
    },
    /* hand your captain back to the page (it moves between scenes rather than loading twice) */
    hide() { active = false; keys.clear(); if (me.cp) scene.remove(me.cp.root); const c = me.cp; me.cp = null; return c; },
    setBusy(v) { busy = v; if (v) { me.target = null; promptB.style.display = "none"; lastNear = undefined; } },
    wave() { me.waveUntil = performance.now() + 2300; },
    /* a portrait of someone on the deck, drawn by the deck's own renderer in the room's light (a second renderer would share their
       materials and trip over the other's lights); drawn into a corner between frames, then copied out */
    snap(cp, w = 200, h = 240) {
      const head = cp?.vrm?.humanoid?.getRawBoneNode?.("head"); if (!head) return "";
      const hp = head.getWorldPosition(new THREE.Vector3()), yaw = cp.root.rotation.y, f = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const pc = new THREE.PerspectiveCamera(30, w / h, 0.05, 300); pc.position.copy(hp).addScaledVector(f, 1.3); pc.position.y += 0.04; pc.lookAt(hp.x, hp.y - 0.14, hp.z);
      const pr = renderer.getPixelRatio(), sz = renderer.getSize(new THREE.Vector2()), vw = Math.min(w, sz.x), vh = Math.min(h, sz.y); if (vw < 40 || vh < 40) return "";
      renderer.setScissorTest(true); renderer.setViewport(0, 0, vw, vh); renderer.setScissor(0, 0, vw, vh); renderer.render(scene, pc);
      const out = cnv(w, h); out.getContext("2d").drawImage(cv, 0, cv.height - vh * pr, vw * pr, vh * pr, 0, 0, w, h);
      renderer.setScissorTest(false); renderer.setViewport(0, 0, sz.x, sz.y);
      const u = out.toDataURL("image/webp", 0.86); return u.startsWith("data:image/webp") ? u : out.toDataURL("image/png");
    },
    /* back from a panel: forget held keys, and ignore the key press that brought you back */
    rest() { shownAt = performance.now(); keys.clear(); me.target = null; me.arriveOpen = null; },
    resize
  };
}
