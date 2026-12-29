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
  scene.add(new THREE.HemisphereLight(0xb4c8ff, 0x2a1d14, 1.1));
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

  /* floor: rings of brushed panels with dark seams, a walkway from the airlock */
  const floorCanvas = cnv(TQ, TQ), floorGlow = cnv(TQ, TQ);
  {
    const x = floorCanvas.getContext("2d"), C = TQ / 2, k = TQ / (2 * R0), lw = TQ / 1024;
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
    for (let q = 0; q < 2600; q++) { const r = Math.sqrt(Math.random()) * R0 * k, a = Math.random() * TAU; x.fillStyle = `rgba(${Math.random() < 0.5 ? "255,255,255" : "0,0,0"},${0.025 + Math.random() * 0.04})`; x.fillRect(C + Math.cos(a) * r, C + Math.sin(a) * r, (1 + Math.random() * 3) * lw, (1 + Math.random() * 3) * lw); }
    const ww = 1.5 * k; x.fillStyle = "rgba(80,95,120,.22)"; x.fillRect(C - ww / 2, C + 2.6 * k, ww, (R0 - 2.6) * k);
    x.strokeStyle = "rgba(5,8,13,.9)"; x.lineWidth = 3 * lw; x.strokeRect(C - ww / 2, C + 2.6 * k, ww, (R0 - 2.6) * k);
  }
  const floorMap = ctex(floorCanvas), floorGlowTex = ctex(floorGlow);
  function paintFloorGlow(acc) {
    const x = floorGlow.getContext("2d"), C = TQ / 2, k = TQ / (2 * R0), lw = TQ / 1024;
    x.fillStyle = "#000"; x.fillRect(0, 0, TQ, TQ); x.strokeStyle = acc; x.fillStyle = acc;
    for (const [r, w, al] of [[1.1, 3, 0.9], [2.6, 5, 0.85], [6.2, 2.5, 0.35], [12.55, 8, 0.7]]) { x.globalAlpha = al; x.lineWidth = w * lw; x.beginPath(); x.arc(C, C, r * k, 0, TAU); x.stroke(); }
    x.globalAlpha = 0.55; x.lineWidth = 2.5 * lw; x.beginPath();
    for (let i = 0; i <= 6; i++) { const a = i / 6 * TAU - Math.PI / 2, b = (i + 0.5) / 6 * TAU - Math.PI / 2; x[i ? "lineTo" : "moveTo"](C + Math.cos(a) * 0.95 * k, C + Math.sin(a) * 0.95 * k); if (i < 6) x.lineTo(C + Math.cos(b) * 0.45 * k, C + Math.sin(b) * 0.45 * k); }
    x.stroke();
    x.globalAlpha = 0.9; for (let z = 3.2; z < 12; z += 0.9) for (const sd of [-1, 1]) { x.beginPath(); x.arc(C + sd * 0.78 * k, C + z * k, 0.06 * k, 0, TAU); x.fill(); }
    x.globalAlpha = 0.28; x.lineWidth = 3 * lw;
    for (const s of SPOTS) if (s.ang !== undefined && s.kind !== "airlock") { const a = s.ang * deg; x.beginPath(); x.moveTo(C + Math.sin(a) * 2.7 * k, C + Math.cos(a) * 2.7 * k); x.lineTo(C + Math.sin(a) * 7.2 * k, C + Math.cos(a) * 7.2 * k); x.stroke(); }
    x.globalAlpha = 1; floorGlowTex.needsUpdate = true;
  }
  const deck = new THREE.Mesh(new THREE.CircleGeometry(R0 + 0.2, 96), new THREE.MeshStandardMaterial({ map: floorMap, emissiveMap: floorGlowTex, emissive: 0xffffff, emissiveIntensity: 1.4, roughness: 0.34, metalness: 0.55 }));
  deck.rotation.x = -Math.PI / 2; deck.receiveShadow = true; scene.add(deck);
  const glowLine = (c, op) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false });

  /* walls: lower panels with a light strip, tall windows onto space, an upper band */
  const wallCanvas = cnv(512, 512), wallGlow = cnv(512, 512);
  {
    const x = wallCanvas.getContext("2d"), e = wallGlow.getContext("2d");
    x.fillStyle = "#1a2231"; x.fillRect(0, 0, 512, 512); e.fillStyle = "#000"; e.fillRect(0, 0, 512, 512);
    const panel = (px, py, w, h, v) => { const g = x.createLinearGradient(px, py, px, py + h); g.addColorStop(0, `rgb(${v + 10},${v + 18},${v + 32})`); g.addColorStop(1, `rgb(${v - 4},${v + 2},${v + 14})`); x.fillStyle = g; x.fillRect(px, py, w, h); x.strokeStyle = "#0b0f17"; x.lineWidth = 4; x.strokeRect(px, py, w, h); x.strokeStyle = "rgba(255,255,255,.06)"; x.lineWidth = 2; x.strokeRect(px + 3, py + 3, w - 6, h - 6); };
    panel(10, 10, 492, 150, 34); panel(10, 200, 236, 230, 30); panel(266, 200, 236, 230, 30); panel(10, 448, 492, 54, 24);
    for (let i = 0; i < 9; i++) { x.fillStyle = "#0c1018"; x.fillRect(380, 236 + i * 16, 90, 7); }
    e.fillStyle = "#fff"; e.fillRect(0, 170, 512, 12); x.fillStyle = "#cfe9ff"; x.fillRect(0, 170, 512, 12);
    e.globalAlpha = 0.6; e.fillRect(40, 466, 30, 18); e.fillRect(442, 466, 30, 18); e.globalAlpha = 1;
  }
  const wallMap = ctex(wallCanvas), wallGlowTex = ctex(wallGlow); wallMap.wrapS = wallGlowTex.wrapS = THREE.RepeatWrapping; wallMap.repeat.x = wallGlowTex.repeat.x = 24;
  const wallMat = new THREE.MeshStandardMaterial({ map: wallMap, emissiveMap: wallGlowTex, emissive: 0x9fd8ff, emissiveIntensity: 1.2, roughness: 0.45, metalness: 0.6, side: THREE.BackSide });
  const lowWall = new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, 3.3, 96, 1, true), wallMat); lowWall.position.y = 1.65; scene.add(lowWall);
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1c2433, roughness: 0.35, metalness: 0.8 });
  const upWall = new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, H0 - 5.4, 96, 1, true), new THREE.MeshStandardMaterial({ color: 0x161d2a, roughness: 0.5, metalness: 0.7, side: THREE.BackSide })); upWall.position.y = (5.4 + H0) / 2; scene.add(upWall);
  for (const y of [3.3, 5.4]) { const sill = new THREE.Mesh(new THREE.TorusGeometry(R0 - 0.06, 0.09, 8, 120), darkMetal); sill.rotation.x = Math.PI / 2; sill.position.y = y; scene.add(sill); }
  const sillGlow = new THREE.Mesh(new THREE.TorusGeometry(R0 - 0.16, 0.025, 6, 120), new THREE.MeshBasicMaterial({ color: 0x8fdcff })); sillGlow.rotation.x = Math.PI / 2; sillGlow.position.y = 3.36; scene.add(sillGlow);
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.1, 0.3), darkMetal); m.position.set(Math.sin(a) * (R0 - 0.1), 4.35, Math.cos(a) * (R0 - 0.1)); m.rotation.y = a; scene.add(m); }
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(R0 + 0.05, R0 + 0.05, 2.1, 96, 1, true), new THREE.MeshStandardMaterial({ color: 0x9fc4ff, transparent: true, opacity: 0.08, roughness: 0.05, metalness: 0.9, side: THREE.BackSide, depthWrite: false })); glass.position.y = 4.35; scene.add(glass);
  {
    const c = cnv(2048, 1024), x = c.getContext("2d"); x.fillStyle = "#02040a"; x.fillRect(0, 0, 2048, 1024);
    for (const [cx, cy, r, col] of [[520, 380, 420, "rgba(60,40,120,.22)"], [1400, 560, 520, "rgba(20,90,120,.18)"], [1800, 300, 300, "rgba(140,50,80,.12)"]]) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 2048, 1024); }
    for (let i = 0; i < 2600; i++) { const b = Math.random() ** 3, s = 0.6 + b * 2.2; x.fillStyle = `rgba(${200 + b * 55},${210 + b * 45},255,${0.35 + b * 0.65})`; x.fillRect(Math.random() * 2048, Math.random() * 1024, s, s); }
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(120, 48, 24), new THREE.MeshBasicMaterial({ map: ctex(c), side: THREE.BackSide, fog: false })));
    const pc = cnv(512, 256), px = pc.getContext("2d");
    for (let y = 0; y < 256; y++) { const v = Math.sin(y * 0.09) * 0.5 + Math.sin(y * 0.23 + 1) * 0.3; px.fillStyle = `rgb(${120 + v * 40},${90 + v * 30},${150 + v * 35})`; px.fillRect(0, y, 512, 1); }
    const planet = new THREE.Mesh(new THREE.SphereGeometry(26, 48, 32), new THREE.MeshStandardMaterial({ map: ctex(pc), roughness: 0.9, metalness: 0, fog: false }));
    planet.position.set(-55, 22, -70); planet.rotation.z = 0.35; scene.add(planet);
    const pr = new THREE.Mesh(new THREE.RingGeometry(34, 46, 96), new THREE.MeshBasicMaterial({ color: 0xc9b6e8, transparent: true, opacity: 0.35, side: THREE.DoubleSide, fog: false, depthWrite: false }));
    pr.position.copy(planet.position); pr.rotation.set(Math.PI / 2 - 0.35, 0.25, 0); scene.add(pr);
    const sun = new THREE.DirectionalLight(0xfff2e0, 1.2); sun.position.set(40, 30, 40); sun.target = planet; scene.add(sun);
  }
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(R0, 96), new THREE.MeshStandardMaterial({ color: 0x121824, roughness: 0.6, metalness: 0.6, side: THREE.DoubleSide })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H0; scene.add(ceil);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, rib = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, R0 - 3.4), darkMetal); rib.position.set(Math.sin(a) * (R0 + 3.4) / 2, H0 - 0.14, Math.cos(a) * (R0 + 3.4) / 2); rib.rotation.y = a; scene.add(rib); }
  const lightRing = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.07, 10, 120), new THREE.MeshBasicMaterial({ color: 0xdff2ff })); lightRing.rotation.x = Math.PI / 2; lightRing.position.y = H0 - 0.3; scene.add(lightRing);
  const outerRing = new THREE.Mesh(new THREE.TorusGeometry(8.2, 0.04, 8, 160), new THREE.MeshBasicMaterial({ color: 0xbfe4ff })); outerRing.rotation.x = Math.PI / 2; outerRing.position.y = H0 - 0.2; scene.add(outerRing);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 0.5, 48), darkMetal); core.position.y = H0 - 0.25; scene.add(core);
  const coreGlow = new THREE.Mesh(new THREE.CircleGeometry(1.15, 48), new THREE.MeshBasicMaterial({ color: 0xffffff })); coreGlow.rotation.x = Math.PI / 2; coreGlow.position.y = H0 - 0.51; scene.add(coreGlow);
  for (const [x, z, c] of [[0, 0, 0xcfe8ff], [0, -6, 0xd6c8ff]]) { if (phone && z) continue; const l = new THREE.PointLight(c, z ? 18 : 30, 16, 1.6); l.position.set(x, 5.2, z); scene.add(l); }

  /* stalls */
  const signTex = (text, col) => {
    const c = cnv(512, 128), x = c.getContext("2d");
    x.fillStyle = "#0b1018"; x.fillRect(0, 0, 512, 128); x.fillStyle = col; x.fillRect(0, 112, 512, 16);
    x.font = "700 52px system-ui, sans-serif"; x.fillStyle = "#e9eef7"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text.toUpperCase(), 256, 58, 480);
    return ctex(c);
  };
  const metal = c => new THREE.MeshStandardMaterial({ color: c, metalness: 0.75, roughness: 0.35 });
  const glow = c => new THREE.MeshBasicMaterial({ color: c });
  const holo = { weapon: () => new THREE.CylinderGeometry(0.05, 0.08, 0.6, 16), shield: () => new THREE.TorusGeometry(0.22, 0.04, 10, 32), engine: () => new THREE.ConeGeometry(0.18, 0.4, 20), reactor: () => new THREE.IcosahedronGeometry(0.2, 1), miner: () => new THREE.OctahedronGeometry(0.22), ship: () => new THREE.ConeGeometry(0.2, 0.55, 3), ore: () => new THREE.DodecahedronGeometry(0.2) };
  const obstacles = [], spinners = [];
  for (const s of SPOTS) {
    const g = new THREE.Group();
    if (s.ang !== undefined) { const a = s.ang * deg, r = s.r || BR; g.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); g.rotation.y = a + Math.PI; }
    else g.position.set(s.x, 0, s.z);
    const fwd = new THREE.Vector3(0, 0, 1).applyEuler(g.rotation);
    s.pos = g.position.clone(); s.fwd = fwd; s.stand = g.position.clone().addScaledVector(fwd, s.kind === "terminal" ? 1.15 : 1.5);
    if (s.kind === "vendor") {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.0, 0.6), metal(0x2a3446)); counter.position.set(0, 0.5, 0.55); g.add(counter);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.05, 0.62), glow(s.col)); trim.position.set(0, 1.0, 0.55); g.add(trim);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.9, 0.15), metal(0x1e2736)); back.position.set(0, 1.45, -0.9); g.add(back);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshBasicMaterial({ map: signTex(s.name, s.col) })); sign.position.set(0, 3.25, -0.8); g.add(sign);
      const pl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.6, 0.12), glow(s.col)); pl.position.set(-1.45, 1.8, -0.8); g.add(pl); const pr2 = pl.clone(); pr2.position.x = 1.45; g.add(pr2);
      (s.holo || []).forEach((sl, n, all) => { const h = new THREE.Mesh(holo[sl](), new THREE.MeshBasicMaterial({ color: s.col, transparent: true, opacity: 0.75, wireframe: true })); h.position.set(all.length > 1 ? (n ? 0.75 : -0.75) : 0.6, 1.45, 0.55); g.add(h); spinners.push(h); });
      const rt = new THREE.Vector3(fwd.z, 0, -fwd.x), at = (lx, lz, r) => obstacles.push({ x: g.position.x + rt.x * lx + fwd.x * lz, z: g.position.z + rt.z * lx + fwd.z * lz, r });
      for (const lx of [-0.75, 0, 0.75]) at(lx, 0.5, 0.58);
      for (const lx of [-1.4, 1.4]) at(lx, -0.1, 0.5);
      for (const lx of [-1, 0, 1]) at(lx, -0.95, 0.55);
      s.staffAt = g.position.clone().addScaledVector(fwd, -0.2); s.staffFace = fwd.clone();
    } else if (s.kind === "terminal") {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.0, 24), metal(0x2a3446)); base.position.y = 0.5; g.add(base);
      const scr = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.06), metal(0x1e2736)); scr.position.set(0, 1.35, 0.1); scr.rotation.x = -0.35; g.add(scr);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.6), new THREE.MeshBasicMaterial({ map: signTex(s.name, s.col) })); face.position.set(0, 1.36, 0.14); face.rotation.x = -0.35; g.add(face);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.62, 40), glowLine(s.col, 0.8)); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.01; g.add(ring);
      obstacles.push({ x: g.position.x, z: g.position.z, r: 0.65 });
      /* the terminal's keeper stands just beside it */
      const rt = new THREE.Vector3(fwd.z, 0, -fwd.x);
      s.staffAt = g.position.clone().addScaledVector(rt, 1.05).addScaledVector(fwd, -0.15); s.staffFace = fwd.clone().addScaledVector(rt, -0.6).normalize();
      obstacles.push({ x: s.staffAt.x, z: s.staffAt.z, r: 0.45 });
    } else if (s.kind === "desk") {
      const desk = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 0.7), metal(0x2a3446)); desk.position.set(0, 0.42, 0.3); g.add(desk);
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.04, 0.72), glow(s.col)); top.position.set(0, 0.86, 0.3); g.add(top);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: signTex(s.name, s.col), side: THREE.DoubleSide })); sign.position.set(0, 2.35, -0.3); g.add(sign);
      obstacles.push({ x: g.position.x + fwd.x * 0.3, z: g.position.z + fwd.z * 0.3, r: 0.95 });
      s.staffAt = g.position.clone().addScaledVector(fwd, -0.3); s.staffFace = fwd.clone(); s.stand = g.position.clone().addScaledVector(fwd, 1.5);
    } else {
      const frame = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.14, 12, 48, Math.PI), metal(0x2a3446)); frame.scale.y = 1.85; g.add(frame);
      const edge = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.03, 8, 48, Math.PI), glow(s.col)); edge.scale.y = 1.95; edge.position.z = 0.08; g.add(edge);
      const dc = cnv(256, 256), dx = dc.getContext("2d"); dx.fillStyle = "#0d1a22"; dx.fillRect(0, 0, 256, 256); dx.fillStyle = "#1c3340"; dx.fillRect(124, 0, 8, 256);
      for (let i = 0; i < 6; i++) { dx.fillStyle = i % 2 ? "#e8c83a" : "#111"; dx.beginPath(); dx.moveTo(i * 48 - 40, 256); dx.lineTo(i * 48, 220); dx.lineTo(i * 48 + 24, 220); dx.lineTo(i * 48 - 16, 256); dx.fill(); }
      const door = new THREE.Mesh(new THREE.CircleGeometry(1.2, 40, 0, Math.PI), new THREE.MeshStandardMaterial({ map: ctex(dc), metalness: 0.7, roughness: 0.4 })); door.scale.y = 1.95; door.position.z = 0.02; g.add(door);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), new THREE.MeshBasicMaterial({ map: signTex("Airlock", s.col) })); sign.position.set(0, 2.95, 0.1); g.add(sign);
      s.stand = g.position.clone().addScaledVector(fwd, 1.4);
    }
    s.group = g; scene.add(g);
    g.traverse(m => { if (m.isMesh) { m.castShadow = false; m.receiveShadow = true; } });
  }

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
  addEventListener("keydown", e => { if (!active || e.target.tagName === "INPUT") return; const k = e.key.toLowerCase(); keys.add(k); if (k === "r" && !e.repeat) setRun(!runOn); if ((k === "e" || k === "enter") && near && !busy) open(near); });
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
      if (w.pause > 0) w.pause -= dt; else { sp = w.cp.gait.walk; w.a += w.dir * sp * dt / w.r; if (Math.random() < dt * 0.06) w.pause = 2 + Math.random() * 3; }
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
    camAt(cd); while (cd > 0.8 && (Math.hypot(camera.position.x, camera.position.z) > R0 - 0.6 || camera.position.y > H0 - 0.6)) camAt(cd *= 0.92);
    camera.lookAt(cam.tgt);
    key.target.position.set(cam.tgt.x, 0, cam.tgt.z); key.position.set(cam.tgt.x + 4, 12, cam.tgt.z + 7);
  }
  let ftAvg = 16, ftN = 0;
  renderer.setAnimationLoop(() => {
    const raw = clock.getDelta(); if (!active) return; const dt = Math.min(0.05, raw), now = performance.now();
    step(dt, now); renderer.render(scene, camera);
    ftAvg += (raw * 1000 - ftAvg) * 0.05; if (++ftN > 90) { ftN = 0;
      if (ftAvg > 24 && dpr > 0.6) { dpr = Math.max(0.6, dpr - 0.15); renderer.setPixelRatio(dpr); resize(); }
      else if (ftAvg < 13 && dpr < DPR_MAX) { dpr = Math.min(DPR_MAX, dpr + 0.1); renderer.setPixelRatio(dpr); resize(); } }
  });

  return {
    SPOTS, staff, walkers, me, cam, scene, renderer, stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, dpr, ft: Math.round(ftAvg) }),
    build: buildPeople,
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
      me.target = null; me.spd = 0; active = true; busy = false; resize(); clock.getDelta();
      me.cp.vrm?.springBoneManager?.reset();
    },
    /* hand your captain back to the page (it moves between scenes rather than loading twice) */
    hide() { active = false; keys.clear(); if (me.cp) scene.remove(me.cp.root); const c = me.cp; me.cp = null; return c; },
    setBusy(v) { busy = v; if (v) { me.target = null; promptB.style.display = "none"; lastNear = undefined; } },
    wave() { me.waveUntil = performance.now() + 2300; },
    resize
  };
}
