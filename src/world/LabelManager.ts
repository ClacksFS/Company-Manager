import * as THREE from 'three';
import type { HighwayLabel, RegionMapData, StreetLabel } from '../types/map';
import type { DeliveryLocation } from './DeliverySystem';

interface ProjectedLocationEl {
  data: DeliveryLocation;
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
}

interface ProjectedHighwayEl {
  data: HighwayLabel;
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
}

interface ProjectedStreetEl {
  data: StreetLabel;
  el: HTMLDivElement;
  worldPos: THREE.Vector3;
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
      this.container.appendChild(el);
      this.locationEls.push({
        data: loc,
        el,
        worldPos: new THREE.Vector3(loc.buildingPos[0], 7.5, loc.buildingPos[1]),
      });
    }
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
      this.container.appendChild(el);
      this.highwayEls.push({
        data: item,
        el,
        worldPos: new THREE.Vector3(item.x, 1.5, item.z),
      });
    }

    // Urban street & road names (revealed cleanly as the player zooms in)
    for (const item of region.streetLabels) {
      const el = document.createElement('div');
      const isMainRoad =
        item.highway === 'primary' ||
        item.highway === 'secondary' ||
        item.highway === 'tertiary' ||
        Boolean(item.ref);
      el.className = `map-label street-label${isMainRoad ? ' street-label-main' : ''}`;
      el.textContent = item.name;
      this.container.appendChild(el);
      this.streetEls.push({
        data: item,
        el,
        worldPos: new THREE.Vector3(item.x, 1.0, item.z),
      });
    }
  }

  public update(camera: THREE.PerspectiveCamera, cameraDistance: number): void {
    const width = window.innerWidth;
    const height = window.innerHeight;

    // Track occupied screen boxes to avoid cluttered overlapping labels
    const occupied: Array<{ x: number; y: number; w: number; h: number }> = [];

    const overlaps = (x: number, y: number, w: number, h: number): boolean => {
      for (const box of occupied) {
        if (Math.abs(x - box.x) < (w + box.w) * 0.5 && Math.abs(y - box.y) < (h + box.h) * 0.5) {
          return true;
        }
      }
      return false;
    };

    // 0. Always show Base and Delivery location pins cleanly
    for (const item of this.locationEls) {
      this.projVec.copy(item.worldPos).project(camera);
      if (
        this.projVec.z > 1 ||
        this.projVec.x < -1.05 ||
        this.projVec.x > 1.05 ||
        this.projVec.y < -1.05 ||
        this.projVec.y > 1.05
      ) {
        item.el.style.opacity = '0';
        continue;
      }

      const sx = (this.projVec.x * 0.5 + 0.5) * width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * height;
      occupied.push({ x: sx, y: sy, w: 120, h: 26 });
      item.el.style.opacity = '1';
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }

    // 1. Always prioritize highway shields
    for (const item of this.highwayEls) {
      this.projVec.copy(item.worldPos).project(camera);
      if (
        this.projVec.z > 1 ||
        this.projVec.x < -1.1 ||
        this.projVec.x > 1.1 ||
        this.projVec.y < -1.1 ||
        this.projVec.y > 1.1
      ) {
        item.el.style.opacity = '0';
        continue;
      }

      const sx = (this.projVec.x * 0.5 + 0.5) * width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * height;

      if (overlaps(sx, sy, 68, 28)) {
        item.el.style.opacity = '0';
        continue;
      }

      occupied.push({ x: sx, y: sy, w: 68, h: 28 });
      item.el.style.opacity = '1';
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }

    // 2. Show major road names at medium zoom, and residential street names when zoomed closer
    const showMainNames = cameraDistance < 1900;
    const showAllStreets = cameraDistance < 760;

    for (const item of this.streetEls) {
      const isMain =
        item.data.highway === 'primary' ||
        item.data.highway === 'secondary' ||
        item.data.highway === 'tertiary' ||
        Boolean(item.data.ref);

      if ((isMain && !showMainNames) || (!isMain && !showAllStreets)) {
        item.el.style.opacity = '0';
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
        item.el.style.opacity = '0';
        continue;
      }

      const sx = (this.projVec.x * 0.5 + 0.5) * width;
      const sy = (-this.projVec.y * 0.5 + 0.5) * height;

      const boxW = Math.min(180, Math.max(76, item.data.name.length * 6.8));
      const boxH = 22;
      if (overlaps(sx, sy, boxW, boxH)) {
        item.el.style.opacity = '0';
        continue;
      }

      occupied.push({ x: sx, y: sy, w: boxW, h: boxH });
      item.el.style.opacity = isMain ? '0.92' : '0.85';
      item.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
    }
  }
}
