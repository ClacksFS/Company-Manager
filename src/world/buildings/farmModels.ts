import * as THREE from 'three';
import type { FarmStyle } from '../DeliveryLocationsConfig.ts';
import {
  createDetailedTree,
  createGableRoof,
  type AnimatedTractor,
} from './shared.ts';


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
 * Grand flagship farmstead for Fazenda do Rubens:
 * 3 distinct crop fields (golden wheat, lush corn, plowed soil), 2 animated tractors,
 * twin elevated water towers, 2 blue lakes with wooden pier, grand farmhouse, big red barn & twin silos!
 */
function buildRubensGrandFarm(
  drivewayLength: number,
  tractorsOut: AnimatedTractor[],
): THREE.Group {
  const g = new THREE.Group();

  // Rich ground base (28m x 22m) + wide dirt access road facing +Z (towards highway)
  const dirtMat = new THREE.MeshLambertMaterial({ color: 0xb89c72 });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(28, 0.24, 22), dirtMat);
  pad.position.y = 0.12;
  g.add(pad);

  const trackLen = Math.max(4, drivewayLength - 11.0 - 3.4);
  const driveway = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.2, trackLen), dirtMat);
  driveway.position.set(-2.2, 0.1, 11.0 + trackLen * 0.5);
  g.add(driveway);

  // 3 DISTINCT CULTIVATED FIELDS (right side + back right + front right)
  // Field 1: Golden Wheat Field (where 2 tractors work!)
  const wheatField = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 0.16, 10.6),
    new THREE.MeshLambertMaterial({ color: 0xd4a438 }),
  );
  wheatField.position.set(8.2, 0.26, -4.8);
  g.add(wheatField);
  const wheatRowMat = new THREE.MeshLambertMaterial({ color: 0xb48222 });
  for (let rx = 4.2; rx <= 12.2; rx += 1.6) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 9.6), wheatRowMat);
    r.position.set(rx, 0.36, -4.8);
    g.add(r);
  }

  // Field 2: Lush Green Crop Field (front right)
  const greenField = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 0.16, 7.6),
    new THREE.MeshLambertMaterial({ color: 0x5c8c38 }),
  );
  greenField.position.set(8.2, 0.26, 5.4);
  g.add(greenField);
  const greenRowMat = new THREE.MeshLambertMaterial({ color: 0x3f6b24 });
  for (let rx = 4.2; rx <= 12.2; rx += 1.6) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 6.8), greenRowMat);
    r.position.set(rx, 0.36, 5.4);
    g.add(r);
  }

  // Field 3: Plowed Rich Soil / Orchard Strip (far left back)
  const soilField = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 0.16, 6.6),
    new THREE.MeshLambertMaterial({ color: 0x7c5c3e }),
  );
  soilField.position.set(-9.6, 0.26, -6.8);
  g.add(soilField);
  const sproutMat = new THREE.MeshLambertMaterial({ color: 0x65a30d });
  for (let rx = -12.4; rx <= -6.8; rx += 1.4) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.14, 5.8), sproutMat);
    r.position.set(rx, 0.38, -6.8);
    g.add(r);
  }

  // 2 ANIMATED TRACTORS working across Field 1 & Field 2!
  const tractor1 = createDetailedTractor(0xdc2626);
  tractor1.position.set(6.4, 0.34, -4.8);
  g.add(tractor1);
  tractorsOut.push({
    mesh: tractor1,
    centerX: 6.4,
    centerZ: -4.8,
    halfSpan: 3.8,
    phase: 0.4,
    speed: 0.46,
  });

  const tractor2 = createDetailedTractor(0x16a34a);
  tractor2.position.set(10.2, 0.34, 5.4);
  g.add(tractor2);
  tractorsOut.push({
    mesh: tractor2,
    centerX: 10.2,
    centerZ: 5.4,
    halfSpan: 2.8,
    phase: 2.7,
    speed: 0.38,
  });

  // 2 BLUE LAKES / PONDS with grassy rims & wooden pier
  const bankMat = new THREE.MeshLambertMaterial({ color: 0x6f994a });
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x2b90c8 });
  for (const [lx, lz, r] of [
    [-10.2, 6.4, 3.2],
    [-10.6, 0.4, 2.3],
  ] as Array<[number, number, number]>) {
    const bank = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.55, r + 0.8, 0.16, 18), bankMat);
    bank.position.set(lx, 0.22, lz);
    g.add(bank);
    const water = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.12, 18), waterMat);
    water.position.set(lx, 0.28, lz);
    g.add(water);
  }
  const pier = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.16, 2.4),
    new THREE.MeshLambertMaterial({ color: 0x7c4a2d }),
  );
  pier.position.set(-7.6, 0.4, 6.4);
  pier.rotation.y = Math.PI / 2;
  g.add(pier);

  // TWIN ELEVATED WATER TOWERS (Caixas d'água)
  const standMat = new THREE.MeshLambertMaterial({ color: 0x475569 });
  const tankMat = new THREE.MeshLambertMaterial({ color: 0x38bdf8 });
  for (const [wx, wz] of [
    [-5.2, -8.8],
    [-1.8, -8.8],
  ] as Array<[number, number]>) {
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 4.6, 8), standMat);
    legs.position.set(wx, 2.4, wz);
    g.add(legs);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 2.1, 14), tankMat);
    tank.position.set(wx, 5.5, wz);
    g.add(tank);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.8, 14), standMat);
    cap.position.set(wx, 6.95, wz);
    g.add(cap);
  }

  // GRAND RED BARN + TWIN METALLIC GRAIN SILOS + FARMHOUSE
  const barn = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 4.5, 5.8),
    new THREE.MeshLambertMaterial({ color: 0xb91c1c }),
  );
  barn.position.set(-2.2, 2.45, -2.0);
  g.add(barn);
  const barnRoof = createGableRoof(8.0, 6.4, 2.3);
  barnRoof.position.set(-2.2, 4.7, -2.0);
  g.add(barnRoof);
  const barnDoor = new THREE.Mesh(
    new THREE.BoxGeometry(3.0, 2.8, 0.24),
    new THREE.MeshLambertMaterial({ color: 0xfef3c7 }),
  );
  barnDoor.position.set(-2.2, 1.65, 1.0);
  g.add(barnDoor);

  const siloMat = new THREE.MeshLambertMaterial({ color: 0xdbe4ee });
  for (const [sx, sz, sh] of [
    [1.8, -3.4, 8.2],
    [1.8, 0.0, 7.0],
  ] as Array<[number, number, number]>) {
    const silo = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, sh, 14), siloMat);
    silo.position.set(sx, sh * 0.5 + 0.24, sz);
    g.add(silo);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.2, 14), siloMat);
    cap.position.set(sx, sh + 0.82, sz);
    g.add(cap);
  }

  // Shade trees framing the lakes & yard
  for (const [tx, tz, sc] of [
    [-12.8, 9.2, 0.9],
    [-12.8, 3.2, 0.82],
    [-6.6, 9.2, 0.78],
    [1.2, 8.8, 0.85],
    [12.8, -9.4, 0.82],
  ] as Array<[number, number, number]>) {
    const tree = createDetailedTree(sc);
    tree.position.set(tx, 0.24, tz);
    g.add(tree);
  }

  return g;
}

/**
 * Lush botanical nursery for Viveiro Ribeira Verde dos SETS:
 * 3 translucent arched glass greenhouses (estufas), colorful flower & fruit-sapling beds,
 * ornamental trees, charming wooden storefront & garden pond facing the highway!
 */
function buildViveiroSetsModel(drivewayLength: number): THREE.Group {
  const g = new THREE.Group();

  // Lush manicured lawn base (28m x 22m) + stone gravel driveway facing +Z (towards highway)
  const lawn = new THREE.Mesh(
    new THREE.BoxGeometry(28, 0.22, 22),
    new THREE.MeshLambertMaterial({ color: 0x6ea34d }),
  );
  lawn.position.y = 0.11;
  g.add(lawn);

  const gravelMat = new THREE.MeshLambertMaterial({ color: 0xd6cfc2 });
  const trackLen = Math.max(4, drivewayLength - 11.0 - 3.4);
  const driveway = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.18, trackLen), gravelMat);
  driveway.position.set(-4.0, 0.09, 11.0 + trackLen * 0.5);
  g.add(driveway);

  // Central stone courtyard
  const yard = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.08, 7.0), gravelMat);
  yard.position.set(-4.0, 0.24, 6.2);
  g.add(yard);

  // 3 ARCHED GLASS GREENHOUSES (Estufas) with white ribs & interior green beds
  const glassMat = new THREE.MeshLambertMaterial({
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.62,
  });
  const frameMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const bedMat = new THREE.MeshLambertMaterial({ color: 0x15803d });

  for (const [gx, gz, gw, gl] of [
    [6.6, -5.8, 5.2, 8.6],
    [6.6, 4.6, 5.2, 8.6],
    [-0.6, -5.8, 5.0, 8.2],
  ] as Array<[number, number, number, number]>) {
    // Low white masonry base
    const base = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.75, gl), frameMat);
    base.position.set(gx, 0.6, gz);
    g.add(base);

    // Interior lush plant beds visible through glass
    for (const bx of [-gw * 0.26, gw * 0.26]) {
      const bed = new THREE.Mesh(new THREE.BoxGeometry(gw * 0.34, 0.55, gl - 1.2), bedMat);
      bed.position.set(gx + bx, 0.85, gz);
      g.add(bed);
    }

    // Translucent arched glass canopy
    const archGeom = new THREE.CylinderGeometry(gw * 0.5, gw * 0.5, gl, 14, 1, false, 0, Math.PI);
    archGeom.rotateZ(Math.PI / 2);
    archGeom.rotateY(Math.PI / 2);
    const arch = new THREE.Mesh(archGeom, glassMat);
    arch.position.set(gx, 0.96, gz);
    g.add(arch);

    // White structural ribs along the greenhouse
    for (let rz = -gl * 0.42; rz <= gl * 0.43; rz += gl * 0.28) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(gw + 0.12, 0.14, 0.14), frameMat);
      rib.position.set(gx, 0.98, gz + rz);
      g.add(rib);
    }
  }

  // Charming nursery storefront / reception cabin
  const shop = new THREE.Mesh(
    new THREE.BoxGeometry(7.2, 3.4, 5.2),
    new THREE.MeshLambertMaterial({ color: 0xfef3c7 }),
  );
  shop.position.set(-8.8, 1.9, -4.6);
  g.add(shop);
  const shopRoof = createGableRoof(8.0, 5.8, 1.9);
  shopRoof.position.set(-8.8, 3.6, -4.6);
  g.add(shopRoof);

  // Colorful flower & fruit-sapling plantation rows
  const flowerColors = [0xf43f5e, 0xfacc15, 0xa855f7, 0xf97316, 0x22c55e];
  for (let i = 0; i < 5; i++) {
    const row = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.42, 6.2),
      new THREE.MeshLambertMaterial({ color: flowerColors[i % flowerColors.length] }),
    );
    row.position.set(-11.8 + i * 1.45, 0.42, 3.4);
    g.add(row);
  }

  // Small decorative koi/garden pond
  const pond = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 2.1, 0.14, 16),
    new THREE.MeshLambertMaterial({ color: 0x38bdf8 }),
  );
  pond.position.set(0.4, 0.25, 4.4);
  g.add(pond);

  // Rich ring of ornamental & fruit trees around the nursery
  for (const [tx, tz, sc] of [
    [-12.6, -9.2, 0.95],
    [-8.6, -9.4, 0.85],
    [-4.8, -9.2, 0.9],
    [-12.6, 8.8, 0.92],
    [-9.2, 9.2, 0.78],
    [11.8, -9.4, 0.9],
    [12.2, 0.0, 0.88],
    [11.8, 9.4, 0.92],
    [2.6, 9.0, 0.8],
  ] as Array<[number, number, number]>) {
    const tree = createDetailedTree(sc);
    tree.position.set(tx, 0.22, tz);
    g.add(tree);
  }

  return g;
}

/**
 * High-detail Rural Farm fitting cleanly inside the validated 28m x 22m estate footprint.
 * Preserves all 5 unique farm styles plus flagship Fazenda do Rubens & Viveiro dos SETS!
 */
export function buildDetailedFarmModel(
  style: FarmStyle,
  drivewayLength: number,
  tractorsOut: AnimatedTractor[],
): THREE.Group {
  if (style === 'rubens') {
    return buildRubensGrandFarm(drivewayLength, tractorsOut);
  }
  if (style === 'viveiro_sets') {
    return buildViveiroSetsModel(drivewayLength);
  }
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
    rubens: 0xdc2626,
    viveiro_sets: 0x16a34a,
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
