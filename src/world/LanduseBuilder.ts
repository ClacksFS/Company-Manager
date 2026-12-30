import * as THREE from 'three';
import type { LanduseCategory, LandusePolygon, RegionMapData, WaterwaySegment } from '../types/map';
import { createTerrainTextures, type TerrainTextures } from './TerrainTextureFactory';

interface CategoryRenderConfig {
  yOffset: number;
  tileSizeMeters: number;
  textureKey: keyof TerrainTextures;
}

const CATEGORY_CONFIG: Record<LanduseCategory, CategoryRenderConfig> = {
  farmland: { yOffset: -0.065, tileSizeMeters: 140, textureKey: 'farmland' },
  meadow: { yOffset: -0.060, tileSizeMeters: 130, textureKey: 'meadow' },
  scrub: { yOffset: -0.056, tileSizeMeters: 120, textureKey: 'scrub' },
  orchard: { yOffset: -0.052, tileSizeMeters: 110, textureKey: 'orchard' },
  wood: { yOffset: -0.048, tileSizeMeters: 110, textureKey: 'wood' },
  urban: { yOffset: -0.036, tileSizeMeters: 28, textureKey: 'urban' },
  commercial: { yOffset: -0.032, tileSizeMeters: 28, textureKey: 'commercial' },
  industrial: { yOffset: -0.030, tileSizeMeters: 32, textureKey: 'industrial' },
  water: { yOffset: -0.015, tileSizeMeters: 100, textureKey: 'water' },
};

export interface TerrainBuildResult {
  group: THREE.Group;
  gridHelper: THREE.GridHelper;
}

function buildPolygonGeometry(
  polygons: LandusePolygon[],
  y: number,
  tileSizeMeters: number,
): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const uvs: number[] = [];

  for (const poly of polygons) {
    if (poly.points.length < 3) continue;

    // Shape in 2D using (x, -z) so rotating -90 deg around X maps (x, y2d, 0) -> (x, 0, -y2d) = (x, 0, z)
    const shape = new THREE.Shape();
    shape.moveTo(poly.points[0][0], -poly.points[0][1]);
    for (let i = 1; i < poly.points.length; i++) {
      shape.lineTo(poly.points[i][0], -poly.points[i][1]);
    }
    shape.closePath();

    const shapeGeom = new THREE.ShapeGeometry(shape);
    const posAttr = shapeGeom.getAttribute('position');
    const index = shapeGeom.getIndex();

    const emitVertex = (idx: number) => {
      const vx = posAttr.getX(idx);
      const vz = -posAttr.getY(idx);
      positions.push(vx, y, vz);
      uvs.push(vx / tileSizeMeters, vz / tileSizeMeters);
    };

    if (index) {
      const arr = index.array;
      for (let i = 0; i < arr.length; i += 3) {
        // ShapeGeometry emits CCW triangles in XY (+Z normal).
        // Mapping (x, y2d) -> (x, y, -y2d) preserves CCW when viewed from +Y!
        emitVertex(arr[i]);
        emitVertex(arr[i + 1]);
        emitVertex(arr[i + 2]);
      }
    } else {
      for (let i = 0; i < posAttr.count; i++) {
        emitVertex(i);
      }
    }

    shapeGeom.dispose();
  }

  if (positions.length === 0) return null;

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.computeVertexNormals();
  return geom;
}

function buildWaterwayRibbonMesh(
  waterways: WaterwaySegment[],
  texture: THREE.CanvasTexture,
): THREE.Group {
  const waterGroup = new THREE.Group();
  waterGroup.name = 'Waterways';

  const bankPositions: number[] = [];
  const waterPositions: number[] = [];
  const waterUvs: number[] = [];

  const pushQuad = (
    target: number[],
    uvTarget: number[] | null,
    ax: number,
    az: number,
    bx: number,
    bz: number,
    cx: number,
    cz: number,
    dx: number,
    dz: number,
    y: number,
  ) => {
    // CCW from +Y: A -> D -> C and A -> C -> B
    target.push(ax, y, az, dx, y, dz, cx, y, cz);
    target.push(ax, y, az, cx, y, cz, bx, y, bz);
    if (uvTarget) {
      const s = 1 / 60;
      uvTarget.push(ax * s, az * s, dx * s, dz * s, cx * s, cz * s);
      uvTarget.push(ax * s, az * s, cx * s, cz * s, bx * s, bz * s);
    }
  };

  const pushDisc = (
    target: number[],
    uvTarget: number[] | null,
    cx: number,
    cz: number,
    radius: number,
    y: number,
  ) => {
    const segs = 10;
    const s = 1 / 60;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const x0 = cx + Math.cos(a0) * radius;
      const z0 = cz + Math.sin(a0) * radius;
      const x1 = cx + Math.cos(a1) * radius;
      const z1 = cz + Math.sin(a1) * radius;
      target.push(cx, y, cz, x1, y, z1, x0, y, z0);
      if (uvTarget) {
        uvTarget.push(cx * s, cz * s, x1 * s, z1 * s, x0 * s, z0 * s);
      }
    }
  };

  for (const w of waterways) {
    const halfW = w.width * 0.5;
    const halfBank = halfW + 3.0;
    for (let i = 0; i < w.points.length - 1; i++) {
      const [x0, z0] = w.points[i];
      const [x1, z1] = w.points[i + 1];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.1) continue;

      const nx = -dz / len;
      const nz = dx / len;

      pushQuad(
        bankPositions,
        null,
        x0 + nx * halfBank,
        z0 + nz * halfBank,
        x0 - nx * halfBank,
        z0 - nz * halfBank,
        x1 - nx * halfBank,
        z1 - nz * halfBank,
        x1 + nx * halfBank,
        z1 + nz * halfBank,
        -0.022,
      );

      pushQuad(
        waterPositions,
        waterUvs,
        x0 + nx * halfW,
        z0 + nz * halfW,
        x0 - nx * halfW,
        z0 - nz * halfW,
        x1 - nx * halfW,
        z1 - nz * halfW,
        x1 + nx * halfW,
        z1 + nz * halfW,
        -0.012,
      );
    }

    for (const [px, pz] of w.points) {
      pushDisc(bankPositions, null, px, pz, halfBank, -0.022);
      pushDisc(waterPositions, waterUvs, px, pz, halfW, -0.012);
    }
  }

  if (bankPositions.length > 0) {
    const bankGeom = new THREE.BufferGeometry();
    bankGeom.setAttribute('position', new THREE.Float32BufferAttribute(bankPositions, 3));
    bankGeom.computeVertexNormals();
    const bankMat = new THREE.MeshLambertMaterial({ color: 0xa9b894 });
    waterGroup.add(new THREE.Mesh(bankGeom, bankMat));
  }

  if (waterPositions.length > 0) {
    const waterGeom = new THREE.BufferGeometry();
    waterGeom.setAttribute('position', new THREE.Float32BufferAttribute(waterPositions, 3));
    waterGeom.setAttribute('uv', new THREE.Float32BufferAttribute(waterUvs, 2));
    waterGeom.computeVertexNormals();
    const waterMat = new THREE.MeshLambertMaterial({ map: texture });
    waterGroup.add(new THREE.Mesh(waterGeom, waterMat));
  }

  return waterGroup;
}

export function createRealisticTerrain(region: RegionMapData): TerrainBuildResult {
  const group = new THREE.Group();
  group.name = 'RealisticTerrain';

  const textures = createTerrainTextures();

  // Large 12 km x 12 km flat expandable base with organic Extremadura plain texture
  const plainTex = textures.basePlain;
  plainTex.repeat.set(80, 80);

  const groundGeom = new THREE.PlaneGeometry(12000, 12000);
  groundGeom.rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshLambertMaterial({
    map: plainTex,
  });
  const ground = new THREE.Mesh(groundGeom, groundMat);
  ground.position.y = -0.10;
  group.add(ground);

  // Real OpenStreetMap landuse polygons grouped by category (1 draw call per category)
  const polygonsByCategory = new Map<LanduseCategory, LandusePolygon[]>();
  for (const poly of region.landusePolygons ?? []) {
    const list = polygonsByCategory.get(poly.category) ?? [];
    list.push(poly);
    polygonsByCategory.set(poly.category, list);
  }

  for (const [category, polys] of polygonsByCategory.entries()) {
    const cfg = CATEGORY_CONFIG[category];
    const geom = buildPolygonGeometry(polys, cfg.yOffset, cfg.tileSizeMeters);
    if (!geom) continue;
    const mat = new THREE.MeshLambertMaterial({
      map: textures[cfg.textureKey],
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.name = `Landuse:${category}`;
    group.add(mesh);
  }

  // Real OpenStreetMap waterways (Ribera de La Albuera, etc.)
  if (region.waterways && region.waterways.length > 0) {
    group.add(buildWaterwayRibbonMesh(region.waterways, textures.water));
  }

  // Optional build-mode grid (hidden by default; toggle with 'G')
  const gridHelper = new THREE.GridHelper(10000, 100, 0x9b9682, 0xb8b39e);
  gridHelper.position.y = 0.01;
  const gridMat = gridHelper.material as THREE.Material;
  gridMat.transparent = true;
  gridMat.opacity = 0.35;
  gridHelper.visible = false;
  group.add(gridHelper);

  return { group, gridHelper };
}
