/* VRoid (VRM) captains for the test station.
   A model is stored as base64 inside a .json file, because the page host does not serve .vrm files.
   Each captain parses its own copy, so spring-bone hair and blinking run per person. */
const MODELS = {};   /* "race:sex" -> { buf, meta } */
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
    cp.v0 = vrm.meta?.metaVersion === "0";   /* VRM 0.x is turned round to face us, so its bones bend the other way about x and z */
    cp.vrm = vrm;
  }, e => console.warn("vrm parse", e));
  return cp;
}

/* walk, run, wave, talk and look, on VRM's normalized bones (rest is a T-pose; the model faces +Z) */
const WAVE_ON = false;   /* the hand-made wave is off until real motions are chosen (Ian, Dec 26) */
export function animateVRM(cp, dt, input = {}) {
  const st = cp.state; st.t = (st.t || 0) + dt; if (st.blink === undefined) st.blink = 2; if (st.ph === undefined) st.ph = 0; if (st.spd === undefined) st.spd = 0; if (st.wave === undefined) st.wave = 0; if (st.talk === undefined) st.talk = 0; if (st.look === undefined) st.look = 0;
  if (!cp.vrm) return;
  const B = cp.bones, speed = input.speed || 0, run = Math.max(0, Math.min(1, (speed - cp.gait.walk * 1.2) / (cp.gait.run - cp.gait.walk * 1.2)));
  st.spd += (speed - st.spd) * Math.min(1, dt * 10);
  const sp = st.spd, stride = cp.H * 0.52 * (1.05 + 0.6 * run);
  if (sp > 0.02) st.ph += dt * sp / stride * Math.PI;
  const w = Math.min(1, sp / 0.6);
  st.wave += ((input.waving && WAVE_ON ? 1 : 0) - st.wave) * Math.min(1, dt * 6);
  st.talk += ((input.talking ? 1 : 0) - st.talk) * Math.min(1, dt * 6);
  const ly = input.lookYaw === undefined ? 0 : Math.max(-1, Math.min(1, input.lookYaw)); st.look += (ly - st.look) * Math.min(1, dt * 5);
  for (const b of Object.values(B)) b?.rotation.set(0, 0, 0);
  const s = Math.sin, c = Math.cos, t = st.t, ph = st.ph, sw = s(ph), idle = 1 - w;
  /* arms down from the T-pose */
  B.leftUpperArm.rotation.z = -1.22 + w * 0.05; B.rightUpperArm.rotation.z = 1.22 - w * 0.05;
  B.leftLowerArm.rotation.z = -0.12; B.rightLowerArm.rotation.z = 0.12;
  const br = s(t * 1.6) * 0.012; B.chest && (B.chest.rotation.x = br);
  B.hips.rotation.z = 0.03 * idle; B.spine.rotation.z = -0.02 * idle; B.head.rotation.z = 0.03 * idle;
  B.hips.position.y = cp.hipRest;
  if (w > 0) {
    const a = 0.42 + 0.22 * run, k = 0.7 + 0.5 * run;
    B.leftUpperLeg.rotation.x = -sw * a * w; B.rightUpperLeg.rotation.x = sw * a * w;
    B.leftLowerLeg.rotation.x = (Math.max(0, c(ph)) * k + 0.08) * w; B.rightLowerLeg.rotation.x = (Math.max(0, -c(ph)) * k + 0.08) * w;
    B.leftFoot.rotation.x = -sw * 0.18 * w; B.rightFoot.rotation.x = sw * 0.18 * w;
    B.leftUpperArm.rotation.x = sw * (0.32 + 0.3 * run) * w; B.rightUpperArm.rotation.x = -sw * (0.32 + 0.3 * run) * w;
    B.leftLowerArm.rotation.y = (0.3 + 0.6 * run) * w; B.rightLowerArm.rotation.y = -(0.3 + 0.6 * run) * w;
    B.hips.rotation.y = sw * 0.12 * w; B.spine.rotation.y = -sw * 0.16 * w; B.spine.rotation.x = (0.04 + 0.12 * run) * w;
    B.hips.position.y = cp.hipRest - Math.abs(c(ph)) * 0.03 * w + 0.012 * w;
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
