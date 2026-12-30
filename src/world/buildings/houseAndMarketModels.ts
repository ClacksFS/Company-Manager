import * as THREE from 'three';
import { getStuccoWallTexture } from '../TerrainTextureFactory.ts';
import {
  createDetailedTree,
  createGableRoof,
  createParkedSedan,
  createStreetLamp,
  getSupermarketSignTexture,
  getTileRoofMaterial,
} from './shared.ts';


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
