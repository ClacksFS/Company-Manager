import * as THREE from 'three';
import type { SceneContext } from '../scene';
import type { MapManifest, RegionMapData } from '../types/map';
import { ContractSystem } from './ContractSystem';
import { DeliverySystem, type DeliveryLocation, type DeliverySnapshot } from './DeliverySystem';
import { DriverSystem } from './DriverSystem';
import { GarageSystem } from './GarageSystem';
import { createRealisticTerrain } from './LanduseBuilder';
import { PedestrianSystem } from './PedestrianSystem';
import { createRoadNetworkMesh } from './RoadNetworkBuilder';
import { StreetLampSystem } from './StreetLampSystem';
import {
  createDecorativeHousesMesh,
  createNeighborhoodFencesMesh,
  createStreetTreesMesh,
} from './TownHousesBuilder';
import { TrafficTester } from './TrafficTester';

export interface LodUpdatable {
  updateLod: (cameraPos: THREE.Vector3) => void;
}

export interface WorldSystems {
  activeRegionData: RegionMapData | null;
  gridHelper: THREE.GridHelper | null;
  trafficTester: TrafficTester | null;
  pedestrianSystem: PedestrianSystem | null;
  streetLampSystem: StreetLampSystem | null;
  deliverySystem: DeliverySystem | null;
  contractSystem: ContractSystem | null;
  garageSystem: GarageSystem | null;
  driverSystem: DriverSystem;
  decorativeHousesLod: LodUpdatable | null;
  streetTreesLod: LodUpdatable | null;
  neighborhoodFencesLod: LodUpdatable | null;
}

export interface MapLoaderCallbacks {
  onDeliverySnapshot: (snap: DeliverySnapshot) => void;
  onDeliveryCompleted: (deliveredStop: DeliveryLocation) => void;
  onVisitArrived: (visitedLoc: DeliveryLocation) => void;
}

export async function loadWorld(
  sceneCtx: SceneContext,
  callbacks: MapLoaderCallbacks,
): Promise<WorldSystems> {
  const { scene, labelManager } = sceneCtx;
  const manifestRes = await fetch('/maps/manifest.json');
  if (!manifestRes.ok) {
    throw new Error(`Falha ao carregar manifest.json (${manifestRes.status})`);
  }
  const manifest: MapManifest = await manifestRes.json();

  let activeRegionData: RegionMapData | null = null;
  let gridHelper: THREE.GridHelper | null = null;
  let trafficTester: TrafficTester | null = null;
  let pedestrianSystem: PedestrianSystem | null = null;
  let streetLampSystem: StreetLampSystem | null = null;
  let deliverySystem: DeliverySystem | null = null;
  let contractSystem: ContractSystem | null = null;
  let garageSystem: GarageSystem | null = null;
  const driverSystem = new DriverSystem();
  let decorativeHousesLod: LodUpdatable | null = null;
  let streetTreesLod: LodUpdatable | null = null;
  let neighborhoodFencesLod: LodUpdatable | null = null;

  for (const entry of manifest.regions) {
    if (!entry.unlocked) continue;
    const regionRes = await fetch(entry.file);
    if (!regionRes.ok) {
      throw new Error(`Falha ao carregar região ${entry.id} (${regionRes.status})`);
    }
    const regionData: RegionMapData = await regionRes.json();

    if (entry.id === 'la-albuera') {
      activeRegionData = regionData;
      const terrain = createRealisticTerrain(regionData);
      scene.add(terrain.group);
      gridHelper = terrain.gridHelper;

      trafficTester = new TrafficTester(regionData, 30);
      scene.add(trafficTester.group);

      pedestrianSystem = new PedestrianSystem(regionData, 34);
      scene.add(pedestrianSystem.group);

      streetLampSystem = new StreetLampSystem(regionData, 34);
      scene.add(streetLampSystem.group);

      deliverySystem = new DeliverySystem(regionData, callbacks.onDeliverySnapshot);
      scene.add(deliverySystem.group);
      labelManager.addDeliveryLocations(deliverySystem.getLocations());

      contractSystem = new ContractSystem(deliverySystem.getLocations());
      deliverySystem.setOnDeliveryCompleted(callbacks.onDeliveryCompleted);
      deliverySystem.setOnVisitArrived(callbacks.onVisitArrived);

      const mainFootprints = deliverySystem.getPlacedFootprints();
      garageSystem = new GarageSystem(regionData, mainFootprints);
      scene.add(garageSystem.group);
      driverSystem.setWorld(regionData, deliverySystem.getLocations(), garageSystem.garages);
      scene.add(driverSystem.group);

      const allMajorFootprints = [...mainFootprints, ...garageSystem.footprints];
      const decorative = createDecorativeHousesMesh(regionData, allMajorFootprints);
      scene.add(decorative.group);
      decorativeHousesLod = decorative;

      const streetTrees = createStreetTreesMesh(regionData, [
        ...allMajorFootprints,
        ...decorative.footprints,
      ]);
      scene.add(streetTrees.group);
      streetTreesLod = streetTrees;

      const deliveryHouseFootprints = mainFootprints.filter((f) => f.id.startsWith('house-'));
      const neighborhoodFences = createNeighborhoodFencesMesh(
        regionData,
        [...deliveryHouseFootprints, ...decorative.footprints],
        [...allMajorFootprints, ...decorative.footprints],
      );
      scene.add(neighborhoodFences.group);
      neighborhoodFencesLod = neighborhoodFences;
    }

    const roadMeshGroup = createRoadNetworkMesh(regionData);
    scene.add(roadMeshGroup);
    labelManager.addRegionLabels(regionData);
  }

  return {
    activeRegionData,
    gridHelper,
    trafficTester,
    pedestrianSystem,
    streetLampSystem,
    deliverySystem,
    contractSystem,
    garageSystem,
    driverSystem,
    decorativeHousesLod,
    streetTreesLod,
    neighborhoodFencesLod,
  };
}
