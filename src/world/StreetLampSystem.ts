import * as THREE from 'three';
import type { RegionMapData } from '../types/map';
import { getRoadShoulderHalfWidth, measureRoadAndWaterClearance } from './BuildingPlacement';

interface LampSpot {
  x: number;
  z: number;
  lampX: number;
  lampZ: number;
  rotY: number;
}

/**
 * Modest, well-spaced street lamps along La Albuera's urban streets with strict LOD lighting:
 *  - All poles, arms & lamp heads render via GPU InstancedMeshes (3 draw calls total).
 *  - At dusk/night, a pool of 4 real PointLights dynamically snaps to the 4 lamps nearest the camera
 *    within 145m, delivering crisp real-time street illumination at 60 FPS!
 */
export class StreetLampSystem {
  public readonly group = new THREE.Group();
  private readonly spots: LampSpot[] = [];
  private readonly bulbMat: THREE.MeshBasicMaterial;
  private readonly haloMesh: THREE.InstancedMesh;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private readonly pointLights: THREE.PointLight[] = [];
  private readonly nearestSpots: Array<LampSpot | null> = [null, null, null, null];
  private readonly nearestDistSq: number[] = [Infinity, Infinity, Infinity, Infinity];

  constructor(region: RegionMapData, maxLamps = 34) {
    this.group.name = 'StreetLampSystem';
    this.collectLampSpots(region, maxLamps);

    const count = Math.max(1, this.spots.length);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    this.bulbMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1 });

    const poleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.09, 0.13, 5.2, 6),
      poleMat,
      count,
    );
    const armInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 0.12, 1.35), poleMat, count);
    const bulbInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.42, 0.14, 0.62),
      this.bulbMat,
      count,
    );

    // Subtle warm light-pool disc on the pavement beneath each lamp at night
    const haloGeom = new THREE.CircleGeometry(4.6, 14);
    haloGeom.rotateX(-Math.PI / 2);
    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0xffd27d,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.haloMesh = new THREE.InstancedMesh(haloGeom, this.haloMat, count);

    const dummy = new THREE.Object3D();
    this.spots.forEach((s, i) => {
      dummy.position.set(s.x, 2.6, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(i, dummy.matrix);

      const dirX = Math.sin(s.rotY);
      const dirZ = Math.cos(s.rotY);
      dummy.position.set(s.x + dirX * 0.62, 5.15, s.z + dirZ * 0.62);
      dummy.updateMatrix();
      armInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.lampX, 5.05, s.lampZ);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(s.lampX, 0.28, s.lampZ);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      this.haloMesh.setMatrixAt(i, dummy.matrix);
    });

    poleInst.count = this.spots.length;
    armInst.count = this.spots.length;
    bulbInst.count = this.spots.length;
    this.haloMesh.count = this.spots.length;
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    bulbInst.instanceMatrix.needsUpdate = true;
    this.haloMesh.instanceMatrix.needsUpdate = true;

    this.group.add(poleInst, armInst, bulbInst, this.haloMesh);

    // Pool of 4 LOD PointLights that dynamically follow the 4 nearest lamps to the camera at night
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight(0xffcf78, 0, 34, 1.5);
      light.visible = false;
      this.group.add(light);
      this.pointLights.push(light);
    }
  }

  private collectLampSpots(region: RegionMapData, maxLamps: number): void {
    const minSpacing = 44;
    let idx = 0;
    for (const road of region.roads) {
      if (this.spots.length >= maxLamps) break;
      if (
        road.highway !== 'secondary' &&
        road.highway !== 'tertiary' &&
        road.highway !== 'residential' &&
        road.highway !== 'unclassified'
      ) {
        continue;
      }

      const offset = getRoadShoulderHalfWidth(road) + 1.05;
      const pts = road.points;
      for (let i = 0; i < pts.length - 1; i++) {
        if (this.spots.length >= maxLamps) break;
        const [ax, az] = pts[i];
        const [bx, bz] = pts[i + 1];
        const mx = (ax + bx) * 0.5;
        const mz = (az + bz) * 0.5;
        if (Math.hypot(mx, mz) > 350) continue;

        const dx = bx - ax;
        const dz = bz - az;
        const len = Math.hypot(dx, dz);
        if (len < 16) continue;

        idx += 1;
        const side = idx % 2 === 0 ? 1 : -1;
        const nx = (-dz / len) * side;
        const nz = (dx / len) * side;
        const px = mx + nx * offset;
        const pz = mz + nz * offset;

        // Keep poles clear of asphalt & well-spaced so streets stay clean and uncluttered
        const { minClearance } = measureRoadAndWaterClearance(region, px, pz, 0.45);
        if (minClearance < 0.35) continue;

        let tooClose = false;
        for (const s of this.spots) {
          if (Math.hypot(px - s.x, pz - s.z) < minSpacing) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) continue;

        // Point lamp arm back toward the road centerline
        const rotY = Math.atan2(-nx, -nz);
        const lampX = px - nx * 1.1;
        const lampZ = pz - nz * 1.1;
        this.spots.push({ x: px, z: pz, lampX, lampZ, rotY });
      }
    }
  }

  /**
   * Updates LOD visibility & snaps the 4 pooled PointLights to the nearest lamps at dusk/night.
   */
  public update(cameraPos: THREE.Vector3, nightFactor: number): void {
    const showPoles = cameraPos.y <= 380;
    this.group.visible = showPoles;
    if (!showPoles) return;

    const lit = nightFactor > 0.12;
    this.bulbMat.color.setHex(lit ? 0xfff3b0 : 0xcbd5e1);
    this.haloMesh.visible = lit;
    this.haloMat.opacity = lit ? nightFactor * 0.22 : 0;

    if (!lit || cameraPos.y > 190) {
      for (const l of this.pointLights) {
        l.visible = false;
        l.intensity = 0;
      }
      return;
    }

    // Find up to 4 closest street lamps within 145m of the camera (zero per-frame allocations)
    const maxDistSq = 145 * 145;
    let foundCount = 0;
    for (let k = 0; k < 4; k++) {
      this.nearestSpots[k] = null;
      this.nearestDistSq[k] = Infinity;
    }

    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i];
      const dx = s.lampX - cameraPos.x;
      const dz = s.lampZ - cameraPos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > maxDistSq || dSq >= this.nearestDistSq[3]) continue;

      let insertIdx = 3;
      while (insertIdx > 0 && dSq < this.nearestDistSq[insertIdx - 1]) {
        this.nearestDistSq[insertIdx] = this.nearestDistSq[insertIdx - 1];
        this.nearestSpots[insertIdx] = this.nearestSpots[insertIdx - 1];
        insertIdx -= 1;
      }
      this.nearestDistSq[insertIdx] = dSq;
      this.nearestSpots[insertIdx] = s;
      if (foundCount < 4) foundCount += 1;
    }

    const intensity = nightFactor * 16;
    for (let i = 0; i < this.pointLights.length; i++) {
      const light = this.pointLights[i];
      const s = i < foundCount ? this.nearestSpots[i] : null;
      if (s) {
        light.position.set(s.lampX, 4.9, s.lampZ);
        light.intensity = intensity;
        light.visible = true;
      } else {
        light.visible = false;
        light.intensity = 0;
      }
    }
  }
}
