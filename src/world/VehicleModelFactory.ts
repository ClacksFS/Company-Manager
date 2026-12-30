import * as THREE from 'three';
import type { VehicleCategory, VehicleImplement } from '../types/logistics.ts';

export interface BuiltVehicleModel {
  root: THREE.Group;
  exterior: THREE.Group;
  paintMat: THREE.MeshLambertMaterial;
}

function addWheels(parent: THREE.Group, zPositions: number[], halfTrackX: number, wheelRadius = 0.36): void {
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x18181b });
  const wheelGeom = new THREE.BoxGeometry(0.34, wheelRadius * 1.9, wheelRadius * 2.05);
  for (const z of zPositions) {
    const left = new THREE.Mesh(wheelGeom, wheelMat);
    left.position.set(-halfTrackX, wheelRadius, z);
    parent.add(left);

    const right = new THREE.Mesh(wheelGeom, wheelMat);
    right.position.set(halfTrackX, wheelRadius, z);
    parent.add(right);
  }
}

function addHeadlights(parent: THREE.Group, frontZ: number, y = 0.85, halfX = 0.72): void {
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const geom = new THREE.BoxGeometry(0.34, 0.22, 0.12);
  const left = new THREE.Mesh(geom, lightMat);
  left.position.set(-halfX, y, frontZ);
  parent.add(left);
  const right = left.clone();
  right.position.x = halfX;
  parent.add(right);
}

function addImplementBody(
  parent: THREE.Group,
  implement: VehicleImplement,
  paintMat: THREE.MeshLambertMaterial,
  length: number,
  width: number,
  centerZ: number,
  deckY: number,
): void {
  if (implement === 'bau_seco') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(width, 2.25, length),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
    );
    box.position.set(0, deckY + 1.12, centerZ);
    parent.add(box);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(width + 0.06, 0.42, length + 0.04), paintMat);
    stripe.position.set(0, deckY + 1.0, centerZ);
    parent.add(stripe);
    return;
  }

  if (implement === 'refrigerado') {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(width, 2.3, length),
      new THREE.MeshLambertMaterial({ color: 0xf0f9ff }),
    );
    box.position.set(0, deckY + 1.15, centerZ);
    parent.add(box);

    // Light-blue cold accent stripe + front cooling unit on upper bulkhead
    const coldStripe = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.05, 0.3, length + 0.04),
      new THREE.MeshLambertMaterial({ color: 0x38bdf8 }),
    );
    coldStripe.position.set(0, deckY + 1.8, centerZ);
    parent.add(coldStripe);

    const cooler = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.62, 0.65, 0.55),
      new THREE.MeshLambertMaterial({ color: 0xcbd5e1 }),
    );
    cooler.position.set(0, deckY + 2.15, centerZ + length * 0.5 + 0.22);
    parent.add(cooler);
    return;
  }

  if (implement === 'carroceria') {
    // Wooden/metal open flatbed with side rails and visible bulk/cargo inside
    const bed = new THREE.Mesh(
      new THREE.BoxGeometry(width, 0.35, length),
      new THREE.MeshLambertMaterial({ color: 0x475569 }),
    );
    bed.position.set(0, deckY + 0.18, centerZ);
    parent.add(bed);

    const sideMat = new THREE.MeshLambertMaterial({ color: 0x92400e });
    const leftSide = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, length), sideMat);
    leftSide.position.set(-width * 0.5 + 0.09, deckY + 0.85, centerZ);
    parent.add(leftSide);
    const rightSide = leftSide.clone();
    rightSide.position.x = width * 0.5 - 0.09;
    parent.add(rightSide);

    const backGate = new THREE.Mesh(new THREE.BoxGeometry(width, 1.05, 0.18), sideMat);
    backGate.position.set(0, deckY + 0.85, centerZ - length * 0.5 + 0.09);
    parent.add(backGate);
    const frontGate = backGate.clone();
    frontGate.position.z = centerZ + length * 0.5 - 0.09;
    parent.add(frontGate);

    const cargoFill = new THREE.Mesh(
      new THREE.BoxGeometry(width - 0.45, 0.72, length - 0.5),
      new THREE.MeshLambertMaterial({ color: 0xd97706 }),
    );
    cargoFill.position.set(0, deckY + 0.72, centerZ);
    parent.add(cargoFill);
    return;
  }

  if (implement === 'tanque') {
    // Cylindrical tank rotated along Z axis
    const tankGeom = new THREE.CylinderGeometry(width * 0.46, width * 0.46, length * 0.96, 12);
    tankGeom.rotateX(Math.PI / 2);
    const tank = new THREE.Mesh(
      tankGeom,
      new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }),
    );
    tank.position.set(0, deckY + width * 0.46 + 0.1, centerZ);
    parent.add(tank);

    // Company & hazard bands
    const bandGeom = new THREE.CylinderGeometry(width * 0.475, width * 0.475, 0.55, 12);
    bandGeom.rotateX(Math.PI / 2);
    const band = new THREE.Mesh(bandGeom, paintMat);
    band.position.set(0, deckY + width * 0.46 + 0.1, centerZ);
    parent.add(band);
    return;
  }

  // Container on flatbed chassis (for Carretas)
  const flatbed = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.32, length),
    new THREE.MeshLambertMaterial({ color: 0x334155 }),
  );
  flatbed.position.set(0, deckY + 0.16, centerZ);
  parent.add(flatbed);

  const container = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.08, 2.45, length - 0.3),
    new THREE.MeshLambertMaterial({ color: 0x0284c7 }),
  );
  container.position.set(0, deckY + 1.54, centerZ);
  parent.add(container);
}

/**
 * Builds an optimized, low-poly 3D model for any vehicle category + implement.
 * Local forward axis is +Z.
 */
export function createVehicleModel(
  category: VehicleCategory,
  implement: VehicleImplement,
  companyColorHex = '#f59e0b',
): BuiltVehicleModel {
  const root = new THREE.Group();
  const exterior = new THREE.Group();
  root.add(exterior);

  const paintMat = new THREE.MeshLambertMaterial({ color: companyColorHex });

  if (category === 'furgao') {
    // Authentic compact unibody European Van / Furgão (e.g. Ducato / Sprinter, ~4.9m long)
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const glassMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
    const bumperMat = new THREE.MeshLambertMaterial({ color: 0x334155 });

    // 1. Main unibody cargo + cabin hull (single integrated volume)
    const mainBody = new THREE.Mesh(new THREE.BoxGeometry(1.96, 1.58, 3.85), whiteMat);
    mainBody.position.set(0, 1.15, -0.32);
    exterior.add(mainBody);

    // Subtle tapered roof cap for sleek van silhouette
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.16, 3.55), whiteMat);
    roof.position.set(0, 2.02, -0.38);
    exterior.add(roof);

    // 2. Short sloped van nose / hood (+Z front)
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.84, 0.92), whiteMat);
    hood.position.set(0, 0.78, 1.98);
    exterior.add(hood);

    // Sloped front windshield connecting hood to roof
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.76, 0.14), glassMat);
    windshield.position.set(0, 1.52, 1.72);
    windshield.rotation.x = -0.44;
    exterior.add(windshield);

    // Side cab windows (left & right front doors)
    const sideWindowGeom = new THREE.BoxGeometry(0.06, 0.56, 1.05);
    const leftWin = new THREE.Mesh(sideWindowGeom, glassMat);
    leftWin.position.set(-0.98, 1.48, 0.92);
    exterior.add(leftWin);
    const rightWin = leftWin.clone();
    rightWin.position.x = 0.98;
    exterior.add(rightWin);

    // 3. Company color side livery stripe + lower hood accent
    const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.01, 0.34, 3.65), paintMat);
    sideStripe.position.set(0, 0.96, -0.32);
    exterior.add(sideStripe);

    const hoodAccent = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.24, 0.86), paintMat);
    hoodAccent.position.set(0, 0.92, 1.96);
    exterior.add(hoodAccent);

    // 4. Front grille, bumpers, headlights & rear taillights
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.28, 0.24), bumperMat);
    frontBumper.position.set(0, 0.44, 2.42);
    exterior.add(frontBumper);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.26, 0.2), bumperMat);
    rearBumper.position.set(0, 0.44, -2.26);
    exterior.add(rearBumper);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.32, 0.08), glassMat);
    grille.position.set(0, 0.74, 2.45);
    exterior.add(grille);

    addHeadlights(exterior, 2.45, 0.78, 0.74);

    // Rear red taillights
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const tailGeom = new THREE.BoxGeometry(0.24, 0.42, 0.08);
    const tailL = new THREE.Mesh(tailGeom, tailMat);
    tailL.position.set(-0.78, 0.92, -2.26);
    exterior.add(tailL);
    const tailR = tailL.clone();
    tailR.position.x = 0.78;
    exterior.add(tailR);

    // Compact roof cooling pod if refrigerated van
    if (implement === 'refrigerado') {
      const pod = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.28, 0.85),
        new THREE.MeshLambertMaterial({ color: 0x38bdf8 }),
      );
      pod.position.set(0, 2.22, 0.45);
      exterior.add(pod);
    }

    addWheels(exterior, [1.55, -1.35], 0.96, 0.33);
    return { root, exterior, paintMat };
  }

  if (category === 'caminhao_medio') {
    // Rigid Medium Truck (~7.6m long, non-articulated)
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.4, 7.2),
      new THREE.MeshLambertMaterial({ color: 0x1e293b }),
    );
    chassis.position.set(0, 0.58, 0);
    exterior.add(chassis);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.25, 2.1), paintMat);
    cab.position.set(0, 1.72, 2.65);
    exterior.add(cab);

    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(2.08, 0.82, 0.25),
      new THREE.MeshLambertMaterial({ color: 0x1e293b }),
    );
    windshield.position.set(0, 2.18, 3.62);
    exterior.add(windshield);

    addImplementBody(exterior, implement, paintMat, 5.1, 2.4, -1.05, 0.76);
    addHeadlights(exterior, 3.72, 1.0, 0.84);
    addWheels(exterior, [2.4, -2.0], 1.16, 0.44);
    return { root, exterior, paintMat };
  }

  // Articulated Carreta (Tractor + Semi-Trailer, ~11.8m total)
  const tractorChassis = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.45, 4.2),
    new THREE.MeshLambertMaterial({ color: 0x1e293b }),
  );
  tractorChassis.position.set(0, 0.62, 3.6);
  exterior.add(tractorChassis);

  const tractorCab = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.6, 2.35), paintMat);
  tractorCab.position.set(0, 1.95, 4.55);
  exterior.add(tractorCab);

  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(2.15, 0.88, 0.25),
    new THREE.MeshLambertMaterial({ color: 0x1e293b }),
  );
  windshield.position.set(0, 2.48, 5.65);
  exterior.add(windshield);

  // Trailer chassis + implement
  const trailerChassis = new THREE.Mesh(
    new THREE.BoxGeometry(2.35, 0.36, 8.2),
    new THREE.MeshLambertMaterial({ color: 0x334155 }),
  );
  trailerChassis.position.set(0, 0.75, -1.4);
  exterior.add(trailerChassis);

  addImplementBody(exterior, implement, paintMat, 8.2, 2.48, -1.4, 0.92);
  addHeadlights(exterior, 5.74, 1.05, 0.88);
  addWheels(exterior, [4.4, 2.3, -3.2, -4.3, -5.3], 1.2, 0.46);

  return { root, exterior, paintMat };
}
