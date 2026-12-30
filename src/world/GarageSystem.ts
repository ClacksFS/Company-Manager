import * as THREE from 'three';
import {
  GARAGE_CONFIGS,
  getVehicleSpecById,
  type FleetVehicleSpec,
  type GarageConfig,
  type GarageState,
} from '../types/logistics.ts';
import type { RegionMapData } from '../types/map.ts';
import {
  computeRoadFacingRotation,
  findClearBuildingSpot,
  type PlacedBuildingFootprint,
} from './BuildingPlacement.ts';
import { createCompanySignTexture } from './DetailedBuildingModels.ts';
import { RoadPathfinder } from './RoadPathfinder.ts';
import { disposeObject3D } from '../utils/disposeThree.ts';
import { getAsphaltTexture } from './TerrainTextureFactory.ts';
import { createVehicleModel } from './VehicleModelFactory.ts';

export interface PlacedGarage {
  config: GarageConfig;
  buildingPos: [number, number];
  roadPos: [number, number];
  rotY: number;
  drivewayLength: number;
  mesh: THREE.Group;
  parkedVehiclesGroup: THREE.Group;
  state: GarageState;
}

function getGarageYardDims(sizeLevel: 1 | 2 | 3): {
  yardW: number;
  yardD: number;
  bayPositions: Array<{ x: number; z: number }>;
} {
  const yardW = sizeLevel === 3 ? 28 : sizeLevel === 2 ? 22 : 17;
  const yardD = sizeLevel === 3 ? 22 : sizeLevel === 2 ? 17 : 13.5;

  // Compute cleanly spaced bay coordinates inside the front/mid asphalt yard
  const bayPositions: Array<{ x: number; z: number }> = [];
  const maxBays = sizeLevel * 3;
  const cols = sizeLevel === 1 ? 3 : sizeLevel === 2 ? 3 : 5;
  const rows = Math.ceil(maxBays / cols);

  for (let i = 0; i < maxBays; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const colsInRow = r === rows - 1 ? maxBays - r * cols : cols;
    const spacingX = Math.min(4.8, (yardW - 3.6) / Math.max(1, colsInRow));
    const bx = -((colsInRow - 1) * spacingX) * 0.5 + c * spacingX;
    const bz = yardD * 0.5 - 3.4 - r * 5.2;
    bayPositions.push({ x: bx, z: bz });
  }

  return { yardW, yardD, bayPositions };
}

function buildDetailedGarageMesh(
  cfg: GarageConfig,
  state: GarageState,
  companyName: string,
  accentColorHex: string,
  drivewayLength: number,
): THREE.Group {
  const g = new THREE.Group();
  const isOwned = state.owned;
  const size = state.sizeLevel;
  const { yardW, yardD, bayPositions } = getGarageYardDims(size);

  const asphaltTex = getAsphaltTexture();
  const yardMat = asphaltTex
    ? new THREE.MeshLambertMaterial({
        map: asphaltTex,
        color: isOwned ? 0xd5dce6 : 0xb2b8c2,
      })
    : new THREE.MeshLambertMaterial({ color: isOwned ? 0x3b4252 : 0x52525b });
  const concreteMat = new THREE.MeshLambertMaterial({ color: 0xcbd5e1 });
  const wallMat = new THREE.MeshLambertMaterial({ color: isOwned ? 0xedf2f7 : 0xcbd2db });
  const roofMat = new THREE.MeshLambertMaterial({ color: isOwned ? 0x334155 : 0x5b6472 });
  const darkMetal = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x7dd3fc });
  const accentMat = new THREE.MeshLambertMaterial({
    color: isOwned ? new THREE.Color(accentColorHex) : new THREE.Color(0x64748b),
  });

  // 1. Concrete curb base + textured asphalt yard
  const curb = new THREE.Mesh(new THREE.BoxGeometry(yardW + 0.9, 0.2, yardD + 0.9), concreteMat);
  curb.position.set(0, 0.1, 0);
  g.add(curb);

  const pad = new THREE.Mesh(new THREE.BoxGeometry(yardW, 0.24, yardD), yardMat);
  pad.position.set(0, 0.14, 0);
  g.add(pad);

  // Road driveway apron connecting gate to street
  const apronLen = Math.max(4, Math.min(18, drivewayLength - yardD * 0.5 + 2.2));
  const apron = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, apronLen), yardMat);
  apron.position.set(0, 0.08, yardD * 0.5 + apronLen * 0.5 - 0.3);
  g.add(apron);

  // 2. Perimeter security fence + entry gate pillars (matching Base HQ standard)
  const fenceH = 1.45;
  const backFence = new THREE.Mesh(new THREE.BoxGeometry(yardW + 0.4, fenceH, 0.18), darkMetal);
  backFence.position.set(0, fenceH * 0.5 + 0.22, -yardD * 0.5 - 0.15);
  g.add(backFence);

  for (const sx of [-1, 1]) {
    const sideFence = new THREE.Mesh(new THREE.BoxGeometry(0.18, fenceH, yardD + 0.4), darkMetal);
    sideFence.position.set(sx * (yardW * 0.5 + 0.15), fenceH * 0.5 + 0.22, 0);
    g.add(sideFence);

    const wingW = Math.max(2, yardW * 0.5 - 3.6);
    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(wingW, fenceH, 0.18), darkMetal);
    frontWing.position.set(sx * (3.6 + wingW * 0.5), fenceH * 0.5 + 0.22, yardD * 0.5 + 0.15);
    g.add(frontWing);

    // Concrete gate pillar + accent cap
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.2, 0.7), concreteMat);
    pillar.position.set(sx * 3.6, 1.32, yardD * 0.5 + 0.2);
    g.add(pillar);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.22, 0.82), accentMat);
    cap.position.set(sx * 3.6, 2.48, yardD * 0.5 + 0.2);
    g.add(cap);
  }

  // 3. Main Garage Hall (left/back) with skylight panels, steel canopies & sectional doors
  const hallW = yardW * 0.64;
  const hallD = size === 3 ? 6.6 : size === 2 ? 5.6 : 4.6;
  const hallH = size === 3 ? 5.1 : size === 2 ? 4.4 : 3.8;
  const hallX = -yardW * 0.15;
  const hallZ = -yardD * 0.5 + hallD * 0.5 + 0.8;

  const hall = new THREE.Mesh(new THREE.BoxGeometry(hallW, hallH, hallD), wallMat);
  hall.position.set(hallX, hallH * 0.5 + 0.24, hallZ);
  g.add(hall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(hallW + 0.5, 0.36, hallD + 0.5), roofMat);
  roof.position.set(hallX, hallH + 0.4, hallZ);
  g.add(roof);

  // Roof skylights
  const skylightCount = size === 3 ? 3 : 2;
  for (let i = 0; i < skylightCount; i++) {
    const sx = hallX - hallW * 0.32 + (i / Math.max(1, skylightCount - 1)) * (hallW * 0.64);
    const sky = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, hallD * 0.55), glassMat);
    sky.position.set(sx, hallH + 0.62, hallZ);
    g.add(sky);
  }

  // Company color fascia stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(hallW + 0.2, 0.52, 0.18), accentMat);
  stripe.position.set(hallX, hallH - 0.18, hallZ + hallD * 0.5 + 0.06);
  g.add(stripe);

  // Rolling sectional garage doors + overhanging steel canopy
  const doorCount = size === 3 ? 3 : size === 2 ? 2 : 1;
  const doorW = Math.min(3.3, (hallW - 1.6) / doorCount - 0.6);
  const doorH = hallH * 0.68;
  const doorSpan = doorCount * (doorW + 0.7);
  for (let i = 0; i < doorCount; i++) {
    const dx = hallX - doorSpan * 0.5 + (i + 0.5) * (doorW + 0.7);
    const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.16), darkMetal);
    door.position.set(dx, doorH * 0.5 + 0.24, hallZ + hallD * 0.5 + 0.05);
    g.add(door);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.45, 0.18, 1.15), accentMat);
    canopy.position.set(dx, doorH + 0.42, hallZ + hallD * 0.5 + 0.58);
    g.add(canopy);
  }

  // 4. Side Dispatcher Office Wing (right side of garage hall, matching Base HQ)
  const offW = yardW * 0.28;
  const offD = hallD * 0.92;
  const offH = size === 3 ? 4.6 : 3.6;
  const offX = yardW * 0.5 - offW * 0.5 - 0.85;
  const offZ = hallZ + 0.2;

  const office = new THREE.Mesh(new THREE.BoxGeometry(offW, offH, offD), wallMat);
  office.position.set(offX, offH * 0.5 + 0.24, offZ);
  g.add(office);

  const offRoof = new THREE.Mesh(new THREE.BoxGeometry(offW + 0.3, 0.3, offD + 0.3), darkMetal);
  offRoof.position.set(offX, offH + 0.38, offZ);
  g.add(offRoof);

  const offWin = new THREE.Mesh(new THREE.BoxGeometry(offW * 0.72, 1.15, 0.14), glassMat);
  offWin.position.set(offX, offH * 0.62 + 0.24, offZ + offD * 0.5 + 0.04);
  g.add(offWin);

  const acUnit = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.85), concreteMat);
  acUnit.position.set(offX, offH + 0.78, offZ - 0.4);
  g.add(acUnit);

  // 5. Roadside Totem Signboard showing Garage name + Company name (or "À VENDA")
  const signTex = createCompanySignTexture(
    isOwned ? cfg.name : `${cfg.name} (À VENDA)`,
    isOwned ? accentColorHex : '#64748b',
    (state.sizeLevel as 1 | 2 | 3),
  );
  const signX = 5.4;
  const signZ = yardD * 0.5 + 1.0;
  for (const px of [-1.45, 1.45]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 0.18), darkMetal);
    post.position.set(signX + px, 1.72, signZ);
    g.add(post);
  }
  const signFrame = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.35, 0.22), darkMetal);
  signFrame.position.set(signX, 2.75, signZ);
  g.add(signFrame);
  if (signTex) {
    const signFaceMat = new THREE.MeshLambertMaterial({ map: signTex });
    const front = new THREE.Mesh(new THREE.PlaneGeometry(3.38, 1.14), signFaceMat);
    front.position.set(signX, 2.75, signZ + 0.12);
    g.add(front);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(3.38, 1.14), signFaceMat);
    back.position.set(signX, 2.75, signZ - 0.12);
    back.rotation.y = Math.PI;
    g.add(back);
  }
  void companyName;

  // 6. Painted Parking Bays (exact slotsCount unlocked bays, color-coded by slotTier)
  const bayColor = state.slotTier === 3 ? 0x38bdf8 : state.slotTier === 2 ? 0xf59e0b : 0xfef08a;
  const bayLineMat = new THREE.MeshBasicMaterial({ color: bayColor });
  const visibleBays = Math.min(state.slotsCount, bayPositions.length);
  for (let i = 0; i < visibleBays; i++) {
    const bp = bayPositions[i];
    for (const sx of [-1.55, 1.55]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 4.1), bayLineMat);
      line.position.set(bp.x + sx, 0.27, bp.z);
      g.add(line);
    }
    const backStop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 0.14), bayLineMat);
    backStop.position.set(bp.x, 0.27, bp.z - 2.05);
    g.add(backStop);
  }

  // 7. Yard Floodlight Poles + Corner Ornamental Shrubs
  for (const sx of [-1, 1]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6), darkMetal);
    pole.position.set(sx * (yardW * 0.5 - 0.9), 2.8, yardD * 0.5 - 1.1);
    g.add(pole);
    const lamp = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.22, 0.35),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7 }),
    );
    lamp.position.set(sx * (yardW * 0.5 - 0.9), 5.38, yardD * 0.5 - 1.1);
    g.add(lamp);
  }

  return g;
}

export class GarageSystem {
  public readonly group = new THREE.Group();
  public readonly garages: PlacedGarage[] = [];
  public readonly footprints: PlacedBuildingFootprint[] = [];
  private accentColorHex = '#f59e0b';
  private companyName = 'Albuera Express';

  constructor(region: RegionMapData, existingFootprints: PlacedBuildingFootprint[]) {
    this.group.name = 'BuyableGarages';
    const pathfinder = new RoadPathfinder(region);
    const allFootprints = [...existingFootprints];

    for (const cfg of GARAGE_CONFIGS) {
      const nodeId = pathfinder.findNearestConnectedNode(cfg.approxX, cfg.approxZ);
      if (nodeId === null) continue;
      const roadPos = pathfinder.nodes.get(nodeId)!;
      const radius = 16.5; // Reserves space for Large upgraded garage
      const buildingPos = findClearBuildingSpot(region, roadPos, radius, allFootprints, 2.8);
      const rotY = computeRoadFacingRotation(region, buildingPos[0], buildingPos[1]);
      const drivewayLength = Math.hypot(roadPos[0] - buildingPos[0], roadPos[1] - buildingPos[1]);

      const fp: PlacedBuildingFootprint = {
        id: cfg.id,
        name: cfg.name,
        x: buildingPos[0],
        z: buildingPos[1],
        radius,
        nodeId,
      };
      allFootprints.push(fp);
      this.footprints.push(fp);

      const initialState: GarageState = {
        id: cfg.id,
        owned: false,
        sizeLevel: 1,
        slotsCount: 1,
        slotTier: 1,
      };
      const mesh = buildDetailedGarageMesh(
        cfg,
        initialState,
        this.companyName,
        this.accentColorHex,
        drivewayLength,
      );
      mesh.position.set(buildingPos[0], 0, buildingPos[1]);
      mesh.rotation.y = rotY;
      this.group.add(mesh);

      const parkedVehiclesGroup = new THREE.Group();
      parkedVehiclesGroup.name = `GarageFleet-${cfg.id}`;
      parkedVehiclesGroup.position.set(buildingPos[0], 0, buildingPos[1]);
      parkedVehiclesGroup.rotation.y = rotY;
      this.group.add(parkedVehiclesGroup);

      this.garages.push({
        config: cfg,
        buildingPos,
        roadPos,
        rotY,
        drivewayLength,
        mesh,
        parkedVehiclesGroup,
        state: initialState,
      });
    }
  }

  public syncStates(
    states: GarageState[],
    accentColorHex: string,
    companyName = this.companyName,
  ): void {
    this.accentColorHex = accentColorHex;
    this.companyName = companyName;
    for (const placed of this.garages) {
      const st = states.find((s) => s.id === placed.config.id);
      if (!st) continue;
      placed.state = { ...st };
      this.group.remove(placed.mesh);
      disposeObject3D(placed.mesh, new Set([getAsphaltTexture()]));
      const nextMesh = buildDetailedGarageMesh(
        placed.config,
        st,
        this.companyName,
        this.accentColorHex,
        placed.drivewayLength,
      );
      nextMesh.position.set(placed.buildingPos[0], 0, placed.buildingPos[1]);
      nextMesh.rotation.y = placed.rotY;
      placed.mesh = nextMesh;
      this.group.add(nextMesh);
    }
  }

  /**
   * Renders every vehicle assigned to each garage physically parked inside its exact 3D bay!
   */
  public syncParkedVehicles(
    ownedVehicleIds: string[],
    vehicleHomes: string[],
    accentColorHex: string,
  ): void {
    this.accentColorHex = accentColorHex;
    for (const placed of this.garages) {
      while (placed.parkedVehiclesGroup.children.length > 0) {
        const child = placed.parkedVehiclesGroup.children[0];
        placed.parkedVehiclesGroup.remove(child);
        disposeObject3D(child);
      }
      if (!placed.state.owned) continue;

      const assignedSpecs: FleetVehicleSpec[] = [];
      for (let i = 0; i < ownedVehicleIds.length; i++) {
        if ((vehicleHomes[i] ?? 'base-hq') === placed.config.id) {
          assignedSpecs.push(getVehicleSpecById(ownedVehicleIds[i]));
        }
      }

      const { bayPositions } = getGarageYardDims(placed.state.sizeLevel);
      assignedSpecs.forEach((spec, idx) => {
        if (idx >= bayPositions.length) return;
        const bp = bayPositions[idx];
        const built = createVehicleModel(spec.category, spec.implement, this.accentColorHex);
        built.root.position.set(bp.x, 0.3, bp.z);
        built.root.rotation.y = 0; // Parked facing the garage gate (+Z)
        placed.parkedVehiclesGroup.add(built.root);
      });
    }
  }
}
