/* Ship builders and paint jobs, copied from the Paint Bay preview (stellar-frontier-paint/preview, Dec 19). Test use only. */

const TAU=Math.PI*2;
function mulberry(seed){return function(){seed|=0;seed=seed+0x6D2B79F5|0;
  let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;
  return((t^t>>>14)>>>0)/4294967296;};}
function glowTexture(){
  const c=document.createElement("canvas"); c.width=c.height=128;
  const g=c.getContext("2d");
  const grad=g.createRadialGradient(64,64,4,64,64,62);
  grad.addColorStop(0,"rgba(255,255,255,1)"); grad.addColorStop(1,"rgba(255,255,255,0)");
  g.fillStyle=grad; g.fillRect(0,0,128,128);
  return new THREE.CanvasTexture(c);
}
const glowTex = glowTexture();
const ENGINE_TIER_COLORS=[0x5fd8e8, 0x5fd8e8,0x4fb0ff,0x6e8af8,0x9b6ee8,0xd99af0,0xffd166];
let shipVisualRefs=null;
function hullTexture(){
  const c=document.createElement("canvas"); c.width=256; c.height=256;
  const g=c.getContext("2d"); const rng=mulberry(4242);
  g.fillStyle="#c9d3da"; g.fillRect(0,0,256,256);
  /* panel lines */
  g.strokeStyle="rgba(56,72,84,.35)"; g.lineWidth=1;
  for(let i=0;i<26;i++){
    const x=rng()*256, y=rng()*256, w=20+rng()*70, h=12+rng()*40;
    g.strokeRect(x,y,w,h);
    if(rng()<.4){ g.fillStyle="rgba(96,112,124,.16)"; g.fillRect(x,y,w,h); }
  }
  /* long seam lines */
  g.strokeStyle="rgba(56,72,84,.3)";
  for(let i=0;i<6;i++){ const y=rng()*256; g.beginPath(); g.moveTo(0,y); g.lineTo(256,y); g.stroke(); }
  /* rivets */
  g.fillStyle="rgba(60,76,88,.4)";
  for(let i=0;i<90;i++) g.fillRect(rng()*256,rng()*256,1.6,1.6);
  /* sparse warning decals */
  for(let i=0;i<5;i++){ g.fillStyle=i%2?"rgba(255,184,77,.5)":"rgba(95,216,232,.4)";
    g.fillRect(rng()*256,rng()*256,8+rng()*10,3); }
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(3,2);
  return t;
}
function buildPlayerShip(){
  const grp=new THREE.Group();
  const hullMat=new THREE.MeshStandardMaterial({color:0xe6eef4,map:hullTexture(),
    roughness:.42,metalness:.55});
  const darkMat=new THREE.MeshStandardMaterial({color:0x39444e,roughness:.6,metalness:.5});
  const accentMat=new THREE.MeshStandardMaterial({color:0xffb84d,emissive:0xffb84d,
    emissiveIntensity:.35,roughness:.5,metalness:.3});
  const glassMat=new THREE.MeshStandardMaterial({color:0x0a2530,emissive:0x5fd8e8,
    emissiveIntensity:.55,roughness:.15,metalness:.1,transparent:true,opacity:.92});
  const wingMat=new THREE.MeshStandardMaterial({color:0xcfd9e0,map:hullMat.map,
    roughness:.45,metalness:.55,side:THREE.DoubleSide});

  /* fuselage: lathe-turned, nose toward +X */
  const prof=[[0.15,26],[1.8,20],[3.2,11],[4.1,2],[4.2,-6],[3.7,-14],[2.7,-21],[1.7,-26]]
    .map(p=>new THREE.Vector2(p[0],p[1]));
  const fus=new THREE.Mesh(new THREE.LatheGeometry(prof,18),hullMat);
  fus.rotation.z=-Math.PI/2;             // axis Y -> X
  grp.add(fus);
  /* dorsal spine */
  const spine=new THREE.Mesh(new THREE.BoxGeometry(22,1.6,2.4),darkMat);
  spine.position.set(-4,3.6,0); grp.add(spine);

  /* canopy */
  const canopy=new THREE.Mesh(new THREE.SphereGeometry(3.1,12,10),glassMat);
  canopy.scale.set(2.3,1,1.05); canopy.position.set(8,3.1,0);
  grp.add(canopy);
  const frame=new THREE.Mesh(new THREE.TorusGeometry(3.1,.35,6,14),darkMat);
  frame.rotation.y=Math.PI/2; frame.scale.set(1.05,1,2.3);
  frame.position.copy(canopy.position); grp.add(frame);

  /* swept wings (extruded planform, beveled edges) */
  const ws=new THREE.Shape();
  ws.moveTo(6,1); ws.lineTo(-13,21); ws.lineTo(-18.5,21); ws.lineTo(-15,1);
  ws.lineTo(6,1);
  const wingGeo=new THREE.ExtrudeGeometry(ws,{depth:1.3,bevelEnabled:true,
    bevelThickness:.45,bevelSize:.45,bevelSegments:1});
  for(const s of [1,-1]){
    const wg=new THREE.Group();
    const w=new THREE.Mesh(wingGeo,wingMat);
    w.rotation.x=Math.PI/2;              // shape span Y -> +Z (starboard)
    w.position.y=.65;                    // recenter extruded thickness
    if(s<0) w.scale.y=-1;                // mirror the SPAN axis (local Y) for port
    wg.add(w);
    wg.position.set(-2,0,s*2.6);
    wg.rotation.x=-s*0.06;               // dihedral: both tips tilt slightly up
    grp.add(wg);
    /* wingtip fin + amber edge strip */
    const fin=new THREE.Mesh(new THREE.BoxGeometry(6,3.4,.8),darkMat);
    fin.position.set(-15.5,1.6,s*21.5); grp.add(fin);
    const strip=new THREE.Mesh(new THREE.BoxGeometry(14,.5,.7),accentMat);
    strip.position.set(-9,1.1,s*14.5); strip.rotation.y=-s*0.45; grp.add(strip);
  }

  /* tail fin */
  const ts=new THREE.Shape();
  ts.moveTo(3,0); ts.lineTo(-5,8); ts.lineTo(-8.5,8); ts.lineTo(-6,0); ts.lineTo(3,0);
  const tail=new THREE.Mesh(new THREE.ExtrudeGeometry(ts,{depth:.8,bevelEnabled:true,
    bevelThickness:.3,bevelSize:.3,bevelSegments:1}),wingMat);
  tail.position.set(-12,2.5,-.4); grp.add(tail);

  /* engine nacelles + exhaust glow */
  grp.userData.engines=[]; grp.userData.discMats=[]; grp.userData.lipMats=[];
  for(const s of [1,-1]){
    const nac=new THREE.Mesh(new THREE.CylinderGeometry(2.1,2.5,11,10),darkMat);
    nac.rotation.z=Math.PI/2;
    nac.position.set(-15,0,s*6.4); grp.add(nac);
    const lipMat=new THREE.MeshStandardMaterial({color:0xffb84d,emissive:0xffb84d,
      emissiveIntensity:.35,roughness:.5,metalness:.3});
    const lip=new THREE.Mesh(new THREE.TorusGeometry(2.4,.45,6,12),lipMat);
    lip.rotation.y=Math.PI/2; lip.position.set(-20.6,0,s*6.4); grp.add(lip);
    grp.userData.lipMats.push(lipMat);
    const discMat=new THREE.MeshBasicMaterial({color:0x9fdcff});
    const disc=new THREE.Mesh(new THREE.CircleGeometry(2,12),discMat);
    disc.rotation.y=-Math.PI/2; disc.position.set(-20.7,0,s*6.4); grp.add(disc);
    grp.userData.discMats.push(discMat);
    const eng=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:0x5fd8e8,
      transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
    eng.position.set(-24,0,s*6.4); eng.scale.set(20,20,1);
    grp.add(eng); grp.userData.engines.push(eng);
  }
  grp.userData.engine=grp.userData.engines[0];   // back-compat

  /* blinking wingtip navigation lights (port red / starboard green) */
  grp.userData.navs=[];
  for(const s of [1,-1]){
    const col=s>0?0x44ff66:0xff4444;
    const m=new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:1});
    const nl=new THREE.Mesh(new THREE.SphereGeometry(.8,6,6),m);
    nl.position.set(-13,2.2,s*22.6);
    grp.add(nl); grp.userData.navs.push(nl);
  }

  /* greebles: sensor antenna + dorsal pods */
  const ant=new THREE.Mesh(new THREE.CylinderGeometry(.18,.18,7,5),darkMat);
  ant.position.set(2,6.4,0); grp.add(ant);
  const antTip=new THREE.Mesh(new THREE.SphereGeometry(.5,6,6),accentMat);
  antTip.position.set(2,10,0); grp.add(antTip);
  for(const s of [1,-1]){
    const pod=new THREE.Mesh(new THREE.BoxGeometry(5,1.4,1.8),darkMat);
    pod.position.set(-7,2.8,s*2.6); grp.add(pod);
  }

  /* ---- weapon hardpoints (shown per fitted weapon class) ---- */
  const wp={};
  /* PROJECTILE: twin laser barrels under the nose */
  const projG=new THREE.Group();
  for(const s of [1,-1]){
    const bar=new THREE.Mesh(new THREE.CylinderGeometry(.55,.7,12,8),darkMat);
    bar.rotation.z=Math.PI/2; bar.position.set(16,-1.4,s*2.2); projG.add(bar);
    const tip=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,1.8,8),
      new THREE.MeshStandardMaterial({color:0x7be0ff,emissive:0x7be0ff,emissiveIntensity:.9,roughness:.3}));
    tip.rotation.z=Math.PI/2; tip.position.set(22.4,-1.4,s*2.2); projG.add(tip);
  }
  grp.add(projG); wp.proj=projG;
  /* BEAM: single emitter dish with focusing prongs */
  const beamG=new THREE.Group();
  const dish=new THREE.Mesh(new THREE.ConeGeometry(2.6,4,10),darkMat);
  dish.rotation.z=-Math.PI/2; dish.position.set(17,-2,0); beamG.add(dish);
  const lens=new THREE.Mesh(new THREE.SphereGeometry(1.3,8,8),
    new THREE.MeshStandardMaterial({color:0x7be07b,emissive:0x7be07b,emissiveIntensity:1.1,roughness:.2}));
  lens.position.set(19.6,-2,0); beamG.add(lens);
  for(let i=0;i<3;i++){
    const a=i/3*TAU;
    const prong=new THREE.Mesh(new THREE.BoxGeometry(5,.5,.5),darkMat);
    prong.position.set(21,-2+Math.sin(a)*2.2,Math.cos(a)*2.2);
    beamG.add(prong);
  }
  grp.add(beamG); wp.beam=beamG;
  /* MISSILE: under-wing pods with visible warhead tips */
  const misG=new THREE.Group();
  for(const s of [1,-1]){
    const pod=new THREE.Mesh(new THREE.BoxGeometry(7,2.6,3.6),darkMat);
    pod.position.set(-5,-1.5,s*10.5); misG.add(pod);
    for(let r=0;r<2;r++) for(let c=0;c<2;c++){
      const tip=new THREE.Mesh(new THREE.ConeGeometry(.55,1.6,6),
        new THREE.MeshStandardMaterial({color:0xd8dde2,emissive:0xffb84d,emissiveIntensity:.5,roughness:.4}));
      tip.rotation.z=-Math.PI/2;
      tip.position.set(-1.2,-1.5+(r-.5)*1.2,s*10.5+(c-.5)*1.6);
      misG.add(tip);
    }
  }
  grp.add(misG); wp.missile=misG;

  /* expose refs so fitted equipment can drive the visuals */
  shipVisualRefs={
    weaponGroups:wp,
    engines:grp.userData.engines,
    discMats:grp.userData.discMats,
    lipMats:grp.userData.lipMats,
    canopyMat:glassMat,
    engBase:20,
  };
  return grp;
}
/* ============================================================
   RACE-SPECIFIC PLAYER SHIPS
   Each builder returns a THREE.Group and registers shipVisualRefs:
     { weaponGroups:{proj,beam,missile}, engines:[], discMats:[],
       lipMats:[], canopyMat, engBase }
   Shared style helpers keep materials consistent & performant.
   ============================================================ */
function shipMat(hex,o){o=o||{};return new THREE.MeshStandardMaterial({
  color:hex, roughness:o.r!==undefined?o.r:.45, metalness:o.m!==undefined?o.m:.6,
  emissive:o.e!==undefined?o.e:0x000000, emissiveIntensity:o.ei||0,
  envMapIntensity:o.env!==undefined?o.env:1.35,
  flatShading:!!o.flat, side:o.ds?THREE.DoubleSide:THREE.FrontSide,
  transparent:o.op!==undefined, opacity:o.op!==undefined?o.op:1,
  map:o.map||null});}
function engineSprite(grp,x,z,col,size){
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:col,
    transparent:true,opacity:0,depthWrite:false,blending:THREE.AdditiveBlending}));
  s.position.set(x,0,z); s.scale.set(size,size,1); grp.add(s);
  return s;
}
function navLights(grp){
  grp.userData.navs=grp.userData.navs||[];
  return grp.userData.navs;
}
/* standard weapon-hardpoint groups, themed per ship via colors.
   returns {proj,beam,missile} each a Group already added to grp. */
function buildWeaponHardpoints(grp, dark, projCol, beamCol, misAccent){
  const wp={};
  // PROJECTILE: twin barrels under the nose
  const projG=new THREE.Group();
  for(const s of [1,-1]){
    const bar=new THREE.Mesh(new THREE.CylinderGeometry(.55,.7,12,8),dark);
    bar.rotation.z=Math.PI/2; bar.position.set(16,-1.4,s*2.2); projG.add(bar);
    const tip=new THREE.Mesh(new THREE.CylinderGeometry(.85,.85,1.8,8),
      shipMat(projCol,{e:projCol,ei:.95,r:.3}));
    tip.rotation.z=Math.PI/2; tip.position.set(22.4,-1.4,s*2.2); projG.add(tip);
  }
  grp.add(projG); wp.proj=projG;
  // BEAM: focusing dish + lens + prongs
  const beamG=new THREE.Group();
  const dish=new THREE.Mesh(new THREE.ConeGeometry(2.6,4,10),dark);
  dish.rotation.z=-Math.PI/2; dish.position.set(17,-2,0); beamG.add(dish);
  const lens=new THREE.Mesh(new THREE.SphereGeometry(1.3,8,8),
    shipMat(beamCol,{e:beamCol,ei:1.15,r:.2}));
  lens.position.set(19.6,-2,0); beamG.add(lens);
  for(let i=0;i<3;i++){const a=i/3*TAU;
    const prong=new THREE.Mesh(new THREE.BoxGeometry(5,.5,.5),dark);
    prong.position.set(21,-2+Math.sin(a)*2.2,Math.cos(a)*2.2); beamG.add(prong);}
  grp.add(beamG); wp.beam=beamG;
  // MISSILE: under-wing pods with warhead tips
  const misG=new THREE.Group();
  for(const s of [1,-1]){
    const pod=new THREE.Mesh(new THREE.BoxGeometry(7,2.6,3.6),dark);
    pod.position.set(-5,-1.5,s*10.5); misG.add(pod);
    for(let r=0;r<2;r++) for(let c=0;c<2;c++){
      const tip=new THREE.Mesh(new THREE.ConeGeometry(.55,1.6,6),
        shipMat(0xe6e6e6,{e:misAccent,ei:.55,r:.4}));
      tip.rotation.z=-Math.PI/2;
      tip.position.set(-1.2,-1.5+(r-.5)*1.2,s*10.5+(c-.5)*1.6); misG.add(tip);
    }
  }
  grp.add(misG); wp.missile=misG;
  return wp;
}

/* ============================================================
   SHIP DETAIL KIT  (v4.9-b057)
   Function declarations only — hoisted, so nothing here can hit the TDZ
   at load time. Shared by the three race ships.
   ============================================================ */
/* procedural hull-plating texture: tonal panels, seams, rivets, scratches, decals.
   Tinted by the material colour, so keep the base light. */
function panelTex(o){
  panelTex.cache=panelTex.cache||{};
  const key=o.seed+":"+o.base; if(panelTex.cache[key]) return panelTex.cache[key];
  const S=256, c=document.createElement("canvas"); c.width=c.height=S;
  const g=c.getContext("2d"), rng=mulberry(o.seed||1);
  g.fillStyle=o.base||"#d8d8d8"; g.fillRect(0,0,S,S);
  for(let i=0;i<(o.panels||30);i++){
    const x=rng()*S, y=rng()*S, w=16+rng()*62, h=10+rng()*36;
    g.fillStyle=rng()<.5?"rgba(255,255,255,"+(.05+rng()*.12)+")":"rgba(0,0,0,"+(.05+rng()*.14)+")";
    g.fillRect(x,y,w,h);
    g.strokeStyle=o.line||"rgba(0,0,0,.45)"; g.lineWidth=1; g.strokeRect(x+.5,y+.5,w,h);
  }
  g.strokeStyle=o.seam||o.line||"rgba(0,0,0,.4)";
  for(let i=0;i<5;i++){ const y=rng()*S; g.beginPath(); g.moveTo(0,y); g.lineTo(S,y); g.stroke(); }
  for(let i=0;i<3;i++){ const x=rng()*S; g.beginPath(); g.moveTo(x,0); g.lineTo(x,S); g.stroke(); }
  g.fillStyle=o.rivet||"rgba(0,0,0,.35)";
  for(let i=0;i<110;i++) g.fillRect(rng()*S,rng()*S,1.6,1.6);
  g.strokeStyle="rgba(255,255,255,.12)";
  for(let i=0;i<26;i++){ const x=rng()*S,y=rng()*S; g.beginPath(); g.moveTo(x,y); g.lineTo(x+rng()*22-11,y+rng()*22-11); g.stroke(); }
  if(o.decals){ for(let i=0;i<(o.decalN||7);i++){
    g.fillStyle=o.decals[i%o.decals.length]; g.fillRect(rng()*S,rng()*S,8+rng()*16,2+rng()*3); } }
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping; t.encoding=THREE.sRGBEncoding; t.anisotropy=4;
  panelTex.cache[key]=t; return t;
}
/* planar geometry (extruded plates/wings) has world-unit UVs: clone the texture with a matching repeat */
function panelTexScaled(t,k){
  t.userData=t.userData||{}; t.userData.sc=t.userData.sc||{};
  if(!t.userData.sc[k]){ const c=t.clone(); c.repeat.set(k,k); c.needsUpdate=true; t.userData.sc[k]=c; }
  return t.userData.sc[k];
}
function xShape(pts){
  const sh=new THREE.Shape(); sh.moveTo(pts[0][0],pts[0][1]);
  for(let i=1;i<pts.length;i++) sh.lineTo(pts[i][0],pts[i][1]);
  sh.closePath(); return sh;
}
/* side-profile plate: pts=[x,y], extruded along Z and centred on it */
function slabMesh(pts,depth,mat,bev){
  const b=bev||0;
  const g=new THREE.ExtrudeGeometry(xShape(pts),{depth:depth,bevelEnabled:b>0,
    bevelThickness:b,bevelSize:b,bevelSegments:1});
  g.translate(0,0,-depth/2);
  return new THREE.Mesh(g,mat);
}
/* planform wing: pts=[x,span] (span>=0), s=+1 starboard / -1 port, lies flat in XZ */
function wingMesh(pts,thick,mat,s,bev){
  const m=slabMesh(pts,thick,mat,bev===undefined?thick*.3:bev);
  m.rotation.x=Math.PI/2; if(s<0) m.scale.y=-1;
  return m;
}
/* thin glowing / trim strip between two planform points (x,span) at height y */
function edgeStrip(parent,p0,p1,y,w,h,mat,s){
  const dx=p1[0]-p0[0], dz=(p1[1]-p0[1])*s, L=Math.hypot(dx,dz);
  const m=new THREE.Mesh(new THREE.BoxGeometry(L,h,w),mat);
  m.position.set((p0[0]+p1[0])/2,y,(p0[1]+p1[1])/2*s);
  m.rotation.y=-Math.atan2(dz,dx);
  parent.add(m); return m;
}
/* twin engine set: cowl, flared bell, glowing throat, trim ring, exhaust sprite.
   Registers into grp.userData so updateShipVisuals()/syncScene() drive it. */
function shipEngines(grp,o){
  const U=grp.userData; U.engines=[]; U.discMats=[]; U.lipMats=[];
  const segs=o.segs||12, y=o.y||0, rear=o.x-o.len/2, r=o.r;
  for(const z of o.zs){
    const cowl=new THREE.Mesh(new THREE.CylinderGeometry(r*.9,r*1.06,o.len,segs),o.cowl);
    cowl.rotation.z=Math.PI/2; cowl.position.set(o.x,y,z); grp.add(cowl);
    const bell=new THREE.Mesh(new THREE.CylinderGeometry(r*1.2,r*.95,r*.95,segs,1,true),o.bell);
    bell.rotation.z=Math.PI/2; bell.position.set(rear-r*.4,y,z); grp.add(bell);
    if(o.trim){
      const tr=new THREE.Mesh(new THREE.TorusGeometry(r*1.02,r*.09,6,segs*2),o.trim);
      tr.rotation.y=Math.PI/2; tr.position.set(o.x+o.len*.18,y,z); grp.add(tr);
      const tr2=tr.clone(); tr2.position.x=o.x-o.len*.12; grp.add(tr2);
    }
    const lipMat=shipMat(o.col,{e:o.col,ei:.6,r:.35});
    const lip=new THREE.Mesh(new THREE.TorusGeometry(r*1.16,r*.14,6,segs*2),lipMat);
    lip.rotation.y=Math.PI/2; lip.position.set(rear-r*.86,y,z); grp.add(lip);
    U.lipMats.push(lipMat);
    const discMat=new THREE.MeshBasicMaterial({color:o.disc||o.col});
    const disc=new THREE.Mesh(new THREE.CircleGeometry(r*.95,segs*2),discMat);
    disc.rotation.y=-Math.PI/2; disc.position.set(rear-r*.3,y,z); grp.add(disc);
    U.discMats.push(discMat);
    U.engines.push(engineSprite(grp,rear-r*1.6,z,o.col,o.spr));
    U.engines[U.engines.length-1].position.y=y;
  }
  U.engine=U.engines[0];
}
function shipNavs(grp,list){
  grp.userData.navs=[];
  for(const s of [1,-1]){
    const col=s>0?0x44ff66:0xff4444;
    for(const p of list){
      const nl=new THREE.Mesh(new THREE.SphereGeometry(p[3]||.8,6,6),
        new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:1}));
      nl.position.set(p[0],p[1],p[2]*s); grp.add(nl); grp.userData.navs.push(nl);
    }
  }
}
function shipGlow(grp,x,y,z,col,size,op){
  const g=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color:col,transparent:true,
    opacity:op||.35,depthWrite:false,blending:THREE.AdditiveBlending}));
  g.position.set(x,y,z); g.scale.set(size,size,1); grp.add(g); return g;
}

/* collapse a model's static meshes into one mesh per material: same picture, far fewer draw calls.
   Skips sprites, and anything flagged userData.noMerge (or living under a flagged group), so
   toggled weapon groups and animated parts keep working. Materials are shared, so tint / emissive /
   colour updates driven through them keep working too. */
function mergeStatic(root,k){
  k=k||1;
  root.updateMatrixWorld(true);
  const inv=new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets=new Map(), dead=[];
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry||!o.material||Array.isArray(o.material)) return;
    for(let p=o;p&&p!==root;p=p.parent) if(p.userData&&p.userData.noMerge) return;
    let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    const rel=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld);
    g.applyMatrix4(rel);
    const pos=g.attributes.position.array;
    if(rel.determinant()<0){            // mirrored: restore outward winding
      for(let i=0;i<pos.length;i+=9) for(let k=0;k<3;k++){
        const t=pos[i+3+k]; pos[i+3+k]=pos[i+6+k]; pos[i+6+k]=t; }
      const nr=g.attributes.normal.array;
      for(let i=0;i<nr.length;i+=9) for(let k=0;k<3;k++){
        const t=nr[i+3+k]; nr[i+3+k]=nr[i+6+k]; nr[i+6+k]=t; }
      if(g.attributes.uv){ const uv=g.attributes.uv.array;
        for(let i=0;i<uv.length;i+=6) for(let k=0;k<2;k++){
          const t=uv[i+2+k]; uv[i+2+k]=uv[i+4+k]; uv[i+4+k]=t; } }
    }
    let b=buckets.get(o.material); if(!b){ b={mat:o.material,geos:[]}; buckets.set(o.material,b); }
    b.geos.push(g); dead.push(o);
  });
  for(const b of buckets.values()){
    let n=0; for(const g of b.geos) n+=g.attributes.position.count;
    const P=new Float32Array(n*3), N=new Float32Array(n*3), U=new Float32Array(n*2);
    let o3=0,o2=0;
    for(const g of b.geos){
      P.set(g.attributes.position.array,o3); N.set(g.attributes.normal.array,o3);
      if(g.attributes.uv) U.set(g.attributes.uv.array,o2);
      o3+=g.attributes.position.count*3; o2+=g.attributes.position.count*2;
    }
    if(k!==1) for(let i=0;i<P.length;i++) P[i]*=k;
    const mg=new THREE.BufferGeometry();
    mg.setAttribute("position",new THREE.BufferAttribute(P,3));
    mg.setAttribute("normal",new THREE.BufferAttribute(N,3));
    mg.setAttribute("uv",new THREE.BufferAttribute(U,2));
    root.add(new THREE.Mesh(mg,b.mat));
  }
  for(const o of dead) o.parent.remove(o);
  if(k!==1) root.traverse(o=>{ if(o.isSprite) o.position.multiplyScalar(k); });
}

/* ---------------- KAHN — "Bloodfang Interceptor" (oxblood / black / crimson) ---------------- */
function buildShipKahn(){
  const grp=new THREE.Group();
  const T=panelTex({base:"#d9cfcd",line:"rgba(28,4,6,.6)",seed:911,panels:34,
    rivet:"rgba(255,150,130,.3)",decals:["rgba(255,70,40,.55)","rgba(20,0,0,.5)"]});
  const TW=panelTexScaled(T,1/30);
  const hull =shipMat(0x62242a,{r:.4,m:.72,flat:true,map:T});
  const wingM=shipMat(0x62242a,{r:.4,m:.72,flat:true,map:TW,ds:true});
  const armor=shipMat(0x241a1c,{r:.36,m:.85,flat:true});
  const steel=shipMat(0x5a4448,{r:.34,m:.9,flat:true});
  const vein =shipMat(0xff2a1a,{e:0xff1a0e,ei:1.0,r:.3});
  const ember=shipMat(0xff5a2a,{e:0xff4a1a,ei:.9,r:.35});
  const glass=shipMat(0x120404,{e:0x8a1a10,ei:.65,r:.15,m:.1,op:.92});

  /* faceted fuselage */
  const prof=[[0.4,25],[2.4,19],[4.4,10],[5.3,0],[4.8,-11],[3.4,-21],[1.8,-27]]
    .map(p=>new THREE.Vector2(p[0],p[1]));
  const fus=new THREE.Mesh(new THREE.LatheGeometry(prof,6),hull);
  fus.rotation.z=-Math.PI/2; grp.add(fus);
  /* keel */
  const keel=slabMesh([[16,-2],[8,-5.2],[-12,-5.2],[-22,-2.6],[-8,-2]],2.4,armor,.2);
  grp.add(keel);
  /* armoured dorsal spine + vein */
  const spine=slabMesh([[20,3],[13,5.3],[-14,5.3],[-22,3.4],[-8,2.6],[8,2.6]],3.2,armor,.25);
  grp.add(spine);
  const sv=new THREE.Mesh(new THREE.BoxGeometry(24,.5,.9),vein); sv.position.set(-1,5.6,0); grp.add(sv);
  for(const s of [1,-1]){
    /* shoulder pauldron plates */
    const pld=slabMesh([[11,-1.2],[6,3.6],[-6,4.4],[-13,0],[-13,-3],[3,-3.4]],1.3,steel,.2);
    pld.position.z=s*5.7; grp.add(pld);
    const pv=new THREE.Mesh(new THREE.BoxGeometry(14,.35,.35),vein);
    pv.position.set(-1,3.3,s*6.4); pv.rotation.z=.05; grp.add(pv);
    /* ember-lit intakes */
    const intake=new THREE.Mesh(new THREE.BoxGeometry(6,3,2.2),armor);
    intake.position.set(6.5,.4,s*4.6); intake.rotation.y=-s*.12; grp.add(intake);
    const glowIn=new THREE.Mesh(new THREE.BoxGeometry(.4,1.7,1.3),ember);
    glowIn.position.set(9.6,.4,s*4.35); grp.add(glowIn);
    /* fanged prow blades */
    const jaw=new THREE.Mesh(new THREE.ConeGeometry(1.9,17,4),steel);
    jaw.rotation.z=-Math.PI/2; jaw.position.set(25.5,-2.2,s*3.4); jaw.rotation.y=-s*.10; jaw.rotation.x=s*.16;
    grp.add(jaw);
    const jawE=new THREE.Mesh(new THREE.ConeGeometry(.7,17,4),vein);
    jawE.rotation.z=-Math.PI/2; jawE.position.set(25.8,-2.2,s*3.4); jawE.rotation.y=-s*.10; jawE.rotation.x=s*.16;
    grp.add(jawE);
    /* upper mandible */
    const up=new THREE.Mesh(new THREE.ConeGeometry(1.1,10,4),armor);
    up.rotation.z=-Math.PI/2; up.position.set(21,2.2,s*1.6); up.rotation.x=s*.1; grp.add(up);
  }
  /* canopy */
  const canopy=new THREE.Mesh(new THREE.SphereGeometry(3.0,8,7),glass);
  canopy.scale.set(2.7,.85,1.0); canopy.position.set(7,3.5,0); grp.add(canopy);
  for(const cx of [2,12]){
    const strut=new THREE.Mesh(new THREE.BoxGeometry(.5,.5,4.2),armor);
    strut.position.set(cx,4.15,0); grp.add(strut);
  }
  const cf=new THREE.Mesh(new THREE.BoxGeometry(14,.5,.6),armor); cf.position.set(7,4.6,0); grp.add(cf);

  /* clawed swept wings: three blades per side, vein-lit edges */
  const claw=[[6,2.6],[-2,11],[-9,20],[-20,26],[-13.5,19],[-22,17.5],[-14,11.5],[-22,9],[-13.5,4.5],[-12,2.6]];
  for(const s of [1,-1]){
    const wg=new THREE.Group(); wg.rotation.x=s*.07; grp.add(wg);
    const w=wingMesh(claw,1.2,wingM,s); w.position.y=0; wg.add(w);
    edgeStrip(wg,[6,2.6],[-9,20],.75,.5,.4,vein,s);
    edgeStrip(wg,[-9,20],[-20,26],.75,.5,.4,vein,s);
    /* armoured wing-root plate */
    const rp=wingMesh([[5,2.6],[-2,9],[-9,9],[-11,2.6]],.6,armor,s,.15); rp.position.y=.9; wg.add(rp);
    /* blade-edge glow tips */
    for(const t of [[-20,26],[-22,17.5],[-22,9]]){
      const tip=new THREE.Mesh(new THREE.SphereGeometry(.7,6,6),vein);
      tip.position.set(t[0]+.6,0,t[1]*s); wg.add(tip);
    }
  }
  /* twin canted tail blades */
  for(const s of [1,-1]){
    const tail=slabMesh([[3,0],[-6,11],[-10,11],[-6.5,0]],.7,steel,.25);
    tail.position.set(-12,3,s*2.6); tail.rotation.x=s*.38; grp.add(tail);
    const te=new THREE.Mesh(new THREE.BoxGeometry(.5,10,.45),vein);
    te.position.set(-17.5,8.6,s*6.2); te.rotation.x=s*.38; te.rotation.z=.6; grp.add(te);
  }
  /* engines */
  shipEngines(grp,{x:-14.5,len:12,r:3.1,zs:[-7,7],y:-.6,segs:6,
    cowl:armor,bell:shipMat(0x3a2428,{r:.5,m:.8,flat:true,ds:true}),trim:vein,col:0xff5a2a,disc:0xff7a3a,spr:22});
  for(const s of [1,-1]) for(const sy of [1,-1]){
    const claw2=new THREE.Mesh(new THREE.ConeGeometry(.8,8,4),steel);
    claw2.rotation.z=Math.PI/2; claw2.position.set(-13,-.6+sy*3.6,s*7); claw2.rotation.x=sy*.28; grp.add(claw2);
  }
  shipNavs(grp,[[-19,.6,25.4]]);
  /* war-banner antenna */
  const ant=new THREE.Mesh(new THREE.CylinderGeometry(.16,.16,6,4),steel); ant.position.set(-3,8.2,0); grp.add(ant);
  const banner=new THREE.Mesh(new THREE.BoxGeometry(.2,2.2,3),vein); banner.position.set(-5,9.4,0); grp.add(banner);

  const wp=buildWeaponHardpoints(grp,armor,0xff5a3a,0xff3a2a,0xff5a2a);
  for(const k in wp) wp[k].userData.noMerge=true;
  mergeStatic(grp);
  shipVisualRefs={ weaponGroups:wp, engines:grp.userData.engines,
    discMats:grp.userData.discMats, lipMats:grp.userData.lipMats, canopyMat:glass, engBase:22 };
  return grp;
}

/* ------------- VEIL-CONCORD — "Aurora Seraph" (pearl / cyan / violet) ------------- */
function buildShipConcord(){
  const grp=new THREE.Group();
  const T=panelTex({base:"#f4f8fb",line:"rgba(70,110,140,.42)",seed:512,panels:26,
    rivet:"rgba(80,120,150,.25)",decals:["rgba(95,216,255,.6)","rgba(150,130,255,.5)"]});
  const TW=panelTexScaled(T,1/34);
  const pearl=shipMat(0xf0f5fa,{r:.28,m:.5,map:T});
  const pearlW=shipMat(0xf0f5fa,{r:.28,m:.5,map:TW,ds:true});
  const silver=shipMat(0xc4d4e0,{r:.3,m:.7});
  const trim=shipMat(0x5b7488,{r:.4,m:.75});
  const lum=shipMat(0x5fd8ff,{e:0x5fd8ff,ei:1.3,r:.2});
  const halo=shipMat(0xaaf0ff,{e:0x9fe8ff,ei:1.1,r:.2});
  const violet=shipMat(0x8f7bff,{e:0x8f7bff,ei:.8,r:.3});
  const glass=shipMat(0x0a2030,{e:0x7be0ff,ei:.7,r:.1,m:.1,op:.9});

  /* smooth teardrop fuselage */
  const prof=[[0.25,28],[1.5,23],[2.9,14],[3.9,3],[4.1,-7],[3.6,-16],[2.5,-23],[1.3,-28]]
    .map(p=>new THREE.Vector2(p[0],p[1]));
  const fus=new THREE.Mesh(new THREE.LatheGeometry(prof,24),pearl);
  fus.rotation.z=-Math.PI/2; grp.add(fus);
  const radome=new THREE.Mesh(new THREE.ConeGeometry(.9,6,12),trim);
  radome.rotation.z=-Math.PI/2; radome.position.set(27.5,0,0); grp.add(radome);
  /* dorsal ridge with a cyan channel */
  const ridge=slabMesh([[17,2.6],[9,4.6],[-8,4.7],[-21,3],[-12,2.4]],2.2,pearl,.3); grp.add(ridge);
  const rl=new THREE.Mesh(new THREE.BoxGeometry(24,.4,.7),lum); rl.position.set(-3,4.9,0); grp.add(rl);
  for(const s of [1,-1]){
    const sl=new THREE.Mesh(new THREE.BoxGeometry(30,.35,.45),lum); sl.position.set(-3,-.2,s*3.85); grp.add(sl);
    /* forward canards */
    const cn=wingMesh([[15,3],[10,8.5],[7.5,8.5],[9,3]],.5,pearlW,s,.15); cn.position.y=.4; grp.add(cn);
    edgeStrip(grp,[15,3],[10,8.5],.75,.3,.3,lum,s);
    /* intake cheeks */
    const ch=new THREE.Mesh(new THREE.SphereGeometry(2.2,10,8),silver);
    ch.scale.set(2.4,.8,.9); ch.position.set(5,-1.2,s*3.3); grp.add(ch);
  }
  /* crystalline canopy */
  const canopy=new THREE.Mesh(new THREE.SphereGeometry(3.2,14,10),glass);
  canopy.scale.set(2.4,1.05,1.1); canopy.position.set(8,3.0,0); grp.add(canopy);
  const cr=new THREE.Mesh(new THREE.TorusGeometry(3.2,.3,6,16),silver);
  cr.rotation.y=Math.PI/2; cr.scale.set(1.05,1,2.4); cr.position.copy(canopy.position); grp.add(cr);

  /* gull wings: inner panel + upswept outer feather, tip halo */
  const inner=[[7,2.8],[-7,12],[-13,12],[-12.5,2.8]];
  const outerRel=[[-7,0],[-13,10.5],[-19,10.5],[-13,0]];       // span measured from the kink
  for(const s of [1,-1]){
    const wg=new THREE.Group(); wg.position.y=.6; wg.rotation.x=-s*.07; grp.add(wg);
    const wi=wingMesh(inner,.9,pearlW,s); wg.add(wi);
    edgeStrip(wg,[7,2.8],[-7,12],.6,.4,.3,lum,s);
    /* soft under-fin */
    const uf=wingMesh([[3,2.8],[-6,9],[-10,9],[-10,2.8]],.5,silver,s,.15); uf.position.y=-.6; wg.add(uf);
    const kink=new THREE.Group(); kink.position.set(0,0,s*12); kink.rotation.x=-s*.2; wg.add(kink);
    const wo=wingMesh(outerRel,.8,pearlW,s); kink.add(wo);
    edgeStrip(kink,[-7,0],[-13,10.5],.5,.4,.3,lum,s);
    edgeStrip(kink,[-13,10.5],[-19,10.5],.5,.3,.3,violet,s);
    /* wingtip halo ring + struts */
    const hr=new THREE.Mesh(new THREE.TorusGeometry(3.4,.36,8,26),halo);
    hr.position.set(-14.5,1.6,s*11.2); hr.rotation.x=Math.PI/2; kink.add(hr);
    const hg=shipGlow(kink,-14.5,1.6,s*11.2,0x9fe8ff,13,.35);
    for(const a of [0,2.1,4.2]){
      const st=new THREE.Mesh(new THREE.BoxGeometry(.25,.25,3.2),trim);
      st.position.set(-14.5+Math.sin(a)*1.7,1.6,s*11.2+Math.cos(a)*1.7*s); st.rotation.y=a; kink.add(st);
    }
  }
  /* swept dorsal fin + ventral vanes */
  const tail=slabMesh([[3,0],[-7,10],[-10.5,10],[-7.5,0]],.7,silver,.3); tail.position.set(-12,2.6,0); grp.add(tail);
  const tl=new THREE.Mesh(new THREE.BoxGeometry(.4,8.5,.4),lum); tl.position.set(-17,7.6,0); tl.rotation.z=.8; grp.add(tl);
  for(const s of [1,-1]){
    const vf=wingMesh([[-8,2],[-14,7],[-17,7],[-14,2]],.4,silver,s,.1);
    vf.rotation.x+= -s*.9; vf.position.set(0,-2.2,s*2); grp.add(vf);
  }
  /* slender nacelles with halo throats */
  shipEngines(grp,{x:-14,len:12,r:2.15,zs:[-6,6],y:0,segs:16,
    cowl:silver,bell:shipMat(0x7f94a6,{r:.35,m:.8,ds:true}),trim:lum,col:0x5fd8ff,disc:0x9fdcff,spr:19});
  shipNavs(grp,[[-15.5,1.8,11.4,.7]]);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.4,.16,6,16),halo);
  ring.position.set(14,4.3,0); ring.rotation.x=Math.PI/2; grp.add(ring);

  const wp=buildWeaponHardpoints(grp,trim,0x7be0ff,0x7be07b,0x9fe8ff);
  for(const k in wp) wp[k].userData.noMerge=true;
  mergeStatic(grp);
  shipVisualRefs={ weaponGroups:wp, engines:grp.userData.engines,
    discMats:grp.userData.discMats, lipMats:grp.userData.lipMats, canopyMat:glass, engBase:19 };
  return grp;
}

/* ------------- MERIDIAN — "Goldwake Runner" (gold / amber / cream) ------------- */
function buildShipMeridian(){
  const grp=new THREE.Group();
  const T=panelTex({base:"#f0e2b8",line:"rgba(90,52,8,.5)",seed:733,panels:30,
    rivet:"rgba(90,52,8,.35)",decals:["rgba(40,22,4,.6)","rgba(255,240,170,.7)"]});
  const TW=panelTexScaled(T,1/32);
  const gold =shipMat(0xe8a02a,{r:.3,m:.85,map:T});
  const goldW=shipMat(0xe8a02a,{r:.3,m:.85,map:TW,ds:true});
  const amber=shipMat(0xb8681a,{r:.38,m:.8});
  const dark =shipMat(0x3a2a12,{r:.45,m:.75});
  const cream=shipMat(0xfff0a0,{e:0xffd166,ei:.75,r:.3,m:.6});
  const jet  =shipMat(0xffd166,{e:0xffaa3a,ei:1.0,r:.3});
  const glass=shipMat(0x2a1a06,{e:0xffd166,ei:.65,r:.12,m:.1,op:.92});

  /* wedge fuselage */
  const prof=[[0.2,31],[1.4,24],[2.6,14],[3.7,2],[4.2,-8],[3.7,-17],[2.5,-24],[1.1,-28]]
    .map(p=>new THREE.Vector2(p[0],p[1]));
  const fus=new THREE.Mesh(new THREE.LatheGeometry(prof,16),gold);
  fus.rotation.z=-Math.PI/2; grp.add(fus);
  const spike=new THREE.Mesh(new THREE.ConeGeometry(.55,6,8),cream);
  spike.rotation.z=-Math.PI/2; spike.position.set(32,0,0); grp.add(spike);
  /* racing stripes + spine */
  for(const s of [1,-1]){
    const st=new THREE.Mesh(new THREE.BoxGeometry(40,.4,1.0),cream); st.position.set(-3,3.15,s*1.7); st.rotation.z=-.02; grp.add(st);
    /* side intake scoops */
    const sc=new THREE.Mesh(new THREE.BoxGeometry(8,3,2),amber); sc.position.set(4,.2,s*4.3); sc.rotation.y=-s*.1; grp.add(sc);
    const mouth=new THREE.Mesh(new THREE.BoxGeometry(.5,2,1.3),dark); mouth.position.set(8.1,.2,s*4.2); grp.add(mouth);
    const trimL=new THREE.Mesh(new THREE.BoxGeometry(20,.35,.5),cream); trimL.position.set(-1,.2,s*4.35); grp.add(trimL);
  }
  const spine=slabMesh([[15,2.6],[6,4.4],[-10,4.6],[-22,2.9],[-10,2.4]],2.0,gold,.25); grp.add(spine);
  const sl=new THREE.Mesh(new THREE.BoxGeometry(24,.4,.7),cream); sl.position.set(-5,4.8,0); grp.add(sl);
  /* bubble canopy */
  const canopy=new THREE.Mesh(new THREE.SphereGeometry(3.3,14,11),glass);
  canopy.scale.set(2.2,1.1,1.05); canopy.position.set(9,3.2,0); grp.add(canopy);
  const cf=new THREE.Mesh(new THREE.TorusGeometry(3.3,.3,6,16),amber);
  cf.rotation.y=Math.PI/2; cf.scale.set(1.05,1,2.2); cf.position.copy(canopy.position); grp.add(cf);

  /* broad clipped-delta wings, control surfaces, upturned winglets */
  const delta=[[11,2.6],[-13,22],[-17,24.5],[-20.5,24.5],[-20.5,20],[-17,2.6]];
  for(const s of [1,-1]){
    const wg=new THREE.Group(); wg.rotation.x=-s*.05; grp.add(wg);
    const w=wingMesh(delta,1.1,goldW,s); wg.add(w);
    edgeStrip(wg,[11,2.6],[-13,22],.7,.5,.35,cream,s);
    /* trailing-edge flaps */
    const flap=wingMesh([[-14,4],[-17,20],[-20.5,20],[-17.5,4]],.5,amber,s,.12); flap.position.y=.55; wg.add(flap);
    const flap2=wingMesh([[-3,4],[-11,17],[-13,17],[-6,4]],.5,amber,s,.12); flap2.position.y=.55; wg.add(flap2);
    /* winglet + jet tip */
    const wl=slabMesh([[3,0],[-1,5.5],[-6,5.5],[-4,0]],.7,amber,.2);
    wl.rotation.x=s*.22; wl.position.set(-15,.8,s*24.3); wg.add(wl);
    const wt=new THREE.Mesh(new THREE.BoxGeometry(5,.4,.4),jet); wt.position.set(-17,5.6,s*25.4); wt.rotation.x=s*.22; wg.add(wt);
  }
  /* single tail with air-brake slats */
  const tail=slabMesh([[4,0],[-7,11],[-10.5,11],[-7,0]],.7,gold,.3); tail.position.set(-13,2.6,0); grp.add(tail);
  const ts=new THREE.Mesh(new THREE.BoxGeometry(.4,10,.4),cream); ts.position.set(-18,7.8,0); ts.rotation.z=.8; grp.add(ts);
  for(const s of [1,-1]){
    const vane=wingMesh([[-10,2],[-16,8],[-19,8],[-15,2]],.4,amber,s,.1);
    vane.rotation.x+= -s*.75; vane.position.set(0,-2,s*2); grp.add(vane);
  }
  /* afterburner pods */
  shipEngines(grp,{x:-15,len:13,r:2.7,zs:[-6.9,6.9],y:0,segs:14,
    cowl:amber,bell:shipMat(0xd8902a,{r:.35,m:.85,ds:true}),trim:cream,col:0xffaa3a,disc:0xffd98a,spr:21});
  shipNavs(grp,[[-16,1.2,25.6]]);

  const wp=buildWeaponHardpoints(grp,dark,0xffd166,0xffaa3a,0xffd166);
  for(const k in wp) wp[k].userData.noMerge=true;
  mergeStatic(grp);
  shipVisualRefs={ weaponGroups:wp, engines:grp.userData.engines,
    discMats:grp.userData.discMats, lipMats:grp.userData.lipMats, canopyMat:glass, engBase:21 };
  return grp;
}

/* dispatcher: pick the ship for the active race (default = original fighter) */
function envFace(kind){
  const c=document.createElement("canvas"); c.width=c.height=128;
  const g=c.getContext("2d");
  // base vertical gradient: lighter toward the "up" key, darker toward "down"
  const grad=g.createLinearGradient(0,0,0,128);
  if(kind==="py"){               // +Y (up): warm key light
    grad.addColorStop(0,"#3a4a60"); grad.addColorStop(1,"#202d40");
    g.fillStyle=grad; g.fillRect(0,0,128,128);
    const k=g.createRadialGradient(64,40,4,64,40,80);
    k.addColorStop(0,"rgba(255,236,200,.85)"); k.addColorStop(1,"rgba(255,236,200,0)");
    g.fillStyle=k; g.fillRect(0,0,128,128);
  } else if(kind==="ny"){        // -Y (down): cool faint fill
    grad.addColorStop(0,"#0a121c"); grad.addColorStop(1,"#060a12");
    g.fillStyle=grad; g.fillRect(0,0,128,128);
    const k=g.createRadialGradient(64,96,4,64,96,70);
    k.addColorStop(0,"rgba(60,110,168,.35)"); k.addColorStop(1,"rgba(60,110,168,0)");
    g.fillStyle=k; g.fillRect(0,0,128,128);
  } else {                       // sides: dark void with a top-down sheen
    grad.addColorStop(0,"#26323f"); grad.addColorStop(.5,"#141c28"); grad.addColorStop(1,"#0a0f16");
    g.fillStyle=grad; g.fillRect(0,0,128,128);
    // a few faint bright specks so reflections shimmer
    g.fillStyle="rgba(200,224,255,.5)";
    const rng=mulberry(kind.charCodeAt(0)*97+kind.charCodeAt(1));
    for(let i=0;i<10;i++) g.fillRect(rng()*128,rng()*128,1.4,1.4);
  }
  return c;
}
/* ---------- ship paint jobs (cosmetic only: no stats) ----------
   ship.paint = null              -> stock factory look (old saves, new pilots)
   ship.paint = {p,s,t,g,pat,dec,fin}
     p,s,t,g : primary hull, secondary armour, trim, glow colours (hex numbers, null = stock)
     pat     : pattern id from PAINT_PATTERNS ("none" = solid)
     dec     : emblem id from PAINT_DECALS ("none" = no emblem)
     fin     : finish id from PAINT_FINISHES
   Engine flames, nav lights and weapon hardpoints are never repainted: their colours carry
   game information (drive tier, heading, fitted weapon). */
const PAINT_FINISHES={
  stock:   {name:"Factory",  r:null, m:null},
  gloss:   {name:"Gloss",    r:.22,  m:.45},
  matte:   {name:"Matte",    r:.82,  m:.18},
  metallic:{name:"Metallic", r:.3,   m:.88},
  chrome:  {name:"Chrome",   r:.1,   m:1, env:2.2},
};
const PAINT_PATTERNS={
  none:"Solid", stripes:"Racing stripes", chevron:"Chevrons", splinter:"Splinter camo",
  digital:"Digital camo", hex:"Hex plate", tiger:"Tiger", checker:"Checker", flames:"Flames",
};
const PAINT_DECALS={
  none:"None", star:"Star", skull:"Skull", wings:"Wings", bolt:"Lightning",
  crown:"Crown", eye:"All-seeing eye", maple:"Maple leaf", sun:"Sunburst", founder:"Founder crest",
};
/* preset schemes = a starting point; every layer can then be changed */
const PAINT_SCHEMES=[
  {id:"stock",    name:"Factory",       paint:null},
  {id:"midnight", name:"Midnight",      paint:{p:0x1c2233,s:0x0b0d14,t:0x8a96b8,g:0x5fd8ff,pat:"none",dec:"none",fin:"gloss"}},
  {id:"arctic",   name:"Arctic",        paint:{p:0xeef4fa,s:0x9fb4c8,t:0x4a6a8a,g:0x9fe8ff,pat:"splinter",dec:"star",fin:"matte"}},
  {id:"crimson",  name:"Crimson Ace",   paint:{p:0xb3151f,s:0x1a1012,t:0xf2f2f2,g:0xff6a3a,pat:"stripes",dec:"bolt",fin:"gloss"}},
  {id:"hazard",   name:"Hazard",        paint:{p:0xf5c518,s:0x161616,t:0x2a2a2a,g:0xffd166,pat:"chevron",dec:"skull",fin:"matte"}},
  {id:"jade",     name:"Jade Dragon",   paint:{p:0x157a5c,s:0x0c2b22,t:0xd9b45a,g:0x6bffb8,pat:"hex",dec:"eye",fin:"metallic"}},
  {id:"royal",    name:"Royal",         paint:{p:0x3a1f7a,s:0x1a0f33,t:0xf0c040,g:0xc59bff,pat:"none",dec:"crown",fin:"metallic"}},
  {id:"chrome",   name:"Mirror",        paint:{p:0xd8dde4,s:0x5a6270,t:0x2a2f38,g:0xffffff,pat:"none",dec:"none",fin:"chrome"}},
  {id:"ghost",    name:"Ghost",         paint:{p:0x2b2f33,s:0x121416,t:0x3a4046,g:0x39ffe0,pat:"digital",dec:"wings",fin:"matte"}},
  {id:"inferno",  name:"Inferno",       paint:{p:0x1a1a1a,s:0x0a0a0a,t:0xff7a1a,g:0xff3a1a,pat:"flames",dec:"skull",fin:"gloss"}},
  {id:"maple",    name:"Northern",      paint:{p:0xf4f4f0,s:0xc8102e,t:0xc8102e,g:0xff5a5a,pat:"stripes",dec:"maple",fin:"gloss"}},
  /* Founder's Pack (later, paid, cosmetic only): locked unless the pilot owns "founder" */
  {id:"f_aurora", name:"Founder Aurora", own:"founder", paint:{p:0x0e2a3a,s:0x07131c,t:0x7fffd4,g:0x7fffd4,pat:"none",dec:"founder",fin:"metallic"}},
  {id:"f_gold",   name:"Founder Gold",   own:"founder", paint:{p:0xd4a63a,s:0x1a1408,t:0xfff3c4,g:0xffe08a,pat:"hex",dec:"founder",fin:"chrome"}},
  {id:"f_eclipse",name:"Founder Eclipse",own:"founder", paint:{p:0x101014,s:0x2a0f2e,t:0xff9a3c,g:0xff5ad6,pat:"stripes",dec:"founder",fin:"gloss"}},
  {id:"tiger",    name:"Tiger",         paint:{p:0xe8841a,s:0x1a1208,t:0x2a1a0a,g:0xffb84d,pat:"tiger",dec:"eye",fin:"metallic"}},
];

/* ---- sort a built ship's materials into paint layers (cached on the group) ---- */
function paintSetup(grp){
  if(grp.userData.paintSlots) return grp.userData.paintSlots;
  const R=grp.userData.visualRefs||{}, skip=new Set();
  const wg=R.weaponGroups||{}, inWeapon=new Set();
  for(const k in wg) wg[k].traverse(o=>inWeapon.add(o));     // weapon-only materials keep their look
  for(const m of (R.discMats||[])) skip.add(m);
  for(const m of (R.lipMats||[])) skip.add(m);
  const use=new Map();
  grp.traverse(o=>{
    if(!o.material||o.isSprite||inWeapon.has(o)) return;
    for(const m of [].concat(o.material)){
      if(skip.has(m)||!m.color) continue;
      const hex=m.color.getHex(), em=m.emissive?m.emissive.getHex():0;
      if(hex===0x44ff66||hex===0xff4444) continue;           // red/green nav lights
      use.set(m,(use.get(m)||0)+1);
    }
  });
  const S={p:[],s:[],t:[],g:[],c:[]}; const plain=[];
  for(const [m,n] of use){
    const em=m.emissive?m.emissive.getHex():0;
    if(m.transparent&&m.opacity<1&&em) S.c.push(m);                       // canopy glass
    else if(m.isMeshBasicMaterial||(em&&m.emissiveIntensity>=.3)) S.g.push(m); // running lights / veins
    else if(m.map) S.p.push(m);                                           // panelled hull skin
    else plain.push([m,n]);
  }
  plain.sort((a,b)=>b[1]-a[1]);
  plain.forEach(([m],i)=>(i===0?S.s:S.t).push(m));
  /* remember the stock look so paint can always be taken off again */
  const stock=m=>({m,c:m.color.getHex(),e:m.emissive?m.emissive.getHex():0,r:m.roughness,mt:m.metalness,
    env:m.envMapIntensity,map:m.map});
  grp.userData.paintStock=[].concat(S.p,S.s,S.t,S.g,S.c).map(stock);
  grp.userData.paintSlots=S;
  return S;
}

/* ---- pattern textures: base panel art x paint, cached by key ---- */
const PAINT_TEX_CACHE=new Map();
function hexCss(h){ return "#"+(h>>>0).toString(16).padStart(6,"0").slice(-6); }
function drawPattern(g,W,pat,col){
  g.fillStyle=col; g.strokeStyle=col;
  const rng=mulberry(pat.length*977+13);
  const wrap=(fn)=>{ for(const ox of [-W,0,W]) for(const oy of [-W,0,W]){ g.save(); g.translate(ox,oy); fn(); g.restore(); } };
  if(pat==="stripes"){ g.fillRect(0,W*.30,W,W*.12); g.fillRect(0,W*.50,W,W*.12); }
  else if(pat==="chevron"){ g.lineWidth=W*.07;
    for(let y=-W*.25;y<W*1.25;y+=W*.25){ g.beginPath(); g.moveTo(0,y); g.lineTo(W/2,y+W*.12); g.lineTo(W,y); g.stroke(); } }
  else if(pat==="splinter"){ wrap(()=>{ for(let i=0;i<14;i++){ const x=rng()*W,y=rng()*W; g.beginPath();
      g.moveTo(x,y); for(let k=0;k<3;k++) g.lineTo(x+(rng()-.3)*W*.45,y+(rng()-.5)*W*.3); g.closePath(); g.fill(); } }); }
  else if(pat==="digital"){ const c=W/16; for(let i=0;i<16;i++) for(let j=0;j<16;j++){
      const n=Math.sin(i*1.7+j*.9)+Math.sin(i*.6-j*1.3)+rng()*.9; if(n>.9) g.fillRect(i*c,j*c,c,c); } }
  else if(pat==="hex"){ g.lineWidth=W*.018; const r=W/8, h=r*Math.sqrt(3);
    for(let row=-1;row<=Math.ceil(W/h)+1;row++) for(let col=-1;col<=Math.ceil(W/(r*1.5))+1;col++){
      const cx=col*r*1.5, cy=row*h+(col%2?h/2:0); g.beginPath();
      for(let k=0;k<6;k++){ const a=k*Math.PI/3; g[k?"lineTo":"moveTo"](cx+r*.92*Math.cos(a),cy+r*.92*Math.sin(a)); }
      g.closePath(); g.stroke(); } }
  else if(pat==="tiger"){ for(let i=0;i<9;i++){ const x=i*W/9+rng()*8; g.beginPath(); g.moveTo(x,0);
      for(let y=0;y<=W;y+=W/8) g.lineTo(x+Math.sin(y*.05+i)*W*.04+(y%2?W*.03:0),y);
      for(let y=W;y>=0;y-=W/8) g.lineTo(x+W*.025+Math.sin(y*.05+i)*W*.02,y); g.closePath(); g.fill(); } }
  else if(pat==="checker"){ const c=W/8; for(let i=0;i<8;i++) for(let j=0;j<8;j++) if((i+j)%2) g.fillRect(i*c,j*c,c,c); }
  else if(pat==="flames"){ for(let i=0;i<7;i++){ const y=i*W/7; g.beginPath(); g.moveTo(0,y);
      g.quadraticCurveTo(W*.35,y-W*.05,W*.55,y+W*.02); g.quadraticCurveTo(W*.38,y+W*.05,W*.7,y+W*.07);
      g.quadraticCurveTo(W*.3,y+W*.12,0,y+W*.1); g.closePath(); g.fill(); } }
}
function paintTexture(base,P){
  const img=base.image, key=(img&&img.__pid||(img&&(img.__pid=Math.random())))+"|"+P.pat+"|"+P.p+"|"+P.s;
  if(PAINT_TEX_CACHE.has(key)){ const t=PAINT_TEX_CACHE.get(key).clone(); copyTexXf(t,base); t.needsUpdate=true; return t; }
  const W=256, c=document.createElement("canvas"); c.width=c.height=W; const g=c.getContext("2d");
  g.fillStyle=hexCss(P.p); g.fillRect(0,0,W,W);
  if(P.pat&&P.pat!=="none") drawPattern(g,W,P.pat,hexCss(P.s));
  if(img){ g.globalCompositeOperation="multiply"; g.drawImage(img,0,0,W,W); g.globalCompositeOperation="source-over"; }
  const t=new THREE.CanvasTexture(c); PAINT_TEX_CACHE.set(key,t);
  const out=t.clone(); copyTexXf(out,base); out.needsUpdate=true; return out;
}
function copyTexXf(t,b){ t.wrapS=b.wrapS; t.wrapT=b.wrapT; t.repeat.copy(b.repeat); t.offset.copy(b.offset);
  t.rotation=b.rotation; t.center.copy(b.center); }

/* ---- emblem decals: a flat sticker on each wing, found by probing the hull from above ---- */
function drawDecal(id,col){
  const W=128,c=document.createElement("canvas"); c.width=c.height=W; const g=c.getContext("2d");
  g.translate(W/2,W/2); g.fillStyle=col; g.strokeStyle=col; g.lineWidth=7; g.lineJoin="round";
  const star=(n,R,r)=>{ g.beginPath(); for(let i=0;i<n*2;i++){ const a=i*Math.PI/n-Math.PI/2, q=i%2?r:R;
    g.lineTo(Math.cos(a)*q,Math.sin(a)*q); } g.closePath(); g.fill(); };
  if(id==="star") star(5,54,22);
  else if(id==="founder"){ g.lineWidth=6; g.beginPath(); g.moveTo(0,-56); g.lineTo(48,-30); g.lineTo(42,24); g.lineTo(0,56);
    g.lineTo(-42,24); g.lineTo(-48,-30); g.closePath(); g.stroke(); star(5,30,12); g.fillRect(-30,34,60,6); }
  else if(id==="sun"){ star(12,58,34); }
  else if(id==="skull"){ g.beginPath(); g.arc(0,-8,40,Math.PI*.85,Math.PI*2.15); g.lineTo(22,30); g.lineTo(-22,30); g.closePath(); g.fill();
    g.globalCompositeOperation="destination-out"; g.beginPath(); g.arc(-15,-6,11,0,7); g.arc(15,-6,11,0,7); g.fill();
    g.fillRect(-4,10,8,10); g.globalCompositeOperation="source-over"; g.fillRect(-20,36,40,12); }
  else if(id==="wings"){ for(const s of [1,-1]){ g.beginPath(); g.moveTo(0,10); g.quadraticCurveTo(s*30,-30,s*60,-20);
      g.lineTo(s*50,-6); g.lineTo(s*58,4); g.lineTo(s*42,12); g.lineTo(s*46,22); g.quadraticCurveTo(s*18,20,0,26); g.fill(); }
    g.beginPath(); g.arc(0,8,10,0,7); g.fill(); }
  else if(id==="bolt"){ g.beginPath(); g.moveTo(12,-58); g.lineTo(-26,6); g.lineTo(0,6); g.lineTo(-12,58); g.lineTo(30,-10);
    g.lineTo(4,-10); g.closePath(); g.fill(); }
  else if(id==="crown"){ g.beginPath(); g.moveTo(-48,30); g.lineTo(-52,-26); g.lineTo(-26,4); g.lineTo(0,-40); g.lineTo(26,4);
    g.lineTo(52,-26); g.lineTo(48,30); g.closePath(); g.fill(); g.fillRect(-48,36,96,12); }
  else if(id==="eye"){ g.beginPath(); g.moveTo(-58,0); g.quadraticCurveTo(0,-52,58,0); g.quadraticCurveTo(0,52,-58,0); g.stroke();
    g.beginPath(); g.arc(0,0,18,0,7); g.fill(); }
  else if(id==="maple"){ g.beginPath(); const p=[[0,-58],[10,-36],[24,-42],[20,-14],[44,-28],[40,-14],[56,-6],[30,12],[36,22],
      [8,18],[6,44],[-6,44],[-8,18],[-36,22],[-30,12],[-56,-6],[-40,-14],[-44,-28],[-20,-14],[-24,-42],[-10,-36]];
    p.forEach(([x,y],i)=>g[i?"lineTo":"moveTo"](x,y)); g.closePath(); g.fill(); }
  const t=new THREE.CanvasTexture(c); return t;
}
function decalAnchors(grp){
  if(grp.userData.decalAnchors) return grp.userData.decalAnchors;
  grp.updateMatrixWorld(true);
  const solid=[]; grp.traverse(o=>{ if(o.isMesh&&!o.isSprite&&!o.userData.isDecal){
    let v=true; for(let p=o;p&&p!==grp.parent;p=p.parent) if(!p.visible) v=false;
    const m=[].concat(o.material)[0]; if(v&&m&&!(m.transparent&&m.opacity<.5)) solid.push(o); } });
  const ray=new THREE.Raycaster(), down=new THREE.Vector3(0,-1,0), out=[];
  const hitAt=(x,z)=>{ ray.set(new THREE.Vector3(x,60,z),down); const h=ray.intersectObjects(solid,false)[0];
    if(!h||!h.face) return null; const n=h.face.normal.clone().transformDirection(h.object.matrixWorld); return {y:h.point.y,n}; };
  for(const s of [1,-1]){ let best=null;
    for(let x=-20;x<=10;x+=1) for(let z=5;z<=24;z+=1){
      const c=hitAt(x,s*z); if(!c||c.n.y<.85) continue;
      let ok=true; for(const [dx,dz] of [[2.6,0],[-2.6,0],[0,2.6],[0,-2.6],[1.9,1.9],[-1.9,1.9],[1.9,-1.9],[-1.9,-1.9]]){ const q=hitAt(x+dx,s*(z+dz));
        if(!q||Math.abs(q.y-c.y)>.6||q.n.y<.8){ ok=false; break; } }
      if(ok&&(!best||z>best.z)) best={x,z,y:c.y};
    }
    if(best) out.push({x:best.x,y:best.y,z:s*best.z});
  }
  grp.userData.decalAnchors=out; return out;
}
function setShipDecal(grp,id,col){
  for(const d of (grp.userData.decals||[])){ grp.remove(d); d.geometry.dispose(); }
  grp.userData.decals=[];
  if(!id||id==="none") return;
  const tex=drawDecal(id,hexCss(col));
  const mat=new THREE.MeshStandardMaterial({map:tex,transparent:true,depthWrite:false,roughness:.5,metalness:.2,
    polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
  for(const a of decalAnchors(grp)){
    const m=new THREE.Mesh(new THREE.PlaneGeometry(4.6,4.6),mat);
    m.rotation.x=-Math.PI/2; m.rotation.z=-Math.PI/2;   // emblem top points to the nose, readable from above
    m.position.set(a.x,a.y+.06,a.z); m.userData.isDecal=true; grp.add(m); grp.userData.decals.push(m);
  }
}

/* ---- apply (or remove, with null) a paint job on a built ship group ---- */
function applyShipPaint(grp,paint){
  const S=paintSetup(grp);
  for(const st of grp.userData.paintStock){            // back to stock first
    st.m.color.setHex(st.c); if(st.m.emissive) st.m.emissive.setHex(st.e);
    st.m.roughness=st.r; st.m.metalness=st.mt; st.m.envMapIntensity=st.env;
    if(st.m.map!==st.map){ st.m.map=st.map; st.m.needsUpdate=true; }
  }
  setShipDecal(grp,null);
  if(!paint) return;
  const F=PAINT_FINISHES[paint.fin]||PAINT_FINISHES.stock;
  const fin=m=>{ if(F.r!=null){ m.roughness=F.r; m.metalness=F.m; } if(F.env) m.envMapIntensity=F.env; };
  if(paint.p!=null) for(const m of S.p){
    const st=grp.userData.paintStock.find(x=>x.m===m);
    if(st.map){ m.map=paintTexture(st.map,paint); m.color.setHex(0xffffff); m.needsUpdate=true; }
    else m.color.setHex(paint.p);
    fin(m);
  }
  if(paint.s!=null) for(const m of S.s){ m.color.setHex(paint.s); fin(m); }
  if(paint.t!=null) for(const m of S.t){ m.color.setHex(paint.t); fin(m); }
  if(paint.g!=null){
    for(const m of S.g){ m.color.setHex(paint.g); if(m.emissive) m.emissive.setHex(paint.g); }
    for(const m of S.c){ if(m.emissive) m.emissive.setHex(paint.g); }
  }
  setShipDecal(grp,paint.dec,paint.t!=null?paint.t:0xffffff);
}
