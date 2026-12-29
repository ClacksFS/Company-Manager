/**
 * Automated Building & Routing Verification Suite.
 * Run with `npm test` whenever new buildings/companies/houses are added to verify:
 *   1. Every building is completely outside all road surfaces, shoulders, and waterways.
 *   2. No two buildings overlap each other.
 *   3. Every delivery stop is reachable from the Base HQ via A* and can route back to Base HQ.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import type { RegionMapData } from '../src/types/map.ts';
import {
  findClearBuildingSpot,
  measureRoadAndWaterClearance,
  type PlacedBuildingFootprint,
} from '../src/world/BuildingPlacement.ts';
import { getBuildingRadius, LOCATION_SEEDS } from '../src/world/DeliveryLocationsConfig.ts';
import { RoadPathfinder } from '../src/world/RoadPathfinder.ts';

async function main() {
  const mapFile = path.resolve('public', 'maps', 'la-albuera.json');
  const raw = await fs.readFile(mapFile, 'utf8');
  const region: RegionMapData = JSON.parse(raw);
  const pathfinder = new RoadPathfinder(region);

  const placed: PlacedBuildingFootprint[] = [];
  const errors: string[] = [];

  console.log(`\nValidating ${LOCATION_SEEDS.length} buildings on "${region.meta.name}"...`);

  for (const seed of LOCATION_SEEDS) {
    const nodeId = pathfinder.findNearestConnectedNode(seed.approxX, seed.approxZ);
    if (nodeId === null) {
      errors.push(`[${seed.name}] Could not find a connected road node near (${seed.approxX}, ${seed.approxZ}).`);
      continue;
    }

    const roadPos = pathfinder.nodes.get(nodeId)!;
    const radius = getBuildingRadius(seed.kind);
    const [bx, bz] = findClearBuildingSpot(region, roadPos, radius, placed, 3.0);

    const clearance = measureRoadAndWaterClearance(region, bx, bz, radius);
    const distToRoadNode = Math.hypot(bx - roadPos[0], bz - roadPos[1]);

    if (clearance.minClearance <= 0) {
      errors.push(
        `[${seed.name}] OVERLAPS road/water "${clearance.nearestRoadName}" (clearance = ${clearance.minClearance.toFixed(2)} m).`,
      );
    } else if (clearance.minClearance < 2.0) {
      errors.push(
        `[${seed.name}] Too close to road/water "${clearance.nearestRoadName}" (clearance = ${clearance.minClearance.toFixed(2)} m < 2.0 m).`,
      );
    }

    for (const other of placed) {
      const dist = Math.hypot(bx - other.x, bz - other.z);
      const minAllowed = radius + other.radius + 2.0;
      if (dist < minAllowed) {
        errors.push(
          `[${seed.name}] Overlaps building "${other.name}" (dist = ${dist.toFixed(2)} m < ${minAllowed.toFixed(2)} m).`,
        );
      }
    }

    placed.push({ id: seed.id, name: seed.name, x: bx, z: bz, radius, nodeId });
    console.log(
      `  ✓ ${seed.name.padEnd(24)} pos=(${bx.toFixed(1)}, ${bz.toFixed(1)})  roadClearance=+${clearance.minClearance.toFixed(2)}m  distToStop=${distToRoadNode.toFixed(1)}m`,
    );
  }

  // Verify A* reachability for the entire delivery loop (Base -> Stop 1 -> ... -> Stop N -> Base)
  const base = placed.find((b) => b.id === 'base-hq');
  if (!base) {
    errors.push('Missing base-hq location.');
  } else {
    const stops = placed.filter((b) => b.id !== 'base-hq');
    const sequence = [base, ...stops, base];
    console.log('\nValidating A* delivery routes...');
    for (let i = 0; i < sequence.length - 1; i++) {
      const from = sequence[i];
      const to = sequence[i + 1];
      const route = pathfinder.findPath(from.nodeId, to.nodeId);
      if (!route || route.length < 2) {
        errors.push(`Route unreachable: "${from.name}" -> "${to.name}"`);
      } else {
        let len = 0;
        for (let k = 0; k < route.length - 1; k++) {
          const a = pathfinder.nodes.get(route[k])!;
          const b = pathfinder.nodes.get(route[k + 1])!;
          len += Math.hypot(b[0] - a[0], b[1] - a[1]);
        }
        console.log(`  ✓ ${from.name} -> ${to.name} (${route.length} nodes, ${Math.round(len)} m)`);
      }
    }
  }

  if (errors.length > 0) {
    console.error('\nBuilding validation FAILED:');
    for (const err of errors) console.error(`  ✗ ${err}`);
    process.exit(1);
  }

  console.log('\nAll building placement and routing checks PASSED!\n');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
