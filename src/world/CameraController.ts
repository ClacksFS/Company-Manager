import * as THREE from 'three';
import type { VanCameraAnchor } from './DeliverySystem';

export type CameraMode = 'menu' | 'overview' | 'chase' | 'interior';

export interface CameraBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export class CameraController {
  public readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;

  // Target point on ground plane (y = 0)
  private target = new THREE.Vector3(0, 0, 0);
  private desiredTarget = new THREE.Vector3(0, 0, 0);

  // Spherical coordinates relative to target
  // distance = zoom distance in meters
  // pitch = angle from horizontal ground plane in radians (PI/2 = straight down, 0.35 = low tilt)
  // yaw = azimuth rotation around Y axis (0 = North up / -Z up)
  private distance = 1550;
  private desiredDistance = 1550;

  private pitch = 1.28; // ~73 degrees (clean top-down overview)
  private desiredPitch = 1.28;

  private yaw = 0;
  private desiredYaw = 0;

  private readonly minDistance = 35;
  private readonly maxDistance = 3600;
  private readonly minPitch = 0.36; // ~20.6 degrees (close tilted inspection)
  private readonly maxPitch = 1.54; // ~88.2 degrees (almost vertical top-down)

  private bounds: CameraBounds = {
    minX: -4500,
    maxX: 4500,
    minZ: -4500,
    maxZ: 4500,
  };

  private activeMode: 'none' | 'pan' | 'tilt' | 'chase_orbit' = 'none';
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Orbital controls around the vehicle while in Chase ("Seguir") mode
  private chaseYawOffset = 0;
  private desiredChaseYawOffset = 0;
  private chasePitch = 0.52;
  private desiredChasePitch = 0.52;
  private chaseDistance = 26;
  private desiredChaseDistance = 26;
  private smoothedChaseHeading = 0;

  private readonly keysPressed = new Set<string>();
  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly tempVec = new THREE.Vector3();
  private readonly ndcVec = new THREE.Vector2();
  private readonly desiredPosVec = new THREE.Vector3();
  private readonly desiredLookVec = new THREE.Vector3();

  private mode: CameraMode = 'menu';
  private menuOrbitAngle = 0.35;
  private followPos = new THREE.Vector3();
  private followLookAt = new THREE.Vector3();
  private followInitialized = false;
  private bobPhase = 0;

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.bindEvents();
    this.applyCameraTransform();
  }

  public setBounds(bounds: CameraBounds): void {
    this.bounds = bounds;
  }

  public setMode(mode: CameraMode): void {
    this.mode = mode;
    this.followInitialized = false;
    if (mode === 'interior') {
      this.camera.fov = 66;
      this.camera.near = 0.5;
    } else if (mode === 'chase') {
      this.camera.fov = 52;
      this.camera.near = 1;
      this.chaseYawOffset = 0;
      this.desiredChaseYawOffset = 0;
      this.chasePitch = 0.52;
      this.desiredChasePitch = 0.52;
      this.chaseDistance = 26;
      this.desiredChaseDistance = 26;
    } else {
      this.camera.fov = 45;
      this.camera.near = 5;
    }
    this.camera.updateProjectionMatrix();
  }

  public focusOnPoint(x: number, z: number, distance = 980, pitch = 1.18): void {
    this.desiredTarget.set(x, 0, z);
    this.desiredDistance = distance;
    this.desiredPitch = pitch;
    this.desiredYaw = 0;
  }

  public getMode(): CameraMode {
    return this.mode;
  }

  public resetView(): void {
    this.desiredTarget.set(0, 0, 0);
    this.desiredDistance = 1550;
    this.desiredPitch = 1.28;
    this.desiredYaw = 0;
  }

  public resetNorth(): void {
    this.desiredYaw = 0;
  }

  public getYawRadians(): number {
    return this.yaw;
  }

  public getPitchDegrees(): number {
    return Math.round((this.pitch * 180) / Math.PI);
  }

  public getAltitudeMeters(): number {
    return Math.round(this.camera.position.y);
  }

  public getDistanceMeters(): number {
    return this.distance;
  }

  private bindEvents(): void {
    this.domElement.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    this.domElement.addEventListener('wheel', this.onWheel, { passive: false });
    this.domElement.addEventListener('contextmenu', this.onContextMenu);
    // Prevent default middle-click autoscroll icon in browsers
    this.domElement.addEventListener('mousedown', (e) => {
      if (e.button === 1) e.preventDefault();
    });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.mode === 'chase') {
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (e.button === 0 || e.button === 1 || e.button === 2) {
        if (e.button === 1 || e.button === 2) e.preventDefault();
        this.activeMode = 'chase_orbit';
        this.domElement.style.cursor = 'grabbing';
      }
      return;
    }

    if (this.mode !== 'overview') return;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (e.button === 1 || e.button === 2) {
      // Middle mouse (scroll button) or right mouse: tilt & orbit
      e.preventDefault();
      this.activeMode = 'tilt';
      this.domElement.style.cursor = 'grabbing';
    } else if (e.button === 0) {
      this.activeMode = 'pan';
      this.domElement.style.cursor = 'grabbing';
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.activeMode === 'none') return;

    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (this.activeMode === 'chase_orbit') {
      this.desiredChaseYawOffset -= dx * 0.0068;
      this.desiredChasePitch = THREE.MathUtils.clamp(
        this.desiredChasePitch + dy * 0.0055,
        0.16,
        1.28,
      );
      return;
    }

    if (this.activeMode === 'pan') {
      // Scale pan speed proportionally to current camera distance so dragging feels 1:1 on screen
      const panFactor = (this.distance / Math.max(window.innerHeight, 1)) * 1.15;
      const cosY = Math.cos(this.yaw);
      const sinY = Math.sin(this.yaw);

      // Screen right vector in world XZ = (cosY, -sinY)
      // Screen down vector in world XZ = (sinY, cosY)
      this.desiredTarget.x -= (dx * cosY + dy * sinY) * panFactor;
      this.desiredTarget.z -= (-dx * sinY + dy * cosY) * panFactor;
      this.clampTarget();
    } else if (this.activeMode === 'tilt') {
      // Dragging vertically with the scroll button tilts the camera; horizontally orbits around target
      this.desiredYaw -= dx * 0.0055;
      this.desiredPitch = THREE.MathUtils.clamp(
        this.desiredPitch + dy * 0.0055,
        this.minPitch,
        this.maxPitch,
      );
    }
  };

  private onPointerUp = (): void => {
    this.activeMode = 'none';
    this.domElement.style.cursor = 'grab';
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.mode === 'chase') {
      e.preventDefault();
      const zoomScale = Math.exp(e.deltaY * 0.0012);
      this.desiredChaseDistance = THREE.MathUtils.clamp(
        this.desiredChaseDistance * zoomScale,
        12,
        65,
      );
      return;
    }

    if (this.mode !== 'overview') return;
    e.preventDefault();

    // Raycast ground point under cursor before zoom so zoom focuses where the user points
    const hitBefore = this.screenToGround(e.clientX, e.clientY);

    const zoomScale = Math.exp(e.deltaY * 0.0012);
    const prevDesired = this.desiredDistance;
    this.desiredDistance = THREE.MathUtils.clamp(
      this.desiredDistance * zoomScale,
      this.minDistance,
      this.maxDistance,
    );

    if (hitBefore && prevDesired > 0) {
      const ratio = 1 - this.desiredDistance / prevDesired;
      this.desiredTarget.x += (hitBefore.x - this.desiredTarget.x) * ratio * 0.65;
      this.desiredTarget.z += (hitBefore.z - this.desiredTarget.z) * ratio * 0.65;
      this.clampTarget();
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) {
      return;
    }
    const key = e.key.toLowerCase();
    if (key === 'r') {
      if (this.mode === 'chase') {
        this.desiredChaseYawOffset = 0;
        this.desiredChasePitch = 0.52;
        this.desiredChaseDistance = 26;
      } else {
        this.resetView();
      }
      return;
    }
    this.keysPressed.add(key);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  private screenToGround(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.domElement.getBoundingClientRect();
    this.ndcVec.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.ndcVec, this.camera);
    return this.raycaster.ray.intersectPlane(this.groundPlane, this.tempVec);
  }

  private clampTarget(): void {
    this.desiredTarget.x = THREE.MathUtils.clamp(
      this.desiredTarget.x,
      this.bounds.minX,
      this.bounds.maxX,
    );
    this.desiredTarget.z = THREE.MathUtils.clamp(
      this.desiredTarget.z,
      this.bounds.minZ,
      this.bounds.maxZ,
    );
  }

  public update(dt: number, vanAnchor?: VanCameraAnchor): void {
    const clampedDt = Math.min(dt, 0.05);

    if (this.mode === 'menu') {
      // Slow cinematic orbit over La Albuera while on the main menu
      this.menuOrbitAngle += clampedDt * 0.075;
      const radius = 1150;
      const height = 640;
      this.camera.position.set(
        Math.sin(this.menuOrbitAngle) * radius,
        height,
        Math.cos(this.menuOrbitAngle) * radius,
      );
      this.camera.lookAt(0, 0, 20);
      this.yaw = this.menuOrbitAngle;
      this.pitch = 0.52;
      this.distance = Math.hypot(radius, height);
      return;
    }

    if (this.mode !== 'overview' && vanAnchor) {
      this.updateFollowCamera(clampedDt, vanAnchor);
      return;
    }

    // Keyboard pan & orbit
    const moveSpeed = this.distance * 0.85 * clampedDt;
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);

    let forward = 0;
    let right = 0;
    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) forward += 1;
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) forward -= 1;
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) right += 1;
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) right -= 1;

    if (forward !== 0 || right !== 0) {
      this.desiredTarget.x += (right * cosY - forward * sinY) * moveSpeed;
      this.desiredTarget.z += (-right * sinY - forward * cosY) * moveSpeed;
      this.clampTarget();
    }

    if (this.keysPressed.has('q')) this.desiredYaw += 1.4 * clampedDt;
    if (this.keysPressed.has('e')) this.desiredYaw -= 1.4 * clampedDt;

    // Smooth exponential damping
    const smooth = 1 - Math.exp(-12 * clampedDt);
    this.target.lerp(this.desiredTarget, smooth);
    this.distance = THREE.MathUtils.lerp(this.distance, this.desiredDistance, smooth);
    this.pitch = THREE.MathUtils.lerp(this.pitch, this.desiredPitch, smooth);
    this.yaw = THREE.MathUtils.lerp(this.yaw, this.desiredYaw, smooth);

    this.applyCameraTransform();
  }

  private updateFollowCamera(dt: number, anchor: VanCameraAnchor): void {
    const fwdX = Math.sin(anchor.headingRad);
    const fwdZ = Math.cos(anchor.headingRad);

    if (this.mode === 'interior') {
      // Driver eye position inside the van cabin, looking out the windshield
      this.bobPhase += dt * (anchor.speed > 0.5 ? 10 : 1.5);
      const bobY = anchor.speed > 0.5 ? Math.sin(this.bobPhase) * 0.045 : 0;

      this.desiredPosVec.set(
        anchor.position.x + fwdX * 1.55,
        anchor.position.y + 2.32 + bobY,
        anchor.position.z + fwdZ * 1.55,
      );
      this.desiredLookVec.set(
        anchor.position.x + fwdX * 48,
        anchor.position.y + 1.55,
        anchor.position.z + fwdZ * 48,
      );

      if (!this.followInitialized) {
        this.followPos.copy(this.desiredPosVec);
        this.followLookAt.copy(this.desiredLookVec);
        this.followInitialized = true;
      } else {
        const posSmooth = 1 - Math.exp(-18 * dt);
        const lookSmooth = 1 - Math.exp(-10 * dt);
        this.followPos.lerp(this.desiredPosVec, posSmooth);
        this.followLookAt.lerp(this.desiredLookVec, lookSmooth);
      }

      this.camera.position.copy(this.followPos);
      this.camera.lookAt(this.followLookAt);
      this.yaw = Math.PI - anchor.headingRad;
      this.pitch = 0.05;
      this.distance = 45;
      return;
    }

    // Chase camera with full 360° orbital inspection & slow, comfortable cornering transition
    const orbitSmooth = 1 - Math.exp(-10 * dt);
    this.chaseYawOffset = THREE.MathUtils.lerp(this.chaseYawOffset, this.desiredChaseYawOffset, orbitSmooth);
    this.chasePitch = THREE.MathUtils.lerp(this.chasePitch, this.desiredChasePitch, orbitSmooth);
    this.chaseDistance = THREE.MathUtils.lerp(this.chaseDistance, this.desiredChaseDistance, orbitSmooth);

    if (!this.followInitialized) {
      this.smoothedChaseHeading = anchor.headingRad;
    } else {
      const diff = Math.atan2(
        Math.sin(anchor.headingRad - this.smoothedChaseHeading),
        Math.cos(anchor.headingRad - this.smoothedChaseHeading),
      );
      const headingSmooth = 1 - Math.exp(-2.4 * dt);
      this.smoothedChaseHeading += diff * headingSmooth;
    }

    const orbitAngle = this.smoothedChaseHeading + this.chaseYawOffset;
    const horizDist = Math.cos(this.chasePitch) * this.chaseDistance;
    const height = Math.max(2.4, Math.sin(this.chasePitch) * this.chaseDistance);

    this.desiredPosVec.set(
      anchor.position.x - Math.sin(orbitAngle) * horizDist,
      anchor.position.y + height,
      anchor.position.z - Math.cos(orbitAngle) * horizDist,
    );
    this.desiredLookVec.set(
      anchor.position.x + Math.sin(orbitAngle) * 3.5,
      anchor.position.y + 1.6,
      anchor.position.z + Math.cos(orbitAngle) * 3.5,
    );

    if (!this.followInitialized) {
      this.followPos.copy(this.desiredPosVec);
      this.followLookAt.copy(this.desiredLookVec);
      this.followInitialized = true;
    } else {
      const posSmooth = 1 - Math.exp(-5.0 * dt);
      const lookSmooth = 1 - Math.exp(-5.8 * dt);
      this.followPos.lerp(this.desiredPosVec, posSmooth);
      this.followLookAt.lerp(this.desiredLookVec, lookSmooth);
    }

    this.camera.position.copy(this.followPos);
    this.camera.lookAt(this.followLookAt);
    this.yaw = Math.PI - orbitAngle;
    this.pitch = this.chasePitch;
    this.distance = this.chaseDistance;
  }

  private applyCameraTransform(): void {
    const horizDist = Math.cos(this.pitch) * this.distance;
    const height = Math.sin(this.pitch) * this.distance;

    const camX = this.target.x + Math.sin(this.yaw) * horizDist;
    const camZ = this.target.z + Math.cos(this.yaw) * horizDist;

    this.camera.position.set(camX, height, camZ);
    this.camera.lookAt(this.target);
  }
}
