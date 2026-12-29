import * as THREE from 'three';
import type { RegionMapData } from '../types/map';
import { findClearBuildingSpot, type PlacedBuildingFootprint } from './BuildingPlacement';
import { getBuildingRadius, LOCATION_SEEDS, type LocationKind } from './DeliveryLocationsConfig';
import { RoadPathfinder } from './RoadPathfinder';

export type { LocationKind };

export interface DeliveryLocation {
  id: string;
  name: string;
  subtitle: string;
  kind: LocationKind;
  reward: number;
  nodeId: number;
  roadPos: [number, number];
  buildingPos: [number, number];
  mesh: THREE.Group;
}

export type VanState = 'waiting_load_at_base' | 'driving' | 'arrived_delivery' | 'delivering';

export interface CargoOrder {
  id: string;
  productName: string;
  icon: string;
  weightKg: number;
  destinationName: string;
  destinationKind: 'house' | 'company';
  reward: number;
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

function createLocationBuilding(kind: LocationKind): {
  group: THREE.Group;
  accentMat?: THREE.MeshLambertMaterial;
} {
  const g = new THREE.Group();
  let accentMat: THREE.MeshLambertMaterial | undefined;

  if (kind === 'base') {
    // Simple depot building (customizable company accent stripe)
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.3, 12),
      new THREE.MeshLambertMaterial({ color: 0x64748b }),
    );
    pad.position.y = 0.15;
    g.add(pad);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(12, 4.4, 8),
      new THREE.MeshLambertMaterial({ color: 0xe2e8f0 }),
    );
    body.position.y = 2.4;
    g.add(body);

    accentMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.9, 8.2), accentMat);
    stripe.position.y = 4.2;
    g.add(stripe);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 2.8, 0.3),
      new THREE.MeshLambertMaterial({ color: 0x1e293b }),
    );
    door.position.set(0, 1.6, 4.05);
    g.add(door);
  } else if (kind === 'house') {
    // Simple Extremadura white house with terracotta roof
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 3.6, 6.4),
      new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
    );
    body.position.y = 1.9;
    g.add(body);

    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(5.6, 2.1, 4),
      new THREE.MeshLambertMaterial({ color: 0xc2593f }),
    );
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.7;
    g.add(roof);

    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.3, 2.1, 0.25),
      new THREE.MeshLambertMaterial({ color: 0x7c4a2d }),
    );
    door.position.set(0, 1.1, 3.22);
    g.add(door);
  } else {
    // Simple commercial / company warehouse
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(13, 0.25, 10),
      new THREE.MeshLambertMaterial({ color: 0x94a3b8 }),
    );
    pad.position.y = 0.12;
    g.add(pad);

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 4.8, 7.2),
      new THREE.MeshLambertMaterial({ color: 0xf1f5f9 }),
    );
    body.position.y = 2.6;
    g.add(body);

    const accent = new THREE.Mesh(
      new THREE.BoxGeometry(10.7, 0.8, 7.4),
      new THREE.MeshLambertMaterial({ color: 0xf59e0b }),
    );
    accent.position.y = 4.65;
    g.add(accent);

    const dock = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 2.6, 0.3),
      new THREE.MeshLambertMaterial({ color: 0x334155 }),
    );
    dock.position.set(0, 1.5, 3.65);
    g.add(dock);
  }

  return { group: g, accentMat };
}

function createPlayerVanMesh(): {
  root: THREE.Group;
  exterior: THREE.Group;
  paintMat: THREE.MeshLambertMaterial;
} {
  const root = new THREE.Group();
  const exterior = new THREE.Group();
  root.add(exterior);

  const paintMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });

  // Cargo box + cab body (5.4m long x 2.2m wide x 2.4m tall, +Z is forward)
  const cargo = new THREE.Mesh(
    new THREE.BoxGeometry(2.25, 2.15, 3.6),
    new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
  );
  cargo.position.set(0, 1.45, -0.75);
  exterior.add(cargo);

  // Company color stripe along cargo
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.42, 3.64), paintMat);
  stripe.position.set(0, 1.35, -0.75);
  exterior.add(stripe);

  // Cab front painted in company color
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.75, 1.75), paintMat);
  cab.position.set(0, 1.25, 1.85);
  exterior.add(cab);

  // Windshield
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.72, 0.25),
    new THREE.MeshLambertMaterial({ color: 0x1e293b }),
  );
  windshield.position.set(0, 1.65, 2.65);
  exterior.add(windshield);

  // Headlights
  const lightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const leftLight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.22, 0.12), lightMat);
  leftLight.position.set(-0.72, 0.85, 2.74);
  exterior.add(leftLight);
  const rightLight = leftLight.clone();
  rightLight.position.x = 0.72;
  exterior.add(rightLight);

  // Simple dark wheels
  const wheelMat = new THREE.MeshLambertMaterial({ color: 0x18181b });
  const wheelGeom = new THREE.BoxGeometry(0.35, 0.65, 0.75);
  const wheelPositions: [number, number, number][] = [
    [-1.08, 0.38, 1.7],
    [1.08, 0.38, 1.7],
    [-1.08, 0.38, -1.5],
    [1.08, 0.38, -1.5],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const w = new THREE.Mesh(wheelGeom, wheelMat);
    w.position.set(wx, wy, wz);
    exterior.add(w);
  }

  return { root, exterior, paintMat };
}

export class DeliverySystem {
  public readonly group = new THREE.Group();
  public readonly locations: DeliveryLocation[] = [];
  private readonly pathfinder: RoadPathfinder;
  private readonly baseLocation: DeliveryLocation;
  private readonly deliveryStops: DeliveryLocation[] = [];

  private readonly vanRoot: THREE.Group;
  private readonly vanExterior: THREE.Group;
  private readonly vanPaintMat: THREE.MeshLambertMaterial;
  private baseAccentMat: THREE.MeshLambertMaterial | null = null;
  private readonly targetBeacon: THREE.Mesh;
  private routeLine: THREE.Line | null = null;

  private state: VanState = 'waiting_load_at_base';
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
  private actionTimer = 0;
  private readonly deliveryDuration = 1.15;
  private beaconPulse = 0;

  private readonly onSnapshot: (snap: DeliverySnapshot) => void;
  private lastUiEmit = 0;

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
      const radius = getBuildingRadius(seed.kind);
      const buildingPos = findClearBuildingSpot(region, roadPos, radius, placedFootprints, 3.0);

      placedFootprints.push({
        id: seed.id,
        name: seed.name,
        x: buildingPos[0],
        z: buildingPos[1],
        radius,
        nodeId,
      });

      const built = createLocationBuilding(seed.kind);
      const mesh = built.group;
      if (seed.kind === 'base' && built.accentMat) {
        this.baseAccentMat = built.accentMat;
      }
      mesh.position.set(buildingPos[0], 0, buildingPos[1]);
      // Face the delivery road node
      mesh.rotation.y = Math.atan2(roadPos[0] - buildingPos[0], roadPos[1] - buildingPos[1]);
      this.group.add(mesh);

      const loc: DeliveryLocation = {
        id: seed.id,
        name: seed.name,
        subtitle: seed.subtitle,
        kind: seed.kind,
        reward: seed.reward,
        nodeId,
        roadPos,
        buildingPos,
        mesh,
      };
      this.locations.push(loc);
    }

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

    // 3. Player Van #1 starts parked at Base HQ waiting for manual cargo loading
    const van = createPlayerVanMesh();
    this.vanRoot = van.root;
    this.vanExterior = van.exterior;
    this.vanPaintMat = van.paintMat;
    this.group.add(this.vanRoot);

    this.currentTarget = this.baseLocation;
    this.parkAtBaseForLoading();
    this.emitSnapshot();
  }

  public setCompanyColor(hexColor: string): void {
    this.vanPaintMat.color.set(hexColor);
    if (this.baseAccentMat) {
      this.baseAccentMat.color.set(hexColor);
    }
  }

  public restoreProgress(money: number, completedDeliveries: number): void {
    this.money = money;
    this.completedDeliveries = completedDeliveries;
    this.parkAtBaseForLoading();
    this.emitSnapshot();
  }

  public getBasePosition(): [number, number] {
    return this.baseLocation.buildingPos;
  }

  public getCargoOrders(): CargoOrder[] {
    const products: Array<{ name: string; icon: string; kg: number }> = [
      { name: 'Caixa de Encomendas', icon: '📦', kg: 18 },
      { name: 'Palete de Azeite', icon: '🫒', kg: 140 },
      { name: 'Eletrodoméstico', icon: '📺', kg: 32 },
      { name: 'Suprimentos de Mercado', icon: '🛒', kg: 115 },
    ];
    return this.deliveryStops.map((stop, idx) => {
      const p = products[idx % products.length];
      return {
        id: stop.id,
        productName: p.name,
        icon: p.icon,
        weightKg: p.kg,
        destinationName: stop.name,
        destinationKind: stop.kind === 'house' ? 'house' : 'company',
        reward: stop.reward,
      };
    });
  }

  public startRoute(): void {
    if (this.state !== 'waiting_load_at_base' || this.deliveryStops.length === 0) return;
    this.stopIndex = 0;
    this.startLeg(this.baseLocation.nodeId, this.deliveryStops[0]);
    this.emitSnapshot();
  }

  private parkAtBaseForLoading(): void {
    this.state = 'waiting_load_at_base';
    this.stopIndex = 0;
    this.currentTarget = this.baseLocation;
    this.currentPath = [];
    this.rebuildRouteLine();

    const [rx, rz] = this.baseLocation.roadPos;
    const [bx, bz] = this.baseLocation.buildingPos;
    this.vanRoot.position.set(rx, 0.28, rz);
    this.headingRad = Math.atan2(rx - bx, rz - bz);
    this.vanRoot.rotation.y = this.headingRad;

    this.targetBeacon.position.set(rx, 0.42, rz);
    (this.targetBeacon.material as THREE.MeshBasicMaterial).color.setHex(0x3b82f6);
  }

  public setInteriorMode(isInterior: boolean): void {
    // Hide the solid exterior mesh in interior mode so the camera looks cleanly through the HUD windshield
    this.vanExterior.visible = !isInterior;
  }

  public getCameraAnchor(): VanCameraAnchor {
    return {
      position: this.vanRoot.position.clone(),
      headingRad: this.headingRad,
      speed: this.state === 'driving' ? this.currentSpeed : 0,
    };
  }

  public getLocations(): DeliveryLocation[] {
    return this.locations;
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

  public update(dt: number): void {
    // Allow accelerated dev simulation steps (up to 0.5s per frame) while keeping movement smooth
    const clampedDt = Math.min(dt, 0.5);

    // Animate destination beacon
    this.beaconPulse += clampedDt * 3.2;
    const scale = 1 + Math.sin(this.beaconPulse) * 0.16;
    this.targetBeacon.scale.set(scale, scale, 1);

    if (this.state === 'driving') {
      let stepDist = this.currentSpeed * clampedDt;
      let guard = 0;

      while (stepDist > 0 && guard < 12) {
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
              this.parkAtBaseForLoading();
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
      this.actionTimer += clampedDt;
      if (this.actionTimer >= this.deliveryDuration) {
        // Complete delivery, credit reward, head to next stop (or return to base)
        this.money += this.currentTarget.reward;
        this.completedDeliveries += 1;

        const prevNode = this.currentTarget.nodeId;
        this.stopIndex += 1;
        if (this.stopIndex < this.deliveryStops.length) {
          this.startLeg(prevNode, this.deliveryStops[this.stopIndex]);
        } else {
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
      totalStops: this.deliveryStops.length,
      deliveryProgress,
    });
  }
}
