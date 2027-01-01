import * as THREE from 'three';
import {
  canVehicleCarry,
  getVehicleSpecById,
  type FleetVehicleSpec,
  type VehicleCategory,
  type VehicleUpgradeState,
} from '../types/logistics.ts';
import type { SkillBonusesSnapshot } from '../types/skills.ts';

export type DriverLicenseCategory = 'B' | 'C' | 'C+E';

export function canDriverOperateCategory(
  license: DriverLicenseCategory,
  vehicleCategory: VehicleCategory,
): boolean {
  if (license === 'C+E') return true;
  if (license === 'C') return vehicleCategory === 'furgao' || vehicleCategory === 'caminhao_medio';
  return vehicleCategory === 'furgao';
}

export function getRequiredLicenseForCategory(
  vehicleCategory: VehicleCategory,
): DriverLicenseCategory {
  if (vehicleCategory === 'carreta') return 'C+E';
  if (vehicleCategory === 'caminhao_medio') return 'C';
  return 'B';
}
import type { RegionMapData } from '../types/map.ts';
import type { ContractSystem } from './ContractSystem.ts';
import type { DeliveryLocation } from './DeliverySystem.ts';
import type { PlacedGarage } from './GarageSystem.ts';
import { disposeObject3D } from '../utils/disposeThree.ts';
import { RoadPathfinder } from './RoadPathfinder.ts';
import { createVehicleModel } from './VehicleModelFactory.ts';

export interface DriverCandidate {
  id: string;
  name: string;
  age: number;
  level: number;
  rating: number;
  experienceYears: number;
  hireCostEur: number;
  /** Percentage of each delivery kept by the driver; company receives the remaining net profit */
  commissionPct: number;
  /** CNH license category: B (Vans), C (Vans + Médios), C+E (Vans + Médios + Carretas) */
  license: DriverLicenseCategory;
  /** Ready for future custom PNG portraits under public/drivers/ */
  avatarUrl: string;
  skills: {
    economia: number;
    pontualidade: number;
    seguranca: number;
    longaDistancia: number;
  };
}

export interface HiredDriver extends DriverCandidate {
  garageId: string;
  /** Index inside CompanyProfile.ownedVehicleIds */
  vehicleIndex: number;
  vehicleSpecId: string;
  /** Driver personal progression: XP, growing salary, and skills */
  xp: number;
  /** Fixed salary deducted per completed trip; scales up as driver levels up (commission % stays fixed) */
  salaryEur: number;
  status: 'idle' | 'working';
  activeContractId: string | null;
  activeDestinationName: string | null;
  activeCargoLabel: string | null;
  activeLoads: number;
  activeGrossRewardEur: number;
  activeNetRewardEur: number;
  activeTripTotalSec: number;
  activeTripLeftSec: number;
  completedTrips: number;
  totalNetProfitEur: number;
  lastEventText: string;
}

export interface DriverTripCompletedEvent {
  driverName: string;
  destinationName: string;
  loadsDelivered: number;
  grossEur: number;
  commissionEur: number;
  netProfitEur: number;
  xpGained: number;
  leveledUp: boolean;
  newLevel: number;
  newlyUnlockedNames: string[];
}

export const DRIVER_CANDIDATE_POOL: DriverCandidate[] = [
  {
    id: 'drv-lucas',
    name: 'Lucas Mendes',
    age: 26,
    level: 2,
    rating: 4.2,
    experienceYears: 3,
    hireCostEur: 900,
    commissionPct: 18,
    license: 'B',
    avatarUrl: '/drivers/lucas-mendes.png',
    skills: { economia: 0, pontualidade: 0, seguranca: 0, longaDistancia: 0 },
  },
  {
    id: 'drv-mariana',
    name: 'Mariana Rocha',
    age: 31,
    level: 5,
    rating: 4.5,
    experienceYears: 6,
    hireCostEur: 1450,
    commissionPct: 20,
    license: 'C',
    avatarUrl: '/drivers/mariana-rocha.png',
    skills: { economia: 0, pontualidade: 0, seguranca: 0, longaDistancia: 0 },
  },
  {
    id: 'drv-carlos',
    name: 'Carlos Santos',
    age: 42,
    level: 10,
    rating: 4.8,
    experienceYears: 12,
    hireCostEur: 2200,
    commissionPct: 22,
    license: 'C+E',
    avatarUrl: '/drivers/carlos-santos.png',
    skills: { economia: 0, pontualidade: 0, seguranca: 0, longaDistancia: 0 },
  },
  {
    id: 'drv-antonio',
    name: 'Antônio Silva',
    age: 54,
    level: 16,
    rating: 4.9,
    experienceYears: 20,
    hireCostEur: 3100,
    commissionPct: 25,
    license: 'C+E',
    avatarUrl: '/drivers/antonio-silva.png',
    skills: { economia: 0, pontualidade: 0, seguranca: 0, longaDistancia: 0 },
  },
  {
    id: 'drv-beatriz',
    name: 'Beatriz Lima',
    age: 29,
    level: 4,
    rating: 4.6,
    experienceYears: 5,
    hireCostEur: 1250,
    commissionPct: 19,
    license: 'C',
    avatarUrl: '/drivers/beatriz-lima.png',
    skills: { economia: 0, pontualidade: 0, seguranca: 0, longaDistancia: 0 },
  },
  {
    id: 'drv-diego',
    name: 'Diego Morales',
    age: 36,
    level: 8,
    rating: 4.7,
    experienceYears: 9,
    hireCostEur: 1850,
    commissionPct: 21,
    license: 'C',
    avatarUrl: '/drivers/diego-morales.png',
    skills: { economia: 0, pontualidade: 0, seguranca: 0, longaDistancia: 0 },
  },
  {
    id: 'drv-camila',
    name: 'Camila Ferreira',
    age: 24,
    level: 1,
    rating: 4.1,
    experienceYears: 2,
    hireCostEur: 750,
    commissionPct: 16,
    license: 'B',
    avatarUrl: '/drivers/camila-ferreira.png',
    skills: { economia: 0, pontualidade: 0, seguranca: 0, longaDistancia: 0 },
  },
  {
    id: 'drv-rafael',
    name: 'Rafael Costa',
    age: 47,
    level: 13,
    rating: 4.8,
    experienceYears: 15,
    hireCostEur: 2650,
    commissionPct: 23,
    license: 'C+E',
    avatarUrl: '/drivers/rafael-costa.png',
    skills: { economia: 0, pontualidade: 0, seguranca: 0, longaDistancia: 0 },
  },
];

const EXTRA_DRIVER_FIRST_NAMES = [
  'Gabriel', 'Helena', 'Thiago', 'Juliana', 'Matheus', 'Fernanda', 'Bruno', 'Patrícia',
  'Eduardo', 'Larissa', 'Felipe', 'Aline', 'Rodrigo', 'Camille', 'Gustavo', 'Renata',
  'André', 'Paula', 'Leandro', 'Vanessa', 'Vinícius', 'Natália', 'Henrique', 'Sérgio',
  'Pablo', 'Elena', 'Javier', 'Lucía', 'Álvaro', 'Carmen', 'Miguel', 'Isabel',
  'Daniel', 'Raquel', 'Hugo', 'Sara', 'Adrián', 'Marta', 'Iván', 'Nuria',
  'Marco', 'Beatriz', 'Jorge', 'Cláudia', 'Fábio', 'Simone', 'Caio', 'Bárbara',
  'Murilo', 'Letícia', 'Vítor', 'Priscila',
];

const EXTRA_DRIVER_LAST_NAMES = [
  'Almeida', 'Barbosa', 'Cardoso', 'Dias', 'Esteves', 'Fonseca', 'Gomes', 'Herrera',
  'Iglesias', 'Jiménez', 'Lopes', 'Martins', 'Nogueira', 'Oliveira', 'Pereira', 'Queiroz',
  'Ribeiro', 'Sousa', 'Teixeira', 'Vargas', 'Moreira', 'Moura', 'Castro', 'Duarte',
];

const EXTRA_AVATAR_POOL = DRIVER_CANDIDATE_POOL.map((d) => d.avatarUrl);

function buildExpandedCandidatePool(targetPoolSize: number): DriverCandidate[] {
  const clampedTarget = Math.max(15, Math.min(72, targetPoolSize));
  const list: DriverCandidate[] = [...DRIVER_CANDIDATE_POOL];
  const licenseCycle: DriverLicenseCategory[] = ['B', 'C', 'C+E'];
  for (let i = DRIVER_CANDIDATE_POOL.length; i < clampedTarget; i++) {
    const idx = i - DRIVER_CANDIDATE_POOL.length;
    const first = EXTRA_DRIVER_FIRST_NAMES[idx % EXTRA_DRIVER_FIRST_NAMES.length];
    const last = EXTRA_DRIVER_LAST_NAMES[(idx * 5 + 3) % EXTRA_DRIVER_LAST_NAMES.length];
    const license = licenseCycle[idx % licenseCycle.length];
    const level =
      license === 'C+E'
        ? 8 + ((idx * 3) % 12)
        : license === 'C'
          ? 4 + ((idx * 2) % 8)
          : 1 + (idx % 5);
    const experienceYears = Math.max(1, Math.min(22, Math.round(level * 1.15)));
    const age = 22 + experienceYears + (idx % 9);
    const rating = Number((4.0 + Math.min(0.9, level * 0.05)).toFixed(1));
    const commissionPct = Math.min(26, 15 + Math.floor(level / 2));
    const hireCostEur = 750 + level * 155;
    list.push({
      id: `drv-ext-${idx + 1}`,
      name: `${first} ${last}`,
      age,
      level,
      rating,
      experienceYears,
      hireCostEur,
      commissionPct,
      license,
      avatarUrl: EXTRA_AVATAR_POOL[idx % EXTRA_AVATAR_POOL.length],
      skills: { economia: 0, pontualidade: 0, seguranca: 0, longaDistancia: 0 },
    });
  }
  return list;
}

export interface DriverGpsMarker {
  id: string;
  name: string;
  position: THREE.Vector3;
  working: boolean;
}

interface ActiveDriverVisual {
  driverId: string;
  mesh: THREE.Group;
  routePts: THREE.Vector3[];
  totalDist: number;
  currentPos: THREE.Vector3;
}

export class DriverSystem {
  public readonly group = new THREE.Group();
  private hired: HiredDriver[] = [];
  private pathfinder: RoadPathfinder | null = null;
  private locations: DeliveryLocation[] = [];
  private garages: PlacedGarage[] = [];
  private accentColorHex = '#2563eb';
  private skillBonuses: SkillBonusesSnapshot | null = null;
  private readonly visuals = new Map<string, ActiveDriverVisual>();
  private readonly idlePosCache = new Map<string, THREE.Vector3>();
  private readonly gpsMarkersCache: DriverGpsMarker[] = [];
  private readonly gpsMarkerById = new Map<string, DriverGpsMarker>();
  private readonly reusableUpdateResult: {
    changed: boolean;
    completedEvents: DriverTripCompletedEvent[];
  } = { changed: false, completedEvents: [] };

  constructor() {
    this.group.name = 'HiredDriverVehicles';
  }

  public setWorld(
    region: RegionMapData,
    locations: DeliveryLocation[],
    garages: PlacedGarage[],
  ): void {
    this.pathfinder = new RoadPathfinder(region);
    this.locations = locations;
    this.garages = garages;
  }

  public setAccentColor(colorHex: string): void {
    this.accentColorHex = colorHex;
  }

  public setSkillBonuses(bonuses: SkillBonusesSnapshot): void {
    this.skillBonuses = bonuses;
  }

  private getHomeWorldPos(garageId: string): [number, number] {
    if (garageId !== 'base-hq') {
      const g = this.garages.find((x) => x.config.id === garageId);
      if (g) return g.buildingPos;
    }
    const base = this.locations.find((l) => l.kind === 'base');
    return base ? base.buildingPos : [-220, 230];
  }

  private buildDriverRoutePoints(garageId: string, destinationLocationId: string): THREE.Vector3[] {
    const homePos = this.getHomeWorldPos(garageId);
    const dest = this.locations.find((l) => l.id === destinationLocationId);
    if (!this.pathfinder || !dest) {
      return [
        new THREE.Vector3(homePos[0], 0.3, homePos[1]),
        new THREE.Vector3(dest ? dest.roadPos[0] : homePos[0] + 40, 0.3, dest ? dest.roadPos[1] : homePos[1]),
        new THREE.Vector3(homePos[0], 0.3, homePos[1]),
      ];
    }
    const startNode = this.pathfinder.findNearestConnectedNode(homePos[0], homePos[1]);
    const outPath = startNode !== null ? this.pathfinder.findPath(startNode, dest.nodeId) : null;
    const pts: THREE.Vector3[] = [];
    if (outPath && outPath.length >= 2) {
      for (const nid of outPath) {
        const c = this.pathfinder.nodes.get(nid);
        if (c) pts.push(new THREE.Vector3(c[0], 0.3, c[1]));
      }
      // Return leg back to garage/HQ
      for (let i = outPath.length - 2; i >= 0; i--) {
        const c = this.pathfinder.nodes.get(outPath[i]);
        if (c) pts.push(new THREE.Vector3(c[0], 0.3, c[1]));
      }
    } else {
      pts.push(
        new THREE.Vector3(homePos[0], 0.3, homePos[1]),
        new THREE.Vector3(dest.roadPos[0], 0.3, dest.roadPos[1]),
        new THREE.Vector3(homePos[0], 0.3, homePos[1]),
      );
    }
    return pts;
  }

  private ensureVisualForDriver(drv: HiredDriver, vehicle: FleetVehicleSpec, destLocationId?: string): ActiveDriverVisual {
    const existing = this.visuals.get(drv.id);
    if (existing && !destLocationId) return existing;

    if (existing) {
      this.group.remove(existing.mesh);
      disposeObject3D(existing.mesh);
      this.visuals.delete(drv.id);
    }

    const built = createVehicleModel(vehicle.category, vehicle.implement, this.accentColorHex);
    const homePos = this.getHomeWorldPos(drv.garageId);
    built.root.position.set(homePos[0], 0.3, homePos[1]);
    built.root.visible = drv.status === 'working';
    this.group.add(built.root);

    const routePts = destLocationId
      ? this.buildDriverRoutePoints(drv.garageId, destLocationId)
      : [new THREE.Vector3(homePos[0], 0.3, homePos[1])];
    let totalDist = 0;
    for (let i = 0; i < routePts.length - 1; i++) {
      totalDist += routePts[i].distanceTo(routePts[i + 1]);
    }

    const vis: ActiveDriverVisual = {
      driverId: drv.id,
      mesh: built.root,
      routePts,
      totalDist: Math.max(1, totalDist),
      currentPos: new THREE.Vector3(homePos[0], 0.3, homePos[1]),
    };
    this.visuals.set(drv.id, vis);
    return vis;
  }

  public getGpsMarkers(): DriverGpsMarker[] {
    const out = this.gpsMarkersCache;
    out.length = 0;
    for (let i = 0; i < this.hired.length; i++) {
      const drv = this.hired[i];
      const vis = this.visuals.get(drv.id);
      let pos: THREE.Vector3;
      if (vis) {
        pos = vis.currentPos;
      } else {
        const [hx, hz] = this.getHomeWorldPos(drv.garageId);
        let cached = this.idlePosCache.get(drv.id);
        if (!cached) {
          cached = new THREE.Vector3(hx, 0.3, hz);
          this.idlePosCache.set(drv.id, cached);
        } else {
          cached.set(hx, 0.3, hz);
        }
        pos = cached;
      }

      let marker = this.gpsMarkerById.get(drv.id);
      if (!marker) {
        marker = { id: drv.id, name: drv.name, position: pos, working: drv.status === 'working' };
        this.gpsMarkerById.set(drv.id, marker);
      } else {
        marker.position = pos;
        marker.working = drv.status === 'working';
      }
      out.push(marker);
    }
    return out;
  }

  public restoreDrivers(drivers: HiredDriver[]): void {
    this.hired = drivers.map((d) => ({ ...d }));
    for (const v of this.visuals.values()) {
      this.group.remove(v.mesh);
      disposeObject3D(v.mesh);
    }
    this.visuals.clear();
    this.idlePosCache.clear();
    this.gpsMarkerById.clear();
    this.gpsMarkersCache.length = 0;
  }

  public getHiredDrivers(): HiredDriver[] {
    return this.hired;
  }

  public getDriverCameraAnchor(
    driverId: string,
  ): { position: THREE.Vector3; headingRad: number; speed: number } | null {
    const drv = this.hired.find((d) => d.id === driverId);
    if (!drv) return null;
    const vis = this.visuals.get(drv.id);
    if (drv.status === 'working' && vis && vis.mesh.visible) {
      return {
        position: vis.currentPos,
        headingRad: vis.mesh.rotation.y,
        speed: 14,
      };
    }
    const [hx, hz] = this.getHomeWorldPos(drv.garageId);
    let cached = this.idlePosCache.get(drv.id);
    if (!cached) {
      cached = new THREE.Vector3(hx, 0.3, hz);
      this.idlePosCache.set(drv.id, cached);
    } else {
      cached.set(hx, 0.3, hz);
    }
    return {
      position: cached,
      headingRad: 0,
      speed: 0,
    };
  }

  public getAvailableCandidates(totalFleetSlots = 8): DriverCandidate[] {
    const hiredIds = new Set(this.hired.map((d) => d.id));
    // Dynamically scale the pool with a generous minimum (15) to cover B, C, and C+E licenses
    const pool = buildExpandedCandidatePool(Math.max(15, totalFleetSlots + 6));
    return pool.filter((c) => !hiredIds.has(c.id));
  }

  public isVehicleAssigned(vehicleIndex: number): boolean {
    return this.hired.some((d) => d.vehicleIndex === vehicleIndex);
  }

  public getWorkingVehicleIndices(): Set<number> {
    const set = new Set<number>();
    for (const d of this.hired) {
      if (d.status === 'working') set.add(d.vehicleIndex);
    }
    return set;
  }

  public reassignDriverVehicle(
    driverId: string,
    newVehicleIndex: number,
    newVehicleSpecId: string,
    newGarageId: string,
  ): { ok: boolean; error?: string } {
    const drv = this.hired.find((d) => d.id === driverId);
    if (!drv) return { ok: false, error: 'Motorista não encontrado.' };
    if (drv.status === 'working') {
      return { ok: false, error: 'Aguarde o motorista concluir a entrega atual para trocar de veículo.' };
    }
    const targetSpec = getVehicleSpecById(newVehicleSpecId);
    if (!canDriverOperateCategory(drv.license ?? 'B', targetSpec.category)) {
      return {
        ok: false,
        error: `${drv.name} possui CNH ${drv.license ?? 'B'} e precisa de CNH ${getRequiredLicenseForCategory(targetSpec.category)} para dirigir ${targetSpec.name}.`,
      };
    }
    const occupied = this.hired.find(
      (d) => d.id !== driverId && d.vehicleIndex === newVehicleIndex,
    );
    if (occupied) {
      return { ok: false, error: `Este veículo já está com ${occupied.name}.` };
    }
    drv.vehicleIndex = newVehicleIndex;
    drv.vehicleSpecId = newVehicleSpecId;
    drv.garageId = newGarageId;
    drv.lastEventText = 'Veículo atualizado — pronto para novas entregas.';
    // Clear cached 3D visual so it rebuilds with the new vehicle model on next trip
    const oldVis = this.visuals.get(drv.id);
    if (oldVis) {
      this.group.remove(oldVis.mesh);
      disposeObject3D(oldVis.mesh);
      this.visuals.delete(drv.id);
    }
    return { ok: true };
  }

  public shiftVehicleIndicesAfterSale(soldVehicleIndex: number): void {
    for (const drv of this.hired) {
      if (drv.vehicleIndex > soldVehicleIndex) {
        drv.vehicleIndex -= 1;
      }
    }
  }

  public hireDriver(
    candidate: DriverCandidate,
    garageId: string,
    vehicleIndex: number,
    vehicleSpecId: string,
  ): HiredDriver {
    const driver: HiredDriver = {
      ...candidate,
      skills: { ...candidate.skills },
      garageId,
      vehicleIndex,
      vehicleSpecId,
      xp: 0,
      salaryEur: 12 + candidate.level * 5,
      status: 'idle',
      activeContractId: null,
      activeDestinationName: null,
      activeCargoLabel: null,
      activeLoads: 0,
      activeGrossRewardEur: 0,
      activeNetRewardEur: 0,
      activeTripTotalSec: 0,
      activeTripLeftSec: 0,
      completedTrips: 0,
      totalNetProfitEur: 0,
      lastEventText: 'Pronto na garagem — aguardando contratos aceitos no Armazém da Sede.',
    };
    this.hired.push(driver);
    return driver;
  }

  /**
   * Advances hired drivers:
   * - Idle drivers automatically pick up available accepted contracts from the Base HQ warehouse
   *   compatible with their assigned vehicle, load up, and start delivering.
   * - Active drivers complete their trip, deduct their commission %, and return net profit to the company.
   */
  public update(
    simDt: number,
    contractSystem: ContractSystem,
    ownedVehicleIds: string[],
    vehicleUpgrades: VehicleUpgradeState[] = [],
  ): { changed: boolean; completedEvents: DriverTripCompletedEvent[] } {
    const dt = Math.min(simDt, 2.5);
    const result = this.reusableUpdateResult;
    result.changed = false;
    result.completedEvents.length = 0;
    const completedEvents = result.completedEvents;
    let changed = false;

    for (const drv of this.hired) {
      const specId = ownedVehicleIds[drv.vehicleIndex] ?? drv.vehicleSpecId;
      const vehicle: FleetVehicleSpec = getVehicleSpecById(specId);

      if (drv.status === 'idle') {
        // Look for any regular accepted contract waiting in Base HQ warehouse (special missions are player-exclusive!)
        const ready = contractSystem
          .getAcceptedContracts()
          .find(
            (c) =>
              !c.specialMission &&
              c.status === 'in_warehouse' &&
              c.remainingLoads > 0 &&
              canVehicleCarry(vehicle, c.cargoCategory),
          );
        if (ready) {
          const claim = contractSystem.claimLoadsForDriver(ready.id, vehicle);
          if (claim.ok && claim.loadsClaimed && claim.grossRewardEur) {
            const upg = vehicleUpgrades[drv.vehicleIndex];
            const speedUpgBonus = (upg?.speedLevel ?? 0) * 0.03; // up to +9% faster
            const capUpgMult = 1 + (upg?.capacityLevel ?? 0) * 0.03; // up to +9% efficiency
            const driverMoneyMult = (this.skillBonuses?.driverMoneyMult ?? 1) * capUpgMult;
            const salaryCost = drv.salaryEur ?? (12 + drv.level * 5);
            const afterCommission = Math.round(
              claim.grossRewardEur * (1 - drv.commissionPct / 100) * driverMoneyMult,
            );
            const netRewardEur = Math.max(1, afterCommission - salaryCost);
            // Slightly faster with driver experience, pontualidade skill & vehicle speed upgrades (+9% max)
            const baseTripSec = 24 + claim.loadsClaimed * 5;
            const speedBonus = Math.min(
              0.36,
              drv.experienceYears * 0.008 + (drv.skills.pontualidade / 100) * 0.12 + speedUpgBonus,
            );
            const tripSec = Math.max(11, Math.round(baseTripSec * (1 - speedBonus)));
            drv.status = 'working';
            drv.activeContractId = ready.id;
            drv.activeDestinationName = ready.locationName;
            drv.activeCargoLabel = ready.cargoLabel;
            drv.activeLoads = claim.loadsClaimed;
            drv.activeGrossRewardEur = claim.grossRewardEur;
            drv.activeNetRewardEur = netRewardEur;
            drv.activeTripTotalSec = tripSec;
            drv.activeTripLeftSec = tripSec;
            drv.lastEventText = `Carregou ${claim.loadsClaimed} cargas (${ready.cargoLabel}) para ${ready.locationName}.`;
            const vis = this.ensureVisualForDriver(drv, vehicle, ready.locationId);
            vis.mesh.visible = true;
            changed = true;
          }
        } else {
          const vis = this.visuals.get(drv.id);
          if (vis) {
            const [hx, hz] = this.getHomeWorldPos(drv.garageId);
            vis.currentPos.set(hx, 0.3, hz);
            vis.mesh.visible = false;
          }
        }
      } else if (drv.status === 'working') {
        drv.activeTripLeftSec = Math.max(0, drv.activeTripLeftSec - dt);
        const vis = this.ensureVisualForDriver(drv, vehicle);
        vis.mesh.visible = true;
        if (vis.routePts.length >= 2 && drv.activeTripTotalSec > 0) {
          const frac = Math.min(1, Math.max(0, 1 - drv.activeTripLeftSec / drv.activeTripTotalSec));
          let targetD = frac * vis.totalDist;
          for (let i = 0; i < vis.routePts.length - 1; i++) {
            const a = vis.routePts[i];
            const b = vis.routePts[i + 1];
            const seg = a.distanceTo(b);
            if (targetD <= seg || i === vis.routePts.length - 2) {
              const t = seg > 0.001 ? Math.min(1, targetD / seg) : 0;
              vis.currentPos.lerpVectors(a, b, t);
              vis.mesh.position.copy(vis.currentPos);
              const dx = b.x - a.x;
              const dz = b.z - a.z;
              if (Math.hypot(dx, dz) > 0.05) {
                vis.mesh.rotation.y = Math.atan2(dx, dz);
              }
              break;
            }
            targetD -= seg;
          }
        }
        if (drv.activeTripLeftSec <= 0) {
          vis.mesh.visible = false;
          const cid = drv.activeContractId;
          const loads = drv.activeLoads;
          const grossEur = drv.activeGrossRewardEur;
          const netProfitEur = drv.activeNetRewardEur;
          const commissionEur = Math.max(0, grossEur - netProfitEur);
          const destName = drv.activeDestinationName ?? 'La Albuera';

          const result = cid
            ? contractSystem.completeDriverLoads(cid, loads)
            : { xpGained: 12, leveledUp: false, newLevel: contractSystem.getCompanyLevel(), newlyUnlockedNames: [] };

          drv.completedTrips += 1;
          drv.totalNetProfitEur += netProfitEur;
          // Driver personal progression: XP, Level, Skills & growing fixed Salary (commission % stays fixed)
          const drvXpGain = 14 + loads * 4;
          drv.xp = (drv.xp ?? 0) + drvXpGain;
          let drvLeveledUp = false;
          const skillKeys: Array<keyof HiredDriver['skills']> = [
            'economia',
            'pontualidade',
            'seguranca',
            'longaDistancia',
          ];
          while (drv.xp >= drv.level * 55) {
            drv.xp -= drv.level * 55;
            drv.level += 1;
            drv.experienceYears = Math.min(25, drv.experienceYears + 1);
            drv.salaryEur = 12 + drv.level * 5;
            const chosenSkill = skillKeys[(drv.level - 1) % skillKeys.length];
            drv.skills[chosenSkill] = Math.min(100, (drv.skills[chosenSkill] ?? 0) + 10);
            drvLeveledUp = true;
          }
          const salaryPaid = drv.salaryEur ?? (12 + drv.level * 5);
          drv.status = 'idle';
          drv.activeContractId = null;
          drv.activeDestinationName = null;
          drv.activeCargoLabel = null;
          drv.activeLoads = 0;
          drv.activeGrossRewardEur = 0;
          drv.activeNetRewardEur = 0;
          drv.activeTripTotalSec = 0;
          drv.activeTripLeftSec = 0;
          drv.lastEventText = drvLeveledUp
            ? `⭐ Subiu para Nv. ${drv.level}! Entregou ${loads} cargas em ${destName} (+€ ${netProfitEur} líquido • salário € ${salaryPaid}).`
            : `Entregou ${loads} cargas em ${destName} (+€ ${netProfitEur} líquido • ${drv.commissionPct}% com. + € ${salaryPaid} salário).`;

          completedEvents.push({
            driverName: drv.name,
            destinationName: destName,
            loadsDelivered: loads,
            grossEur,
            commissionEur,
            netProfitEur,
            xpGained: result.xpGained,
            leveledUp: result.leveledUp,
            newLevel: result.newLevel,
            newlyUnlockedNames: result.newlyUnlockedNames,
          });
          changed = true;
        }
      }
    }

    result.changed = changed;
    return result;
  }
}
