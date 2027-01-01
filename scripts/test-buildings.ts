/**
 * Automated Building & Routing Verification Suite.
 * Run with `npm test` whenever new buildings/companies/houses are added to verify:
 *   1. Every building is completely outside all road surfaces, shoulders, and waterways.
 *   2. No two buildings overlap each other.
 *   3. Every delivery stop is reachable from the Base HQ via A* and can route back to Base HQ.
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import {
  BASE_HQ_LEVELS,
  canVehicleCarry,
  CARGO_CATEGORIES,
  STARTER_VEHICLE,
  VEHICLE_CATALOG,
  type BaseHqLevel,
  type CargoCategory,
} from '../src/types/logistics.ts';
import type { RegionMapData } from '../src/types/map.ts';
import {
  findClearBuildingSpot,
  measureRoadAndWaterClearance,
  type PlacedBuildingFootprint,
} from '../src/world/BuildingPlacement.ts';
import { getBuildingRadius, LOCATION_SEEDS } from '../src/world/DeliveryLocationsConfig.ts';
import { DeliverySystem } from '../src/world/DeliverySystem.ts';
import { RoadPathfinder } from '../src/world/RoadPathfinder.ts';
import {
  DECORATIVE_HOUSE_RADIUS,
  DECORATIVE_HOUSE_SEEDS,
  resolveDecorativeHouses,
} from '../src/world/TownHousesBuilder.ts';
import { createVehicleModel } from '../src/world/VehicleModelFactory.ts';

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
    const radius = getBuildingRadius(seed.kind, seed.sector);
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

  // Verify A* reachability from Base HQ to every single delivery location (companies, farms, houses) and back
  const base = placed.find((b) => b.id === 'base-hq');
  if (!base) {
    errors.push('Missing base-hq location.');
  } else {
    const stops = placed.filter((b) => b.id !== 'base-hq');
    console.log(`\nValidating A* reachability from Base HQ to all ${stops.length} destinations...`);
    let reachableCount = 0;
    for (const stop of stops) {
      const toRoute = pathfinder.findPath(base.nodeId, stop.nodeId);
      const backRoute = pathfinder.findPath(stop.nodeId, base.nodeId);
      if (!toRoute || toRoute.length < 2 || !backRoute || backRoute.length < 2) {
        errors.push(`Destination unreachable to/from Base HQ: "${stop.name}"`);
      } else {
        reachableCount += 1;
      }
    }
    console.log(`  ✓ All ${reachableCount}/${stops.length} destinations are reachable to & from Base HQ via A*.`);
  }

  // Validate decorative town houses against all roads, waterways, and other buildings
  const decorativeHouses = resolveDecorativeHouses(region, placed);
  console.log(`\nValidating ${decorativeHouses.length} placed decorative houses (from ${DECORATIVE_HOUSE_SEEDS.length} grid candidates)...`);
  if (decorativeHouses.length < 45) {
    errors.push(
      `Expected at least 45 decorative houses placed safely, got ${decorativeHouses.length}.`,
    );
  }
  const allFootprints: PlacedBuildingFootprint[] = [...placed];
  for (const h of decorativeHouses) {
    const clearance = measureRoadAndWaterClearance(region, h.x, h.z, DECORATIVE_HOUSE_RADIUS);
    if (clearance.minClearance < 2.0) {
      errors.push(
        `[${h.id}] Too close to road/water "${clearance.nearestRoadName}" (clearance = ${clearance.minClearance.toFixed(2)} m).`,
      );
    }
    for (const other of allFootprints) {
      const dist = Math.hypot(h.x - other.x, h.z - other.z);
      const minAllowed = DECORATIVE_HOUSE_RADIUS + other.radius + 2.0;
      if (dist < minAllowed) {
        errors.push(`[${h.id}] Overlaps "${other.name}" (dist = ${dist.toFixed(2)} m < ${minAllowed.toFixed(2)} m).`);
      }
    }
    allFootprints.push({
      id: h.id,
      name: h.id,
      x: h.x,
      z: h.z,
      radius: DECORATIVE_HOUSE_RADIUS,
      nodeId: -1,
    });
  }
  console.log(`  ✓ All ${decorativeHouses.length} decorative houses are clear of roads, waterways, and other buildings.`);

  // Validate vehicle, implement & cargo category rules + 3D model construction
  console.log('\nValidating vehicle catalog, implements & cargo categories...');
  const allCargoCategories = Object.keys(CARGO_CATEGORIES) as CargoCategory[];
  for (const cat of allCargoCategories) {
    const supported = VEHICLE_CATALOG.some((v) => canVehicleCarry(v, cat));
    if (!supported) {
      errors.push(`Cargo category "${cat}" has no compatible vehicle/implement in VEHICLE_CATALOG.`);
    }
  }
  if (!canVehicleCarry(STARTER_VEHICLE, 'carga_seca')) {
    errors.push('Starter Furgão must support carga_seca.');
  }
  for (const restricted of ['refrigerado', 'granel', 'perigosos', 'carga_viva', 'container'] as CargoCategory[]) {
    if (canVehicleCarry(STARTER_VEHICLE, restricted)) {
      errors.push(`Starter Furgão (bau_seco) should NOT accept "${restricted}".`);
    }
  }
  for (const spec of VEHICLE_CATALOG) {
    const built = createVehicleModel(spec.category, spec.implement);
    if (built.exterior.children.length === 0) {
      errors.push(`3D model for "${spec.id}" produced an empty mesh group.`);
    }
  }
  console.log(
    `  ✓ Verified ${allCargoCategories.length} cargo categories and ${VEHICLE_CATALOG.length} 3D vehicle+implement models (starter restricted to Furgão Carga Seca).`,
  );

  // Validate cargo rotation, price fluctuation, and parcel/letter animation coverage
  console.log('\nValidating cargo rotation & market price fluctuation...');
  const sim = new DeliverySystem(region, () => {});
  const testVehicles = [
    VEHICLE_CATALOG.find((v) => v.implement === 'bau_seco')!,
    VEHICLE_CATALOG.find((v) => v.implement === 'refrigerado')!,
    VEHICLE_CATALOG.find((v) => v.implement === 'carroceria')!,
    VEHICLE_CATALOG.find((v) => v.implement === 'tanque')!,
    VEHICLE_CATALOG.find((v) => v.implement === 'container')!,
  ];

  let sawParcelAnim = false;
  let sawLetterAnim = false;

  for (const veh of testVehicles) {
    sim.restoreProgress(0, 0);
    sim.setActiveVehicle(veh);
    const round1 = sim.getCargoLoadOptions();
    if (round1.length !== 4) {
      errors.push(`[${veh.id}] Expected 4 cargo options, got ${round1.length}.`);
      continue;
    }
    for (const opt of round1) {
      if (opt.priceDeltaPct < -20 || opt.priceDeltaPct > 35) {
        errors.push(`[${veh.id}/${opt.id}] Price fluctuation ${opt.priceDeltaPct}% out of [-20, 35] range.`);
      }
      if (opt.animationKind === 'parcel') sawParcelAnim = true;
      if (opt.animationKind === 'letter') sawLetterAnim = true;
    }
    const chosen = round1[0];
    sim.startRoute(chosen);
    const round2 = sim.refreshCargoOfferings();
    if (round2.length !== 4) {
      errors.push(`[${veh.id}] Expected 4 rotated cargo options in round 2, got ${round2.length}.`);
    }
    if (round2.some((o) => o.id === chosen.id)) {
      errors.push(`[${veh.id}] Cargo "${chosen.id}" was NOT rotated out on the next round.`);
    }
  }

  if (!sawParcelAnim || !sawLetterAnim) {
    errors.push(`Expected both parcel and letter delivery animations (parcel=${sawParcelAnim}, letter=${sawLetterAnim}).`);
  }

  // Validate specialized counts (37 companies including Padaria do Muzeka, 5 farms) & strict cargo-to-destination matching
  const companyCount = LOCATION_SEEDS.filter((s) => s.kind === 'company').length;
  const farmCount = LOCATION_SEEDS.filter((s) => s.kind === 'farm').length;
  if (companyCount !== 37) errors.push(`Expected 37 specialized companies, got ${companyCount}.`);
  if (farmCount !== 7) errors.push(`Expected 7 unique rural farms/nurseries, got ${farmCount}.`);

  for (const veh of testVehicles) {
    sim.restoreProgress(0, 0);
    sim.setActiveVehicle(veh);
    const opts = sim.refreshCargoOfferings();
    for (const opt of opts) {
      const matched = sim.getMatchingStopsForCargo(opt.id);
      if (matched.length < 2) {
        errors.push(`[${opt.id}] Expected >= 2 specialized destinations, found ${matched.length}.`);
      }
      const forbiddenInHouse = ['granel', 'carga_viva', 'perigosos', 'container'].includes(opt.cargoCategory);
      if (forbiddenInHouse && matched.some((m) => m.kind === 'house')) {
        errors.push(`[${opt.id}] Cargo category "${opt.cargoCategory}" must NEVER route to regular houses.`);
      }
    }
  }

  // Validate 9-level Base HQ progression (1..3 vans, 4..6 mediums, 7..9 heavy carretas)
  const expectedSlots: Record<BaseHqLevel, [number, number, number]> = {
    1: [1, 0, 0],
    2: [2, 0, 0],
    3: [3, 0, 0],
    4: [3, 1, 0],
    5: [3, 2, 0],
    6: [3, 3, 0],
    7: [3, 3, 1],
    8: [3, 3, 2],
    9: [3, 3, 3],
  };
  for (const lvl of [1, 2, 3, 4, 5, 6, 7, 8, 9] as BaseHqLevel[]) {
    const info = BASE_HQ_LEVELS[lvl];
    const [ev, em, eh] = expectedSlots[lvl];
    if (info.vanSlots !== ev || info.mediumSlots !== em || info.heavySlots !== eh) {
      errors.push(`Base HQ Level ${lvl} has wrong slots: got (${info.vanSlots},${info.mediumSlots},${info.heavySlots}).`);
    }
    sim.setBaseLevel(lvl);
  }
  console.log('  ✓ Verified cargo rotation, price fluctuation, logical destinations (no sheep to houses!), and 9-level Base HQ progression.');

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
