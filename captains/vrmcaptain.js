/* VRoid (VRM) captains for the test station.
   A model is stored as base64 inside a .json file, because the page host does not serve .vrm files.
   Each captain parses its own copy, so spring-bone hair and blinking run per person. */
import { MOTIONS } from "./motions.js";
const MODELS = {};   /* "race:sex" -> { buf, meta } */
let TH = null;   /* three.js, handed in with the first person */
let mods = null;
async function libs() {
  if (!mods) {
    const [{ GLTFLoader }, VRM] = await Promise.all([import("three/addons/loaders/GLTFLoader.js"), import("@pixiv/three-vrm")]);
    mods = { GLTFLoader, VRM };
  }
  return mods;
}
const PENDING = {};
export function unregisterVRM(key) { delete MODELS[key]; delete PENDING[key]; }
export async function registerVRM(key, url) {
  if (MODELS[key]) return true;
  if (PENDING[key]) return PENDING[key];
  return (PENDING[key] = fetchVRM(key, url));
}
async function fetchVRM(key, url) {
  try {
    const r = await fetch(url); if (!r.ok) return false;
    const j = await r.json(), s = atob(j.b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    await libs(); MODELS[key] = { buf: u.buffer, meta: j }; delete PENDING[key]; return true;
  } catch (e) { console.warn("vrm", key, e); delete PENDING[key]; return false; }
}
export const hasVRM = key => !!MODELS[key];

/* a person shell that fills in once the model is parsed */
export function makeVRMPerson(THREE, key, H, race, look, gait) {
  TH = TH || THREE;
  const root = new THREE.Group(), inner = new THREE.Group(); root.add(inner);
  const cp = { root, inner, H, race, look, gait: { ...gait, step: 0.5 }, vrm: null, isVRM: true, state: { ph: 0, t: 0, look: 0, wave: 0, talk: 0, spd: 0, blink: 2 }, items: [], bones: {} };
  const M = MODELS[key];
  const { GLTFLoader, VRM } = mods;
  const loader = new GLTFLoader(); loader.register(p => new VRM.VRMLoaderPlugin(p));
  loader.parse(M.buf.slice(0), "", gltf => {
    const vrm = gltf.userData.vrm; if (!vrm) return;
    VRM.VRMUtils.removeUnnecessaryVertices(gltf.scene); VRM.VRMUtils.combineSkeletons?.(gltf.scene);
    VRM.VRMUtils.rotateVRM0(vrm);   /* VRM 0.x models face -Z; turn them to face +Z like the other captains */
    vrm.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.userData.tag = "person"; } });
    /* scale to the captain's height, measured from the feet to the top of the head */
    vrm.scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    /* skinned meshes are measured as posed by their bones: some models keep their raw mesh in other units */
    vrm.scene.traverse(o => { if (!o.isMesh || o.userData.noMeasure) return; let b; if (o.isSkinnedMesh) { o.computeBoundingBox(); b = o.boundingBox.clone().applyMatrix4(o.matrixWorld); } else b = new THREE.Box3().setFromObject(o); box.union(b); });
    const h = box.max.y - box.min.y;
    inner.scale.setScalar(H / h); inner.position.y = -box.min.y * (H / h);
    inner.add(vrm.scene);
    const hb = n => vrm.humanoid.getNormalizedBoneNode(n);
    for (const n of ["hips", "spine", "chest", "neck", "head", "leftUpperArm", "rightUpperArm", "leftLowerArm", "rightLowerArm", "leftHand", "rightHand", "leftUpperLeg", "rightUpperLeg", "leftLowerLeg", "rightLowerLeg", "leftFoot", "rightFoot"]) cp.bones[n] = hb(n);
    cp.hipRest = cp.bones.hips.position.y;
    { root.updateMatrixWorld(true); const hp = cp.bones.hips.getWorldPosition(new THREE.Vector3()); root.worldToLocal(hp); cp.hipH = hp.y > 0.2 ? hp.y : H * 0.53; }   /* hip height in metres, for step lengths */
    cp.mot = motionRig(vrm);   /* which of the motions' bones this model has, and each one's nearest parent among them */
    cp.v0 = vrm.meta?.metaVersion === "0";   /* VRM 0.x is turned round to face us, so its bones bend the other way about x and z */
    cp.vrm = vrm;
  }, e => console.warn("vrm parse", e));
  return cp;
}

/* ---------- real motions (Ian, Dec 29: "how can we make the characters walk more normal?") ----------
   Standing, talking, walking, jogging and sprinting from the Universal Animation Library by Quaternius (CC0), turned into
   world-space turns from the T-pose by tools/make_motions.mjs. Each frame: the clips are sampled and blended by speed,
   and every bone takes back its turn relative to its parent; the steps keep pace with the ground so feet don't slide. */
const CHAIN = { spine: ["hips"], chest: ["spine"], upperChest: ["chest", "spine"], neck: ["upperChest", "chest", "spine"], head: ["neck", "upperChest", "chest"] };
for (const s of ["left", "right"]) {
  Object.assign(CHAIN, { [s + "Shoulder"]: ["upperChest", "chest", "spine"], [s + "UpperArm"]: [s + "Shoulder", "upperChest", "chest", "spine"], [s + "LowerArm"]: [s + "UpperArm"], [s + "Hand"]: [s + "LowerArm"],
    [s + "UpperLeg"]: ["hips"], [s + "LowerLeg"]: [s + "UpperLeg"], [s + "Foot"]: [s + "LowerLeg"], [s + "Toes"]: [s + "Foot"],
    [s + "ThumbMetacarpal"]: [s + "Hand"], [s + "ThumbProximal"]: [s + "ThumbMetacarpal", s + "Hand"], [s + "ThumbDistal"]: [s + "ThumbProximal"] });
  for (const f of ["Index", "Middle", "Ring", "Little"]) Object.assign(CHAIN, { [s + f + "Proximal"]: [s + "Hand"], [s + f + "Intermediate"]: [s + f + "Proximal"], [s + f + "Distal"]: [s + f + "Intermediate"] });
}
let MQ = null;
function prep() {
  if (MQ || !TH) return MQ;
  const M = MOTIONS, Q = TH.Quaternion, at = (arr, i) => new Q(arr[i * 4], arr[i * 4 + 1], arr[i * 4 + 2], arr[i * 4 + 3]);
  MQ = { body: M.body, clips: {}, hand: {} };
  for (const k in M.clips) MQ.clips[k] = { ...M.clips[k], q: new Float32Array(M.clips[k].q) };
  /* the fingers keep one relaxed pose, as turns relative to their parent (taken from the first standing frame) */
  const D = {}; M.body.forEach((b, i) => D[b] = at(M.clips.idle.q, i)); M.fingers.forEach((b, i) => D[b] = at(M.hand, i));
  for (const b of M.fingers) { const pa = CHAIN[b].find(x => D[x]); MQ.hand[b] = D[pa].clone().invert().multiply(D[b]); }
  return MQ;
}
function motionRig(vrm) {
  if (!prep()) return null;
  const node = n => vrm.humanoid.getNormalizedBoneNode(n), has = n => !!node(n);
  const body = MQ.body.map((b, i) => {
    let pi = -1; if (b !== "hips") { const pa = (CHAIN[b] || []).find(x => has(x)) || "hips"; pi = MQ.body.indexOf(pa); }
    return { b, i, pi, node: node(b) };
  }).filter(x => x.node);
  const fingers = Object.keys(MQ.hand).map(b => ({ b, node: node(b) })).filter(x => x.node);
  const D = MQ.body.map(() => new TH.Quaternion()), E = MQ.body.map(() => new TH.Quaternion()), tq = new TH.Quaternion();
  return { body, fingers, D, E, tq, yaw: new TH.Quaternion(), up: new TH.Vector3(0, 1, 0), ph: 0, it: 0 };
}
/* clip c at phase u (0..1) into out[]: each bone's world turn, between the two nearest frames */
function sample(c, u, out, tq) {
  const f = ((u % 1) + 1) % 1 * c.n, f0 = Math.floor(f) % c.n, f1 = (f0 + 1) % c.n, k = f - Math.floor(f), nb = out.length, q = c.q;
  for (let i = 0; i < nb; i++) { const a = (f0 * nb + i) * 4, b = (f1 * nb + i) * 4; out[i].set(q[a], q[a + 1], q[a + 2], q[a + 3]); tq.set(q[b], q[b + 1], q[b + 2], q[b + 3]); out[i].slerp(tq, k); }
  const lerp = arr => arr[f0] + (arr[f1] - arr[f0]) * k; return { hy: lerp(c.hy), hx: lerp(c.hx), hz: lerp(c.hz) };
}
const mixQ = (A, B, w) => { if (w <= 0) return; for (let i = 0; i < A.length; i++) A[i].slerp(B[i], Math.min(1, w)); };
function moveVRM(cp, dt, sp, st) {
  const R = cp.mot, C = MQ.clips, hipH = cp.hipH || cp.H * 0.53;
  /* how fast each moving clip carries this captain, and which two to mix for this speed */
  const v = { walk: C.walk.speed * hipH, jog: C.jog.speed * hipH, sprint: C.sprint.speed * hipH };
  let A = C.walk, B = C.walk, k = 0;
  if (sp > v.jog * 1.4) { A = C.jog; B = C.sprint; k = Math.min(1, (sp - v.jog * 1.4) / Math.max(0.5, v.sprint * 1.3 - v.jog * 1.4)); }   /* on the deck a run stays a jog: the sprint twists the body a lot */
  else if (sp > v.jog) { A = C.jog; B = C.jog; k = 0; }
  else if (sp > v.walk * 1.25) { A = C.walk; B = C.jog; k = Math.min(1, (sp - v.walk * 1.25) / (v.jog - v.walk * 1.25)); }
  const cyc = (A.cycle + (B.cycle - A.cycle) * k) * hipH, dur = A.dur + (B.dur - A.dur) * k;
  const rate = Math.max(0.6 / dur, Math.min(1.7 / dur, sp / cyc));   /* cycles a second: in step with the ground, within limits */
  const w = Math.min(1, sp / 0.45);
  if (sp > 0.02) R.ph = (R.ph + dt * rate) % 1;
  R.it = (R.it + dt) % 1e4;
  /* standing (or talking), then the steps on top */
  const s1 = sample(C.idle, R.it / C.idle.dur, R.D, R.tq);
  let hy = s1.hy, hx = s1.hx, hz = s1.hz;
  if (st.talk > 0.01) { const s2 = sample(C.talk, R.it / C.talk.dur, R.E, R.tq); mixQ(R.D, R.E, st.talk); hy += (s2.hy - hy) * st.talk; }
  if (w > 0) {
    const sa = sample(A, R.ph, R.E, R.tq);
    let my = sa.hy, mx = sa.hx, mz = sa.hz;
    if (k > 0 && B !== A) { const F = cp._F || (cp._F = R.D.map(() => new TH.Quaternion())), sb = sample(B, R.ph, F, R.tq); mixQ(R.E, F, k); my += (sb.hy - my) * k; mx += (sb.hx - mx) * k; mz += (sb.hz - mz) * k; }
    mixQ(R.D, R.E, w); hy += (my - hy) * w; hx += (mx - hx) * w; hz += (mz - hz) * w;
  }
  /* back to local turns, bone by bone */
  for (const x of R.body) { const q = x.node.quaternion; if (x.pi < 0) q.copy(R.D[x.i]); else q.copy(R.D[x.pi]).invert().multiply(R.D[x.i]); }
  for (const x of R.fingers) x.node.quaternion.copy(MQ.hand[x.b]);
  const hips = cp.bones.hips; hips.position.set(hx * cp.hipRest, hy * cp.hipRest, hz * cp.hipRest);
  /* looking at you */
  if (Math.abs(st.look) > 0.001) { cp.bones.neck?.quaternion.multiply(R.yaw.setFromAxisAngle(R.up, st.look * 0.35)); cp.bones.head?.quaternion.multiply(R.yaw.setFromAxisAngle(R.up, st.look * 0.45)); }
  if (cp.v0) { for (const x of R.body) { const q = x.node.quaternion; q.x = -q.x; q.z = -q.z; } for (const x of R.fingers) { const q = x.node.quaternion; q.x = -q.x; q.z = -q.z; } hips.position.x = -hips.position.x; hips.position.z = -hips.position.z; }
}

/* walk, run, wave, talk and look, on VRM's normalized bones (rest is a T-pose; the model faces +Z) */
const WAVE_ON = false;   /* the hand-made wave is off until real motions are chosen (Ian, Dec 26) */
export function animateVRM(cp, dt, input = {}) {
  const st = cp.state; st.t = (st.t || 0) + dt; if (st.blink === undefined) st.blink = 2; if (st.ph === undefined) st.ph = 0; if (st.spd === undefined) st.spd = 0; if (st.wave === undefined) st.wave = 0; if (st.talk === undefined) st.talk = 0; if (st.look === undefined) st.look = 0;
  if (!cp.vrm) return;
  const B = cp.bones, speed = input.speed || 0, run = Math.max(0, Math.min(1, (speed - cp.gait.walk * 1.2) / (cp.gait.run - cp.gait.walk * 1.2)));
  st.spd += (speed - st.spd) * Math.min(1, dt * 10);
  /* walk v2 (Dec 29, Ian: "the walking animation is a little bit bad"): steps get longer and quicker with speed, and the
     phase moves with the ground, so feet don't slide; the curves follow a real gait (heel strike, knee bend in the swing, push-off) */
  const sp = st.spd, leg = cp.H * 0.47, freq = 1.55 + 0.32 * sp, stepLen = Math.min(leg * 1.3, sp / freq);
  if (sp > 0.02) st.ph = (st.ph + dt * freq * Math.PI) % (Math.PI * 4);
  const A = Math.asin(Math.min(0.6, stepLen / (2 * leg)));
  const w = Math.min(1, sp / 0.6);
  st.wave += ((input.waving && WAVE_ON ? 1 : 0) - st.wave) * Math.min(1, dt * 6);
  st.talk += ((input.talking ? 1 : 0) - st.talk) * Math.min(1, dt * 6);
  const ly = input.lookYaw === undefined ? 0 : Math.max(-1, Math.min(1, input.lookYaw)); st.look += (ly - st.look) * Math.min(1, dt * 5);
  const s = Math.sin, c = Math.cos, t = st.t, ph = st.ph, sw = s(ph), idle = 1 - w;
  if (cp.mot) { moveVRM(cp, dt, st.spd, st); }
  else {
  for (const b of Object.values(B)) b?.rotation.set(0, 0, 0);
  /* arms down from the T-pose */
  B.leftUpperArm.rotation.z = -1.22 + w * 0.05; B.rightUpperArm.rotation.z = 1.22 - w * 0.05;
  B.leftLowerArm.rotation.z = -0.12; B.rightLowerArm.rotation.z = 0.12;
  const br = s(t * 1.6) * 0.012; B.chest && (B.chest.rotation.x = br);
  B.hips.rotation.z = 0.03 * idle; B.spine.rotation.z = -0.02 * idle; B.head.rotation.z = 0.03 * idle;
  B.hips.position.y = cp.hipRest;
  if (w > 0) {
    const TAU = Math.PI * 2, bump = (p, at, wd) => { let d = Math.abs(((p - at) % TAU + TAU + Math.PI) % TAU - Math.PI); return d < wd ? 0.5 + 0.5 * c(Math.PI * d / wd) : 0; };
    /* one leg, its phase p from heel strike (0) through push-off (~0.6 pi) and swing (pi to 2 pi) */
    const legPose = p => {
      const q = p - 0.35 * s(p), hip = -A * c(q) - 0.03;                                    /* minus = forward; the thigh leads in the swing */
      const knee = 0.07 + 0.14 * bump(p, 0.3 * Math.PI, 0.3 * Math.PI) + (0.85 + 0.45 * run) * (A / 0.38) * bump(p, 1.5 * Math.PI, 0.5 * Math.PI);
      const foot = -0.16 * bump(p, 0, 0.3 * Math.PI) + 0.3 * bump(p, 1.05 * Math.PI, 0.3 * Math.PI) - 0.14 * bump(p, 1.6 * Math.PI, 0.35 * Math.PI) + 0.04;
      return [hip, Math.min(1.7, knee), foot];
    };
    const pL = ph, pR = ph + Math.PI, L = legPose(pL), R = legPose(pR);
    B.leftUpperLeg.rotation.x = L[0] * w; B.leftLowerLeg.rotation.x = L[1] * w; B.leftFoot.rotation.x = L[2] * w;
    B.rightUpperLeg.rotation.x = R[0] * w; B.rightLowerLeg.rotation.x = R[1] * w; B.rightFoot.rotation.x = R[2] * w;
    B.leftUpperLeg.rotation.z = -0.03 * w; B.rightUpperLeg.rotation.z = 0.03 * w;
    /* arms swing against the legs, elbows a little bent and more when the arm comes forward */
    const as = (0.22 + 0.5 * run) * (A / 0.38), al = c(pL), ar = c(pR);
    B.leftUpperArm.rotation.x = al * as * w; B.rightUpperArm.rotation.x = ar * as * w;
    B.leftUpperArm.rotation.z += 0.06 * w; B.rightUpperArm.rotation.z -= 0.06 * w;
    B.leftLowerArm.rotation.y = (0.28 + 0.5 * run + 0.22 * Math.max(0, -al)) * w; B.rightLowerArm.rotation.y = -(0.28 + 0.5 * run + 0.22 * Math.max(0, -ar)) * w;
    /* pelvis turns with the stepping leg and drops on the swing side; the chest turns back, the head stays level */
    B.hips.rotation.y = -0.1 * s(pL - Math.PI / 2) * w * (A / 0.38); B.spine.rotation.y = 0.14 * s(pL - Math.PI / 2) * w * (A / 0.38);
    B.hips.rotation.z = 0.045 * s(pL) * w; B.spine.rotation.z = -0.03 * s(pL) * w; B.head.rotation.z = -0.015 * s(pL) * w;
    B.spine.rotation.x = (0.05 + 0.14 * run) * w; B.head.rotation.x = -(0.03 + 0.1 * run) * w;
    B.hips.position.y = cp.hipRest - (0.022 + 0.02 * run) * (cp.H / 1.7) * (0.5 + 0.5 * c(2 * ph)) * w;
  }
  if (st.wave > 0.01) {
    const v = st.wave;
    /* upper arm out and a little forward, elbow bent so the forearm stands up, hand facing front; the forearm sways */
    B.rightUpperArm.rotation.z += (0.25 - B.rightUpperArm.rotation.z) * v; B.rightUpperArm.rotation.x = 0; B.rightUpperArm.rotation.y = 0.55 * v;
    B.rightLowerArm.rotation.z = (-1.75 + s(t * 7) * 0.28) * v; B.rightLowerArm.rotation.y = 0;
    B.rightHand.rotation.z = s(t * 7) * 0.12 * v; B.rightHand.rotation.x = -0.15 * v;
    B.head.rotation.z -= 0.06 * v;
  }
  if (st.talk > 0.01) { B.head.rotation.x += s(t * 9) * 0.04 * st.talk; B.head.rotation.y += s(t * 3.1) * 0.06 * st.talk; }
  B.neck.rotation.y += st.look * 0.35; B.head.rotation.y += st.look * 0.45;
  if (cp.v0) for (const b of Object.values(B)) if (b) { b.rotation.x = -b.rotation.x; b.rotation.z = -b.rotation.z; }
  }
  /* blinking and a mouth flap while talking */
  const em = cp.vrm.expressionManager;
  if (em) {
    st.blink -= dt; let bl = 0; if (st.blink < 0) { bl = 1 - Math.abs(st.blink + 0.075) / 0.075; if (st.blink < -0.15) st.blink = 2 + Math.random() * 3; }
    em.setValue("blink", Math.max(0, bl)); em.setValue("aa", st.talk * Math.max(0, s(t * 14)) * 0.6);
  }
  /* spring-bone hair: reset after a jump (spawn, teleport), and step gently so a slow frame can't fling it */
  const wp = cp.root.getWorldPosition(cp._wp || (cp._wp = cp.root.position.clone()));
  if (!cp._last || cp._last.distanceTo(wp) > 0.6) { cp.root.updateMatrixWorld(true); cp.vrm.springBoneManager?.reset(); }
  (cp._last || (cp._last = wp.clone())).copy(wp);
  const step = Math.min(dt, 0.1), n = Math.ceil(step / (1 / 60));
  for (let i = 0; i < n; i++) cp.vrm.update(step / n);
}
