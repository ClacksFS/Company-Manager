/**
 * Reusable OpenStreetMap (Overpass API) road network extractor.
 * Projects WGS84 (lat, lon) into local metric world coordinates (meters)
 * centered on La Albuera (38.7168, -6.8240) so future map expansions
 * align seamlessly in real-world positions.
 *
 * Coordinate system (Three.js top-down):
 *   +X = East, -X = West
 *   -Z = North, +Z = South
 *   +Y = Up
 */

import fs from 'node:fs/promises';
import path from 'node:path';

export const WORLD_ORIGIN = {
  lat: 38.7168,
  lon: -6.8240,
};

// Exact crop matching the reference OpenStreetMap image of La Albuera (Badajoz, Spain)
const REGIONS = {
  'la-albuera': {
    id: 'la-albuera',
    name: 'La Albuera',
    country: 'Spain',
    province: 'Badajoz',
    bbox: {
      south: 38.7062,
      west: -6.8430,
      north: 38.7268,
      east: -6.8058,
    },
  },
};

const INCLUDED_HIGHWAYS = new Set([
  'motorway',
  'motorway_link',
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'unclassified',
  'residential',
  'living_street',
  'service',
  'road',
  'track',
]);

const DEG_TO_RAD = Math.PI / 180;
const EARTH_RADIUS_M = 6378137;
const COS_ORIGIN_LAT = Math.cos(WORLD_ORIGIN.lat * DEG_TO_RAD);

function projectToWorld(lat, lon) {
  const x = (lon - WORLD_ORIGIN.lon) * DEG_TO_RAD * EARTH_RADIUS_M * COS_ORIGIN_LAT;
  const z = -(lat - WORLD_ORIGIN.lat) * DEG_TO_RAD * EARTH_RADIUS_M;
  return [Number(x.toFixed(2)), Number(z.toFixed(2))];
}

function dist2D(a, b) {
  const dx = a[0] - b[0];
  const dz = a[1] - b[1];
  return Math.hypot(dx, dz);
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
];

async function queryOverpass(bbox) {
  const query = `
[out:json][timeout:60];
(
  way["highway"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["landuse"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["natural"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
  way["waterway"](${bbox.south},${bbox.west},${bbox.north},${bbox.east});
);
out body;
>;
out skel qt;
`.trim();

  let lastErr;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      console.log(`Querying Overpass API: ${endpoint}`);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'User-Agent': 'CompanyManagerGame/0.1 (La Albuera Road Extractor)',
        },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} ${res.statusText}`);
      }
      const data = await res.json();
      if (data && Array.isArray(data.elements) && data.elements.length > 0) {
        return data;
      }
      throw new Error('Empty Overpass response');
    } catch (err) {
      console.warn(`Endpoint failed (${endpoint}): ${err.message}`);
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('All Overpass endpoints failed');
}

function polylineMidpoint(points) {
  if (points.length === 0) return { x: 0, z: 0, angle: 0 };
  if (points.length === 1) return { x: points[0][0], z: points[0][1], angle: 0 };

  let total = 0;
  const segLengths = [];
  for (let i = 0; i < points.length - 1; i++) {
    const len = dist2D(points[i], points[i + 1]);
    segLengths.push(len);
    total += len;
  }

  let target = total * 0.5;
  for (let i = 0; i < segLengths.length; i++) {
    if (target <= segLengths[i] || i === segLengths.length - 1) {
      const t = segLengths[i] > 0 ? target / segLengths[i] : 0;
      const a = points[i];
      const b = points[i + 1];
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[1] + (b[1] - a[1]) * t;
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
      return {
        x: Number(x.toFixed(2)),
        z: Number(z.toFixed(2)),
        angle: Number(angle.toFixed(4)),
      };
    }
    target -= segLengths[i];
  }
  return { x: points[0][0], z: points[0][1], angle: 0 };
}

const LANDUSE_CATEGORIES = new Map([
  ['orchard', 'orchard'],
  ['vineyard', 'orchard'],
  ['farmland', 'farmland'],
  ['farmyard', 'farmland'],
  ['meadow', 'meadow'],
  ['grass', 'meadow'],
  ['forest', 'wood'],
  ['wood', 'wood'],
  ['scrub', 'scrub'],
  ['heath', 'scrub'],
  ['grassland', 'meadow'],
  ['residential', 'urban'],
  ['commercial', 'commercial'],
  ['retail', 'commercial'],
  ['industrial', 'industrial'],
  ['water', 'water'],
  ['wetland', 'water'],
  ['basin', 'water'],
  ['reservoir', 'water'],
]);

const WATERWAY_TYPES = new Set(['river', 'stream', 'canal', 'ditch', 'drain']);

function buildRegionData(region, osmData) {
  const nodeMap = new Map();
  const ways = [];

  for (const el of osmData.elements) {
    if (el.type === 'node') {
      nodeMap.set(el.id, projectToWorld(el.lat, el.lon));
    } else if (el.type === 'way') {
      ways.push(el);
    }
  }

  const roads = [];
  const landusePolygons = [];
  const waterways = [];
  const usedNodeIds = new Set();
  const edges = [];

  for (const way of ways) {
    const tags = way.tags || {};

    // 1. Waterways (Ribera de La Albuera, streams, etc.)
    if (tags.waterway && WATERWAY_TYPES.has(tags.waterway)) {
      const points = [];
      for (const nid of way.nodes || []) {
        const pt = nodeMap.get(nid);
        if (pt) points.push(pt);
      }
      if (points.length >= 2) {
        waterways.push({
          id: way.id,
          type: tags.waterway,
          name: tags.name || null,
          width: tags.waterway === 'river' ? 14 : tags.waterway === 'stream' ? 8 : 5,
          points,
        });
      }
      continue;
    }

    // 2. Real landuse & natural terrain polygons (no buildings, no parks/monuments)
    const rawKind = tags.landuse || tags.natural;
    if (rawKind && LANDUSE_CATEGORIES.has(rawKind) && !tags.highway && !tags.building) {
      const nodeIds = way.nodes || [];
      const isClosed = nodeIds.length >= 4 && nodeIds[0] === nodeIds[nodeIds.length - 1];
      if (isClosed) {
        const points = [];
        for (let i = 0; i < nodeIds.length - 1; i++) {
          const pt = nodeMap.get(nodeIds[i]);
          if (pt) points.push(pt);
        }
        if (points.length >= 3) {
          landusePolygons.push({
            id: way.id,
            category: LANDUSE_CATEGORIES.get(rawKind),
            rawKind,
            name: tags.name || null,
            points,
          });
        }
      }
      continue;
    }

    // 3. Road network
    const highway = tags.highway;
    if (!highway || !INCLUDED_HIGHWAYS.has(highway)) continue;
    // Skip unpaved agricultural tracks unless they have a name or ref
    if (highway === 'track' && !tags.name && !tags.ref && tags.surface !== 'asphalt' && tags.surface !== 'paved') {
      continue;
    }

    const points = [];
    const nodeIds = [];
    for (const nid of way.nodes || []) {
      const pt = nodeMap.get(nid);
      if (pt) {
        points.push(pt);
        nodeIds.push(nid);
      }
    }
    if (points.length < 2) continue;

    for (const nid of nodeIds) usedNodeIds.add(nid);

    const oneway = tags.oneway === 'yes' || tags.oneway === '1' || tags.junction === 'roundabout';
    const onewayReverse = tags.oneway === '-1';
    const lanes = tags.lanes ? Number.parseInt(tags.lanes, 10) || null : null;
    const maxspeed = tags.maxspeed ? Number.parseInt(tags.maxspeed, 10) || null : null;

    let totalLen = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const len = dist2D(points[i], points[i + 1]);
      totalLen += len;
      edges.push({
        from: onewayReverse ? nodeIds[i + 1] : nodeIds[i],
        to: onewayReverse ? nodeIds[i] : nodeIds[i + 1],
        roadId: way.id,
        length: Number(len.toFixed(2)),
        oneway: oneway || onewayReverse,
        highway,
      });
    }

    roads.push({
      id: way.id,
      highway,
      name: tags.name || null,
      ref: tags.ref || null,
      oneway: oneway || onewayReverse,
      lanes,
      maxspeed,
      bridge: tags.bridge === 'yes',
      junction: tags.junction || null,
      surface: tags.surface || null,
      length: Number(totalLen.toFixed(2)),
      points,
    });
  }

  // Compute world bounds of the requested bbox
  const [minX, maxZ] = projectToWorld(region.bbox.south, region.bbox.west);
  const [maxX, minZ] = projectToWorld(region.bbox.north, region.bbox.east);

  // Build graph nodes dictionary
  const nodes = {};
  for (const nid of usedNodeIds) {
    nodes[nid] = nodeMap.get(nid);
  }

  // Generate well-spaced highway shield labels (N-432, N-432a, BA-006, EX-363, etc.)
  const highwayLabels = [];
  const labelSpacingByRef = new Map();
  const byRef = new Map();

  for (const r of roads) {
    if (!r.ref) continue;
    const list = byRef.get(r.ref) || [];
    list.push(r);
    byRef.set(r.ref, list);
  }

  for (const [ref, refRoads] of byRef.entries()) {
    // Sort by length descending so we place shields on the main segments first
    const sorted = [...refRoads].sort((a, b) => b.length - a.length);
    const placed = [];
    for (const r of sorted) {
      const mid = polylineMidpoint(r.points);
      // Keep labels inside the crop with a small margin
      if (mid.x < minX + 40 || mid.x > maxX - 40 || mid.z < minZ + 40 || mid.z > maxZ - 40) {
        continue;
      }
      const tooClose = placed.some((p) => Math.hypot(p.x - mid.x, p.z - mid.z) < 420);
      if (!tooClose) {
        placed.push(mid);
        highwayLabels.push({
          ref,
          name: r.name,
          highway: r.highway,
          x: mid.x,
          z: mid.z,
          angle: mid.angle,
        });
      }
    }
    labelSpacingByRef.set(ref, placed.length);
  }

  // Generate street name labels (deduplicated by name, placed on longest segment)
  const streetLabels = [];
  const longestByStreetName = new Map();
  for (const r of roads) {
    if (!r.name) continue;
    const prev = longestByStreetName.get(r.name);
    if (!prev || r.length > prev.length) {
      longestByStreetName.set(r.name, r);
    }
  }
  for (const [name, r] of longestByStreetName.entries()) {
    const mid = polylineMidpoint(r.points);
    if (mid.x < minX + 20 || mid.x > maxX - 20 || mid.z < minZ + 20 || mid.z > maxZ - 20) {
      continue;
    }
    streetLabels.push({
      name,
      ref: r.ref,
      highway: r.highway,
      x: mid.x,
      z: mid.z,
      angle: mid.angle,
    });
  }

  return {
    meta: {
      id: region.id,
      name: region.name,
      country: region.country,
      province: region.province,
      source: 'OpenStreetMap contributors (ODbL)',
      extractedAt: new Date().toISOString(),
      worldOrigin: WORLD_ORIGIN,
      bbox: region.bbox,
      boundsMeters: {
        minX: Number(minX.toFixed(2)),
        maxX: Number(maxX.toFixed(2)),
        minZ: Number(minZ.toFixed(2)),
        maxZ: Number(maxZ.toFixed(2)),
        width: Number((maxX - minX).toFixed(2)),
        height: Number((maxZ - minZ).toFixed(2)),
      },
      stats: {
        roadSegments: roads.length,
        graphNodes: usedNodeIds.size,
        graphEdges: edges.length,
        landusePolygons: landusePolygons.length,
        waterways: waterways.length,
        highwayRefs: Array.from(byRef.keys()),
        highwayLabels: highwayLabels.length,
        streetLabels: streetLabels.length,
      },
    },
    roads,
    landusePolygons,
    waterways,
    highwayLabels,
    streetLabels,
    graph: {
      nodes,
      edges,
    },
  };
}

async function main() {
  const regionId = process.argv[2] || 'la-albuera';
  const region = REGIONS[regionId];
  if (!region) {
    throw new Error(`Unknown region "${regionId}". Available: ${Object.keys(REGIONS).join(', ')}`);
  }

  const osmData = await queryOverpass(region.bbox);
  const regionData = buildRegionData(region, osmData);

  const outDir = path.resolve('public', 'maps');
  await fs.mkdir(outDir, { recursive: true });

  const outFile = path.join(outDir, `${region.id}.json`);
  await fs.writeFile(outFile, JSON.stringify(regionData), 'utf8');

  const manifestFile = path.join(outDir, 'manifest.json');
  const manifest = {
    worldOrigin: WORLD_ORIGIN,
    regions: [
      {
        id: region.id,
        name: region.name,
        file: `/maps/${region.id}.json`,
        unlocked: true,
        boundsMeters: regionData.meta.boundsMeters,
      },
    ],
  };
  await fs.writeFile(manifestFile, JSON.stringify(manifest, null, 2), 'utf8');

  console.log(`Saved ${outFile}`);
  console.log('Stats:', JSON.stringify(regionData.meta.stats, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
