import * as THREE from 'three';
import type { GraphEdge, RegionMapData } from '../types/map';

interface OutgoingEdge {
  to: number;
  length: number;
  highway: string;
}

interface TestVehicle {
  mesh: THREE.Group;
  fromNode: number;
  toNode: number;
  edgeLength: number;
  progress: number; // meters traveled along current edge
  speed: number; // m/s
}

const VEHICLE_COLORS = [
  0xef4444, // red
  0x3b82f6, // blue
  0x10b981, // emerald
  0xf59e0b, // amber
  0x8b5cf6, // violet
  0xec4899, // pink
  0x06b6d4, // cyan
  0xf97316, // orange
  0x84cc16, // lime
  0xf8fafc, // white
];

function getSpeedForHighway(highway: string): number {
  switch (highway) {
    case 'motorway':
    case 'trunk':
    case 'primary':
      return 34; // ~120 km/h scaled nicely for top-down readability
    case 'secondary':
    case 'primary_link':
    case 'secondary_link':
      return 26;
    case 'tertiary':
    case 'tertiary_link':
      return 21;
    case 'service':
    case 'track':
      return 12;
    default:
      return 16; // urban streets
  }
}

// Shared lightweight geometries & materials for 30+ modeled compact civilian cars
const CAR_CHASSIS_GEOM = new THREE.BoxGeometry(1.78, 0.62, 3.85);
const CAR_CABIN_GEOM = new THREE.BoxGeometry(1.54, 0.56, 2.05);
const CAR_WINDSHIELD_GEOM = new THREE.BoxGeometry(1.42, 0.42, 2.12);
const CAR_SIDE_GLASS_GEOM = new THREE.BoxGeometry(1.58, 0.36, 1.65);
const CAR_BUMPER_GEOM = new THREE.BoxGeometry(1.82, 0.22, 0.24);
const CAR_HEADLIGHT_GEOM = new THREE.BoxGeometry(0.32, 0.16, 0.08);
const CAR_WHEEL_GEOM = new THREE.CylinderGeometry(0.28, 0.28, 0.22, 10);
CAR_WHEEL_GEOM.rotateZ(Math.PI / 2);

const CAR_GLASS_MAT = new THREE.MeshLambertMaterial({ color: 0x1e293b });
const CAR_BUMPER_MAT = new THREE.MeshLambertMaterial({ color: 0x334155 });
const CAR_WHEEL_MAT = new THREE.MeshLambertMaterial({ color: 0x18181b });
const CAR_HEADLIGHT_MAT = new THREE.MeshBasicMaterial({ color: 0xfef08a });
const CAR_TAILLIGHT_MAT = new THREE.MeshBasicMaterial({ color: 0xef4444 });

function createSimpleVehicleMesh(color: number): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color });

  // Lower compact car body (+Z is front)
  const chassis = new THREE.Mesh(CAR_CHASSIS_GEOM, bodyMat);
  chassis.position.set(0, 0.56, 0);
  group.add(chassis);

  // Upper cabin & roof
  const cabin = new THREE.Mesh(CAR_CABIN_GEOM, bodyMat);
  cabin.position.set(0, 1.12, -0.2);
  group.add(cabin);

  // Tinted front/rear windshields & side windows
  const windshield = new THREE.Mesh(CAR_WINDSHIELD_GEOM, CAR_GLASS_MAT);
  windshield.position.set(0, 1.1, -0.2);
  group.add(windshield);

  const sideGlass = new THREE.Mesh(CAR_SIDE_GLASS_GEOM, CAR_GLASS_MAT);
  sideGlass.position.set(0, 1.11, -0.2);
  group.add(sideGlass);

  // Front & rear dark bumpers
  const frontBumper = new THREE.Mesh(CAR_BUMPER_GEOM, CAR_BUMPER_MAT);
  frontBumper.position.set(0, 0.34, 1.9);
  group.add(frontBumper);
  const rearBumper = new THREE.Mesh(CAR_BUMPER_GEOM, CAR_BUMPER_MAT);
  rearBumper.position.set(0, 0.34, -1.9);
  group.add(rearBumper);

  // Headlights (+Z) and taillights (-Z)
  for (const sx of [-0.58, 0.58]) {
    const hl = new THREE.Mesh(CAR_HEADLIGHT_GEOM, CAR_HEADLIGHT_MAT);
    hl.position.set(sx, 0.62, 1.94);
    group.add(hl);
    const tl = new THREE.Mesh(CAR_HEADLIGHT_GEOM, CAR_TAILLIGHT_MAT);
    tl.position.set(sx, 0.62, -1.94);
    group.add(tl);
  }

  // 4 wheels
  for (const [wx, wz] of [[-0.86, 1.18], [0.86, 1.18], [-0.86, -1.18], [0.86, -1.18]]) {
    const wheel = new THREE.Mesh(CAR_WHEEL_GEOM, CAR_WHEEL_MAT);
    wheel.position.set(wx, 0.28, wz);
    group.add(wheel);
  }

  return group;
}

export class TrafficTester {
  public readonly group = new THREE.Group();
  private readonly nodes = new Map<number, [number, number]>();
  private readonly adjacency = new Map<number, OutgoingEdge[]>();
  private readonly centerSpawnNodes: number[] = [];
  private readonly vehicles: TestVehicle[] = [];

  constructor(region: RegionMapData, vehicleCount = 10) {
    this.group.name = 'TrafficTester';
    this.buildGraph(region);
    this.spawnVehicles(vehicleCount);
  }

  /**
   * Per-car 3D camera distance culling: only cars within `maxRadius` of the camera render.
   */
  public updateVisibilityByCamera(cameraPos: THREE.Vector3, maxRadius = 175): void {
    const maxRadiusSq = maxRadius * maxRadius;
    for (const v of this.vehicles) {
      const dx = v.mesh.position.x - cameraPos.x;
      const dz = v.mesh.position.z - cameraPos.z;
      const distSq = dx * dx + cameraPos.y * cameraPos.y + dz * dz;
      v.mesh.visible = distSq <= maxRadiusSq;
    }
  }

  private buildGraph(region: RegionMapData): void {
    for (const [idStr, coords] of Object.entries(region.graph.nodes)) {
      const id = Number(idStr);
      this.nodes.set(id, coords);
      this.adjacency.set(id, []);
    }

    const addDirected = (from: number, to: number, edge: GraphEdge) => {
      if (from === to || edge.length < 0.2) return;
      const list = this.adjacency.get(from);
      if (!list) return;
      // Avoid duplicate parallel edges between the exact same nodes
      if (!list.some((e) => e.to === to)) {
        list.push({ to, length: edge.length, highway: edge.highway });
      }
    };

    for (const edge of region.graph.edges) {
      addDirected(edge.from, edge.to, edge);
      if (!edge.oneway) {
        addDirected(edge.to, edge.from, edge);
      }
    }

    // Collect well-connected nodes near the center of La Albuera for spawning & respawning
    for (const [id, [x, z]] of this.nodes.entries()) {
      const outgoing = this.adjacency.get(id);
      if (!outgoing || outgoing.length === 0) continue;
      const distFromCenter = Math.hypot(x, z);
      if (distFromCenter <= 340 && outgoing.length >= 2) {
        this.centerSpawnNodes.push(id);
      }
    }

    // Fallback if a future region has sparse nodes near (0,0)
    if (this.centerSpawnNodes.length === 0) {
      for (const [id, outgoing] of this.adjacency.entries()) {
        if (outgoing.length > 0) this.centerSpawnNodes.push(id);
      }
    }
  }

  private pickRandomCenterStart(): { from: number; edge: OutgoingEdge } | null {
    if (this.centerSpawnNodes.length === 0) return null;
    for (let attempt = 0; attempt < 20; attempt++) {
      const from = this.centerSpawnNodes[Math.floor(Math.random() * this.centerSpawnNodes.length)];
      const edges = this.adjacency.get(from);
      if (edges && edges.length > 0) {
        const edge = edges[Math.floor(Math.random() * edges.length)];
        return { from, edge };
      }
    }
    return null;
  }

  private spawnVehicles(count: number): void {
    for (let i = 0; i < count; i++) {
      const start = this.pickRandomCenterStart();
      if (!start) break;

      const mesh = createSimpleVehicleMesh(VEHICLE_COLORS[i % VEHICLE_COLORS.length]);
      this.group.add(mesh);

      const vehicle: TestVehicle = {
        mesh,
        fromNode: start.from,
        toNode: start.edge.to,
        edgeLength: start.edge.length,
        progress: Math.random() * start.edge.length * 0.5,
        speed: getSpeedForHighway(start.edge.highway),
      };

      this.syncVehicleTransform(vehicle);
      this.vehicles.push(vehicle);
    }
  }

  private respawnAtCenter(vehicle: TestVehicle): void {
    const start = this.pickRandomCenterStart();
    if (!start) return;

    vehicle.fromNode = start.from;
    vehicle.toNode = start.edge.to;
    vehicle.edgeLength = start.edge.length;
    vehicle.progress = 0;
    vehicle.speed = getSpeedForHighway(start.edge.highway);
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 2.5);

    for (const v of this.vehicles) {
      let remaining = v.speed * clampedDt;

      // Step across one or more short edges cleanly in a single frame
      let guard = 0;
      while (remaining > 0 && guard < 40) {
        guard++;
        const distLeft = v.edgeLength - v.progress;
        if (remaining < distLeft) {
          v.progress += remaining;
          remaining = 0;
        } else {
          remaining -= distLeft;
          const arrivedNode = v.toNode;
          const outgoing = this.adjacency.get(arrivedNode) ?? [];

          // Exclude going straight back where we came from; if no forward/turn exit exists, it's a dead end -> respawn at center
          const forwardOptions = outgoing.filter((e) => e.to !== v.fromNode);
          if (forwardOptions.length === 0) {
            this.respawnAtCenter(v);
            remaining = 0;
          } else {
            const next = forwardOptions[Math.floor(Math.random() * forwardOptions.length)];
            v.fromNode = arrivedNode;
            v.toNode = next.to;
            v.edgeLength = next.length;
            v.progress = 0;
            v.speed = getSpeedForHighway(next.highway);
          }
        }
      }

      this.syncVehicleTransform(v);
    }
  }

  private syncVehicleTransform(v: TestVehicle): void {
    const a = this.nodes.get(v.fromNode);
    const b = this.nodes.get(v.toNode);
    if (!a || !b) return;

    const t = v.edgeLength > 0 ? THREE.MathUtils.clamp(v.progress / v.edgeLength, 0, 1) : 0;
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);

    // Slight right-hand lane offset (Spain drives on the right)
    let laneOffsetX = 0;
    let laneOffsetZ = 0;
    if (len > 0.05) {
      const rightX = -dz / len;
      const rightZ = dx / len;
      const offset = 1.35;
      laneOffsetX = rightX * offset;
      laneOffsetZ = rightZ * offset;
    }

    const x = a[0] + dx * t + laneOffsetX;
    const z = a[1] + dz * t + laneOffsetZ;

    v.mesh.position.set(x, 0.28, z);
    if (len > 0.05) {
      // +Z local is the front of the vehicle
      v.mesh.rotation.y = Math.atan2(dx, dz);
    }
  }
}
