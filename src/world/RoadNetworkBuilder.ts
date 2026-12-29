import * as THREE from 'three';
import type { RegionMapData, RoadSegment } from '../types/map';

interface RoadStyle {
  tier: string;
  width: number;
  shoulderWidth: number;
  asphaltColor: number;
  shoulderColor: number;
  yOffset: number;
  hasCenterLine: boolean;
  centerLineColor: number;
  dashLength: number;
  gapLength: number;
}

const ROAD_STYLES: Record<string, RoadStyle> = {
  primary: {
    tier: 'primary',
    width: 13.5,
    shoulderWidth: 16.5,
    asphaltColor: 0x383d47,
    shoulderColor: 0xd96b52, // Subtle Spanish national highway accent edge (N-432)
    yOffset: 0.24,
    hasCenterLine: true,
    centerLineColor: 0xf4f6f8,
    dashLength: 10,
    gapLength: 12,
  },
  secondary: {
    tier: 'secondary',
    width: 10.5,
    shoulderWidth: 13.0,
    asphaltColor: 0x414752,
    shoulderColor: 0xe3a857, // N-432a / N-435 warm accent edge
    yOffset: 0.20,
    hasCenterLine: true,
    centerLineColor: 0xe9edf2,
    dashLength: 8,
    gapLength: 10,
  },
  tertiary: {
    tier: 'tertiary',
    width: 8.8,
    shoulderWidth: 10.8,
    asphaltColor: 0x4a515c,
    shoulderColor: 0x8ea0b5, // BA-006 / EX-363 edge
    yOffset: 0.16,
    hasCenterLine: true,
    centerLineColor: 0xdce2ea,
    dashLength: 7,
    gapLength: 10,
  },
  street: {
    tier: 'street',
    width: 6.4,
    shoulderWidth: 7.8,
    asphaltColor: 0x565e69,
    shoulderColor: 0xb9c0c9,
    yOffset: 0.12,
    hasCenterLine: false,
    centerLineColor: 0xffffff,
    dashLength: 0,
    gapLength: 0,
  },
  service: {
    tier: 'service',
    width: 4.2,
    shoulderWidth: 5.2,
    asphaltColor: 0x676f7a,
    shoulderColor: 0xc5cad0,
    yOffset: 0.08,
    hasCenterLine: false,
    centerLineColor: 0xffffff,
    dashLength: 0,
    gapLength: 0,
  },
};

function classifyRoad(road: RoadSegment): RoadStyle {
  const hw = road.highway;
  if (hw === 'motorway' || hw === 'motorway_link' || hw === 'trunk' || hw === 'trunk_link' || hw === 'primary' || hw === 'primary_link') {
    return ROAD_STYLES.primary;
  }
  if (hw === 'secondary' || hw === 'secondary_link' || road.ref === 'N-432a' || road.ref === 'N-435') {
    return ROAD_STYLES.secondary;
  }
  if (hw === 'tertiary' || hw === 'tertiary_link' || road.ref === 'BA-006' || road.ref === 'EX-363') {
    return ROAD_STYLES.tertiary;
  }
  if (hw === 'service' || hw === 'track') {
    return ROAD_STYLES.service;
  }
  return ROAD_STYLES.street;
}

class MeshAccumulator {
  public readonly positions: number[] = [];

  public addQuad(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    cx: number,
    cz: number,
    dx: number,
    dz: number,
    y: number,
  ): void {
    // Triangle 1: A -> D -> C (CCW when looking from +Y, normal points +Y)
    this.positions.push(ax, y, az, dx, y, dz, cx, y, cz);
    // Triangle 2: A -> C -> B (CCW when looking from +Y, normal points +Y)
    this.positions.push(ax, y, az, cx, y, cz, bx, y, bz);
  }

  public addDisc(cx: number, cz: number, radius: number, y: number, segments = 10): void {
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      const x0 = cx + Math.cos(a0) * radius;
      const z0 = cz + Math.sin(a0) * radius;
      const x1 = cx + Math.cos(a1) * radius;
      const z1 = cz + Math.sin(a1) * radius;
      // CCW from +Y means decreasing angle in XZ (since +Z is down)
      this.positions.push(cx, y, cz, x1, y, z1, x0, y, z0);
    }
  }

  public addSegmentRibbon(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    halfWidth: number,
    y: number,
  ): void {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;

    // Perpendicular unit vector in XZ
    const nx = (-dz / len) * halfWidth;
    const nz = (dx / len) * halfWidth;

    const ax = x0 + nx;
    const az = z0 + nz;
    const bx = x0 - nx;
    const bz = z0 - nz;
    const cx = x1 - nx;
    const cz = z1 - nz;
    const dxp = x1 + nx;
    const dzp = z1 + nz;

    this.addQuad(ax, az, bx, bz, cx, cz, dxp, dzp, y);
  }

  public addDashedLine(
    points: [number, number][],
    halfWidth: number,
    dashLen: number,
    gapLen: number,
    y: number,
  ): void {
    let cyclePos = 0;
    const cycleTotal = dashLen + gapLen;

    for (let i = 0; i < points.length - 1; i++) {
      const [x0, z0] = points[i];
      const [x1, z1] = points[i + 1];
      const segLen = Math.hypot(x1 - x0, z1 - z0);
      if (segLen < 0.2) continue;

      const ux = (x1 - x0) / segLen;
      const uz = (z1 - z0) / segLen;

      let cursor = 0;
      while (cursor < segLen) {
        const inDash = cyclePos < dashLen;
        const remainingInPhase = inDash ? dashLen - cyclePos : cycleTotal - cyclePos;
        const step = Math.min(remainingInPhase, segLen - cursor);

        if (inDash && step > 0.4) {
          const sx = x0 + ux * cursor;
          const sz = z0 + uz * cursor;
          const ex = x0 + ux * (cursor + step);
          const ez = z0 + uz * (cursor + step);
          this.addSegmentRibbon(sx, sz, ex, ez, halfWidth, y);
        }

        cursor += step;
        cyclePos = (cyclePos + step) % cycleTotal;
      }
    }
  }

  public toMesh(color: number, polygonOffsetFactor = 0): THREE.Mesh | null {
    if (this.positions.length === 0) return null;

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geom.computeVertexNormals();

    const mat = new THREE.MeshLambertMaterial({
      color,
      polygonOffset: polygonOffsetFactor !== 0,
      polygonOffsetFactor,
      polygonOffsetUnits: polygonOffsetFactor,
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.receiveShadow = true;
    return mesh;
  }
}

export function createBaseTerrain(region: RegionMapData): THREE.Group {
  const group = new THREE.Group();
  group.name = 'BaseTerrain';

  // Large flat expandable base (12 km x 12 km) ready for neighboring towns & highway expansions
  const groundGeom = new THREE.PlaneGeometry(12000, 12000);
  groundGeom.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshLambertMaterial({
    color: 0xe6e3d5, // Clean warm Extremadura plain tone
  });
  const ground = new THREE.Mesh(groundGeom, groundMat);
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  group.add(ground);

  // Subtle metric reference grid across the expandable world
  const grid = new THREE.GridHelper(10000, 100, 0xcfcbb8, 0xdad6c5);
  grid.position.y = 0.0;
  const gridMat = grid.material as THREE.Material;
  gridMat.transparent = true;
  gridMat.opacity = 0.45;
  group.add(grid);

  // Subtle boundary frame around the currently active La Albuera sector
  const b = region.meta.boundsMeters;
  const borderPoints = [
    new THREE.Vector3(b.minX, 0.04, b.minZ),
    new THREE.Vector3(b.maxX, 0.04, b.minZ),
    new THREE.Vector3(b.maxX, 0.04, b.maxZ),
    new THREE.Vector3(b.minX, 0.04, b.maxZ),
    new THREE.Vector3(b.minX, 0.04, b.minZ),
  ];
  const borderGeom = new THREE.BufferGeometry().setFromPoints(borderPoints);
  const borderMat = new THREE.LineDashedMaterial({
    color: 0x9b9682,
    dashSize: 28,
    gapSize: 18,
    transparent: true,
    opacity: 0.75,
  });
  const borderLine = new THREE.Line(borderGeom, borderMat);
  borderLine.computeLineDistances();
  group.add(borderLine);

  return group;
}

export function createRoadNetworkMesh(region: RegionMapData): THREE.Group {
  const group = new THREE.Group();
  group.name = `RoadNetwork:${region.meta.id}`;

  const tiers = Object.keys(ROAD_STYLES);
  const shouldersByTier = new Map<string, MeshAccumulator>();
  const asphaltByTier = new Map<string, MeshAccumulator>();
  const centerLinesByTier = new Map<string, MeshAccumulator>();

  for (const tier of tiers) {
    shouldersByTier.set(tier, new MeshAccumulator());
    asphaltByTier.set(tier, new MeshAccumulator());
    centerLinesByTier.set(tier, new MeshAccumulator());
  }

  for (const road of region.roads) {
    const style = classifyRoad(road);
    const shoulderAcc = shouldersByTier.get(style.tier)!;
    const asphaltAcc = asphaltByTier.get(style.tier)!;
    const lineAcc = centerLinesByTier.get(style.tier)!;

    const pts = road.points;
    const halfW = style.width * 0.5;
    const halfShoulder = style.shoulderWidth * 0.5;
    const bridgeBoost = road.bridge ? 0.14 : 0;
    const shoulderY = style.yOffset - 0.03 + bridgeBoost;
    const asphaltY = style.yOffset + bridgeBoost;

    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i];
      const [x1, z1] = pts[i + 1];

      shoulderAcc.addSegmentRibbon(x0, z0, x1, z1, halfShoulder, shoulderY);
      asphaltAcc.addSegmentRibbon(x0, z0, x1, z1, halfW, asphaltY);
    }

    // Round caps at every vertex so curves and intersections join seamlessly
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      shoulderAcc.addDisc(x, z, halfShoulder, shoulderY, 10);
      asphaltAcc.addDisc(x, z, halfW, asphaltY, 10);
    }

    if (style.hasCenterLine && road.junction !== 'roundabout') {
      lineAcc.addDashedLine(pts, 0.35, style.dashLength, style.gapLength, asphaltY + 0.03);
    }
  }

  // Emit batched meshes (only ~12 draw calls for the entire town!)
  for (const tier of tiers) {
    const style = ROAD_STYLES[tier];

    const shoulderMesh = shouldersByTier.get(tier)!.toMesh(style.shoulderColor, 1);
    if (shoulderMesh) group.add(shoulderMesh);

    const asphaltMesh = asphaltByTier.get(tier)!.toMesh(style.asphaltColor, -1);
    if (asphaltMesh) group.add(asphaltMesh);

    if (style.hasCenterLine) {
      const lineMesh = centerLinesByTier.get(tier)!.toMesh(style.centerLineColor, -2);
      if (lineMesh) group.add(lineMesh);
    }
  }

  return group;
}
