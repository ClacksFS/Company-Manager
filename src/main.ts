import * as THREE from 'three';
import './style.css';
import type { MapManifest, RegionMapData } from './types/map';
import { CameraController } from './world/CameraController';
import { LabelManager } from './world/LabelManager';
import { createBaseTerrain, createRoadNetworkMesh } from './world/RoadNetworkBuilder';
import { TrafficTester } from './world/TrafficTester';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const labelsLayer = document.getElementById('labels-layer') as HTMLDivElement;
  const statsEl = document.getElementById('map-stats') as HTMLDivElement;
  const readoutEl = document.getElementById('camera-readout') as HTMLDivElement;
  const compassEl = document.getElementById('compass') as HTMLDivElement;
  const compassNeedleEl = document.getElementById('compass-needle') as HTMLSpanElement;

  // Renderer optimized for crisp, lightweight 3D top-down gameplay
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdcd8c8);
  scene.fog = new THREE.Fog(0xdcd8c8, 4200, 9500);

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    5,
    15000,
  );

  // Clean daylight lighting
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xc7c2ae, 1.05);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfff8eb, 0.75);
  dirLight.position.set(600, 1200, 450);
  scene.add(dirLight);

  const cameraController = new CameraController(camera, canvas);
  const labelManager = new LabelManager(labelsLayer);

  compassEl.addEventListener('click', () => {
    cameraController.resetNorth();
  });

  // Load expandable world manifest and active regions
  const manifestRes = await fetch('/maps/manifest.json');
  if (!manifestRes.ok) {
    throw new Error(`Falha ao carregar manifest.json (${manifestRes.status})`);
  }
  const manifest: MapManifest = await manifestRes.json();

  let totalRoads = 0;
  let totalNodes = 0;
  let totalEdges = 0;
  const allHighwayRefs = new Set<string>();
  let trafficTester: TrafficTester | null = null;

  for (const entry of manifest.regions) {
    if (!entry.unlocked) continue;
    const regionRes = await fetch(entry.file);
    if (!regionRes.ok) {
      throw new Error(`Falha ao carregar região ${entry.id} (${regionRes.status})`);
    }
    const regionData: RegionMapData = await regionRes.json();

    if (entry.id === 'la-albuera') {
      scene.add(createBaseTerrain(regionData));
      trafficTester = new TrafficTester(regionData, 10);
      scene.add(trafficTester.group);
    }

    const roadMeshGroup = createRoadNetworkMesh(regionData);
    scene.add(roadMeshGroup);
    labelManager.addRegionLabels(regionData);

    totalRoads += regionData.meta.stats.roadSegments;
    totalNodes += regionData.meta.stats.graphNodes;
    totalEdges += regionData.meta.stats.graphEdges;
    for (const ref of regionData.meta.stats.highwayRefs) {
      allHighwayRefs.add(ref);
    }
  }

  const vehicleCount = trafficTester ? trafficTester.getVehicleCount() : 0;
  statsEl.textContent = `${totalRoads} trechos • ${totalNodes} nós • ${totalEdges} conexões • ${vehicleCount} veículos de teste • Rodovias: ${Array.from(allHighwayRefs).join(', ')}`;

  // Resize handling
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // Main render loop
  let lastTime = performance.now();
  function animate(now: number): void {
    requestAnimationFrame(animate);
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    cameraController.update(dt);
    trafficTester?.update(dt);
    renderer.render(scene, camera);
    labelManager.update(camera, cameraController.getDistanceMeters());

    const yawDeg = (-cameraController.getYawRadians() * 180) / Math.PI;
    compassNeedleEl.style.transform = `rotate(${yawDeg.toFixed(1)}deg)`;
    readoutEl.textContent = `Alt: ${cameraController.getAltitudeMeters()} m • Incl: ${cameraController.getPitchDegrees()}°`;
  }

  requestAnimationFrame(animate);
}

bootstrap().catch((err) => {
  console.error(err);
  const statsEl = document.getElementById('map-stats');
  if (statsEl) {
    statsEl.textContent = `Erro ao carregar mapa: ${err instanceof Error ? err.message : String(err)}`;
  }
});
