import * as THREE from 'three';
import type { DomRefs } from './dom';
import { CameraController } from './world/CameraController';
import { LabelManager } from './world/LabelManager';
import { SkyDayNightSystem } from './world/SkyDayNightSystem';

export interface SceneContext {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  hemiLight: THREE.HemisphereLight;
  dirLight: THREE.DirectionalLight;
  skyDayNight: SkyDayNightSystem;
  cameraController: CameraController;
  labelManager: LabelManager;
}

export function createSceneContext(dom: DomRefs): SceneContext {
  // Renderer optimized for crisp, lightweight 3D gameplay
  const renderer = new THREE.WebGLRenderer({
    canvas: dom.canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xcfe0ec);
  scene.fog = new THREE.Fog(0xcfe0ec, 4200, 9500);

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    5,
    15000,
  );

  // Clean lightweight daylight lighting (no real-time shadows) + dynamic Day/Night Skybox
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xc7c2ae, 1.08);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff8eb, 0.78);
  dirLight.position.set(600, 1200, 450);
  scene.add(dirLight);

  const skyDayNight = new SkyDayNightSystem(scene, dirLight, hemiLight);
  scene.add(skyDayNight.group);

  dom.btnDevTime?.addEventListener('click', () => {
    skyDayNight.cyclePresetPhase();
  });

  const cameraController = new CameraController(camera, dom.canvas);
  const labelManager = new LabelManager(dom.labelsLayer);

  dom.compassEl.addEventListener('click', () => {
    cameraController.resetNorth();
  });

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  return {
    renderer,
    scene,
    camera,
    hemiLight,
    dirLight,
    skyDayNight,
    cameraController,
    labelManager,
  };
}
