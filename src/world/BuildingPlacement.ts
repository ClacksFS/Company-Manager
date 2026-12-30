import type { RegionMapData, RoadSegment } from '../types/map';

export interface PlacedBuildingFootprint {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  nodeId: number;
}

export interface RoadClearanceResult {
  minClearance: number; // positive = outside all roads, negative = overlapping road
  nearestRoadId: number | null;
  nearestRoadName: string | null;
}

/**
 * Matches the shoulder half-widths in RoadNetworkBuilder.ts so clearance checks
 * guarantee buildings never touch asphalt or road shoulders.
 */
export function getRoadShoulderHalfWidth(road: RoadSegment): number {
  const hw = road.highway;
  if (
    hw === 'motorway' ||
    hw === 'motorway_link' ||
    hw === 'trunk' ||
    hw === 'trunk_link' ||
    hw === 'primary' ||
    hw === 'primary_link'
  ) {
    return 16.5 * 0.5;
  }
  if (hw === 'secondary' || hw === 'secondary_link' || road.ref === 'N-432a' || road.ref === 'N-435') {
    return 13.0 * 0.5;
  }
  if (hw === 'tertiary' || hw === 'tertiary_link' || road.ref === 'BA-006' || road.ref === 'EX-363') {
    return 10.8 * 0.5;
  }
  if (hw === 'service' || hw === 'track') {
    return 5.2 * 0.5;
  }
  return 7.8 * 0.5;
}

export function pointToSegmentDistance(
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
  let t = ((px - ax) * dx + (pz - az) * dz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const cx = ax + dx * t;
  const cz = az + dz * t;
  return Math.hypot(px - cx, pz - cz);
}

/**
 * Computes the exact Y-rotation (radians) so a building's +Z front facade faces
 * strictly perpendicular (90°) toward the closest point on the nearest road segment.
 * Prevents buildings and houses from looking crooked near intersections or curves.
 */
export function computeRoadFacingRotation(
  region: RegionMapData,
  bx: number,
  bz: number,
): number {
  let bestDist = Infinity;
  let bestCx = bx;
  let bestCz = bz + 1;

  for (const road of region.roads) {
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const ax = pts[i][0];
      const az = pts[i][1];
      const ex = pts[i + 1][0];
      const ez = pts[i + 1][1];
      const dx = ex - ax;
      const dz = ez - az;
      const lenSq = dx * dx + dz * dz;
      let t = 0;
      if (lenSq > 1e-6) {
        t = ((bx - ax) * dx + (bz - az) * dz) / lenSq;
        if (t < 0) t = 0;
        else if (t > 1) t = 1;
      }
      const cx = ax + dx * t;
      const cz = az + dz * t;
      const d = Math.hypot(bx - cx, bz - cz);
      if (d < bestDist) {
        bestDist = d;
        bestCx = cx;
        bestCz = cz;
      }
    }
  }

  return Math.atan2(bestCx - bx, bestCz - bz);
}

/**
 * Measures the minimum signed clearance from a circular building footprint
 * to every road segment and waterway in the region.
 * Positive = completely clear; <= 0 = touching or overlapping a road/river.
 */
export function measureRoadAndWaterClearance(
  region: RegionMapData,
  x: number,
  z: number,
  buildingRadius: number,
): RoadClearanceResult {
  let minClearance = Infinity;
  let nearestRoadId: number | null = null;
  let nearestRoadName: string | null = null;

  for (const road of region.roads) {
    const halfW = getRoadShoulderHalfWidth(road);
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const dist = pointToSegmentDistance(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      const clearance = dist - halfW - buildingRadius;
      if (clearance < minClearance) {
        minClearance = clearance;
        nearestRoadId = road.id;
        nearestRoadName = road.name || road.ref || road.highway;
      }
    }
  }

  for (const water of region.waterways ?? []) {
    const halfBank = water.width * 0.5 + 3.0;
    const pts = water.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const dist = pointToSegmentDistance(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
      const clearance = dist - halfBank - buildingRadius;
      if (clearance < minClearance) {
        minClearance = clearance;
        nearestRoadId = water.id;
        nearestRoadName = water.name || water.type;
      }
    }
  }

  return { minClearance, nearestRoadId, nearestRoadName };
}

/**
 * Automatically finds the closest valid building position next to a road node
 * that has at least `minMargin` meters of clearance from ALL roads, waterways,
 * and already-placed buildings.
 */
export function findClearBuildingSpot(
  region: RegionMapData,
  roadPos: [number, number],
  buildingRadius: number,
  existingBuildings: PlacedBuildingFootprint[],
  minMargin = 3.0,
): [number, number] {
  const [rx, rz] = roadPos;
  const radii = [10, 12, 14, 16, 18, 21, 24, 28, 32, 38, 45, 54, 64, 76, 90];
  const angleSteps = 24;

  let bestCandidate: [number, number] | null = null;
  let bestScore = -Infinity;

  for (const r of radii) {
    for (let i = 0; i < angleSteps; i++) {
      const angle = (i / angleSteps) * Math.PI * 2;
      const cx = rx + Math.cos(angle) * r;
      const cz = rz + Math.sin(angle) * r;

      const { minClearance } = measureRoadAndWaterClearance(region, cx, cz, buildingRadius);
      if (minClearance < minMargin) continue;

      let overlapsOther = false;
      for (const other of existingBuildings) {
        const d = Math.hypot(cx - other.x, cz - other.z);
        if (d < buildingRadius + other.radius + 4.0) {
          overlapsOther = true;
          break;
        }
      }
      if (overlapsOther) continue;

      // Prefer spots close to the delivery road node while still comfortably clear of all roads
      const score = Math.min(minClearance, 8) * 2 - r;
      if (score > bestScore) {
        bestScore = score;
        bestCandidate = [Number(cx.toFixed(2)), Number(cz.toFixed(2))];
      }
    }
    if (bestCandidate) {
      return bestCandidate;
    }
  }

  // Fallback: pick whichever angle at 45m has maximum clearance
  let fallback: [number, number] = [rx + 35, rz + 35];
  let maxClear = -Infinity;
  for (let i = 0; i < angleSteps; i++) {
    const angle = (i / angleSteps) * Math.PI * 2;
    const cx = rx + Math.cos(angle) * 45;
    const cz = rz + Math.sin(angle) * 45;
    const { minClearance } = measureRoadAndWaterClearance(region, cx, cz, buildingRadius);
    if (minClearance > maxClear) {
      maxClear = minClearance;
      fallback = [Number(cx.toFixed(2)), Number(cz.toFixed(2))];
    }
  }
  return fallback;
}
