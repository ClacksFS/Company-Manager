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
  prevNode: number;
  edgeLength: number;
  progress: number; // meters traveled along current edge
  speed: number; // m/s
  highway: string;
  respawns: number;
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

function createSimpleVehicleMesh(color: number): THREE.Group {
  const group = new THREE.Group();

  // Simple box body (lightweight van/cargo box look: 4.8m long x 2.1m wide x 2.0m tall)
  const bodyGeom = new THREE.BoxGeometry(2.2, 2.0, 4.8);
  const bodyMat = new THREE.MeshLambertMaterial({ color });
  const body = new THREE.Mesh(bodyGeom, bodyMat);
  body.position.y = 1.15;
  group.add(body);

  // Tiny dark windshield strip at the front (+Z local) so direction is instantly readable
  const frontGeom = new THREE.BoxGeometry(1.9, 0.7, 0.35);
  const frontMat = new THREE.MeshLambertMaterial({ color: 0x1e293b });
  const front = new THREE.Mesh(frontGeom, frontMat);
  front.position.set(0, 1.55, 2.3);
  group.add(front);

  return group;
}

export class TrafficTester {
  public readonly group = new THREE.Group();
  private readonly nodes = new Map<number, [number, number]>();
  private readonly adjacency = new Map<number, OutgoingEdge[]>();
  private readonly centerSpawnNodes: number[] = [];
  private readonly vehicles: TestVehicle[] = [];
  private totalRespawns = 0;

  constructor(region: RegionMapData, vehicleCount = 10) {
    this.group.name = 'TrafficTester';
    this.buildGraph(region);
    this.spawnVehicles(vehicleCount);
  }

  public getVehicleCount(): number {
    return this.vehicles.length;
  }

  public getTotalRespawns(): number {
    return this.totalRespawns;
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
        prevNode: start.from,
        edgeLength: start.edge.length,
        progress: Math.random() * start.edge.length * 0.5,
        speed: getSpeedForHighway(start.edge.highway),
        highway: start.edge.highway,
        respawns: 0,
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
    vehicle.prevNode = start.from;
    vehicle.edgeLength = start.edge.length;
    vehicle.progress = 0;
    vehicle.highway = start.edge.highway;
    vehicle.speed = getSpeedForHighway(start.edge.highway);
    vehicle.respawns += 1;
    this.totalRespawns += 1;
  }

  public update(dt: number): void {
    const clampedDt = Math.min(dt, 0.05);

    for (const v of this.vehicles) {
      let remaining = v.speed * clampedDt;

      // Step across one or more short edges cleanly in a single frame
      let guard = 0;
      while (remaining > 0 && guard < 12) {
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
            v.prevNode = v.fromNode;
            v.fromNode = arrivedNode;
            v.toNode = next.to;
            v.edgeLength = next.length;
            v.progress = 0;
            v.highway = next.highway;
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
