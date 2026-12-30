import * as THREE from 'three';
import { BASE_HQ_LEVELS, type BaseHqLevel } from '../types/logistics.ts';
import type { CompanySector, FarmStyle } from './DeliveryLocationsConfig.ts';
import { getAsphaltTexture, getStuccoWallTexture } from './TerrainTextureFactory.ts';

export interface AnimatedTractor {
  mesh: THREE.Group;
  centerX: number;
  centerZ: number;
  halfSpan: number;
  phase: number;
  speed: number;
}

// Lazy-cached procedural textures so Node.js tests work without a browser DOM
let cachedRoofTex: THREE.CanvasTexture | null = null;
let cachedSupermarketSignTex: THREE.CanvasTexture | null = null;

function getTileRoofTexture(): THREE.CanvasTexture | null {
  if (cachedRoofTex) return cachedRoofTex;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#b84c35';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 24) {
    ctx.fillStyle = '#8f3622';
    ctx.globalAlpha = 0.28;
    ctx.fillRect(0, y, 256, 5);
    ctx.globalAlpha = 1;
    for (let x = 0; x < 256; x += 22) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + 2, y + 4, 8, 18);
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.fillRect(x + 17, y + 4, 4, 18);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedRoofTex = tex;
  return tex;
}

function getSupermarketSignTexture(): THREE.CanvasTexture | null {
  if (cachedSupermarketSignTex) return cachedSupermarketSignTex;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0b7a54';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 106, 512, 22);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 52px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SUPERMERCADO', 256, 56);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedSupermarketSignTex = tex;
  return tex;
}

let cachedRoofMat: THREE.MeshLambertMaterial | null = null;
const RIDGE_MAT = new THREE.MeshLambertMaterial({ color: 0x8f3622 });

function getTileRoofMaterial(): THREE.MeshLambertMaterial {
  if (cachedRoofMat) return cachedRoofMat;
  const roofTex = getTileRoofTexture();
  cachedRoofMat = roofTex
    ? new THREE.MeshLambertMaterial({ map: roofTex })
    : new THREE.MeshLambertMaterial({ color: 0xb84c35 });
  return cachedRoofMat;
}

function createGableRoof(width: number, depth: number, height: number): THREE.Group {
  const g = new THREE.Group();
  const mat = getTileRoofMaterial();

  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.5, 0);
  shape.lineTo(width * 0.5, 0);
  shape.lineTo(0, height);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geom.translate(0, 0, -depth * 0.5);
  g.add(new THREE.Mesh(geom, mat));

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, depth + 0.14), RIDGE_MAT);
  ridge.position.set(0, height, 0);
  g.add(ridge);

  return g;
}

// Shared tree geometries & materials so all yard & farm trees reuse GPU buffers
const TREE_TRUNK_GEOM = new THREE.CylinderGeometry(0.2, 0.3, 1.6, 7);
const TREE_CANOPY_1_GEOM = new THREE.DodecahedronGeometry(1.3, 1);
const TREE_CANOPY_2_GEOM = new THREE.DodecahedronGeometry(0.95, 1);
const TREE_CANOPY_3_GEOM = new THREE.DodecahedronGeometry(0.85, 1);
const TREE_TRUNK_MAT = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
const TREE_LEAF_MAT_1 = new THREE.MeshLambertMaterial({ color: 0x4b7736 });
const TREE_LEAF_MAT_2 = new THREE.MeshLambertMaterial({ color: 0x5c8c42 });

export function createDetailedTree(scale = 1): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(TREE_TRUNK_GEOM, TREE_TRUNK_MAT);
  trunk.position.y = 0.8;
  g.add(trunk);

  const c1 = new THREE.Mesh(TREE_CANOPY_1_GEOM, TREE_LEAF_MAT_1);
  c1.position.set(0, 2.3, 0);
  g.add(c1);

  const c2 = new THREE.Mesh(TREE_CANOPY_2_GEOM, TREE_LEAF_MAT_2);
  c2.position.set(0.58, 2.75, 0.35);
  g.add(c2);

  const c3 = new THREE.Mesh(TREE_CANOPY_3_GEOM, TREE_LEAF_MAT_1);
  c3.position.set(-0.55, 2.55, -0.35);
  g.add(c3);

  if (scale !== 1) g.scale.setScalar(scale);
  return g;
}

function createParkedSedan(colorHex: number): THREE.Group {
  const c = new THREE.Group();
  const paint = new THREE.MeshLambertMaterial({ color: colorHex });
  const glass = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x18181b });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.6, 3.7), paint);
  lower.position.y = 0.5;
  c.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.54, 1.9), paint);
  cabin.position.set(0, 1.02, -0.15);
  c.add(cabin);

  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.4, 1.65), glass);
  wind.position.set(0, 1.02, -0.12);
  c.add(wind);

  const wheelGeom = new THREE.CylinderGeometry(0.26, 0.26, 0.2, 8);
  wheelGeom.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [[-0.84, 1.15], [0.84, 1.15], [-0.84, -1.15], [0.84, -1.15]]) {
    const w = new THREE.Mesh(wheelGeom, wheelMat);
    w.position.set(wx, 0.26, wz);
    c.add(w);
  }
  return c;
}

function createStreetLamp(): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 4.8, 7), poleMat);
  pole.position.y = 2.4;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 1.15), poleMat);
  arm.position.set(0, 4.75, 0.5);
  g.add(arm);

  const lamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.12, 0.58),
    new THREE.MeshBasicMaterial({ color: 0xfef9c3 }),
  );
  lamp.position.set(0, 4.65, 0.95);
  g.add(lamp);
  return g;
}

/**
 * High-detail Supermarket fitting cleanly inside the validated 24m x 18m footprint.
 */
export function buildDetailedSupermarketModel(accentHex = 0x0f9f6e): THREE.Group {
  const g = new THREE.Group();

  // Lot asphalt & sidewalk promenade
  const lot = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.24, 18),
    new THREE.MeshLambertMaterial({ color: 0x434b57 }),
  );
  lot.position.y = 0.12;
  g.add(lot);

  const sidewalk = new THREE.Mesh(
    new THREE.BoxGeometry(21.4, 0.34, 2.5),
    new THREE.MeshLambertMaterial({ color: 0xdbe2ea }),
  );
  sidewalk.position.set(0, 0.17, 1.4);
  g.add(sidewalk);

  // 6 marked customer parking spaces + 3 parked cars + crosswalk
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (let i = 0; i <= 6; i++) {
    const lx = -9.6 + i * 3.1;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 4.4), stripeMat);
    line.position.set(lx, 0.26, 6.2);
    g.add(line);
  }
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.04, 1.7), stripeMat);
    bar.position.set(-1.6 + i * 1.05, 0.26, 3.5);
    g.add(bar);
  }

  const car1 = createParkedSedan(0x3b82f6);
  car1.position.set(-8.05, 0.24, 6.2);
  car1.rotation.y = Math.PI;
  g.add(car1);

  const car2 = createParkedSedan(0xef4444);
  car2.position.set(-1.85, 0.24, 6.2);
  car2.rotation.y = Math.PI;
  g.add(car2);

  const car3 = createParkedSedan(0xf8fafc);
  car3.position.set(4.35, 0.24, 6.2);
  car3.rotation.y = Math.PI;
  g.add(car3);

  const lampL = createStreetLamp();
  lampL.position.set(-10.8, 0.24, 3.8);
  lampL.rotation.y = Math.PI * 0.5;
  g.add(lampL);
  const lampR = createStreetLamp();
  lampR.position.set(10.8, 0.24, 3.8);
  lampR.rotation.y = -Math.PI * 0.5;
  g.add(lampR);

  // Main modern supermarket building (19m x 9.6m x 5.2m)
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xf4f6f9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(19.0, 5.2, 9.6), wallMat);
  body.position.set(0, 2.84, -4.1);
  g.add(body);

  const roofMembrane = new THREE.Mesh(
    new THREE.BoxGeometry(18.0, 0.22, 8.6),
    new THREE.MeshLambertMaterial({ color: 0x64748b }),
  );
  roofMembrane.position.set(0, 5.46, -4.1);
  g.add(roofMembrane);

  const brandMat = new THREE.MeshLambertMaterial({ color: accentHex });
  const fascia = new THREE.Mesh(new THREE.BoxGeometry(19.3, 1.2, 9.9), brandMat);
  fascia.position.set(0, 4.9, -4.1);
  g.add(fascia);

  const goldTrim = new THREE.Mesh(
    new THREE.BoxGeometry(19.4, 0.24, 9.98),
    new THREE.MeshLambertMaterial({ color: 0xfacc15 }),
  );
  goldTrim.position.set(0, 4.18, -4.1);
  g.add(goldTrim);

  // Crisp "SUPERMERCADO" roof signboard
  const signTex = getSupermarketSignTexture();
  const signMat = signTex
    ? new THREE.MeshLambertMaterial({ map: signTex })
    : new THREE.MeshLambertMaterial({ color: 0x0b7a54 });
  const signMesh = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.45, 0.42), signMat);
  signMesh.position.set(0, 6.22, 0.72);
  g.add(signMesh);

  // Storefront glass with mullions + portico columns
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });

  for (const side of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.4, 0.18), glassMat);
    win.position.set(side * 5.8, 1.75, 0.72);
    g.add(win);
    for (const m of [-1.7, 0, 1.7]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.45, 0.24), frameMat);
      mullion.position.set(side * 5.8 + m, 1.75, 0.74);
      g.add(mullion);
    }
  }

  const porticoRoof = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.32, 2.3), brandMat);
  porticoRoof.position.set(0, 3.45, 1.85);
  g.add(porticoRoof);
  for (const px of [-2.55, 2.55]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 3.15, 8), frameMat);
    pillar.position.set(px, 1.85, 2.75);
    g.add(pillar);
  }
  const autoDoor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.55, 0.24), glassMat);
  autoDoor.position.set(0, 1.7, 0.74);
  g.add(autoDoor);

  // Side unloading dock + pallets
  const dockDoor = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 3.4), frameMat);
  dockDoor.position.set(9.55, 1.8, -5.2);
  g.add(dockDoor);
  const ramp = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.45, 3.8),
    new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
  );
  ramp.position.set(10.35, 0.45, -5.2);
  g.add(ramp);
  const pallet = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.85, 0.95),
    new THREE.MeshLambertMaterial({ color: 0xc28b4c }),
  );
  pallet.position.set(10.35, 1.1, -3.8);
  g.add(pallet);

  // Rooftop HVAC units with fan housings
  const hvacMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  for (const [hx, hz] of [[-5.2, -4.4], [4.9, -4.8]]) {
    const unit = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.9, 2.1), hvacMat);
    unit.position.set(hx, 5.98, hz);
    g.add(unit);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.14, 10), frameMat);
    fan.position.set(hx, 6.46, hz);
    g.add(fan);
  }

  // Front corner trees
  const tL = createDetailedTree(0.8);
  tL.position.set(-10.8, 0.24, 7.6);
  g.add(tL);
  const tR = createDetailedTree(0.75);
  tR.position.set(10.8, 0.24, 7.6);
  g.add(tR);

  return g;
}

export type HouseColorVariant = 0 | 1 | 2 | 3 | 4;

// Shared house geometries & materials across all residential buildings -> drastically reduces VRAM & startup cost
const HOUSE_WALL_COLORS = [0xf7f4ec, 0xf1d592, 0xe8b49a, 0xbcdff5, 0xc2e6c4];
let cachedHouseWallMats: THREE.MeshLambertMaterial[] | null = null;
function getHouseWallMaterials(): THREE.MeshLambertMaterial[] {
  if (cachedHouseWallMats) return cachedHouseWallMats;
  const stuccoTex = getStuccoWallTexture();
  cachedHouseWallMats = HOUSE_WALL_COLORS.map((c) =>
    stuccoTex
      ? new THREE.MeshLambertMaterial({ color: c, map: stuccoTex })
      : new THREE.MeshLambertMaterial({ color: c }),
  );
  return cachedHouseWallMats;
}
const HOUSE_SHUTTER_MATS = [0x2b6cb0, 0x2f855a, 0x8b2c2c, 0x1e40af, 0x166534].map(
  (c) => new THREE.MeshLambertMaterial({ color: c }),
);
const HOUSE_WOOD_MAT = new THREE.MeshLambertMaterial({ color: 0x6b3f23 });
const HOUSE_GLASS_MAT = new THREE.MeshLambertMaterial({ color: 0x1e293b });
const HOUSE_LAWN_MAT = new THREE.MeshLambertMaterial({ color: 0x89a861 });
const HOUSE_PATH_MAT = new THREE.MeshLambertMaterial({ color: 0xd6cfc2 });
const HOUSE_CHIMNEY_MAT = new THREE.MeshLambertMaterial({ color: 0xa64935 });

const HOUSE_GEOMS = {
  lawn: new THREE.BoxGeometry(7.6, 0.18, 7.0),
  path: new THREE.BoxGeometry(1.3, 0.06, 2.5),
  backW: new THREE.BoxGeometry(7.6, 0.85, 0.24),
  sideW: new THREE.BoxGeometry(0.24, 0.85, 6.8),
  frontL: new THREE.BoxGeometry(2.5, 0.78, 0.24),
  frontR: new THREE.BoxGeometry(3.1, 0.78, 0.24),
  mainBodyStd: new THREE.BoxGeometry(5.0, 3.4, 3.8),
  mainBodyTall: new THREE.BoxGeometry(5.0, 3.8, 3.8),
  sideWingStd: new THREE.BoxGeometry(2.2, 2.85, 3.1),
  sideWingTall: new THREE.BoxGeometry(2.2, 3.25, 3.1),
  chimney: new THREE.BoxGeometry(0.58, 1.25, 0.58),
  porchRoof: new THREE.BoxGeometry(2.6, 0.16, 1.25),
  post: new THREE.BoxGeometry(0.14, 2.25, 0.14),
  door: new THREE.BoxGeometry(0.95, 1.85, 0.16),
  pane: new THREE.BoxGeometry(0.75, 0.85, 0.14),
  shutter: new THREE.BoxGeometry(0.24, 0.9, 0.1),
};

let cachedHouseMainRoof: THREE.Group | null = null;
let cachedHouseSideRoof: THREE.Group | null = null;

/**
 * High-detail Extremadura Spanish House fitting cleanly inside the validated ~7.8m x 7.2m house footprint.
 * Supports 5 facade palettes: cream (0), ochre (1), terracotta (2), light blue (3), light green (4).
 */
export function buildDetailedSpanishHouseModel(variant: HouseColorVariant = 0): THREE.Group {
  const g = new THREE.Group();

  const idx = variant % 5;
  const wallMat = getHouseWallMaterials()[idx];
  const shutterMat = HOUSE_SHUTTER_MATS[idx];

  const lawn = new THREE.Mesh(HOUSE_GEOMS.lawn, HOUSE_LAWN_MAT);
  lawn.position.y = 0.09;
  g.add(lawn);

  const path = new THREE.Mesh(HOUSE_GEOMS.path, HOUSE_PATH_MAT);
  path.position.set(-0.5, 0.2, 2.1);
  g.add(path);

  const backW = new THREE.Mesh(HOUSE_GEOMS.backW, wallMat);
  backW.position.set(0, 0.52, -3.4);
  g.add(backW);
  for (const sx of [-3.68, 3.68]) {
    const sideW = new THREE.Mesh(HOUSE_GEOMS.sideW, wallMat);
    sideW.position.set(sx, 0.52, 0);
    g.add(sideW);
  }
  const frontL = new THREE.Mesh(HOUSE_GEOMS.frontL, wallMat);
  frontL.position.set(-2.5, 0.48, 3.4);
  g.add(frontL);
  const frontR = new THREE.Mesh(HOUSE_GEOMS.frontR, wallMat);
  frontR.position.set(2.2, 0.48, 3.4);
  g.add(frontR);

  const isTall = variant === 1;
  const mainH = isTall ? 3.8 : 3.4;
  const mainBody = new THREE.Mesh(isTall ? HOUSE_GEOMS.mainBodyTall : HOUSE_GEOMS.mainBodyStd, wallMat);
  mainBody.position.set(-0.8, mainH * 0.5 + 0.18, -0.8);
  g.add(mainBody);

  const sideWing = new THREE.Mesh(isTall ? HOUSE_GEOMS.sideWingTall : HOUSE_GEOMS.sideWingStd, wallMat);
  sideWing.position.set(2.2, (mainH - 0.55) * 0.5 + 0.18, -0.5);
  g.add(sideWing);

  if (!cachedHouseMainRoof) cachedHouseMainRoof = createGableRoof(5.6, 4.4, 1.5);
  if (!cachedHouseSideRoof) cachedHouseSideRoof = createGableRoof(3.5, 2.6, 0.95);

  const mainRoof = cachedHouseMainRoof.clone();
  mainRoof.position.set(-0.8, mainH + 0.18, -0.8);
  g.add(mainRoof);

  const sideRoof = cachedHouseSideRoof.clone();
  sideRoof.rotation.y = Math.PI / 2;
  sideRoof.position.set(2.2, mainH - 0.37, -0.5);
  g.add(sideRoof);

  const chimney = new THREE.Mesh(HOUSE_GEOMS.chimney, HOUSE_CHIMNEY_MAT);
  chimney.position.set(-2.2, mainH + 1.25, -1.4);
  g.add(chimney);

  const porchRoof = new THREE.Mesh(HOUSE_GEOMS.porchRoof, getTileRoofMaterial());
  porchRoof.position.set(-0.8, 2.45, 1.65);
  porchRoof.rotation.x = 0.14;
  g.add(porchRoof);
  for (const px of [-1.95, 0.35]) {
    const post = new THREE.Mesh(HOUSE_GEOMS.post, HOUSE_WOOD_MAT);
    post.position.set(px, 1.3, 2.15);
    g.add(post);
  }

  const frontDoor = new THREE.Mesh(HOUSE_GEOMS.door, HOUSE_WOOD_MAT);
  frontDoor.position.set(-0.8, 1.12, 1.12);
  g.add(frontDoor);

  for (const [wx, wy, wz] of [[-2.4, 1.95, 1.12], [0.85, 1.95, 1.12], [2.2, 1.75, 1.07]]) {
    const pane = new THREE.Mesh(HOUSE_GEOMS.pane, HOUSE_GLASS_MAT);
    pane.position.set(wx, wy, wz);
    g.add(pane);
    for (const side of [-1, 1]) {
      const sh = new THREE.Mesh(HOUSE_GEOMS.shutter, shutterMat);
      sh.position.set(wx + side * 0.52, wy, wz + 0.02);
      g.add(sh);
    }
  }

  const tree = createDetailedTree(0.48);
  tree.position.set(-2.65, 0.18, 2.35);
  g.add(tree);

  return g;
}

/**
 * High-detail Farm Tractor with cab, roof, exhaust pipe, wheels, and rear plow.
 */
function createDetailedTractor(bodyHex: number): THREE.Group {
  const tractor = new THREE.Group();
  const tractorPaint = new THREE.MeshLambertMaterial({ color: bodyHex });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x18181b });

  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.95, 2.5), tractorPaint);
  hood.position.set(0, 0.9, 0.2);
  tractor.add(hood);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.0, 1.2), darkMetal);
  cab.position.set(0, 1.78, -0.5);
  tractor.add(cab);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.15, 1.35), tractorPaint);
  cabRoof.position.set(0, 2.32, -0.5);
  tractor.add(cabRoof);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.15, 6), darkMetal);
  exhaust.position.set(0.54, 1.78, 1.0);
  tractor.add(exhaust);

  const rearWheelGeom = new THREE.CylinderGeometry(0.58, 0.58, 0.38, 10);
  rearWheelGeom.rotateZ(Math.PI / 2);
  const frontWheelGeom = new THREE.CylinderGeometry(0.35, 0.35, 0.28, 8);
  frontWheelGeom.rotateZ(Math.PI / 2);
  for (const side of [-1, 1]) {
    const rw = new THREE.Mesh(rearWheelGeom, tireMat);
    rw.position.set(side * 0.82, 0.58, -0.6);
    tractor.add(rw);
    const fw = new THREE.Mesh(frontWheelGeom, tireMat);
    fw.position.set(side * 0.76, 0.35, 1.05);
    tractor.add(fw);
  }

  const plow = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 0.65), darkMetal);
  plow.position.set(0, 0.42, -1.8);
  tractor.add(plow);

  return tractor;
}

/**
 * High-detail Rural Farm fitting cleanly inside the validated 28m x 22m estate footprint.
 * Preserves all 5 unique farm styles while adding tiled gable roofs, hay bales, pond + pier,
 * detailed trees, dirt access road, and an animated detailed tractor!
 */
export function buildDetailedFarmModel(
  style: FarmStyle,
  drivewayLength: number,
  tractorsOut: AnimatedTractor[],
): THREE.Group {
  const g = new THREE.Group();

  // 1. Dirt farmstead ground (28m x 22m) + dirt access road with wheel ruts
  const dirtMat = new THREE.MeshLambertMaterial({ color: 0xb89c72 });
  const dirtPad = new THREE.Mesh(new THREE.BoxGeometry(28, 0.22, 22), dirtMat);
  dirtPad.position.y = 0.11;
  g.add(dirtPad);

  const trackLen = Math.max(4, drivewayLength - 11.0 - 3.6);
  const dirtTrack = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.18, trackLen), dirtMat);
  dirtTrack.position.set(-4.5, 0.09, 11.0 + trackLen * 0.5);
  g.add(dirtTrack);

  const rutMat = new THREE.MeshLambertMaterial({ color: 0x9c8058 });
  const rutL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.04, Math.max(1, trackLen - 0.6)), rutMat);
  rutL.position.set(-5.8, 0.19, 11.0 + trackLen * 0.5);
  g.add(rutL);
  const rutR = rutL.clone();
  rutR.position.x = -3.2;
  g.add(rutR);

  // 2. Cultivated agricultural field + detailed animated tractor
  const fieldPlot = new THREE.Mesh(
    new THREE.BoxGeometry(10.6, 0.14, 18.2),
    new THREE.MeshLambertMaterial({ color: 0x6f8740 }),
  );
  fieldPlot.position.set(8.0, 0.23, 0);
  g.add(fieldPlot);

  const rowMat = new THREE.MeshLambertMaterial({ color: 0x55692e });
  for (let rx = 4.2; rx <= 11.8; rx += 1.9) {
    const furrow = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 17.0), rowMat);
    furrow.position.set(rx, 0.32, 0);
    g.add(furrow);
  }

  const tractorColors: Record<FarmStyle, number> = {
    olivos: 0xdc2626,
    silos: 0x16a34a,
    ovinos: 0x2563eb,
    madeira: 0xea580c,
    cortijo: 0xca8a04,
  };
  const tractorMesh = createDetailedTractor(tractorColors[style]);
  tractorMesh.position.set(7.8, 0.3, 0);
  g.add(tractorMesh);
  tractorsOut.push({
    mesh: tractorMesh,
    centerX: 7.8,
    centerZ: 0,
    halfSpan: 6.6,
    phase: Math.random() * Math.PI * 2,
    speed: 0.42 + Math.random() * 0.18,
  });

  // 3. Farm pond with grassy rim, wooden pier & detailed trees
  const pondBank = new THREE.Mesh(
    new THREE.CylinderGeometry(3.5, 3.8, 0.16, 16),
    new THREE.MeshLambertMaterial({ color: 0x7e9d59 }),
  );
  pondBank.position.set(-10.0, 0.2, 6.2);
  g.add(pondBank);

  const pondWater = new THREE.Mesh(
    new THREE.CylinderGeometry(2.8, 2.8, 0.12, 16),
    new THREE.MeshLambertMaterial({ color: 0x3b96c4 }),
  );
  pondWater.position.set(-10.0, 0.26, 6.2);
  g.add(pondWater);

  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.16, 2.3),
    new THREE.MeshLambertMaterial({ color: 0x7c4a2d }),
  );
  pier.position.set(-10.0, 0.38, 3.6);
  g.add(pier);

  for (const [tx, tz, sc] of [[-12.8, 3.6, 0.8], [-12.4, 8.8, 0.72], [-7.0, 8.8, 0.75]]) {
    const tree = createDetailedTree(sc);
    tree.position.set(tx, 0.22, tz);
    g.add(tree);
  }

  // Golden hay bales
  const hayMat = new THREE.MeshLambertMaterial({ color: 0xd4a438 });
  const hayGeom = new THREE.CylinderGeometry(0.75, 0.75, 1.35, 10);
  hayGeom.rotateZ(Math.PI / 2);
  for (const [hx, hy, hz] of [[-12.2, 0.95, 0.2], [-10.5, 0.95, 0.2], [-11.35, 2.05, 0.2]]) {
    const bale = new THREE.Mesh(hayGeom, hayMat);
    bale.position.set(hx, hy, hz);
    g.add(bale);
  }

  // 4. Unique high-detail farm buildings per style
  const fenceMat = new THREE.MeshLambertMaterial({ color: 0x7c4a2d });
  const siloMat = new THREE.MeshLambertMaterial({ color: 0xd4dde7 });

  if (style === 'olivos') {
    const barn = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 4.4, 6.6),
      new THREE.MeshLambertMaterial({ color: 0xa83c2c }),
    );
    barn.position.set(-7.4, 2.42, -5.2);
    g.add(barn);

    const barnRoof = createGableRoof(10.0, 7.4, 2.3);
    barnRoof.position.set(-7.4, 4.62, -5.2);
    g.add(barnRoof);

    const barnDoor = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 2.8, 0.22),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
    );
    barnDoor.position.set(-7.4, 1.65, -1.85);
    g.add(barnDoor);

    const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 7.2, 14), siloMat);
    silo.position.set(-0.4, 3.8, -6.2);
    g.add(silo);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.5, 14), siloMat);
    cap.position.set(-0.4, 8.15, -6.2);
    g.add(cap);
  } else if (style === 'silos') {
    const hall = new THREE.Mesh(
      new THREE.BoxGeometry(9.8, 4.2, 6.2),
      new THREE.MeshLambertMaterial({ color: 0x4d7c4f }),
    );
    hall.position.set(-7.5, 2.32, -5.4);
    g.add(hall);

    const roof = createGableRoof(10.6, 6.8, 1.9);
    roof.position.set(-7.5, 4.42, -5.4);
    g.add(roof);

    for (const [sz, sh] of [[-6.5, 7.8], [-1.8, 6.4]]) {
      const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, sh, 14), siloMat);
      silo.position.set(-0.4, sh * 0.5 + 0.22, sz);
      g.add(silo);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.4, 14), siloMat);
      cap.position.set(-0.4, sh + 0.9, sz);
      g.add(cap);
    }
  } else if (style === 'ovinos') {
    const stable = new THREE.Mesh(
      new THREE.BoxGeometry(10.4, 3.5, 5.4),
      new THREE.MeshLambertMaterial({ color: 0xf1ece1 }),
    );
    stable.position.set(-6.8, 1.96, -6.4);
    g.add(stable);

    const stableRoof = createGableRoof(11.2, 6.0, 1.7);
    stableRoof.position.set(-6.8, 3.72, -6.4);
    g.add(stableRoof);

    const corralF = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.9, 0.24), fenceMat);
    corralF.position.set(-4.2, 0.65, 2.0);
    g.add(corralF);
    const corralL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.9, 5.4), fenceMat);
    corralL.position.set(-8.8, 0.65, -0.6);
    g.add(corralL);
    const corralR = corralL.clone();
    corralR.position.x = 0.5;
    g.add(corralR);

    const sheepMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    for (const [sx, sz] of [[-6.8, -0.5], [-4.4, 0.6], [-2.0, -0.8], [-5.2, -1.6]]) {
      const sheep = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.65, 1.3), sheepMat);
      sheep.position.set(sx, 0.55, sz);
      g.add(sheep);
    }

    const towerStand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 0.7, 4.4, 8),
      new THREE.MeshLambertMaterial({ color: 0x64748b }),
    );
    towerStand.position.set(0.6, 2.3, -6.2);
    g.add(towerStand);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.55, 2.2, 12),
      new THREE.MeshLambertMaterial({ color: 0x38bdf8 }),
    );
    tank.position.set(0.6, 5.3, -6.2);
    g.add(tank);
  } else if (style === 'madeira') {
    const shed = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 4.0, 5.8),
      new THREE.MeshLambertMaterial({ color: 0x8d5b34 }),
    );
    shed.position.set(-7.6, 2.22, -5.4);
    g.add(shed);

    const roof = createGableRoof(10.4, 6.4, 1.8);
    roof.position.set(-7.6, 4.22, -5.4);
    g.add(roof);

    const logMat = new THREE.MeshLambertMaterial({ color: 0x6e4726 });
    for (let i = 0; i < 3; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 5.2, 8), logMat);
      log.rotation.z = Math.PI / 2;
      log.position.set(-0.4, 0.85, -6.2 + i * 1.5);
      g.add(log);
    }
    const logTop = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 5.2, 8), logMat);
    logTop.rotation.z = Math.PI / 2;
    logTop.position.set(-0.4, 1.85, -5.45);
    g.add(logTop);
  } else {
    const whiteWall = new THREE.MeshLambertMaterial({ color: 0xf7f2e7 });
    const wing1 = new THREE.Mesh(new THREE.BoxGeometry(10.2, 3.6, 4.6), whiteWall);
    wing1.position.set(-6.4, 2.02, -6.6);
    g.add(wing1);
    const roof1 = createGableRoof(11.0, 5.2, 1.6);
    roof1.position.set(-6.4, 3.82, -6.6);
    g.add(roof1);

    const wing2 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.3, 6.4), whiteWall);
    wing2.position.set(-0.2, 1.88, -4.2);
    g.add(wing2);
    const roof2 = createGableRoof(7.0, 4.9, 1.2);
    roof2.rotation.y = Math.PI / 2;
    roof2.position.set(-0.2, 3.53, -4.2);
    g.add(roof2);

    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.1, 6.2, 3.1), whiteWall);
    tower.position.set(-10.2, 3.32, -6.6);
    g.add(tower);
    const towerRoof = createGableRoof(3.6, 3.6, 1.4);
    towerRoof.position.set(-10.2, 6.42, -6.6);
    g.add(towerRoof);
  }

  return g;
}

/**
 * High-detail Specialized Company models (3 distinct architectural variations + 3 facade palettes)
 * fitting cleanly inside the validated 15m x 11.5m company footprint (radius 9.8m).
 */
export function buildDetailedCompanyModel(
  sector: CompanySector | undefined,
  accentHex = 0xf59e0b,
  colorVariant: 0 | 1 | 2 = 0,
): THREE.Group {
  const g = new THREE.Group();
  const accentMat = new THREE.MeshLambertMaterial({ color: accentHex });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  const isIndustrial =
    sector === 'solventes' ||
    sector === 'gas_glp' ||
    sector === 'lubrificantes' ||
    sector === 'quimicos_agua' ||
    sector === 'container_logistica' ||
    sector === 'container_industrial';

  const isCommercial =
    sector === 'encomendas' ||
    sector === 'eletrodomesticos' ||
    sector === 'escritorio' ||
    sector === 'vestuario' ||
    sector === 'farmaceuticos';

  // Common paved compound (15m x 11.5m) with 3 marked bays in front (+Z)
  const lotColor = isIndustrial ? 0x4b5563 : isCommercial ? 0x434b57 : 0x525b68;
  const lot = new THREE.Mesh(
    new THREE.BoxGeometry(15.0, 0.24, 11.5),
    new THREE.MeshLambertMaterial({ color: lotColor }),
  );
  lot.position.y = 0.12;
  g.add(lot);

  const curbMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const curbBack = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.34, 0.28), curbMat);
  curbBack.position.set(0, 0.2, -5.65);
  g.add(curbBack);

  for (let i = 0; i <= 3; i++) {
    const lx = -6.0 + i * 3.0;
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.04, 3.6), stripeMat);
    line.position.set(lx, 0.26, 3.5);
    g.add(line);
  }

  if (isCommercial) {
    // === VARIATION 1: Modern Retail / Clinic / Commercial Showroom ===
    const wallPalette = [0xf6f3ec, 0xe8eef5, 0xf3e7d8];
    const wallMat = new THREE.MeshLambertMaterial({ color: wallPalette[colorVariant] });

    // Front concrete sidewalk apron
    const sidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(14.4, 0.3, 1.8),
      new THREE.MeshLambertMaterial({ color: 0xdbe2ea }),
    );
    sidewalk.position.set(0, 0.15, 0.85);
    g.add(sidewalk);

    // Main 2-story commercial building
    const mainH = colorVariant === 1 ? 5.2 : 4.7;
    const body = new THREE.Mesh(new THREE.BoxGeometry(12.8, mainH, 5.8), wallMat);
    body.position.set(0, mainH * 0.5 + 0.24, -2.55);
    g.add(body);

    // Upper brand fascia + crisp white cornice trim
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(13.1, 0.88, 6.05), accentMat);
    fascia.position.set(0, mainH - 0.15, -2.55);
    g.add(fascia);

    const roofPad = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.2, 5.2),
      new THREE.MeshLambertMaterial({ color: 0x64748b }),
    );
    roofPad.position.set(0, mainH + 0.3, -2.55);
    g.add(roofPad);

    // Decorative vertical facade fins
    for (const fx of [-5.8, -2.2, 2.2, 5.8]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.28, mainH - 0.4, 0.36), accentMat);
      fin.position.set(fx, mainH * 0.5 + 0.1, 0.42);
      g.add(fin);
    }

    // Large glass storefront windows with mullions (ground + upper floor)
    for (const sx of [-4.0, 4.0]) {
      const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.05, 0.16), glassMat);
      lowerWin.position.set(sx, 1.55, 0.38);
      g.add(lowerWin);
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 0.22), darkMetal);
      mullion.position.set(sx, 1.55, 0.4);
      g.add(mullion);

      const upperWin = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.15, 0.16), glassMat);
      upperWin.position.set(sx, 3.55, 0.38);
      g.add(upperWin);
    }

    // Central entrance awning + pillars + double glass doors
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.26, 1.55), accentMat);
    canopy.position.set(0, 2.95, 1.05);
    g.add(canopy);
    for (const px of [-1.75, 1.75]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.65, 8), darkMetal);
      pillar.position.set(px, 1.6, 1.65);
      g.add(pillar);
    }
    const doors = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.25, 0.18), glassMat);
    doors.position.set(0, 1.45, 0.4);
    g.add(doors);

    // Rooftop signboard plaque + HVAC fan box
    const signFrame = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.95, 0.32), accentMat);
    signFrame.position.set(0, mainH + 0.82, 0.25);
    g.add(signFrame);
    const signFace = new THREE.Mesh(
      new THREE.BoxGeometry(4.7, 0.62, 0.36),
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
    );
    signFace.position.set(0, mainH + 0.82, 0.25);
    g.add(signFace);

    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.68, 1.4),
      new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }),
    );
    hvac.position.set(-3.6, mainH + 0.65, -2.8);
    g.add(hvac);

    // 1 parked customer car + street lamp + ornamental tree
    const carColors = [0x3b82f6, 0xef4444, 0xf8fafc];
    const car = createParkedSedan(carColors[colorVariant]);
    car.position.set(-4.5, 0.24, 3.5);
    car.rotation.y = Math.PI;
    g.add(car);

    const lamp = createStreetLamp();
    lamp.position.set(6.4, 0.24, 2.2);
    lamp.rotation.y = -Math.PI * 0.5;
    g.add(lamp);

    const shrub = createDetailedTree(0.45);
    shrub.position.set(6.3, 0.24, 4.4);
    g.add(shrub);

    return g;
  }

  if (isIndustrial) {
    // === VARIATION 2: Industrial / Chemical / Water Plant / Container Terminal ===
    const wallPalette = [0xdce3ec, 0xe7e1d5, 0xd4dde5];
    const wallMat = new THREE.MeshLambertMaterial({ color: wallPalette[colorVariant] });

    // Yellow safety stripe along front bay edge
    const safetyStrip = new THREE.Mesh(
      new THREE.BoxGeometry(14.6, 0.04, 0.26),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    safetyStrip.position.set(0, 0.26, 1.45);
    g.add(safetyStrip);

    // Industrial control & operations building on the left (-X)
    const hall = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.3, 5.4), wallMat);
    hall.position.set(-3.2, 2.38, -2.55);
    g.add(hall);

    const parapet = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.55, 5.7), darkMetal);
    parapet.position.set(-3.2, 4.55, -2.55);
    g.add(parapet);

    const band = new THREE.Mesh(new THREE.BoxGeometry(7.78, 0.65, 5.56), accentMat);
    band.position.set(-3.2, 3.72, -2.55);
    g.add(band);

    // Control room windows + heavy steel roll-up door
    const ctrlWin = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 0.18), glassMat);
    ctrlWin.position.set(-4.6, 2.45, 0.2);
    g.add(ctrlWin);

    const gate = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 0.2), darkMetal);
    gate.position.set(-1.1, 1.52, 0.2);
    g.add(gate);

    if (sector === 'container_logistica' || sector === 'container_industrial') {
      // Stacked maritime containers + yellow mini gantry crane frame
      const c1 = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 2.1, 4.8),
        new THREE.MeshLambertMaterial({ color: 0x0284c7 }),
      );
      c1.position.set(3.2, 1.29, -2.2);
      g.add(c1);

      const c2 = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 2.1, 4.8),
        new THREE.MeshLambertMaterial({ color: 0xea580c }),
      );
      c2.position.set(5.7, 1.29, -2.2);
      g.add(c2);

      const c3 = new THREE.Mesh(
        new THREE.BoxGeometry(2.35, 2.1, 4.8),
        new THREE.MeshLambertMaterial({ color: 0x0d9488 }),
      );
      c3.position.set(4.45, 3.42, -2.2);
      g.add(c3);

      // Yellow gantry frame spanning the container yard
      const craneMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
      for (const [cx, cz] of [[1.65, -4.6], [1.65, 0.3], [7.0, -4.6], [7.0, 0.3]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.4, 0.28), craneMat);
        leg.position.set(cx, 2.94, cz);
        g.add(leg);
      }
      for (const cz of [-4.6, 0.3]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.35, 0.32), craneMat);
        beam.position.set(4.32, 5.55, cz);
        g.add(beam);
      }
      const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 5.1), craneMat);
      trolley.position.set(4.45, 5.72, -2.15);
      g.add(trolley);
    } else if (sector === 'quimicos_agua') {
      // Water treatment clarifier basin + twin stainless filtration tanks + overhead pipe bridge
      const basinWall = new THREE.Mesh(
        new THREE.CylinderGeometry(2.55, 2.65, 1.45, 16),
        new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }),
      );
      basinWall.position.set(4.2, 0.96, -2.4);
      g.add(basinWall);

      const basinWater = new THREE.Mesh(
        new THREE.CylinderGeometry(2.28, 2.28, 1.32, 16),
        new THREE.MeshLambertMaterial({ color: 0x0ea5e9 }),
      );
      basinWater.position.set(4.2, 1.05, -2.4);
      g.add(basinWater);

      const scraperBridge = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 0.42), darkMetal);
      scraperBridge.position.set(4.2, 1.82, -2.4);
      g.add(scraperBridge);

      const tankMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
      for (const tz of [1.8, 3.8]) {
        const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 3.8, 12), tankMat);
        tank.position.set(5.6, 2.14, tz);
        g.add(tank);
        const tBand = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.38, 12), accentMat);
        tBand.position.set(5.6, 2.75, tz);
        g.add(tBand);
      }

      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 6.2, 8), darkMetal);
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(1.6, 3.5, -2.4);
      g.add(pipe);
    } else {
      // Chemical / GLP / Lubricants: twin vertical silos + horizontal pressurized tank + exhaust stack
      const tankMat = new THREE.MeshLambertMaterial({ color: 0xe2e8f0 });
      for (const tx of [2.6, 5.4]) {
        const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 4.6, 12), tankMat);
        silo.position.set(tx, 2.54, -2.8);
        g.add(silo);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.15, 0.55, 12), tankMat);
        cap.position.set(tx, 5.1, -2.8);
        g.add(cap);
        const sBand = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.45, 12), accentMat);
        sBand.position.set(tx, 3.1, -2.8);
        g.add(sBand);
      }

      const hTank = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 3.8, 12), tankMat);
      hTank.rotation.z = Math.PI / 2;
      hTank.position.set(4.1, 1.45, 0.15);
      g.add(hTank);

      const pipeBridge = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.24, 0.28), darkMetal);
      pipeBridge.position.set(1.8, 4.15, -2.8);
      g.add(pipeBridge);

      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 6.2, 10), darkMetal);
      stack.position.set(-5.8, 3.3, -4.4);
      g.add(stack);
    }

    const lamp = createStreetLamp();
    lamp.position.set(-6.5, 0.24, 2.6);
    lamp.rotation.y = Math.PI * 0.5;
    g.add(lamp);

    return g;
  }

  // === VARIATION 3: Logistics / Cold-Storage / Distribution Center ===
  const wallPalette = [0xeef2f6, 0xe1e8ef, 0xf2ede4];
  const wallMat = new THREE.MeshLambertMaterial({ color: wallPalette[colorVariant] });

  // Main distribution hall with dark lower plinth
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(9.8, 1.0, 5.8),
    new THREE.MeshLambertMaterial({ color: 0x64748b }),
  );
  plinth.position.set(-2.0, 0.74, -2.35);
  g.add(plinth);

  const hall = new THREE.Mesh(new THREE.BoxGeometry(9.6, 3.9, 5.6), wallMat);
  hall.position.set(-2.0, 3.05, -2.35);
  g.add(hall);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(9.95, 0.72, 5.95), accentMat);
  cornice.position.set(-2.0, 4.78, -2.35);
  g.add(cornice);

  // Raised roof skylight monitor
  const skylight = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 0.65, 2.1),
    new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
  );
  skylight.position.set(-2.0, 5.42, -2.35);
  g.add(skylight);

  // Dual rooftop chiller / cold-storage fans
  const hvacMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  for (const hx of [-4.6, 0.5]) {
    const unit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 1.4), hvacMat);
    unit.position.set(hx, 5.48, -3.9);
    g.add(unit);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 10), darkMetal);
    fan.position.set(hx, 5.88, -3.9);
    g.add(fan);
  }

  // Two recessed loading dock doors + concrete ramp + stacked pallets
  const ramp = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 0.36, 1.3),
    new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
  );
  ramp.position.set(-2.0, 0.42, 1.05);
  g.add(ramp);

  for (const dx of [-4.1, 0.1]) {
    const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.55, 0.2), darkMetal);
    door.position.set(dx, 1.72, 0.5);
    g.add(door);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.18, 0.9), accentMat);
    canopy.position.set(dx, 3.12, 0.85);
    g.add(canopy);
  }

  const palletMat = new THREE.MeshLambertMaterial({ color: 0xc28b4c });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.9), palletMat);
  p1.position.set(-6.0, 1.0, 1.05);
  g.add(p1);
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.7, 0.85), new THREE.MeshLambertMaterial({ color: 0xd9a05b }));
  p2.position.set(-6.0, 1.72, 1.05);
  g.add(p2);

  // Attached 2-story glass dispatch office on the right (+X)
  const office = new THREE.Mesh(new THREE.BoxGeometry(4.0, 4.1, 4.8), wallMat);
  office.position.set(4.9, 2.29, -2.55);
  g.add(office);

  const officeBand = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 5.0), accentMat);
  officeBand.position.set(4.9, 4.15, -2.55);
  g.add(officeBand);

  const officeWin1 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.05, 0.18), glassMat);
  officeWin1.position.set(4.9, 1.65, -0.1);
  g.add(officeWin1);
  const officeWin2 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.05, 0.18), glassMat);
  officeWin2.position.set(4.9, 3.1, -0.1);
  g.add(officeWin2);

  // Corner street lamp + yellow safety bollards
  const lamp = createStreetLamp();
  lamp.position.set(6.5, 0.24, 1.4);
  lamp.rotation.y = -Math.PI * 0.5;
  g.add(lamp);

  const bollardMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  for (const bx of [-6.3, 2.3]) {
    const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.75, 8), bollardMat);
    bol.position.set(bx, 0.62, 1.75);
    g.add(bol);
  }

  return g;
}

/**
 * Generates a crisp high-resolution corporate signboard texture displaying the player's company name,
 * accent color, and current Base HQ level. Returns null in headless Node.js test environments.
 */
export function createCompanySignTexture(
  companyName: string,
  accentColorHex: string,
  level: BaseHqLevel,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep slate corporate background
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 256);

  // Subtle inner frame border
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 236);

  // Top & bottom company accent stripes
  ctx.fillStyle = accentColorHex;
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillRect(0, 234, 512, 22);

  // Kicker label
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '700 22px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SEDE LOGÍSTICA • NÍVEL ${level}`, 256, 66);

  // Company name (auto-fit font size for long names up to 28 chars)
  const cleanName = (companyName.trim() || 'La Albuera Express').toUpperCase();
  let fontSize = 48;
  ctx.font = `900 ${fontSize}px "Segoe UI", sans-serif`;
  while (ctx.measureText(cleanName).width > 456 && fontSize > 24) {
    fontSize -= 2;
    ctx.font = `900 ${fontSize}px "Segoe UI", sans-serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText(cleanName, 256, 146);

  // Subtle location subtitle
  ctx.fillStyle = accentColorHex;
  ctx.font = '800 18px "Segoe UI", sans-serif';
  ctx.fillText('LA ALBUERA • EXTREMADURA', 256, 204);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export interface BuiltBaseHqModel {
  group: THREE.Group;
  accentMat: THREE.MeshLambertMaterial;
  signFrontMat: THREE.MeshLambertMaterial;
}

/**
 * High-detail Logistics Base HQ (Levels 1–9) with textured asphalt yard, gate pillars,
 * elevated loading docks, skylight warehouse, 2-story glass dispatch office, yard lamps,
 * ornamental trees, and a prominent roadside totem signboard showing the player's company name.
 */
export function buildDetailedBaseHqModel(
  level: BaseHqLevel,
  companyName: string,
  accentColorHex: string,
  drivewayLength = 12,
): BuiltBaseHqModel {
  const g = new THREE.Group();
  const info = BASE_HQ_LEVELS[level];
  const accentMat = new THREE.MeshLambertMaterial({ color: accentColorHex });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
  const concreteMat = new THREE.MeshLambertMaterial({ color: 0x94a3b8 });
  const stuccoTex = getStuccoWallTexture();
  const wallMat = stuccoTex
    ? new THREE.MeshLambertMaterial({ color: 0xf1f4f8, map: stuccoTex })
    : new THREE.MeshLambertMaterial({ color: 0xf1f4f8 });

  // Yard scales cleanly across tiers while staying inside the reserved 40m x 28m Level 9 footprint
  const yardW = level >= 7 ? 40 : level >= 4 ? 32 : 22;
  const yardD = level >= 7 ? 28 : level >= 4 ? 22 : 17;

  const asphaltTex = getAsphaltTexture();
  const yardMat = asphaltTex
    ? new THREE.MeshLambertMaterial({ color: 0x5c6675, map: asphaltTex })
    : new THREE.MeshLambertMaterial({ color: 0x525b68 });

  const yard = new THREE.Mesh(new THREE.BoxGeometry(yardW, 0.28, yardD), yardMat);
  yard.position.y = 0.14;
  g.add(yard);

  // Paved access driveway connecting the front of the HQ yard cleanly up to the street edge
  const driveLen = Math.max(4, drivewayLength - yardD * 0.5 - 3.6);
  const driveway = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.22, driveLen), yardMat);
  driveway.position.set(0, 0.11, yardD * 0.5 + driveLen * 0.5);
  g.add(driveway);

  // White dashed center line on entrance driveway
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  for (let dz = 1.4; dz < driveLen - 1.2; dz += 2.6) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 1.3), lineMat);
    dash.position.set(0, 0.24, yardD * 0.5 + dz);
    g.add(dash);
  }

  // Perimeter concrete curbs
  const curbBack = new THREE.Mesh(new THREE.BoxGeometry(yardW + 0.5, 0.44, 0.48), concreteMat);
  curbBack.position.set(0, 0.22, -yardD * 0.5);
  g.add(curbBack);
  const curbLeft = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, yardD + 0.5), concreteMat);
  curbLeft.position.set(-yardW * 0.5, 0.22, 0);
  g.add(curbLeft);
  const curbRight = curbLeft.clone();
  curbRight.position.x = yardW * 0.5;
  g.add(curbRight);

  // Front perimeter curbs leaving a wide 7.8m entrance gate opening + gate pillars
  const frontSideW = Math.max(2.5, (yardW - 8.2) * 0.5);
  for (const side of [-1, 1]) {
    const fCurb = new THREE.Mesh(new THREE.BoxGeometry(frontSideW, 0.44, 0.48), concreteMat);
    fCurb.position.set(side * (4.1 + frontSideW * 0.5), 0.22, yardD * 0.5);
    g.add(fCurb);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.25, 0.85), concreteMat);
    pillar.position.set(side * 4.25, 1.15, yardD * 0.5);
    g.add(pillar);
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.34, 0.92), accentMat);
    collar.position.set(side * 4.25, 1.85, yardD * 0.5);
    g.add(collar);
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.22, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    cap.position.set(side * 4.25, 2.38, yardD * 0.5);
    g.add(cap);
  }

  // Main Logistics Warehouse at the rear (-Z)
  const whW = level >= 7 ? 24 : level >= 4 ? 19 : 13;
  const whH = level >= 7 ? 6.0 : level >= 4 ? 5.3 : 4.7;
  const whZ = -yardD * 0.5 + 4.3;

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(whW + 0.16, 1.05, 7.0),
    new THREE.MeshLambertMaterial({ color: 0x64748b }),
  );
  plinth.position.set(-3.2, 0.8, whZ);
  g.add(plinth);

  const warehouse = new THREE.Mesh(new THREE.BoxGeometry(whW, whH - 0.8, 6.8), wallMat);
  warehouse.position.set(-3.2, 1.3 + (whH - 0.8) * 0.5, whZ);
  g.add(warehouse);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(whW + 0.45, 0.95, 7.2), accentMat);
  fascia.position.set(-3.2, whH + 0.12, whZ);
  g.add(fascia);

  const roofMembrane = new THREE.Mesh(
    new THREE.BoxGeometry(whW - 0.6, 0.24, 6.2),
    new THREE.MeshLambertMaterial({ color: 0x475569 }),
  );
  roofMembrane.position.set(-3.2, whH + 0.62, whZ);
  g.add(roofMembrane);

  const skylight = new THREE.Mesh(
    new THREE.BoxGeometry(whW * 0.62, 0.72, 2.3),
    new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
  );
  skylight.position.set(-3.2, whH + 0.98, whZ - 0.3);
  g.add(skylight);

  const hvacMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const hvacOffsets = level >= 4 ? [-whW * 0.3, whW * 0.28] : [0];
  for (const hx of hvacOffsets) {
    const unit = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 1.5), hvacMat);
    unit.position.set(-3.2 + hx, whH + 1.0, whZ - 2.1);
    g.add(unit);
    const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.14, 10), darkMetal);
    fan.position.set(-3.2 + hx, whH + 1.42, whZ - 2.1);
    g.add(fan);
  }

  // Elevated concrete loading ramp + recessed roll-up doors + rain canopies + stacked pallets
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(whW - 0.8, 0.42, 1.55), concreteMat);
  ramp.position.set(-3.2, 0.48, whZ + 4.1);
  g.add(ramp);

  const doorCount = level >= 7 ? 3 : 2;
  const bumperMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  for (let i = 0; i < doorCount; i++) {
    const dx = -3.2 - (doorCount - 1) * 2.8 + i * 5.6;
    const door = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.05, 0.24), darkMetal);
    door.position.set(dx, 1.85, whZ + 3.45);
    g.add(door);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.22, 1.15), accentMat);
    canopy.position.set(dx, 3.55, whZ + 3.92);
    g.add(canopy);

    for (const s of [-1.92, 1.92]) {
      const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.75, 0.24), bumperMat);
      bumper.position.set(dx + s, 0.85, whZ + 4.78);
      g.add(bumper);
    }
  }

  const palletMat = new THREE.MeshLambertMaterial({ color: 0xc28b4c });
  const boxMat = new THREE.MeshLambertMaterial({ color: 0xd9a05b });
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.85, 0.95), palletMat);
  p1.position.set(-3.2 - whW * 0.5 + 0.95, 1.12, whZ + 4.15);
  g.add(p1);
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.7, 0.82), boxMat);
  p2.position.set(-3.2 - whW * 0.5 + 0.95, 1.88, whZ + 4.15);
  g.add(p2);

  // Upgraded 2-Story Modern Dispatch & Management Office on the right
  const officeH = level >= 4 ? 5.2 : 4.2;
  const officeX = -3.2 + whW * 0.5 + 3.35;
  const office = new THREE.Mesh(new THREE.BoxGeometry(6.2, officeH, 5.8), wallMat);
  office.position.set(officeX, officeH * 0.5 + 0.28, whZ + 0.15);
  g.add(office);

  const officeFascia = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.65, 6.1), accentMat);
  officeFascia.position.set(officeX, officeH + 0.12, whZ + 0.15);
  g.add(officeFascia);

  const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.45, 0.18), glassMat);
  lowerWin.position.set(officeX, 1.55, whZ + 3.08);
  g.add(lowerWin);
  for (const mx of [-1.45, 0, 1.45]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.24), darkMetal);
    mullion.position.set(officeX + mx, 1.55, whZ + 3.1);
    g.add(mullion);
  }
  const upperWin = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 0.18), glassMat);
  upperWin.position.set(officeX, officeH - 0.95, whZ + 3.08);
  g.add(upperWin);

  const officeAwning = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 1.35), accentMat);
  officeAwning.position.set(officeX, 2.55, whZ + 3.68);
  g.add(officeAwning);
  for (const px of [-1.45, 1.45]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.25, 8), darkMetal);
    col.position.set(officeX + px, 1.4, whZ + 4.22);
    g.add(col);
  }

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 2.4, 6), darkMetal);
  mast.position.set(officeX + 2.1, officeH + 1.45, whZ - 1.6);
  g.add(mast);

  // === PROMINENT CORPORATE TOTEM SIGNBOARD BESIDE THE ENTRANCE (RIGHT SIDE) ===
  const signTex = createCompanySignTexture(companyName, accentColorHex, level);
  const signFrontMat = signTex
    ? new THREE.MeshLambertMaterial({ map: signTex })
    : new THREE.MeshLambertMaterial({ color: 0x0f172a });

  const signGroup = new THREE.Group();
  const signBase = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.55, 1.15), concreteMat);
  signBase.position.y = 0.42;
  signGroup.add(signBase);

  for (const lx of [-2.4, 2.4]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.28), darkMetal);
    leg.position.set(lx, 2.2, 0);
    signGroup.add(leg);
  }

  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.75, 0.34), darkMetal);
  signFrame.position.set(0, 3.35, 0);
  signGroup.add(signFrame);

  const signTopAccent = new THREE.Mesh(new THREE.BoxGeometry(5.95, 0.26, 0.42), accentMat);
  signTopAccent.position.set(0, 4.78, 0);
  signGroup.add(signTopAccent);

  const frontFace = new THREE.Mesh(new THREE.PlaneGeometry(5.45, 2.48), signFrontMat);
  frontFace.position.set(0, 3.35, 0.19);
  signGroup.add(frontFace);

  const backFace = new THREE.Mesh(new THREE.PlaneGeometry(5.45, 2.48), signFrontMat);
  backFace.rotation.y = Math.PI;
  backFace.position.set(0, 3.35, -0.19);
  signGroup.add(backFace);

  signGroup.position.set(Math.min(yardW * 0.5 - 2.6, 8.2), 0, yardD * 0.5 + 1.15);
  signGroup.rotation.y = -0.16;
  g.add(signGroup);

  // Yard floodlight poles + ornamental corner trees
  const lampL = createStreetLamp();
  lampL.position.set(-yardW * 0.5 + 1.2, 0.28, yardD * 0.5 - 1.4);
  lampL.rotation.y = Math.PI * 0.5;
  g.add(lampL);

  const lampR = createStreetLamp();
  lampR.position.set(yardW * 0.5 - 1.2, 0.28, -yardD * 0.5 + 2.0);
  lampR.rotation.y = -Math.PI * 0.5;
  g.add(lampR);

  const treeL = createDetailedTree(0.75);
  treeL.position.set(-yardW * 0.5 + 1.8, 0.28, yardD * 0.5 - 1.1);
  g.add(treeL);

  const treeR = createDetailedTree(0.68);
  treeR.position.set(yardW * 0.5 - 1.6, 0.28, yardD * 0.5 - 1.4);
  g.add(treeR);

  // Helper to paint parking bays (exact same coordinates as DeliverySystem.getBayWorldTransform!)
  const drawBays = (
    count: number,
    startX: number,
    bayW: number,
    bayLen: number,
    centerZ: number,
    lineHex: number,
    stopperHex: number,
  ) => {
    if (count <= 0) return;
    const bayLineMat = new THREE.MeshBasicMaterial({ color: lineHex });
    const stopperMat = new THREE.MeshLambertMaterial({ color: stopperHex });
    for (let i = 0; i <= count; i++) {
      const lx = startX + i * bayW;
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, bayLen), bayLineMat);
      line.position.set(lx, 0.3, centerZ);
      g.add(line);
    }
    for (let i = 0; i < count; i++) {
      const cx = startX + (i + 0.5) * bayW;
      const stopper = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.72, 0.14, 0.34), stopperMat);
      stopper.position.set(cx, 0.34, centerZ - bayLen * 0.5 + 0.45);
      g.add(stopper);
    }
  };

  // 1) Van bays (1..3) on the front-left of the yard
  const vanStartX = -yardW * 0.5 + 1.6;
  const vanZ = yardD * 0.5 - 4.2;
  drawBays(info.vanSlots, vanStartX, 4.4, 6.4, vanZ, 0xf8fafc, 0xfacc15);

  // 2) Medium Truck bays (1..3, unlocked at Level 4..6) on the right side
  if (info.mediumSlots > 0) {
    const medStartX = vanStartX + 3 * 4.4 + 1.8;
    const medZ = yardD * 0.5 - 5.4;
    drawBays(info.mediumSlots, medStartX, 5.2, 8.8, medZ, 0xfbbf24, 0xf97316);
  }

  // 3) Heavy Carreta bays (1..3, unlocked at Level 7..9) along the dedicated wide lane
  if (info.heavySlots > 0) {
    const heavyStartX = -yardW * 0.5 + 2.2;
    const heavyZ = whZ + 9.2;
    drawBays(info.heavySlots, heavyStartX, 6.0, 12.2, heavyZ, 0x38bdf8, 0x0ea5e9);
  }

  return { group: g, accentMat, signFrontMat };
}
