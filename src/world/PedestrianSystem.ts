import * as THREE from 'three';
import type { RegionMapData } from '../types/map';

interface SidewalkSegment {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  length: number;
  nx: number;
  nz: number;
  sideOffset: number;
}

interface PedestrianAgent {
  group: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  segment: SidewalkSegment;
  side: 1 | -1;
  dir: 1 | -1;
  progress: number;
  speed: number;
  walkPhase: number;
}

// Shared ultra-lightweight stick-figure geometries & materials
const HEAD_GEOM = new THREE.SphereGeometry(0.16, 8, 6);
const TORSO_GEOM = new THREE.CylinderGeometry(0.06, 0.06, 0.68, 6);
const LIMB_GEOM = new THREE.CylinderGeometry(0.038, 0.035, 0.62, 5);
LIMB_GEOM.translate(0, -0.31, 0); // Pivot at hip/shoulder for natural swinging!

const ARM_GEOM = new THREE.CylinderGeometry(0.032, 0.03, 0.52, 5);
ARM_GEOM.translate(0, -0.26, 0);

const SKIN_MAT = new THREE.MeshLambertMaterial({ color: 0xf2c9a0 });
const PANTS_MAT = new THREE.MeshLambertMaterial({ color: 0x1e293b });
const SHIRT_MATS = [
  new THREE.MeshLambertMaterial({ color: 0xef4444 }),
  new THREE.MeshLambertMaterial({ color: 0x3b82f6 }),
  new THREE.MeshLambertMaterial({ color: 0x10b981 }),
  new THREE.MeshLambertMaterial({ color: 0xf59e0b }),
  new THREE.MeshLambertMaterial({ color: 0x8b5cf6 }),
  new THREE.MeshLambertMaterial({ color: 0xf8fafc }),
];

/**
 * Simple stick-figure pedestrians strolling on urban sidewalks.
 * Strict LOD: ONLY active & visible in `chase` ("Seguir") and `interior` ("Cabine") camera modes,
 * with per-pedestrian 3D camera-distance culling so overview mode pays zero CPU/GPU cost.
 */
export class PedestrianSystem {
  public readonly group = new THREE.Group();
  private readonly segments: SidewalkSegment[] = [];
  private readonly agents: PedestrianAgent[] = [];

  constructor(region: RegionMapData, count = 34) {
    this.group.name = 'PedestrianSystem';
    this.group.visible = false;
    this.collectSidewalks(region);
    this.spawnPedestrians(count);
  }

  private collectSidewalks(region: RegionMapData): void {
    for (const road of region.roads) {
      // Only urban streets & local roads have sidewalks for pedestrians
      if (
        road.highway !== 'residential' &&
        road.highway !== 'unclassified' &&
        road.highway !== 'living_street' &&
        road.highway !== 'tertiary' &&
        road.highway !== 'secondary'
      ) {
        continue;
      }

      const sideOffset =
        road.highway === 'secondary' ? 6.0 : road.highway === 'tertiary' ? 5.0 : 3.65;

      const pts = road.points;
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        if (Math.hypot(mx, mz) > 360) continue;

        const dx = bx - ax;
        const dz = bz - az;
        const length = Math.hypot(dx, dz);
        if (length < 14) continue;

        this.segments.push({
          ax,
          az,
          bx,
          bz,
          length,
          nx: -dz / length,
          nz: dx / length,
          sideOffset,
        });
      }
    }
  }

  private spawnPedestrians(count: number): void {
    if (this.segments.length === 0) return;

    let seed = 7711;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < count; i++) {
      const seg = this.segments[Math.floor(rand() * this.segments.length)];
      const shirtMat = SHIRT_MATS[i % SHIRT_MATS.length];

      const ped = new THREE.Group();

      const head = new THREE.Mesh(HEAD_GEOM, SKIN_MAT);
      head.position.y = 1.56;
      ped.add(head);

      const torso = new THREE.Mesh(TORSO_GEOM, shirtMat);
      torso.position.y = 1.04;
      ped.add(torso);

      const leftLeg = new THREE.Mesh(LIMB_GEOM, PANTS_MAT);
      leftLeg.position.set(-0.09, 0.68, 0);
      ped.add(leftLeg);

      const rightLeg = new THREE.Mesh(LIMB_GEOM, PANTS_MAT);
      rightLeg.position.set(0.09, 0.68, 0);
      ped.add(rightLeg);

      const leftArm = new THREE.Mesh(ARM_GEOM, shirtMat);
      leftArm.position.set(-0.14, 1.32, 0);
      ped.add(leftArm);

      const rightArm = new THREE.Mesh(ARM_GEOM, shirtMat);
      rightArm.position.set(0.14, 1.32, 0);
      ped.add(rightArm);

      this.group.add(ped);

      const agent: PedestrianAgent = {
        group: ped,
        leftLeg,
        rightLeg,
        leftArm,
        rightArm,
        segment: seg,
        side: rand() > 0.5 ? 1 : -1,
        dir: rand() > 0.5 ? 1 : -1,
        progress: rand() * seg.length,
        speed: 1.25 + rand() * 0.55,
        walkPhase: rand() * Math.PI * 2,
      };
      this.syncTransform(agent);
      this.agents.push(agent);
    }
  }

  private syncTransform(a: PedestrianAgent): void {
    const s = a.segment;
    const t = s.length > 0 ? a.progress / s.length : 0;
    const x = s.ax + (s.bx - s.ax) * t + s.nx * s.sideOffset * a.side;
    const z = s.az + (s.bz - s.az) * t + s.nz * s.sideOffset * a.side;
    a.group.position.set(x, 0.14, z);

    const dx = (s.bx - s.ax) * a.dir;
    const dz = (s.bz - s.az) * a.dir;
    a.group.rotation.y = Math.atan2(dx, dz);
  }

  /**
   * Only simulates & renders pedestrians when `enabled` (chase/interior camera)
   * and within `maxRadius` meters of the camera.
   */
  public update(dt: number, enabled: boolean, cameraPos: THREE.Vector3, maxRadius = 135): void {
    if (!enabled) {
      if (this.group.visible) this.group.visible = false;
      return;
    }
    if (!this.group.visible) this.group.visible = true;

    const clampedDt = Math.min(dt, 0.15);
    const maxRadiusSq = maxRadius * maxRadius;

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const dx = a.group.position.x - cameraPos.x;
      const dz = a.group.position.z - cameraPos.z;
      const near = dx * dx + cameraPos.y * cameraPos.y + dz * dz <= maxRadiusSq;
      a.group.visible = near;
      if (!near) continue;

      a.progress += a.speed * clampedDt * a.dir;
      if (a.progress >= a.segment.length) {
        a.progress = a.segment.length;
        a.dir = -1;
      } else if (a.progress <= 0) {
        a.progress = 0;
        a.dir = 1;
      }

      a.walkPhase += clampedDt * a.speed * 5.4;
      const swing = Math.sin(a.walkPhase) * 0.55;
      a.leftLeg.rotation.x = swing;
      a.rightLeg.rotation.x = -swing;
      a.leftArm.rotation.x = -swing * 0.75;
      a.rightArm.rotation.x = swing * 0.75;

      this.syncTransform(a);
    }
  }
}
