import * as THREE from 'three';
import { BASE_HQ_LEVELS, type BaseHqLevel } from '../../types/logistics.ts';
import { getAsphaltTexture, getStuccoWallTexture } from '../TerrainTextureFactory.ts';
import { createDetailedTree, createStreetLamp } from './shared.ts';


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

