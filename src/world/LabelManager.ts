import * as THREE from 'three';
import type { RegionMapData } from '../types/map';
import type { DeliveryLocation } from './DeliverySystem';

interface ProjectedLocationEl {
  data: DeliveryLocation;
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  pinW: number;
  lastOpacity: string;
  lastX: number;
  lastY: number;
}

interface ProjectedHighwayEl {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  lastOpacity: string;
  lastX: number;
  lastY: number;
}

interface ProjectedStreetEl {
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
  isMain: boolean;
  boxW: number;
  lastOpacity: string;
  lastX: number;
  lastY: number;
}

function getShieldClass(ref: string): string {
  const upper = ref.toUpperCase();
  if (upper.startsWith('N-432A') || upper.startsWith('N-435')) return 'shield-national-alt';
  if (upper.startsWith('N-')) return 'shield-national';
  if (upper.startsWith('EX-')) return 'shield-regional';
  if (upper.startsWith('BA-')) return 'shield-provincial';
  return 'shield-default';
}

export class LabelManager {
  private readonly container: HTMLElement;
  private readonly locationEls: ProjectedLocationEl[] = [];
  private readonly highwayEls: ProjectedHighwayEl[] = [];
  private readonly streetEls: ProjectedStreetEl[] = [];
  private readonly projVec = new THREE.Vector3();
  private lastSortedTargetId: string | undefined = '__init__';

  // Reusable flat screen-space collision buffer (4 floats per box: x, y, w, h) -> zero per-frame allocations
  private readonly occupiedFlat: number[] = [];

  constructor(container: HTMLElement) {
    this.container = container;
  }

  public addDeliveryLocations(locations: DeliveryLocation[]): void {
    for (const loc of locations) {
      const el = document.createElement('div');
      const icon =
        loc.kind === 'base' ? '🏢' : loc.kind === 'house' ? '🏠' : loc.kind === 'farm' ? '🚜' : '🏭';
      el.className = `map-label location-pin location-${loc.kind}`;
      el.textContent = `${icon} ${loc.name}`;
      el.style.opacity = '0';
      this.container.appendChild(el);
      this.locationEls.push({
        data: loc,
        el,
        worldPos: new THREE.Vector3(loc.buildingPos[0], 7.5, loc.buildingPos[1]),
        pinW: Math.min(170, Math.max(105, loc.name.length * 7.2)),
        lastOpacity: '0',
        lastX: -9999,
        lastY: -9999,
      });
    }
    this.lastSortedTargetId = '__init__';
  }

  public addRegionLabels(region: RegionMapData): void {
    // Highway shields (N-432, N-432a, N-435, BA-006, EX-363)
    for (const item of region.highwayLabels) {
      const el = document.createElement('div');
      el.className = `map-label highway-shield ${getShieldClass(item.ref)}`;
      el.textContent = item.ref;
      if (item.name) {
        el.title = `${item.ref} — ${item.name}`;
      }
      el.style.opacity = '0';
      this.container.appendChild(el);
      this.highwayEls.push({
        el,
        worldPos: new THREE.Vector3(item.x, 1.5, item.z),
        lastOpacity: '0',
        lastX: -9999,
        lastY: -9999,
      });
    }

    // Urban street & road names (revealed cleanly as the player zooms in)
    for (const item of region.streetLabels) {
      const el = document.createElement('div');
      const isMain =
        item.highway === 'primary' ||
        item.highway === 'secondary' ||
        item.highway === 'tertiary' ||
        Boolean(item.ref);
      el.className = `map-label street-label${isMain ? ' street-label-main' : ''}`;
      el.textContent = item.name;
      el.style.opacity = '0';
      this.container.appendChild(el);
      this.streetEls.push({
        el,
        worldPos: new THREE.Vector3(item.x, 1.0, item.z),
        isMain,
        boxW: Math.min(180, Math.max(76, item.name.length * 6.8)),
        lastOpacity: '0',
        lastX: -9999,
        lastY: -9999,
      });
    }
  }

  private overlaps(x: number, y: number, w: number, h: number): boolean {
    const buf = this.occupiedFlat;
    for (let i = 0; i < buf.length; i += 4) {
      if (
        Math.abs(x - buf[i]) < (w + buf[i + 2]) * 0.5 &&
        Math.abs(y - buf[i + 1]) < (h + buf[i + 3]) * 0.5
      ) {
        return true;
      }
    }
    return false;
  }

  private hideItem(item: { el: HTMLDivElement; lastOpacity: string }): void {
    if (item.lastOpacity !== '0') {
      item.el.style.opacity = '0';
      item.lastOpacity = '0';
    }
  }

  private showItem(
    item: { el: HTMLDivElement; lastOpacity: string; lastX: number; lastY: number },
    opacity: string,
    sx: number,
    sy: number,
    anchorTransform: string,
  ): void {
    if (item.lastOpacity !== opacity) {
      item.el.style.opacity = opacity;
      item.lastOpacity = opacity;
    }
    if (Math.abs(sx - item.lastX) > 0.35 || Math.abs(sy - item.lastY) > 0.35) {
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) ${anchorTransform}`;
      item.lastX = sx;
      item.lastY = sy;
    }
  }

  public update(camera: THREE.PerspectiveCamera, cameraDistance: number, activeTargetId?: string): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.occupiedFlat.length = 0;

    // Re-sort priority only when active target actually changes (not 60 times/sec)
    if (activeTargetId !== this.lastSortedTargetId) {
      this.lastSortedTargetId = activeTargetId;
      this.locationEls.sort((a, b) => {
        const rank = (item: ProjectedLocationEl) =>
          item.data.id === activeTargetId
            ? 0
            : item.data.kind === 'base'
              ? 1
              : item.data.kind === 'farm'
                ? 2
                : 3;
        return rank(a) - rank(b);
      });
    }

    // 0. True 3D camera-distance LOD for location labels so the map stays clean when zoomed out
    const camPos = camera.position;
    for (let i = 0; i < this.locationEls.length; i++) {
      const item = this.locationEls[i];
      const isActiveTarget = item.data.id === activeTargetId;
      const isPriority = isActiveTarget || item.data.kind === 'base';

      if (!isActiveTarget) {
        const dx = item.worldPos.x - camPos.x;
        const dy = item.worldPos.y - camPos.y;
        const dz = item.worldPos.z - camPos.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        const maxDist =
          item.data.kind === 'base'
            ? 650
            : item.data.kind === 'farm'
              ? 290
              : item.data.kind === 'company'
                ? 220
                : 160; // house
        if (distSq > maxDist * maxDist) {
          this.hideItem(item);
          continue;
        }
      }

      this.projVec.copy(item.worldPos).project(camera);
      if (
        this.projVec.z > 1 ||
        this.projVec.x < -1.05 ||
        this.projVec.x > 1.05 ||
        this.projVec.y < -1.05 ||
        this.projVec.y > 1.05
      ) {
        this.hideItem(item);
        continue;
      }

      const sx = (this.projVec.x * 0.5 + 0.5) * width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * height;
      const pinH = 26;

      if (!isPriority && this.overlaps(sx, sy, item.pinW, pinH)) {
        this.hideItem(item);
        continue;
      }

      this.occupiedFlat.push(sx, sy, item.pinW, pinH);
      this.showItem(item, '1', sx, sy, 'translate(-50%, -100%)');
    }

    // 1. Always prioritize highway shields
    for (let i = 0; i < this.highwayEls.length; i++) {
      const item = this.highwayEls[i];
      this.projVec.copy(item.worldPos).project(camera);
      if (
        this.projVec.z > 1 ||
        this.projVec.x < -1.1 ||
        this.projVec.x > 1.1 ||
        this.projVec.y < -1.1 ||
        this.projVec.y > 1.1
      ) {
        this.hideItem(item);
        continue;
      }

      const sx = (this.projVec.x * 0.5 + 0.5) * width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * height;

      if (this.overlaps(sx, sy, 68, 28)) {
        this.hideItem(item);
        continue;
      }

      this.occupiedFlat.push(sx, sy, 68, 28);
      this.showItem(item, '1', sx, sy, 'translate(-50%, -50%)');
    }

    // 2. Show major road names at medium zoom, and residential street names when zoomed closer
    const showMainNames = cameraDistance < 1900;
    const showAllStreets = cameraDistance < 760;

    for (let i = 0; i < this.streetEls.length; i++) {
      const item = this.streetEls[i];
      if ((item.isMain && !showMainNames) || (!item.isMain && !showAllStreets)) {
        this.hideItem(item);
        continue;
      }

      this.projVec.copy(item.worldPos).project(camera);
      if (
        this.projVec.z > 1 ||
        this.projVec.x < -1.05 ||
        this.projVec.x > 1.05 ||
        this.projVec.y < -1.05 ||
        this.projVec.y > 1.05
      ) {
        this.hideItem(item);
        continue;
      }

      const sx = (this.projVec.x * 0.5 + 0.5) * width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * height;
      const boxH = 22;

      if (this.overlaps(sx, sy, item.boxW, boxH)) {
        this.hideItem(item);
        continue;
      }

      this.occupiedFlat.push(sx, sy, item.boxW, boxH);
      this.showItem(item, item.isMain ? '0.92' : '0.85', sx, sy, 'translate(-50%, -50%)');
    }
  }
}
