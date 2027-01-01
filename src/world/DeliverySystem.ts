import * as THREE from 'three';
import {
  canVehicleCarry,
  STARTER_VEHICLE,
  type BaseHqLevel,
  type CargoCategory,
  type FleetVehicleSpec,
} from '../types/logistics.ts';
import type { RegionMapData } from '../types/map.ts';
import {
  computeRoadFacingRotation,
  findClearBuildingSpot,
  type PlacedBuildingFootprint,
} from './BuildingPlacement.ts';
import {
  getBuildingRadius,
  LOCATION_SEEDS,
  type LocationKind,
  type LocationSeed,
} from './DeliveryLocationsConfig.ts';
import {
  buildDetailedBaseHqModel,
  buildDetailedCompanyModel,
  buildDetailedFarmModel,
  buildDetailedSpanishHouseModel,
  buildDetailedSupermarketModel,
  createCompanySignTexture,
  type AnimatedTractor,
} from './DetailedBuildingModels.ts';
import { disposeObject3D } from '../utils/disposeThree.ts';
import { RoadPathfinder } from './RoadPathfinder.ts';
import { getAsphaltTexture, getStuccoWallTexture } from './TerrainTextureFactory.ts';
import { createVehicleModel } from './VehicleModelFactory.ts';

export type { LocationKind };

export interface DeliveryLocation {
  id: string;
  name: string;
  subtitle: string;
  kind: LocationKind;
  sector?: LocationSeed['sector'];
  reward: number;
  acceptedCargoIds: string[];
  nodeId: number;
  roadPos: [number, number];
  buildingPos: [number, number];
  mesh: THREE.Group;
}

export type VanState = 'waiting_load_at_base' | 'driving' | 'arrived_delivery' | 'delivering';

export type DeliveryAnimationKind = 'parcel' | 'letter';
export type DestinationKind = 'house' | 'company' | 'farm';

export interface CargoLoadOption {
  id: string;
  label: string;
  description: string;
  icon: string;
  cargoCategory: CargoCategory;
  animationKind: DeliveryAnimationKind;
  allowedDestinations: DestinationKind[];
  destinationSummary: string;
  totalWeightKg: number;
  baseRewardPerStop: number;
  priceDeltaPct: number; // e.g. +24 or -12
  rewardPerStop: number;
  totalReward: number;
  stopsCount: number;
}

export interface VanCameraAnchor {
  position: THREE.Vector3;
  headingRad: number; // atan2(dx, dz) where +Z is forward
  speed: number;
}

export interface DeliverySnapshot {
  state: VanState;
  currentTarget: DeliveryLocation;
  remainingMeters: number;
  money: number;
  completedDeliveries: number;
  stopIndex: number;
  totalStops: number;
  deliveryProgress: number; // 0..1 during delivery/loading animation
}

function lerpAngle(current: number, target: number, t: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * t;
}

function getSpeedForHighway(highway: string): number {
  switch (highway) {
    case 'motorway':
    case 'trunk':
    case 'primary':
      return 24;
    case 'secondary':
    case 'primary_link':
    case 'secondary_link':
      return 19;
    case 'tertiary':
    case 'tertiary_link':
      return 16;
    default:
      return 13.5;
  }
}

function getCompanyColorVariant(seedId: string): 0 | 1 | 2 {
  let hash = 0;
  for (let i = 0; i < seedId.length; i++) {
    hash = (hash * 31 + seedId.charCodeAt(i)) | 0;
  }
  return (Math.abs(hash) % 3) as 0 | 1 | 2;
}

function createLocationBuilding(
  seed: LocationSeed,
  baseLevel: BaseHqLevel = 1,
  drivewayLength = 12,
  tractorsOut: AnimatedTractor[] = [],
  companyName = 'Albuera Express',
  accentColorHex = '#f59e0b',
): {
  group: THREE.Group;
  accentMat?: THREE.MeshLambertMaterial;
  signFrontMat?: THREE.MeshLambertMaterial;
} {
  if (seed.kind === 'base') {
    return buildDetailedBaseHqModel(baseLevel, companyName, accentColorHex, drivewayLength);
  }

  if (seed.kind === 'farm') {
    return { group: buildDetailedFarmModel(seed.farmStyle ?? 'olivos', drivewayLength, tractorsOut) };
  }

  if (seed.kind === 'company' && seed.sector === 'supermercado') {
    return { group: buildDetailedSupermarketModel(seed.accentHex ?? 0x0f9f6e) };
  }

  if (seed.kind === 'company') {
    return {
      group: buildDetailedCompanyModel(
        seed.sector,
        seed.accentHex ?? 0xf59e0b,
        getCompanyColorVariant(seed.id),
      ),
    };
  }

  return { group: buildDetailedSpanishHouseModel(seed.id.endsWith('lopez') ? 1 : 0) };
}

export class DeliverySystem {
  public readonly group = new THREE.Group();
  public readonly locations: DeliveryLocation[] = [];
  private activeVehicle: FleetVehicleSpec = STARTER_VEHICLE;
  private baseLevel: BaseHqLevel = 1;
  private companyName = 'Albuera Express';
  private companyColorHex = '#f59e0b';
  private isInteriorMode = false;
  private readonly pathfinder: RoadPathfinder;
  private readonly baseLocation: DeliveryLocation;
  private readonly deliveryStops: DeliveryLocation[] = [];
  private activeRouteStops: DeliveryLocation[] = [];

  private readonly vanGroup = new THREE.Group();
  private vanRoot: THREE.Group;
  private vanExterior: THREE.Group;
  private vanPaintMat: THREE.MeshLambertMaterial;
  private readonly headlightRig = new THREE.Group();
  private readonly headlightSpot: THREE.SpotLight;
  private readonly headlightTarget = new THREE.Object3D();
  private readonly headlightBeamMat: THREE.MeshBasicMaterial;
  private readonly parkedFleetGroup = new THREE.Group();
  private readonly animatedTractors: AnimatedTractor[] = [];
  private readonly lowDetailBuildingsGroup = new THREE.Group();
  private lodPadMesh: THREE.InstancedMesh | null = null;
  private lodBodyMesh: THREE.InstancedMesh | null = null;
  private readonly lodEntries: Array<{
    loc: DeliveryLocation;
    padW: number;
    padD: number;
    bodyW: number;
    bodyH: number;
    bodyD: number;
    rotY: number;
    isHigh: boolean;
  }> = [];
  private readonly lodDummy = new THREE.Object3D();
  private ownedVehicleSpecs: FleetVehicleSpec[] = [];
  private baseAccentMat: THREE.MeshLambertMaterial | null = null;
  private baseSignMat: THREE.MeshLambertMaterial | null = null;
  private readonly targetBeacon: THREE.Mesh;
  private routeLine: THREE.Line | null = null;

  private state: VanState = 'waiting_load_at_base';
  private isVisitTrip = false;
  private scheduledVisitLocationId: string | null = null;
  private onVisitArrivedCallback: ((location: DeliveryLocation) => void) | null = null;
  private onScheduledVisitChangedCallback: ((locationId: string | null) => void) | null = null;
  private stopIndex = 0; // 0..deliveryStops.length-1, or -1 when returning to base
  private currentTarget: DeliveryLocation;

  private currentPath: number[] = [];
  private pathSegmentIdx = 0;
  private segmentProgress = 0;
  private segmentLength = 1;
  private currentSpeed = 14;
  private headingRad = 0;

  private money = 0;
  private completedDeliveries = 0;
  private activeCargoOption: CargoLoadOption | null = null;
  private lastCompletedCargoId: string | null = null;
  private currentOfferings: CargoLoadOption[] = [];
  private actionTimer = 0;
  private readonly deliveryDuration = 1.9;
  private beaconPulse = 0;

  private readonly onSnapshot: (snap: DeliverySnapshot) => void;
  private onDeliveryCompletedCallback: ((location: DeliveryLocation) => void) | null = null;
  private lastUiEmit = 0;
  private readonly reusableAnchor: VanCameraAnchor = {
    position: new THREE.Vector3(),
    headingRad: 0,
    speed: 0,
  };

  constructor(region: RegionMapData, onSnapshot: (snap: DeliverySnapshot) => void) {
    this.group.name = 'DeliverySystem';
    this.pathfinder = new RoadPathfinder(region);
    this.onSnapshot = onSnapshot;

    // 1. Place Base + test delivery locations safely OUTSIDE all roads, shoulders, and waterways
    const placedFootprints: PlacedBuildingFootprint[] = [];
    for (const seed of LOCATION_SEEDS) {
      const nodeId = this.pathfinder.findNearestConnectedNode(seed.approxX, seed.approxZ);
      if (nodeId === null) continue;
      const roadPos = this.pathfinder.nodes.get(nodeId)!;
      const radius = getBuildingRadius(seed.kind, seed.sector);
      const buildingPos = findClearBuildingSpot(region, roadPos, radius, placedFootprints, 3.0);

      placedFootprints.push({
        id: seed.id,
        name: seed.name,
        x: buildingPos[0],
        z: buildingPos[1],
        radius,
        nodeId,
      });

      const distToRoad = Math.hypot(
        roadPos[0] - buildingPos[0],
        roadPos[1] - buildingPos[1],
      );
      const built = createLocationBuilding(
        seed,
        1,
        distToRoad,
        this.animatedTractors,
        this.companyName,
        this.companyColorHex,
      );
      const mesh = built.group;
      if (seed.kind === 'base') {
        if (built.accentMat) this.baseAccentMat = built.accentMat;
        if (built.signFrontMat) this.baseSignMat = built.signFrontMat;
      }
      mesh.position.set(buildingPos[0], 0, buildingPos[1]);
      // Align facade strictly perpendicular (90°) to the nearest road segment
      mesh.rotation.y = computeRoadFacingRotation(region, buildingPos[0], buildingPos[1]);
      this.group.add(mesh);

      const loc: DeliveryLocation = {
        id: seed.id,
        name: seed.name,
        subtitle: seed.subtitle,
        kind: seed.kind,
        sector: seed.sector,
        reward: seed.reward,
        acceptedCargoIds: seed.acceptedCargoIds ?? [],
        nodeId,
        roadPos,
        buildingPos,
        mesh,
      };
      this.locations.push(loc);
    }

    // Build ultra-lightweight per-building far-LOD proxies for companies & farms (2 instanced meshes total)
    const lodTargets = this.locations.filter((l) => l.kind === 'company' || l.kind === 'farm');
    const lodCount = Math.max(1, lodTargets.length);
    const lodPadMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.25, 1),
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      lodCount,
    );
    const lodBodyMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      lodCount,
    );
    const lodColor = new THREE.Color();
    lodTargets.forEach((loc, i) => {
      const rotY = loc.mesh.rotation.y;
      const isSuper = loc.sector === 'supermercado';
      const isFarm = loc.kind === 'farm';
      const padW = isFarm ? 26 : isSuper ? 24 : 15;
      const padD = isFarm ? 20 : isSuper ? 18 : 11.5;
      const bodyW = isFarm ? 11 : isSuper ? 18 : 11;
      const bodyH = isFarm ? 4.4 : isSuper ? 5.2 : 4.5;
      const bodyD = isFarm ? 7 : isSuper ? 9.5 : 5.6;

      // Start hidden in high detail and visible in low-LOD proxy until camera approaches
      loc.mesh.visible = false;

      this.lodDummy.position.set(loc.buildingPos[0], 0.14, loc.buildingPos[1]);
      this.lodDummy.rotation.set(0, rotY, 0);
      this.lodDummy.scale.set(padW, 1, padD);
      this.lodDummy.updateMatrix();
      lodPadMesh.setMatrixAt(i, this.lodDummy.matrix);
      lodColor.setHex(isFarm ? 0x8ea352 : 0x4b5563);
      lodPadMesh.setColorAt(i, lodColor);

      this.lodDummy.position.set(loc.buildingPos[0], bodyH * 0.5 + 0.25, loc.buildingPos[1]);
      this.lodDummy.scale.set(bodyW, bodyH, bodyD);
      this.lodDummy.updateMatrix();
      lodBodyMesh.setMatrixAt(i, this.lodDummy.matrix);
      const seedMatch = LOCATION_SEEDS.find((s) => s.id === loc.id);
      lodColor.setHex(isFarm ? 0xb85a3a : seedMatch?.accentHex ?? 0xe2e8f0);
      lodBodyMesh.setColorAt(i, lodColor);

      this.lodEntries.push({ loc, padW, padD, bodyW, bodyH, bodyD, rotY, isHigh: false });
    });
    lodPadMesh.count = lodTargets.length;
    lodBodyMesh.count = lodTargets.length;
    lodPadMesh.instanceMatrix.needsUpdate = true;
    lodBodyMesh.instanceMatrix.needsUpdate = true;
    if (lodPadMesh.instanceColor) lodPadMesh.instanceColor.needsUpdate = true;
    if (lodBodyMesh.instanceColor) lodBodyMesh.instanceColor.needsUpdate = true;
    this.lodPadMesh = lodPadMesh;
    this.lodBodyMesh = lodBodyMesh;
    this.lowDetailBuildingsGroup.name = 'CompaniesFarmsLowLOD';
    this.lowDetailBuildingsGroup.add(lodPadMesh, lodBodyMesh);
    this.lowDetailBuildingsGroup.visible = true;
    this.group.add(this.lowDetailBuildingsGroup);

    this.baseLocation = this.locations.find((l) => l.kind === 'base') ?? this.locations[0];
    this.deliveryStops = this.locations.filter((l) => l.kind !== 'base');

    // 2. Pulsing ring beacon at the active destination road point
    const beaconGeom = new THREE.RingGeometry(4.5, 6.8, 28);
    beaconGeom.rotateX(-Math.PI / 2);
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.targetBeacon = new THREE.Mesh(beaconGeom, beaconMat);
    this.targetBeacon.position.y = 0.42;
    this.group.add(this.targetBeacon);

    // 3. Player starter vehicle (Furgão — Carga Seca) starts parked at Base HQ
    const van = createVehicleModel(this.activeVehicle.category, this.activeVehicle.implement);
    this.vanRoot = van.root;
    this.vanExterior = van.exterior;
    this.vanPaintMat = van.paintMat;
    this.vanGroup.add(this.vanRoot);
    this.group.add(this.vanGroup);

    // 4. Functional vehicle headlights (SpotLight + soft translucent light cones) for dusk & night driving
    this.headlightSpot = new THREE.SpotLight(0xfff6d6, 0, 58, Math.PI * 0.24, 0.55, 1.35);
    this.headlightSpot.position.set(0, 1.15, 2.5);
    this.headlightTarget.position.set(0, 0.1, 24);
    this.headlightSpot.target = this.headlightTarget;

    this.headlightBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfff5c2,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const beamGeom = new THREE.ConeGeometry(2.6, 15, 12, 1, true);
    beamGeom.rotateX(-Math.PI / 2);
    for (const sx of [-0.68, 0.68]) {
      const cone = new THREE.Mesh(beamGeom, this.headlightBeamMat);
      cone.position.set(sx, 0.72, 9.8);
      this.headlightRig.add(cone);
    }
    this.headlightRig.add(this.headlightSpot, this.headlightTarget);
    this.headlightRig.visible = false;
    this.group.add(this.headlightRig);

    this.parkedFleetGroup.name = 'ParkedFleetVehicles';
    this.group.add(this.parkedFleetGroup);

    this.currentTarget = this.baseLocation;
    this.parkAtBaseForLoading();
    this.emitSnapshot();
  }

  public isRouteInProgress(): boolean {
    return this.state !== 'waiting_load_at_base';
  }

  public setOwnedFleet(specs: FleetVehicleSpec[]): void {
    this.ownedVehicleSpecs = [...specs];
    this.rebuildParkedFleetMeshes();
  }

  /**
   * Computes world position & yaw for a given category bay index (0..2) inside Base HQ.
   */
  private getBayWorldTransform(
    category: FleetVehicleSpec['category'],
    slotIndex: number,
  ): { x: number; z: number; rotY: number } {
    const yardW = this.baseLevel >= 7 ? 40 : this.baseLevel >= 4 ? 32 : 22;
    const yardD = this.baseLevel >= 7 ? 28 : this.baseLevel >= 4 ? 22 : 17;
    const whZ = -yardD * 0.5 + 4.4;
    const vanStartX = -yardW * 0.5 + 1.6;
    const idx = Math.max(0, Math.min(2, slotIndex));

    let localX = vanStartX + (idx + 0.5) * 4.4;
    let localZ = yardD * 0.5 - 4.2;

    if (category === 'caminhao_medio' && this.baseLevel >= 4) {
      localX = vanStartX + 3 * 4.4 + 1.8 + (idx + 0.5) * 5.2;
      localZ = yardD * 0.5 - 5.4;
    } else if (category === 'carreta' && this.baseLevel >= 7) {
      localX = -yardW * 0.5 + 2.2 + (idx + 0.5) * 6.0;
      localZ = whZ + 9.2;
    }

    const bayLocal = new THREE.Vector3(localX, 0.28, localZ);
    const baseRotY = this.baseLocation.mesh.rotation.y;
    bayLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), baseRotY);
    return {
      x: this.baseLocation.buildingPos[0] + bayLocal.x,
      z: this.baseLocation.buildingPos[1] + bayLocal.z,
      rotY: baseRotY,
    };
  }

  /**
   * Renders every owned vehicle that is currently idle at Base HQ in its own marked bay.
   * The active vehicle is already rendered by `this.vanRoot` (parked in its bay when idle,
   * or driving on the road when on a route).
   */
  private rebuildParkedFleetMeshes(): void {
    while (this.parkedFleetGroup.children.length > 0) {
      const child = this.parkedFleetGroup.children[0];
      this.parkedFleetGroup.remove(child);
      disposeObject3D(child);
    }

    const usedSlotsByCategory: Record<FleetVehicleSpec['category'], number> = {
      furgao: 0,
      caminhao_medio: 0,
      carreta: 0,
    };

    for (const spec of this.ownedVehicleSpecs) {
      const slotIdx = usedSlotsByCategory[spec.category];
      usedSlotsByCategory[spec.category] += 1;

      // Active vehicle is handled by `this.vanRoot` (moves out on routes, parks in its bay when idle)
      if (spec.id === this.activeVehicle.id) {
        if (this.state === 'waiting_load_at_base') {
          const bay = this.getBayWorldTransform(spec.category, slotIdx);
          this.vanRoot.position.set(bay.x, 0.3, bay.z);
          this.headingRad = bay.rotY;
          this.vanRoot.rotation.y = bay.rotY;
          this.targetBeacon.position.set(bay.x, 0.42, bay.z);
        }
        continue;
      }

      const bay = this.getBayWorldTransform(spec.category, slotIdx);
      const built = createVehicleModel(spec.category, spec.implement, this.companyColorHex);
      built.root.position.set(bay.x, 0.3, bay.z);
      built.root.rotation.y = bay.rotY;
      this.parkedFleetGroup.add(built.root);
    }
  }

  public setVehicleVisible(visible: boolean): void {
    this.vanRoot.visible = visible;
  }

  public isVehicleVisible(): boolean {
    return this.vanRoot.visible;
  }

  /**
   * Turns vehicle headlights on smoothly at dusk/night and syncs them with the active vehicle's heading.
   */
  public setHeadlightsFactor(nightFactor: number): void {
    const active = this.vanRoot.visible && nightFactor > 0.12;
    this.headlightRig.visible = active;
    if (!active) {
      this.headlightSpot.intensity = 0;
      return;
    }
    this.headlightRig.position.copy(this.vanRoot.position);
    this.headlightRig.rotation.y = this.vanRoot.rotation.y;
    this.headlightSpot.intensity = nightFactor * 28;
    this.headlightBeamMat.opacity = this.isInteriorMode ? 0 : nightFactor * 0.13;
  }

  /**
   * Per-building 3D camera-distance LOD: only companies & farms near the camera render in full detail;
   * distant ones automatically render via the 2-draw-call GPU instanced batch.
   */
  public updateLod(cameraPos: THREE.Vector3): void {
    if (!this.lodPadMesh || !this.lodBodyMesh) return;
    let dirty = false;

    for (let i = 0; i < this.lodEntries.length; i++) {
      const e = this.lodEntries[i];
      const dist = Math.hypot(
        e.loc.buildingPos[0] - cameraPos.x,
        cameraPos.y,
        e.loc.buildingPos[1] - cameraPos.z,
      );
      const wantHigh = e.isHigh ? dist <= 295 : dist <= 260;
      if (wantHigh === e.isHigh) continue;

      e.isHigh = wantHigh;
      e.loc.mesh.visible = wantHigh;

      this.lodDummy.rotation.set(0, e.rotY, 0);
      if (wantHigh) {
        this.lodDummy.position.set(e.loc.buildingPos[0], -50, e.loc.buildingPos[1]);
        this.lodDummy.scale.set(0, 0, 0);
        this.lodDummy.updateMatrix();
        this.lodPadMesh.setMatrixAt(i, this.lodDummy.matrix);
        this.lodBodyMesh.setMatrixAt(i, this.lodDummy.matrix);
      } else {
        this.lodDummy.position.set(e.loc.buildingPos[0], 0.14, e.loc.buildingPos[1]);
        this.lodDummy.scale.set(e.padW, 1, e.padD);
        this.lodDummy.updateMatrix();
        this.lodPadMesh.setMatrixAt(i, this.lodDummy.matrix);

        this.lodDummy.position.set(e.loc.buildingPos[0], e.bodyH * 0.5 + 0.25, e.loc.buildingPos[1]);
        this.lodDummy.scale.set(e.bodyW, e.bodyH, e.bodyD);
        this.lodDummy.updateMatrix();
        this.lodBodyMesh.setMatrixAt(i, this.lodDummy.matrix);
      }
      dirty = true;
    }

    if (dirty) {
      this.lodPadMesh.instanceMatrix.needsUpdate = true;
      this.lodBodyMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public getActiveVehicle(): FleetVehicleSpec {
    return this.activeVehicle;
  }

  public setActiveVehicle(spec: FleetVehicleSpec): void {
    this.activeVehicle = spec;

    // Swap 3D vehicle model live while preserving position, heading, color, and interior visibility
    const prevPos = this.vanRoot.position.clone();
    const prevRotY = this.vanRoot.rotation.y;
    this.vanGroup.remove(this.vanRoot);
    disposeObject3D(this.vanRoot);

    const rebuilt = createVehicleModel(spec.category, spec.implement, this.companyColorHex);
    this.vanRoot = rebuilt.root;
    this.vanExterior = rebuilt.exterior;
    this.vanPaintMat = rebuilt.paintMat;
    this.vanExterior.visible = !this.isInteriorMode;
    this.vanRoot.position.copy(prevPos);
    this.vanRoot.rotation.y = prevRotY;
    this.vanGroup.add(this.vanRoot);
    this.lastCompletedCargoId = null;
    if (this.state === 'waiting_load_at_base') {
      this.parkAtBaseForLoading();
    } else {
      this.refreshCargoOfferings();
      this.rebuildParkedFleetMeshes();
    }
    this.emitSnapshot();
  }

  public getBaseLevel(): BaseHqLevel {
    return this.baseLevel;
  }

  public setBaseLevel(level: BaseHqLevel): void {
    if (this.baseLevel === level) return;
    this.baseLevel = level;
    // Rebuild 3D Base HQ yard at the same position & rotation so new parking bays appear live
    const prevMesh = this.baseLocation.mesh;
    const pos = prevMesh.position.clone();
    const rotY = prevMesh.rotation.y;
    this.group.remove(prevMesh);
    disposeObject3D(prevMesh, new Set([getAsphaltTexture(), getStuccoWallTexture()]));

    const distToRoad = Math.hypot(
      this.baseLocation.roadPos[0] - this.baseLocation.buildingPos[0],
      this.baseLocation.roadPos[1] - this.baseLocation.buildingPos[1],
    );
    const rebuilt = buildDetailedBaseHqModel(
      level,
      this.companyName,
      this.companyColorHex,
      distToRoad,
    );
    rebuilt.group.position.copy(pos);
    rebuilt.group.rotation.y = rotY;
    this.baseLocation.mesh = rebuilt.group;
    this.baseAccentMat = rebuilt.accentMat;
    this.baseSignMat = rebuilt.signFrontMat;
    this.group.add(rebuilt.group);

    if (this.state === 'waiting_load_at_base') {
      this.parkAtBaseForLoading();
    } else {
      this.rebuildParkedFleetMeshes();
    }
    this.emitSnapshot();
  }

  private refreshBaseSignTexture(): void {
    if (!this.baseSignMat) return;
    const prevMap = this.baseSignMat.map;
    const nextTex = createCompanySignTexture(this.companyName, this.companyColorHex, this.baseLevel);
    if (nextTex) {
      this.baseSignMat.map = nextTex;
      this.baseSignMat.color.setHex(0xffffff);
      this.baseSignMat.needsUpdate = true;
      prevMap?.dispose();
    }
  }

  public setCompanyIdentity(name: string, hexColor: string): void {
    this.companyName = name.trim() || 'Albuera Express';
    this.setCompanyColor(hexColor);
  }

  public setCompanyColor(hexColor: string): void {
    this.companyColorHex = hexColor;
    this.vanPaintMat.color.set(hexColor);
    if (this.baseAccentMat) {
      this.baseAccentMat.color.set(hexColor);
    }
    this.refreshBaseSignTexture();
    this.rebuildParkedFleetMeshes();
  }

  public addMoney(amount: number): void {
    this.money = Math.max(0, this.money + amount);
    this.emitSnapshot();
  }

  public spendMoney(amount: number): boolean {
    if (this.money < amount) return false;
    this.money -= amount;
    this.emitSnapshot();
    return true;
  }

  public deductPenalty(amount: number): number {
    const applied = Math.max(0, Math.round(amount));
    const deducted = Math.min(this.money, applied);
    this.money = Math.max(0, this.money - applied);
    this.emitSnapshot();
    return deducted;
  }

  public getMoney(): number {
    return this.money;
  }

  public restoreProgress(money: number, completedDeliveries: number): void {
    this.money = Math.max(0, money);
    this.completedDeliveries = completedDeliveries;
    this.isVisitTrip = false;
    this.scheduledVisitLocationId = null;
    this.onScheduledVisitChangedCallback?.(null);
    this.parkAtBaseForLoading();
    this.emitSnapshot();
  }

  public getBasePosition(): [number, number] {
    return this.baseLocation.buildingPos;
  }

  public getCargoLoadOptions(): CargoLoadOption[] {
    if (this.currentOfferings.length === 0) {
      this.refreshCargoOfferings();
    }
    return this.currentOfferings;
  }

  public getLastCompletedCargoId(): string | null {
    return this.lastCompletedCargoId;
  }

  public refreshCargoOfferings(): CargoLoadOption[] {
    const poolsByImplement: Record<
      FleetVehicleSpec['implement'],
      Array<{
        id: string;
        label: string;
        description: string;
        icon: string;
        baseStopReward: number;
        category: CargoCategory;
        animationKind: DeliveryAnimationKind;
        allowedDestinations: DestinationKind[];
      }>
    > = {
      bau_seco: [
        {
          id: 'encomendas',
          label: 'Encomendas',
          description: 'Pacotes e entregas expressas em residências',
          icon: '📦',
          baseStopReward: 55,
          category: 'carga_seca',
          animationKind: 'parcel',
          allowedDestinations: ['house'],
        },
        {
          id: 'cartas',
          label: 'Cartas & Documentos',
          description: 'Correspondências registradas para casas e empresas',
          icon: '✉️',
          baseStopReward: 46,
          category: 'carga_seca',
          animationKind: 'letter',
          allowedDestinations: ['house', 'company'],
        },
        {
          id: 'supermercado',
          label: 'Supermercado',
          description: 'Reposição de mantimentos secos em mercados',
          icon: '🛒',
          baseStopReward: 78,
          category: 'carga_seca',
          animationKind: 'parcel',
          allowedDestinations: ['company'],
        },
        {
          id: 'eletrodomesticos',
          label: 'Eletrodomésticos',
          description: 'Aparelhos embalados para casas e lojas',
          icon: '📺',
          baseStopReward: 72,
          category: 'carga_seca',
          animationKind: 'parcel',
          allowedDestinations: ['house', 'company'],
        },
        {
          id: 'escritorio',
          label: 'Material de Escritório',
          description: 'Papelaria e suprimentos para empresas locais',
          icon: '🗂️',
          baseStopReward: 82,
          category: 'carga_seca',
          animationKind: 'letter',
          allowedDestinations: ['company'],
        },
        {
          id: 'vestuario',
          label: 'Roupas & Calçados',
          description: 'Entregas de vestuário para residências',
          icon: '👕',
          baseStopReward: 68,
          category: 'carga_seca',
          animationKind: 'parcel',
          allowedDestinations: ['house'],
        },
        {
          id: 'ferramentas',
          label: 'Ferramentas & Peças',
          description: 'Caixas de peças técnicas para empresas e fazendas',
          icon: '🔧',
          baseStopReward: 74,
          category: 'carga_seca',
          animationKind: 'parcel',
          allowedDestinations: ['company', 'farm'],
        },
      ],
      refrigerado: [
        {
          id: 'laticinios',
          label: 'Laticínios',
          description: 'Queijos e derivados resfriados para mercados',
          icon: '🧀',
          baseStopReward: 115,
          category: 'refrigerado',
          animationKind: 'parcel',
          allowedDestinations: ['company'],
        },
        {
          id: 'frutas',
          label: 'Frutas Frescas',
          description: 'Colheita refrigerada para comércios locais',
          icon: '🍇',
          baseStopReward: 120,
          category: 'refrigerado',
          animationKind: 'parcel',
          allowedDestinations: ['company'],
        },
        {
          id: 'carnes',
          label: 'Carnes Resfriadas',
          description: 'Cortes embalados para armazéns e mercados',
          icon: '🥩',
          baseStopReward: 138,
          category: 'refrigerado',
          animationKind: 'parcel',
          allowedDestinations: ['company'],
        },
        {
          id: 'farmaceuticos',
          label: 'Fármacos Refrigerados',
          description: 'Carga térmica sensível para empresas',
          icon: '🧪',
          baseStopReward: 158,
          category: 'refrigerado',
          animationKind: 'letter',
          allowedDestinations: ['company'],
        },
        {
          id: 'bebidas_frias',
          label: 'Bebidas Geladas',
          description: 'Lotes refrigerados para mercados locais',
          icon: '🧊',
          baseStopReward: 110,
          category: 'refrigerado',
          animationKind: 'parcel',
          allowedDestinations: ['company'],
        },
        {
          id: 'pescados',
          label: 'Pescados Congelados',
          description: 'Transporte rápido para armazéns comerciais',
          icon: '🐟',
          baseStopReward: 145,
          category: 'refrigerado',
          animationKind: 'parcel',
          allowedDestinations: ['company'],
        },
      ],
      carroceria: [
        {
          id: 'graos',
          label: 'Grãos a Granel',
          description: 'Sacas de trigo e cevada para fazendas',
          icon: '🌾',
          baseStopReward: 140,
          category: 'granel',
          animationKind: 'parcel',
          allowedDestinations: ['farm'],
        },
        {
          id: 'azeitonas',
          label: 'Safra de Azeitonas',
          description: 'Transporte agrícola entre fazendas e armazéns',
          icon: '🫒',
          baseStopReward: 132,
          category: 'granel',
          animationKind: 'parcel',
          allowedDestinations: ['farm', 'company'],
        },
        {
          id: 'racao',
          label: 'Ração e Insumos',
          description: 'Carga rural pesada direto para fazendas',
          icon: '🚜',
          baseStopReward: 150,
          category: 'granel',
          animationKind: 'parcel',
          allowedDestinations: ['farm'],
        },
        {
          id: 'carga_viva_ovinos',
          label: 'Carga Viva (Ovinos)',
          description: 'Transporte especializado de rebanho para fazendas',
          icon: '🐑',
          baseStopReward: 185,
          category: 'carga_viva',
          animationKind: 'letter',
          allowedDestinations: ['farm'],
        },
        {
          id: 'madeira',
          label: 'Madeira & Cortiça',
          description: 'Toras e pranchas para fazendas e armazéns',
          icon: '🪵',
          baseStopReward: 142,
          category: 'granel',
          animationKind: 'parcel',
          allowedDestinations: ['farm', 'company'],
        },
        {
          id: 'materiais_obra',
          label: 'Materiais de Obra',
          description: 'Paletes de tijolos e cimento para empresas e fazendas',
          icon: '🧱',
          baseStopReward: 148,
          category: 'granel',
          animationKind: 'parcel',
          allowedDestinations: ['company', 'farm'],
        },
      ],
      tanque: [
        {
          id: 'diesel',
          label: 'Diesel Agrícola',
          description: 'Abastecimento de combustível em fazendas',
          icon: '⛽',
          baseStopReward: 180,
          category: 'perigosos',
          animationKind: 'letter',
          allowedDestinations: ['farm'],
        },
        {
          id: 'fertilizante',
          label: 'Fertilizante Líquido',
          description: 'Produto químico agrícola para fazendas',
          icon: '🧪',
          baseStopReward: 192,
          category: 'perigosos',
          animationKind: 'letter',
          allowedDestinations: ['farm'],
        },
        {
          id: 'solventes',
          label: 'Solventes Industriais',
          description: 'Líquidos inflamáveis para armazéns comerciais',
          icon: '☣️',
          baseStopReward: 210,
          category: 'perigosos',
          animationKind: 'letter',
          allowedDestinations: ['company'],
        },
        {
          id: 'gas_glp',
          label: 'Gás Liquefeito',
          description: 'Carga perigosa para empresas e fazendas',
          icon: '🔥',
          baseStopReward: 205,
          category: 'perigosos',
          animationKind: 'letter',
          allowedDestinations: ['company', 'farm'],
        },
        {
          id: 'lubrificantes',
          label: 'Óleos Lubrificantes',
          description: 'Lote industrial a granel para empresas',
          icon: '🛢️',
          baseStopReward: 195,
          category: 'perigosos',
          animationKind: 'letter',
          allowedDestinations: ['company'],
        },
        {
          id: 'quimicos_agua',
          label: 'Químicos de Tratamento',
          description: 'Reagentes certificados para empresas',
          icon: '⚗️',
          baseStopReward: 215,
          category: 'perigosos',
          animationKind: 'letter',
          allowedDestinations: ['company'],
        },
      ],
      container: [
        {
          id: 'container_geral',
          label: 'Container Carga Geral',
          description: 'Container 20ft lacrado para armazéns',
          icon: '📦',
          baseStopReward: 260,
          category: 'container',
          animationKind: 'parcel',
          allowedDestinations: ['company'],
        },
        {
          id: 'container_industrial',
          label: 'Container Industrial',
          description: 'Maquinário pesado em container 40ft para empresas',
          icon: '🏗️',
          baseStopReward: 300,
          category: 'container',
          animationKind: 'parcel',
          allowedDestinations: ['company'],
        },
        {
          id: 'container_portuario',
          label: 'Container Portuário',
          description: 'Lote intermodal para centros comerciais',
          icon: '🚢',
          baseStopReward: 330,
          category: 'container',
          animationKind: 'letter',
          allowedDestinations: ['company'],
        },
        {
          id: 'container_expresso',
          label: 'Container Expresso',
          description: 'Operação prioritária para empresas',
          icon: '🌍',
          baseStopReward: 365,
          category: 'container',
          animationKind: 'parcel',
          allowedDestinations: ['company'],
        },
        {
          id: 'container_eletronicos',
          label: 'Container Eletrônicos',
          description: 'Importação lacrada para armazéns',
          icon: '💻',
          baseStopReward: 350,
          category: 'container',
          animationKind: 'parcel',
          allowedDestinations: ['company'],
        },
        {
          id: 'container_agricola',
          label: 'Container Exportação Agro',
          description: 'Produção regional para armazéns e fazendas',
          icon: '🌾',
          baseStopReward: 295,
          category: 'container',
          animationKind: 'letter',
          allowedDestinations: ['company', 'farm'],
        },
      ],
    };

    const formatDestSummary = (kinds: DestinationKind[]): string => {
      const labels: Record<DestinationKind, string> = {
        house: '🏠 Casas',
        company: '🏭 Empresas',
        farm: '🚜 Fazendas',
      };
      return kinds.map((k) => labels[k]).join(' + ');
    };

    // Scale cargo weight and payout dynamically from the equipped vehicle's capacity & tier
    const capacityRatio = this.activeVehicle.capacityKg / STARTER_VEHICLE.capacityKg;
    const rewardMultiplier = Number(Math.pow(capacityRatio, 0.62).toFixed(2));
    const fillFactorByOption = [0.68, 0.78, 0.86, 0.94];

    const eligible = poolsByImplement[this.activeVehicle.implement].filter(
      (item) =>
        canVehicleCarry(this.activeVehicle, item.category) &&
        item.id !== this.lastCompletedCargoId,
    );

    // Shuffle eligible pool (Fisher-Yates) and take 4 rotated categories
    const shuffled = [...eligible];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const picked = shuffled.slice(0, 4);

    // Assign dynamic market price fluctuations (-20% to +35%) and match strictly to specialized companies/farms
    this.currentOfferings = picked.map((item, idx) => {
      const matchingStops = this.deliveryStops.filter((s) => s.acceptedCargoIds.includes(item.id));
      const stopsCount = Math.max(1, matchingStops.length);
      const baseRewardPerStop = Math.round(item.baseStopReward * rewardMultiplier);
      const priceDeltaPct = Math.round(-20 + Math.random() * 55); // -20% .. +35%
      const rewardPerStop = Math.max(15, Math.round(baseRewardPerStop * (1 + priceDeltaPct / 100)));
      const totalWeightKg =
        Math.round(
          (this.activeVehicle.capacityKg * fillFactorByOption[idx % fillFactorByOption.length]) / 10,
        ) * 10;

      const destSummary =
        matchingStops.length > 0 && matchingStops.length <= 2
          ? matchingStops.map((s) => s.name).join(' • ')
          : formatDestSummary(item.allowedDestinations);

      return {
        id: item.id,
        label: item.label,
        description: item.description,
        icon: item.icon,
        cargoCategory: item.category,
        animationKind: item.animationKind,
        allowedDestinations: item.allowedDestinations,
        destinationSummary: destSummary,
        totalWeightKg,
        baseRewardPerStop,
        priceDeltaPct,
        rewardPerStop,
        totalReward: rewardPerStop * stopsCount,
        stopsCount,
      };
    });

    return this.currentOfferings;
  }

  public getMatchingStopsForCargo(cargoId: string): DeliveryLocation[] {
    return this.deliveryStops.filter((stop) => stop.acceptedCargoIds.includes(cargoId));
  }

  public getActiveTargetId(): string {
    return this.currentTarget.id;
  }

  public getActiveCargoOption(): CargoLoadOption | null {
    return this.activeCargoOption;
  }

  public setOnDeliveryCompleted(cb: (location: DeliveryLocation) => void): void {
    this.onDeliveryCompletedCallback = cb;
  }

  public setOnVisitArrived(cb: (location: DeliveryLocation) => void): void {
    this.onVisitArrivedCallback = cb;
  }

  public setOnScheduledVisitChanged(cb: (locationId: string | null) => void): void {
    this.onScheduledVisitChangedCallback = cb;
  }

  public getScheduledVisitLocationId(): string | null {
    return this.scheduledVisitLocationId;
  }

  public isVisitInProgress(): boolean {
    return this.isVisitTrip;
  }

  public getLocationNameById(locationId: string): string {
    return this.locations.find((l) => l.id === locationId)?.name ?? locationId;
  }

  /**
   * Starts a visit immediately if idle at Base HQ, or schedules it to begin automatically
   * as soon as the player finishes their current delivery route! Clicking again cancels.
   */
  public scheduleOrStartVisit(
    locationId: string,
  ): 'started' | 'scheduled' | 'cancelled' | 'invalid' {
    const target = this.deliveryStops.find((s) => s.id === locationId);
    if (!target) return 'invalid';

    if (this.state === 'waiting_load_at_base') {
      this.scheduledVisitLocationId = null;
      this.onScheduledVisitChangedCallback?.(null);
      return this.startLocationVisit(locationId) ? 'started' : 'invalid';
    }

    if (this.scheduledVisitLocationId === locationId) {
      this.scheduledVisitLocationId = null;
      this.onScheduledVisitChangedCallback?.(null);
      return 'cancelled';
    }

    this.scheduledVisitLocationId = locationId;
    this.onScheduledVisitChangedCallback?.(locationId);
    return 'scheduled';
  }

  private launchScheduledVisitFrom(fromNodeId: number): boolean {
    if (!this.scheduledVisitLocationId) return false;
    const target = this.deliveryStops.find((s) => s.id === this.scheduledVisitLocationId);
    this.scheduledVisitLocationId = null;
    this.onScheduledVisitChangedCallback?.(null);
    if (!target) return false;

    this.isVisitTrip = true;
    this.activeRouteStops = [target];
    this.stopIndex = 0;
    this.startLeg(fromNodeId, target);
    return true;
  }

  public startLocationVisit(locationId: string): boolean {
    if (this.state !== 'waiting_load_at_base') return false;
    const target = this.deliveryStops.find((s) => s.id === locationId);
    if (!target) return false;
    this.isVisitTrip = true;
    this.activeRouteStops = [target];
    this.stopIndex = 0;
    this.startLeg(this.baseLocation.nodeId, target);
    this.emitSnapshot();
    return true;
  }

  public returnFromVisitToBase(): void {
    if (!this.isVisitTrip) return;
    this.isVisitTrip = false;
    this.stopIndex = -1;
    this.startLeg(this.currentTarget.nodeId, this.baseLocation);
    this.emitSnapshot();
  }

  public startContractDelivery(
    stopIds: string[],
    rewardPerStopEur: number,
    cargo: {
      id: string;
      label: string;
      icon: string;
      category: CargoCategory;
      animationKind: DeliveryAnimationKind;
      weightKg: number;
    },
  ): boolean {
    if (this.state !== 'waiting_load_at_base') return false;
    const stops: DeliveryLocation[] = [];
    for (const id of stopIds) {
      const match = this.deliveryStops.find((s) => s.id === id);
      if (match) stops.push(match);
    }
    if (stops.length === 0) return false;

    const firstStop = stops[0];
    const totalReward = rewardPerStopEur * stops.length;
    this.activeCargoOption = {
      id: cargo.id,
      label: cargo.label,
      description:
        stops.length > 1
          ? `Distribuição em ${stops.length} paradas (1 carga por local)`
          : `Contrato dedicado para ${firstStop.name}`,
      icon: cargo.icon,
      cargoCategory: cargo.category,
      animationKind: cargo.animationKind,
      allowedDestinations: [firstStop.kind === 'base' ? 'company' : firstStop.kind],
      destinationSummary:
        stops.length > 1 ? `${firstStop.name} +${stops.length - 1} paradas` : firstStop.name,
      totalWeightKg: cargo.weightKg,
      baseRewardPerStop: rewardPerStopEur,
      priceDeltaPct: 0,
      rewardPerStop: rewardPerStopEur,
      totalReward,
      stopsCount: stops.length,
    };
    this.activeRouteStops = stops;
    for (const s of stops) {
      s.reward = rewardPerStopEur;
    }
    this.stopIndex = 0;
    this.startLeg(this.baseLocation.nodeId, stops[0]);
    this.emitSnapshot();
    return true;
  }

  public startRoute(selectedCargo: CargoLoadOption): void {
    if (this.state !== 'waiting_load_at_base' || this.deliveryStops.length === 0) return;
    this.activeCargoOption = selectedCargo;
    this.lastCompletedCargoId = selectedCargo.id;

    // Route STRICTLY to the specialized companies/farms/houses that accept this exact cargo
    const matched = this.getMatchingStopsForCargo(selectedCargo.id);
    this.activeRouteStops = matched.length > 0 ? matched : [...this.deliveryStops];

    for (const stop of this.activeRouteStops) {
      stop.reward = selectedCargo.rewardPerStop;
    }
    this.stopIndex = 0;
    this.startLeg(this.baseLocation.nodeId, this.activeRouteStops[0]);
    this.emitSnapshot();
  }

  private parkAtBaseForLoading(): void {
    this.state = 'waiting_load_at_base';
    this.stopIndex = 0;
    this.currentTarget = this.baseLocation;
    this.currentPath = [];
    this.rebuildRouteLine();
    // Rotate available cargo offerings & market prices for the next round
    this.refreshCargoOfferings();

    // Park cleanly INSIDE the bay matching the equipped vehicle category & slot index
    const sameCatBefore = this.ownedVehicleSpecs
      .filter((s) => s.category === this.activeVehicle.category)
      .findIndex((s) => s.id === this.activeVehicle.id);
    const bay = this.getBayWorldTransform(this.activeVehicle.category, Math.max(0, sameCatBefore));

    this.vanRoot.position.set(bay.x, 0.3, bay.z);
    this.headingRad = bay.rotY;
    this.vanRoot.rotation.y = this.headingRad;

    this.targetBeacon.position.set(bay.x, 0.42, bay.z);
    (this.targetBeacon.material as THREE.MeshBasicMaterial).color.setHex(0x3b82f6);

    this.rebuildParkedFleetMeshes();
  }

  public setInteriorMode(isInterior: boolean): void {
    this.isInteriorMode = isInterior;
    // Hide the solid exterior mesh in interior mode so the camera looks cleanly through the HUD windshield
    this.vanExterior.visible = !isInterior;
  }

  public getCameraAnchor(): VanCameraAnchor {
    this.reusableAnchor.position.copy(this.vanRoot.position);
    this.reusableAnchor.headingRad = this.headingRad;
    this.reusableAnchor.speed = this.state === 'driving' ? this.currentSpeed : 0;
    return this.reusableAnchor;
  }

  public getLocations(): DeliveryLocation[] {
    return this.locations;
  }

  public getPlacedFootprints(): PlacedBuildingFootprint[] {
    return this.locations.map((loc) => ({
      id: loc.id,
      name: loc.name,
      x: loc.buildingPos[0],
      z: loc.buildingPos[1],
      radius: getBuildingRadius(loc.kind, loc.sector),
      nodeId: loc.nodeId,
    }));
  }

  public triggerDeliveryAction(): void {
    if (this.state !== 'arrived_delivery') return;
    this.state = 'delivering';
    this.actionTimer = 0;
    this.emitSnapshot();
  }

  private startLeg(fromNodeId: number, target: DeliveryLocation): void {
    this.currentTarget = target;
    const path = this.pathfinder.findPath(fromNodeId, target.nodeId);

    if (path && path.length >= 2) {
      this.currentPath = path;
      this.pathSegmentIdx = 0;
      this.segmentProgress = 0;
      this.setupSegment(0);
      this.state = 'driving';
    } else {
      // Fallback: place directly at target if a node is isolated
      this.currentPath = [target.nodeId];
      this.pathSegmentIdx = 0;
      this.segmentProgress = 0;
      this.segmentLength = 1;
      this.vanRoot.position.set(target.roadPos[0], 0.3, target.roadPos[1]);
      if (target.kind === 'base') {
        this.parkAtBaseForLoading();
      } else {
        this.state = 'arrived_delivery';
      }
    }

    this.targetBeacon.position.set(target.roadPos[0], 0.42, target.roadPos[1]);
    (this.targetBeacon.material as THREE.MeshBasicMaterial).color.setHex(
      target.kind === 'base' ? 0x3b82f6 : target.kind === 'house' ? 0x10b981 : 0xf59e0b,
    );

    this.rebuildRouteLine();
    this.syncVanPosition(1);
  }

  private setupSegment(segIdx: number): void {
    const aId = this.currentPath[segIdx];
    const bId = this.currentPath[segIdx + 1];
    const a = this.pathfinder.nodes.get(aId)!;
    const b = this.pathfinder.nodes.get(bId)!;
    const edge = this.pathfinder.getEdge(aId, bId);

    this.segmentLength = edge ? edge.length : Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.currentSpeed = getSpeedForHighway(edge ? edge.highway : 'residential');
  }

  private rebuildRouteLine(): void {
    if (this.routeLine) {
      this.group.remove(this.routeLine);
      this.routeLine.geometry.dispose();
      (this.routeLine.material as THREE.Material).dispose();
      this.routeLine = null;
    }

    if (this.currentPath.length < 2) return;

    const pts: THREE.Vector3[] = [];
    for (const id of this.currentPath) {
      const c = this.pathfinder.nodes.get(id);
      if (c) pts.push(new THREE.Vector3(c[0], 0.38, c[1]));
    }

    const geom = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({
      color: this.currentTarget.kind === 'base' ? 0x3b82f6 : 0xf59e0b,
      transparent: true,
      opacity: 0.9,
    });
    this.routeLine = new THREE.Line(geom, mat);
    this.group.add(this.routeLine);
  }

  private computeRemainingMeters(): number {
    if (this.state !== 'driving' || this.currentPath.length < 2) return 0;
    let total = Math.max(0, this.segmentLength - this.segmentProgress);
    for (let i = this.pathSegmentIdx + 1; i < this.currentPath.length - 1; i++) {
      const a = this.pathfinder.nodes.get(this.currentPath[i]);
      const b = this.pathfinder.nodes.get(this.currentPath[i + 1]);
      if (a && b) total += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    return Math.round(total);
  }

  public update(dt: number, realDt = dt): void {
    // Support up to 50x Dev speed (2.5s sim step per frame) while keeping delivery cutscene visible
    const clampedDt = Math.min(dt, 2.5);
    const cutsceneDt = Math.min(dt, Math.max(realDt, 0.016) * 2.4);

    // Animate destination beacon
    this.beaconPulse += Math.min(realDt, 0.05) * 3.2;
    const scale = 1 + Math.sin(this.beaconPulse) * 0.16;
    this.targetBeacon.scale.set(scale, scale, 1);

    // Animate farm tractors plowing back and forth across their crop fields
    for (const tr of this.animatedTractors) {
      tr.phase += Math.min(realDt, 0.05) * tr.speed;
      const offsetZ = Math.sin(tr.phase) * tr.halfSpan;
      const dirZ = Math.cos(tr.phase);
      tr.mesh.position.set(tr.centerX, 0.3, tr.centerZ + offsetZ);
      tr.mesh.rotation.y = dirZ >= 0 ? 0 : Math.PI;
    }

    if (this.state === 'driving') {
      let stepDist = this.currentSpeed * clampedDt;
      let guard = 0;

      while (stepDist > 0 && guard < 60) {
        guard++;
        const left = this.segmentLength - this.segmentProgress;
        if (stepDist < left) {
          this.segmentProgress += stepDist;
          stepDist = 0;
        } else {
          stepDist -= left;
          this.pathSegmentIdx += 1;
          if (this.pathSegmentIdx >= this.currentPath.length - 1) {
            // Arrived at target!
            this.segmentProgress = this.segmentLength;
            stepDist = 0;
            if (this.currentTarget.kind === 'base') {
              this.isVisitTrip = false;
              if (!this.launchScheduledVisitFrom(this.baseLocation.nodeId)) {
                this.parkAtBaseForLoading();
              }
            } else if (this.isVisitTrip) {
              this.state = 'arrived_delivery';
              this.onVisitArrivedCallback?.(this.currentTarget);
            } else {
              this.state = 'arrived_delivery';
            }
            this.emitSnapshot();
          } else {
            this.segmentProgress = 0;
            this.setupSegment(this.pathSegmentIdx);
          }
        }
      }

      this.syncVanPosition(clampedDt);
    } else if (this.state === 'delivering') {
      this.actionTimer += cutsceneDt;
      if (this.actionTimer >= this.deliveryDuration) {
        // Complete delivery, credit reward, notify contract/XP system, head to next stop (or return to base)
        const deliveredStop = this.currentTarget;
        this.money += deliveredStop.reward;
        this.completedDeliveries += 1;
        this.onDeliveryCompletedCallback?.(deliveredStop);

        const prevNode = deliveredStop.nodeId;
        this.stopIndex += 1;
        if (this.stopIndex < this.activeRouteStops.length) {
          this.startLeg(prevNode, this.activeRouteStops[this.stopIndex]);
        } else if (!this.launchScheduledVisitFrom(prevNode)) {
          this.stopIndex = -1;
          this.startLeg(prevNode, this.baseLocation);
        }
        this.emitSnapshot();
      }
    }

    // Periodic UI refresh (~10 Hz) for distance & progress bar
    this.lastUiEmit += clampedDt;
    if (this.lastUiEmit >= 0.1) {
      this.lastUiEmit = 0;
      this.emitSnapshot();
    }
  }

  private syncVanPosition(dt: number): void {
    if (this.currentPath.length < 2) return;
    const idx = Math.min(this.pathSegmentIdx, this.currentPath.length - 2);
    const a = this.pathfinder.nodes.get(this.currentPath[idx]);
    const b = this.pathfinder.nodes.get(this.currentPath[idx + 1]);
    if (!a || !b) return;

    const t = this.segmentLength > 0 ? THREE.MathUtils.clamp(this.segmentProgress / this.segmentLength, 0, 1) : 0;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);

    let laneOffsetX = 0;
    let laneOffsetZ = 0;
    if (len > 0.05) {
      // Right-hand lane offset
      laneOffsetX = (-dz / len) * 1.45;
      laneOffsetZ = (dx / len) * 1.45;

      const targetHeading = Math.atan2(dx, dz);
      const turnSmooth = dt >= 1 ? 1 : 1 - Math.exp(-9 * dt);
      this.headingRad = lerpAngle(this.headingRad, targetHeading, turnSmooth);
    }

    const x = a[0] + dx * t + laneOffsetX;
    const z = a[1] + dz * t + laneOffsetZ;

    this.vanRoot.position.set(x, 0.28, z);
    this.vanRoot.rotation.y = this.headingRad;
  }

  private emitSnapshot(): void {
    const deliveryProgress =
      this.state === 'delivering'
        ? Math.min(1, this.actionTimer / this.deliveryDuration)
        : 0;

    this.onSnapshot({
      state: this.state,
      currentTarget: this.currentTarget,
      remainingMeters: this.computeRemainingMeters(),
      money: this.money,
      completedDeliveries: this.completedDeliveries,
      stopIndex: this.stopIndex,
      totalStops: this.activeRouteStops.length || this.deliveryStops.length,
      deliveryProgress,
    });
  }
}
