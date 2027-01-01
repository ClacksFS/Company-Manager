import * as THREE from 'three';
import type { RegionMapData } from '../types/map.ts';
import {
  computeRoadFacingRotation,
  findClearBuildingSpot,
  measureRoadAndWaterClearance,
  type PlacedBuildingFootprint,
} from './BuildingPlacement.ts';
import {
  buildDetailedSpanishHouseModel,
  type HouseColorVariant,
} from './DetailedBuildingModels.ts';
import { RoadPathfinder } from './RoadPathfinder.ts';

export interface DecorativeHouseSeed {
  id: string;
  approxX: number;
  approxZ: number;
  variant: HouseColorVariant;
}

// Well-spaced residential neighborhoods across La Albuera (generous spacing so houses never feel cramped),
// alternating light blue (3), light green (4), cream (0), ochre (1), and terracotta (2).
const VARIANT_CYCLE: HouseColorVariant[] = [3, 4, 0, 3, 1, 4, 2, 3, 4, 0];
const HOUSE_LOD_WALL_COLORS = [0xf7f4ec, 0xf1d592, 0xe8b49a, 0xbcdff5, 0xc2e6c4];

function buildResidentialSeeds(): DecorativeHouseSeed[] {
  const seeds: DecorativeHouseSeed[] = [];
  let idx = 1;
  // Wider spacing (58m x 56m) so houses breathe nicely across La Albuera's blocks
  for (let z = -195; z <= 305; z += 56) {
    for (let x = -215; x <= 215; x += 58) {
      const jitterX = ((idx * 17) % 15) - 7;
      const jitterZ = ((idx * 23) % 15) - 7;
      seeds.push({
        id: `dec-house-${String(idx).padStart(3, '0')}`,
        approxX: x + jitterX,
        approxZ: z + jitterZ,
        variant: VARIANT_CYCLE[(idx - 1) % VARIANT_CYCLE.length],
      });
      idx += 1;
    }
  }
  return seeds;
}

export const DECORATIVE_HOUSE_SEEDS: DecorativeHouseSeed[] = buildResidentialSeeds();

export const DECORATIVE_HOUSE_RADIUS = 5.0;

export interface ResolvedDecorativeHouse {
  id: string;
  x: number;
  z: number;
  roadX: number;
  roadZ: number;
  variant: HouseColorVariant;
  clearance: number;
}

export function resolveDecorativeHouses(
  region: RegionMapData,
  existingBuildings: PlacedBuildingFootprint[],
): ResolvedDecorativeHouse[] {
  const pathfinder = new RoadPathfinder(region);
  const occupied: PlacedBuildingFootprint[] = [...existingBuildings];
  const resolved: ResolvedDecorativeHouse[] = [];

  for (const seed of DECORATIVE_HOUSE_SEEDS) {
    const nodeId = pathfinder.findNearestConnectedNode(seed.approxX, seed.approxZ);
    if (nodeId === null) continue;
    const roadPos = pathfinder.nodes.get(nodeId)!;

    if (Math.hypot(roadPos[0] - seed.approxX, roadPos[1] - seed.approxZ) > 75) continue;

    const [bx, bz] = findClearBuildingSpot(
      region,
      roadPos,
      DECORATIVE_HOUSE_RADIUS,
      occupied,
      3.0,
    );
    const { minClearance } = measureRoadAndWaterClearance(
      region,
      bx,
      bz,
      DECORATIVE_HOUSE_RADIUS,
    );

    if (minClearance < 2.2) continue;

    // Enforce generous breathing room between neighboring houses so blocks never look cluttered
    let overlaps = false;
    for (const other of occupied) {
      const extraGap = other.id.startsWith('dec-house-') ? 8.5 : 3.5;
      if (Math.hypot(bx - other.x, bz - other.z) < DECORATIVE_HOUSE_RADIUS + other.radius + extraGap) {
        overlaps = true;
        break;
      }
    }
    if (overlaps) continue;

    occupied.push({
      id: seed.id,
      name: seed.id,
      x: bx,
      z: bz,
      radius: DECORATIVE_HOUSE_RADIUS,
      nodeId,
    });

    resolved.push({
      id: seed.id,
      x: bx,
      z: bz,
      roadX: roadPos[0],
      roadZ: roadPos[1],
      variant: seed.variant,
      clearance: minClearance,
    });
  }

  return resolved;
}

export interface LodGroupHandle {
  group: THREE.Group;
  footprints: PlacedBuildingFootprint[];
  updateLod: (cameraPos: THREE.Vector3) => void;
}

/**
 * Builds decorative town houses with per-house 3D camera-distance LOD:
 *  - Houses within ~210m of the camera render in full detail
 *  - Houses farther away (> 235m) automatically drop to 2 GPU-instanced meshes (walls + roofs)
 */
export function createDecorativeHousesMesh(
  region: RegionMapData,
  existingBuildings: PlacedBuildingFootprint[],
): LodGroupHandle {
  const group = new THREE.Group();
  group.name = 'DecorativeHouses';

  const highDetailGroup = new THREE.Group();
  highDetailGroup.name = 'DecorativeHousesHighLOD';

  const lowDetailGroup = new THREE.Group();
  lowDetailGroup.name = 'DecorativeHousesLowLOD';

  const houses = resolveDecorativeHouses(region, existingBuildings);
  const footprints: PlacedBuildingFootprint[] = [];

  const count = Math.max(1, houses.length);
  const wallInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(6.8, 3.4, 5.2),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    count,
  );
  const roofInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(7.3, 1.15, 5.7),
    new THREE.MeshLambertMaterial({ color: 0xb84c35 }),
    count,
  );

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  const entries: Array<{
    highMesh: THREE.Group;
    x: number;
    z: number;
    rotY: number;
    isHigh: boolean;
  }> = [];

  houses.forEach((h, i) => {
    const rotY = computeRoadFacingRotation(region, h.x, h.z);

    const houseGroup = buildDetailedSpanishHouseModel(h.variant);
    houseGroup.position.set(h.x, 0, h.z);
    houseGroup.rotation.y = rotY;
    houseGroup.visible = false;
    highDetailGroup.add(houseGroup);

    dummy.position.set(h.x, 1.7, h.z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wallInstanced.setMatrixAt(i, dummy.matrix);
    color.setHex(HOUSE_LOD_WALL_COLORS[h.variant % HOUSE_LOD_WALL_COLORS.length]);
    wallInstanced.setColorAt(i, color);

    dummy.position.set(h.x, 3.95, h.z);
    dummy.updateMatrix();
    roofInstanced.setMatrixAt(i, dummy.matrix);

    entries.push({ highMesh: houseGroup, x: h.x, z: h.z, rotY, isHigh: false });

    footprints.push({
      id: h.id,
      name: h.id,
      x: h.x,
      z: h.z,
      radius: DECORATIVE_HOUSE_RADIUS,
      nodeId: -1,
    });
  });

  wallInstanced.count = houses.length;
  roofInstanced.count = houses.length;
  wallInstanced.instanceMatrix.needsUpdate = true;
  if (wallInstanced.instanceColor) wallInstanced.instanceColor.needsUpdate = true;
  roofInstanced.instanceMatrix.needsUpdate = true;

  lowDetailGroup.add(wallInstanced, roofInstanced);
  group.add(highDetailGroup, lowDetailGroup);

  return {
    group,
    footprints,
    updateLod(cameraPos: THREE.Vector3) {
      let dirty = false;
      for (let i = 0; i < entries.length; i++) {
        const e = entries[i];
        const dist = Math.hypot(e.x - cameraPos.x, cameraPos.y, e.z - cameraPos.z);
        const wantHigh = e.isHigh ? dist <= 235 : dist <= 205;
        if (wantHigh === e.isHigh) continue;

        e.isHigh = wantHigh;
        e.highMesh.visible = wantHigh;

        dummy.rotation.set(0, e.rotY, 0);
        if (wantHigh) {
          dummy.position.set(e.x, -50, e.z);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          wallInstanced.setMatrixAt(i, dummy.matrix);
          roofInstanced.setMatrixAt(i, dummy.matrix);
        } else {
          dummy.scale.set(1, 1, 1);
          dummy.position.set(e.x, 1.7, e.z);
          dummy.updateMatrix();
          wallInstanced.setMatrixAt(i, dummy.matrix);
          dummy.position.set(e.x, 3.95, e.z);
          dummy.updateMatrix();
          roofInstanced.setMatrixAt(i, dummy.matrix);
        }
        dirty = true;
      }

      if (dirty) {
        wallInstanced.instanceMatrix.needsUpdate = true;
        roofInstanced.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

export interface StreetTreesHandle {
  group: THREE.Group;
  updateLod: (cameraPos: THREE.Vector3) => void;
}

/**
 * Plants lightweight GPU-instanced trees (2 draw calls TOTAL for all trees!) along La Albuera's streets
 * and neighborhoods, automatically hidden when zoomed far out (> 520m) to maximize FPS.
 */
export function createStreetTreesMesh(
  region: RegionMapData,
  allBuildings: PlacedBuildingFootprint[],
): StreetTreesHandle {
  const group = new THREE.Group();
  group.name = 'StreetTrees';

  const placedTrees: Array<{ x: number; z: number; scale: number; rotY: number; colorHex: number }> = [];
  const treeRadius = 1.6;
  const maxTrees = 155;
  const leafPalette = [0x4b7736, 0x5c8c42, 0x3f6b2e];

  let seedCounter = 0;
  for (const road of region.roads) {
    if (placedTrees.length >= maxTrees) break;
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i++) {
      if (placedTrees.length >= maxTrees) break;
      const ax = pts[i][0];
      const az = pts[i][1];
      const bx = pts[i + 1][0];
      const bz = pts[i + 1][1];
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;

      if (Math.hypot(mx, mz) > 460) continue;

      const dx = bx - ax;
      const dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len < 12) continue;

      const nx = -dz / len;
      const nz = dx / len;

      seedCounter += 1;
      const side = seedCounter % 2 === 0 ? 1 : -1;
      const offset = 8.5 + (seedCounter % 3) * 2.2;
      const tx = mx + nx * offset * side;
      const tz = mz + nz * offset * side;

      const { minClearance } = measureRoadAndWaterClearance(region, tx, tz, treeRadius);
      if (minClearance < 1.6) continue;

      let blocked = false;
      for (const b of allBuildings) {
        if (Math.hypot(tx - b.x, tz - b.z) < b.radius + treeRadius + 1.4) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      for (const p of placedTrees) {
        if (Math.hypot(tx - p.x, tz - p.z) < 11.5) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      placedTrees.push({
        x: tx,
        z: tz,
        scale: 0.78 + ((seedCounter * 13) % 5) * 0.1,
        rotY: (seedCounter * 1.37) % (Math.PI * 2),
        colorHex: leafPalette[seedCounter % leafPalette.length],
      });
    }
  }

  const count = Math.max(1, placedTrees.length);
  const trunkInstanced = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.2, 0.3, 1.7, 6),
    new THREE.MeshLambertMaterial({ color: 0x6b4423 }),
    count,
  );
  const canopyInstanced = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.45, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    count,
  );

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  placedTrees.forEach((t, i) => {
    dummy.position.set(t.x, 0.85 * t.scale, t.z);
    dummy.rotation.set(0, t.rotY, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunkInstanced.setMatrixAt(i, dummy.matrix);

    dummy.position.set(t.x, 2.45 * t.scale, t.z);
    dummy.updateMatrix();
    canopyInstanced.setMatrixAt(i, dummy.matrix);
    color.setHex(t.colorHex);
    canopyInstanced.setColorAt(i, color);
  });

  trunkInstanced.count = placedTrees.length;
  canopyInstanced.count = placedTrees.length;
  trunkInstanced.instanceMatrix.needsUpdate = true;
  canopyInstanced.instanceMatrix.needsUpdate = true;
  if (canopyInstanced.instanceColor) canopyInstanced.instanceColor.needsUpdate = true;

  group.add(trunkInstanced, canopyInstanced);

  return {
    group,
    updateLod(cameraPos: THREE.Vector3) {
      group.visible = cameraPos.y <= 480;
    },
  };
}

function distPointToSeg(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const dx = bx - ax;
  const dz = bz - az;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

/**
 * Adds lightweight Andalusian garden walls (muros) and wooden neighborhood fences
 * (4 GPU InstancedMeshes total!) preserving all house-to-house connectors and filling
 * empty urban block edges across La Albuera without ever overlapping existing structures.
 */
export function createNeighborhoodFencesMesh(
  region: RegionMapData,
  houseFootprints: PlacedBuildingFootprint[],
  allBuildings: PlacedBuildingFootprint[] = houseFootprints,
): StreetTreesHandle {
  const group = new THREE.Group();
  group.name = 'NeighborhoodFences';

  const postTransforms: Array<{ x: number; z: number; rotY: number }> = [];
  const railTransforms: Array<{ x: number; z: number; rotY: number; len: number }> = [];
  const wallTransforms: Array<{ x: number; z: number; rotY: number; len: number }> = [];
  const placedSegments: Array<{ ax: number; az: number; bx: number; bz: number }> = [];
  const usedPairs = new Set<string>();

  const pushFenceOrWall = (
    startX: number,
    startZ: number,
    ux: number,
    uz: number,
    span: number,
    isGardenWall: boolean,
  ): void => {
    const endX = startX + ux * span;
    const endZ = startZ + uz * span;
    placedSegments.push({ ax: startX, az: startZ, bx: endX, bz: endZ });

    const midX = startX + ux * (span * 0.5);
    const midZ = startZ + uz * (span * 0.5);
    const rotY = Math.atan2(ux, uz);
    if (isGardenWall) {
      wallTransforms.push({ x: midX, z: midZ, rotY, len: span });
    } else {
      const postCount = Math.max(2, Math.floor(span / 2.6) + 1);
      for (let p = 0; p < postCount; p++) {
        const t = p / (postCount - 1);
        postTransforms.push({
          x: startX + ux * (span * t),
          z: startZ + uz * (span * t),
          rotY,
        });
      }
      railTransforms.push({ x: midX, z: midZ, rotY, len: span });
    }
  };

  // 1. Preserve ALL existing house-to-house walls & fences exactly where they are
  for (let i = 0; i < houseFootprints.length; i++) {
    const a = houseFootprints[i];
    // Connect up to 4 nearby neighboring houses within 12m..58m for richer residential fencing & walls
    const neighbors: Array<{ idx: number; dist: number }> = [];
    for (let j = i + 1; j < houseFootprints.length; j++) {
      const b = houseFootprints[j];
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d >= 12 && d <= 58) {
        neighbors.push({ idx: j, dist: d });
      }
    }
    neighbors.sort((n1, n2) => n1.dist - n2.dist);

    let connected = 0;
    for (const nb of neighbors) {
      if (connected >= 4) break;
      const key = `${i}-${nb.idx}`;
      if (usedPairs.has(key)) continue;

      const b = houseFootprints[nb.idx];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dist = nb.dist;
      const ux = dx / dist;
      const uz = dz / dist;

      // Trim 5.4m from each house center so fence starts right outside each garden wall
      const startX = a.x + ux * 5.4;
      const startZ = a.z + uz * 5.4;
      const span = dist - 10.8;
      if (span < 2.8) continue;

      // Ensure 25%, 50%, and 75% sample points stay clear of roads and waterways
      let clear = true;
      for (const frac of [0.25, 0.5, 0.75]) {
        const sx = startX + ux * (span * frac);
        const sz = startZ + uz * (span * frac);
        if (measureRoadAndWaterClearance(region, sx, sz, 0.8).minClearance < 1.2) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;

      usedPairs.add(key);
      connected += 1;
      pushFenceOrWall(startX, startZ, ux, uz, span, (i + nb.idx) % 2 === 0);
    }
  }

  // 2. Fill empty urban block edges along streets across La Albuera (never overlapping buildings or existing fences!)
  let blockPatternSeq = 0;
  for (const road of region.roads) {
    if (
      road.highway === 'primary' ||
      road.highway === 'trunk' ||
      road.highway === 'motorway' ||
      road.highway === 'primary_link' ||
      road.highway === 'trunk_link'
    ) {
      continue;
    }
    const pts = road.points;
    const roadHalfW = road.highway === 'secondary' || road.highway === 'tertiary' ? 4.0 : 3.0;
    const edgeOffset = roadHalfW + 5.2;

    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0];
      const az = pts[i][1];
      const bx = pts[i + 1][0];
      const bz = pts[i + 1][1];
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;

      // Stay within La Albuera urban neighborhood extent
      if (Math.hypot(mx, mz) > 430) continue;

      const dx = bx - ax;
      const dz = bz - az;
      const segLen = Math.hypot(dx, dz);
      if (segLen < 12) continue;

      const ux = dx / segLen;
      const uz = dz / segLen;
      const nx = -uz;
      const nz = ux;

      // Trim 2.4m at intersections so block corners stay clean
      const usableLen = segLen - 4.8;
      if (usableLen < 6.5) continue;

      const chunks = Math.max(1, Math.round(usableLen / 20));
      const chunkLen = usableLen / chunks;

      for (const side of [1, -1]) {
        for (let c = 0; c < chunks; c++) {
          const distStart = 2.4 + c * chunkLen + 0.9;
          const span = chunkLen - 1.8;
          if (span < 5.5) continue;

          const startX = ax + ux * distStart + nx * edgeOffset * side;
          const startZ = az + uz * distStart + nz * edgeOffset * side;

          let blocked = false;
          for (const frac of [0, 0.25, 0.5, 0.75, 1]) {
            const sx = startX + ux * (span * frac);
            const sz = startZ + uz * (span * frac);

            // Must stay clear of all roads & waterways
            if (measureRoadAndWaterClearance(region, sx, sz, 0.9).minClearance < 1.8) {
              blocked = true;
              break;
            }
            // Must stay clear of ALL buildings (houses, shops, HQ, garages)
            for (const b of allBuildings) {
              if (Math.hypot(sx - b.x, sz - b.z) < b.radius + 2.0) {
                blocked = true;
                break;
              }
            }
            if (blocked) break;

            // Must NEVER overlap or stack on top of any already-placed wall or fence
            for (const seg of placedSegments) {
              if (distPointToSeg(sx, sz, seg.ax, seg.az, seg.bx, seg.bz) < 3.4) {
                blocked = true;
                break;
              }
            }
            if (blocked) break;
          }

          if (blocked) continue;

          pushFenceOrWall(startX, startZ, ux, uz, span, blockPatternSeq % 2 === 0);
          blockPatternSeq += 1;
        }
      }
    }
  }

  const woodMat = new THREE.MeshLambertMaterial({ color: 0x8b6239 });
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xe7dfd1 });
  const wallCapMat = new THREE.MeshLambertMaterial({ color: 0xb95c3c });

  const postInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.14, 0.92, 0.14),
    woodMat,
    Math.max(1, postTransforms.length),
  );
  const railInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.08, 0.11, 1),
    woodMat,
    Math.max(1, railTransforms.length * 2),
  );
  const wallInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.32, 1.15, 1),
    wallMat,
    Math.max(1, wallTransforms.length),
  );
  const wallCapInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.4, 0.12, 1),
    wallCapMat,
    Math.max(1, wallTransforms.length),
  );

  const dummy = new THREE.Object3D();
  postTransforms.forEach((p, i) => {
    dummy.position.set(p.x, 0.46, p.z);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postInst.setMatrixAt(i, dummy.matrix);
  });

  let railIdx = 0;
  for (const r of railTransforms) {
    for (const ry of [0.34, 0.72]) {
      dummy.position.set(r.x, ry, r.z);
      dummy.rotation.set(0, r.rotY, 0);
      dummy.scale.set(1, 1, r.len);
      dummy.updateMatrix();
      railInst.setMatrixAt(railIdx++, dummy.matrix);
    }
  }

  wallTransforms.forEach((w, i) => {
    dummy.position.set(w.x, 0.58, w.z);
    dummy.rotation.set(0, w.rotY, 0);
    dummy.scale.set(1, 1, w.len);
    dummy.updateMatrix();
    wallInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(w.x, 1.2, w.z);
    dummy.updateMatrix();
    wallCapInst.setMatrixAt(i, dummy.matrix);
  });

  postInst.count = postTransforms.length;
  railInst.count = railIdx;
  wallInst.count = wallTransforms.length;
  wallCapInst.count = wallTransforms.length;
  postInst.instanceMatrix.needsUpdate = true;
  railInst.instanceMatrix.needsUpdate = true;
  wallInst.instanceMatrix.needsUpdate = true;
  wallCapInst.instanceMatrix.needsUpdate = true;
  group.add(postInst, railInst, wallInst, wallCapInst);

  return {
    group,
    updateLod(cameraPos: THREE.Vector3) {
      group.visible = cameraPos.y <= 320;
    },
  };
}
