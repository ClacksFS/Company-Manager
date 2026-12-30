import * as THREE from 'three';
import type { RegionMapData } from '../types/map.ts';
import {
  findClearBuildingSpot,
  measureRoadAndWaterClearance,
  type PlacedBuildingFootprint,
} from './BuildingPlacement.ts';
import { RoadPathfinder } from './RoadPathfinder.ts';

export interface DecorativeHouseSeed {
  id: string;
  approxX: number;
  approxZ: number;
  variant: 0 | 1 | 2;
}

// 18 well-spaced decorative houses across La Albuera's urban blocks
// (intentionally modest count so plenty of room remains for future companies)
export const DECORATIVE_HOUSE_SEEDS: DecorativeHouseSeed[] = [
  { id: 'dec-house-01', approxX: -120, approxZ: -115, variant: 0 },
  { id: 'dec-house-02', approxX: -45, approxZ: -145, variant: 1 },
  { id: 'dec-house-03', approxX: 35, approxZ: -135, variant: 2 },
  { id: 'dec-house-04', approxX: 95, approxZ: -95, variant: 0 },
  { id: 'dec-house-05', approxX: -165, approxZ: -45, variant: 1 },
  { id: 'dec-house-06', approxX: -75, approxZ: -55, variant: 2 },
  { id: 'dec-house-07', approxX: 25, approxZ: -45, variant: 0 },
  { id: 'dec-house-08', approxX: 115, approxZ: -20, variant: 1 },
  { id: 'dec-house-09', approxX: -145, approxZ: 35, variant: 2 },
  { id: 'dec-house-10', approxX: -35, approxZ: 25, variant: 0 },
  { id: 'dec-house-11', approxX: 65, approxZ: 45, variant: 1 },
  { id: 'dec-house-12', approxX: 145, approxZ: 85, variant: 2 },
  { id: 'dec-house-13', approxX: -65, approxZ: 125, variant: 0 },
  { id: 'dec-house-14', approxX: 15, approxZ: 145, variant: 1 },
  { id: 'dec-house-15', approxX: 105, approxZ: 175, variant: 2 },
  { id: 'dec-house-16', approxX: -45, approxZ: 225, variant: 0 },
  { id: 'dec-house-17', approxX: 15, approxZ: 255, variant: 1 },
  { id: 'dec-house-18', approxX: 120, approxZ: 270, variant: 2 },
];

export const DECORATIVE_HOUSE_RADIUS = 5.0;

export interface ResolvedDecorativeHouse {
  id: string;
  x: number;
  z: number;
  roadX: number;
  roadZ: number;
  variant: 0 | 1 | 2;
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

    const [bx, bz] = findClearBuildingSpot(
      region,
      roadPos,
      DECORATIVE_HOUSE_RADIUS,
      occupied,
      3.2,
    );
    const { minClearance } = measureRoadAndWaterClearance(
      region,
      bx,
      bz,
      DECORATIVE_HOUSE_RADIUS,
    );

    // Extra safety guard: never place a house if clearance is not strictly positive
    if (minClearance < 2.2) continue;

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

export function createDecorativeHousesMesh(
  region: RegionMapData,
  existingBuildings: PlacedBuildingFootprint[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = 'DecorativeHouses';

  const houses = resolveDecorativeHouses(region, existingBuildings);

  // Shared lightweight geometries & Extremadura-inspired palette
  const wallGeoms = [
    new THREE.BoxGeometry(6.2, 3.2, 5.4),
    new THREE.BoxGeometry(6.8, 3.5, 5.8),
    new THREE.BoxGeometry(5.8, 3.0, 5.2),
  ];
  const roofGeoms = [
    new THREE.ConeGeometry(4.8, 1.8, 4),
    new THREE.ConeGeometry(5.2, 2.0, 4),
    new THREE.ConeGeometry(4.5, 1.7, 4),
  ];
  const wallMats = [
    new THREE.MeshLambertMaterial({ color: 0xf7f4ec }),
    new THREE.MeshLambertMaterial({ color: 0xf2eadc }),
    new THREE.MeshLambertMaterial({ color: 0xede7d9 }),
  ];
  const roofMats = [
    new THREE.MeshLambertMaterial({ color: 0xc25d42 }),
    new THREE.MeshLambertMaterial({ color: 0xb5533a }),
    new THREE.MeshLambertMaterial({ color: 0xcf6c4a }),
  ];
  const doorGeom = new THREE.BoxGeometry(1.1, 1.9, 0.22);
  const doorMat = new THREE.MeshLambertMaterial({ color: 0x7a4c32 });

  for (const h of houses) {
    const houseGroup = new THREE.Group();
    const v = h.variant;

    const wallH = v === 0 ? 3.2 : v === 1 ? 3.5 : 3.0;
    const depth = v === 0 ? 5.4 : v === 1 ? 5.8 : 5.2;

    const walls = new THREE.Mesh(wallGeoms[v], wallMats[v]);
    walls.position.y = wallH * 0.5;
    houseGroup.add(walls);

    const roof = new THREE.Mesh(roofGeoms[v], roofMats[v]);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = wallH + (v === 1 ? 0.95 : 0.85);
    houseGroup.add(roof);

    const door = new THREE.Mesh(doorGeom, doorMat);
    door.position.set(0, 0.95, depth * 0.5 + 0.05);
    houseGroup.add(door);

    houseGroup.position.set(h.x, 0, h.z);
    houseGroup.rotation.y = Math.atan2(h.roadX - h.x, h.roadZ - h.z);
    group.add(houseGroup);
  }

  return group;
}
