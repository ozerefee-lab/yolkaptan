import * as THREE from 'three';
import { GlobalIlluminationSystem } from './globalIllumination';
import { createAtmosphericSkyMaterial, updateAtmosphericSky } from './atmosphericSky';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { CASSharpenShader, getUpscalePreset } from './casShader';
import {
  DEFAULT_ACCESSORIES,
  TRUCK_CATALOG,
  getEffectiveHorsepower,
  getEffectiveTopSpeedKmh,
  getTruckById,
} from './catalog';
import { sanitizeDriverName } from './economy';
import {
  applyPedalAxis,
  applySteeringAxis,
  createDefaultSuspensionState,
  formatGearLabel,
  normalizeAngle,
  stepSuspensionPhysics,
  stepTruckPhysics,
  type TruckPhysicsState,
} from './physics';
import { TruckAudioEngine } from './audio';
import { HighwayAtmosphere } from './atmosphere';
import {
  DEFAULT_DRIVER_APPEARANCE,
  animateDriverRig,
  buildDriverCharacterMesh,
  randomDriverAppearance,
  sanitizeDriverAppearance,
  type BuiltDriverRig,
} from './character';
import {
  createAtaturkPlaqueTexture,
  createAtaturkPortraitMedallionTexture,
  createContactShadowTexture,
  createIstanbulBuildingBumpTexture,
  createIstanbulBuildingTexture,
  createKahvehaneSignTexture,
  createRoadSignTexture,
  createShippingContainerBumpTexture,
  createShippingContainerTexture,
  createSolarFlareTexture,
  createStationSignTexture,
  createTavlaBoardTexture,
  createTunnelSignTexture,
  createTurkishFlagTexture,
  createWarehouseWallTexture,
  createYolpetCanopyTexture,
  createYolpetMarketTexture,
  createYolpetTotemTexture,
  createYolpetWashTexture,
} from './textures';
import {
  applyAsphaltProceduralNoiseShader,
  applyInteriorMappingShader,
  applyTerrainProceduralNoiseShader,
  applyWindSwayShader,
  createAsphaltPBR,
  createBarkNormalMap,
  createBrushedMetalMaps,
  createBuildingEmissiveMap,
  createCobblestonePBR,
  createConcretePBR,
  createCorrugatedSidingNormalMap,
  createNormalMapFromTexture,
  createRawConcreteNormalMap,
  createRockNormalMap,
  createStoneWallPBR,
  createTerrainPBR,
  createTerracottaTileNormalMap,
  createWoodGrainNormalMap,
  type AsphaltNoiseHandle,
  type TerrainShaderHandle,
} from './proceduralPBR';
import {
  buildTrailerRig,
  buildTruckRig,
  type BuiltTrailerRig,
  type BuiltTruckRig,
} from './truckBuilder';
import {
  applyWaterWaveShader,
  createBosphorusMarineSystem,
  createSubdividedDiscGeometry,
  type BosphorusMarineSystem,
} from './bosphorusMarine';
import {
  createOttomanMosqueToolkit,
  type OttomanMosqueToolkit,
} from './ottomanMosque';
import {
  createTrafficVehicleToolkit,
  type BuiltTrafficActor,
  type TrafficVehicleToolkit,
} from './trafficVehicles';
import {
  createNeighborhoodBazaarToolkit,
  type HouseDoorInfo,
  type MosquePlacementInfo,
  type NeighborhoodBazaarToolkit,
} from './neighborhoodShops';
import {
  PeacefulEzanPlayer,
  fetchDiyanetPrayerTimes,
  getFallbackSchedule,
  getNextPrayerInfo,
  type PrayerSchedule,
} from './ezan';
import type {
  ActiveJobState,
  CameraMode,
  DriverAppearance,
  FreightJob,
  GameScreenState,
  HudSnapshot,
  LiveInputState,
  LiveryId,
  NearStationInfo,
  RemotePlayerState,
  ShadowQuality,
  SoundSystemSettings,
  SoundSystemSpec,
  SuspensionHeightMode,
  SuspensionSettings,
  SuspensionState,
  SuspensionStiffnessMode,
  TimeOfDay,
  TouchInputState,
  TruckAccessories,
  TruckSpec,
  WeatherType,
  WheelSettings,
} from './types';
import { DEFAULT_SOUND_SYSTEM_SETTINGS } from './soundSystems';
import {
  BOSPHORUS_BRIDGE_END_T,
  BOSPHORUS_BRIDGE_START_T,
  BOSPHORUS_SEGMENT_ID,
  BOSPHORUS_TOWER1_T,
  BOSPHORUS_TOWER2_T,
  CITY_HUBS,
  clearFlatTerrainZones,
  findRouteBetweenCities,
  FUEL_STATIONS,
  getBridgeDeckElevationAtT,
  getCityById,
  getNearestCity,
  getNearestRoadInfo,
  getNearestServiceStation,
  getOutgoingSegmentFromCity,
  getSegmentSampleAtT,
  getTerrainHeight,
  getTerrainMeshHeight,
  isInsideBosphorusStrait,
  isOnBosphorusBridge,
  isOnDepotApron,
  LANE_OFFSET,
  type NearestRoadInfo,
  registerFlatTerrainZone,
  ROAD_HALF_WIDTH,
  ROAD_SEGMENTS,
  WASH_STATIONS,
  WORLD_BOUNDS,
} from './world';

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _camDesired = new THREE.Vector3();
const _camTarget = new THREE.Vector3();

const TUNNEL_DEFS: Array<{
  segmentId: string;
  tStart: number;
  tEnd: number;
  name: string;
  lengthLabel: string;
}> = [
  {
    segmentId: 'kocaeli-ankara',
    tStart: 0.32,
    tEnd: 0.44,
    name: 'BOLU DAĞI TÜNELİ',
    lengthLabel: '2.950 m',
  },
  {
    segmentId: 'kocaeli-bursa',
    tStart: 0.36,
    tEnd: 0.68,
    name: 'ORHANGAZİ TÜNELİ',
    lengthLabel: '3.590 m',
  },
  {
    segmentId: 'bursa-izmir',
    tStart: 0.36,
    tEnd: 0.49,
    name: 'SABUNCUBELİ TÜNELİ',
    lengthLabel: '4.070 m',
  },
];

function isOnTunnelSegment(segmentId: string, t: number, padT = 0.03): boolean {
  for (const def of TUNNEL_DEFS) {
    if (def.segmentId === segmentId && t >= def.tStart - padT && t <= def.tEnd + padT) {
      return true;
    }
  }
  return false;
}

function isNearAnyTunnel(x: number, z: number, extraRadius = 18): boolean {
  const info = getNearestRoadInfo(x, z);
  if (info.distance > ROAD_HALF_WIDTH + extraRadius) return false;
  return isOnTunnelSegment(info.sample.segmentId, info.sample.t, 0.05);
}

const KAHVEHANE_DEFS: Array<{ segmentId: string; t: number; side: 1 | -1; title: string }> = [
  { segmentId: 'istanbul-kocaeli', t: 0.16, side: -1, title: 'BOĞAZ KAHVEHANESİ' },
  { segmentId: 'kocaeli-bursa', t: 0.28, side: -1, title: 'ÇINARALTI KAHVESİ' },
  { segmentId: 'kocaeli-ankara', t: 0.68, side: -1, title: 'BOLU DAĞI ÇAY EVİ' },
  { segmentId: 'bursa-eskisehir', t: 0.66, side: 1, title: 'MEZİTLİ KAHVEHANESİ' },
  { segmentId: 'eskisehir-ankara', t: 0.72, side: 1, title: 'ANADOLU KAHVEHANESİ' },
];

const TOLL_PLACEMENTS: Array<{ segmentId: string; t: number }> = [
  { segmentId: 'istanbul-kocaeli', t: 0.66 },
  { segmentId: 'kocaeli-ankara', t: 0.25 },
  { segmentId: 'bursa-izmir', t: 0.22 },
];

const REST_STOP_DEFS: Array<{ segmentId: string; t: number; side: 1 | -1 }> = [
  { segmentId: 'tekirdag-istanbul', t: 0.58, side: -1 },
  { segmentId: 'kocaeli-eskisehir', t: 0.40, side: 1 },
  { segmentId: 'eskisehir-ankara', t: 0.68, side: -1 },
  { segmentId: 'tekirdag-izmir', t: 0.52, side: 1 },
];

const SCHOOL_DEFS: Array<{ segmentId: string; t: number; side: 1 | -1; title: string; roofColor: number; wallColor: number }> = [
  { segmentId: 'istanbul-kocaeli', t: 0.12, side: 1, title: 'BOĞAZ ANADOLU LİSESİ', roofColor: 0x9b2c2c, wallColor: 0xfef3c7 },
  { segmentId: 'kocaeli-ankara', t: 0.15, side: 1, title: 'CUMHURİYET İLKOKULU', roofColor: 0xb45309, wallColor: 0xfef9c3 },
  { segmentId: 'eskisehir-ankara', t: 0.36, side: -1, title: 'ATATÜRK ORTAOKULU', roofColor: 0x1d4ed8, wallColor: 0xf1f5f9 },
];

const TRAFFIC_ZONES: Array<{ segmentId: string; tMin: number; tMax: number; slowFactor: number }> = [
  { segmentId: 'tekirdag-istanbul', tMin: 0.65, tMax: 0.89, slowFactor: 0.30 },
  { segmentId: 'istanbul-kocaeli', tMin: 0.06, tMax: 0.28, slowFactor: 0.28 },
  { segmentId: 'kocaeli-ankara', tMin: 0.12, tMax: 0.38, slowFactor: 0.30 },
  { segmentId: 'kocaeli-bursa', tMin: 0.20, tMax: 0.44, slowFactor: 0.34 },
  { segmentId: 'eskisehir-ankara', tMin: 0.26, tMax: 0.48, slowFactor: 0.30 },
  { segmentId: 'bursa-izmir', tMin: 0.20, tMax: 0.42, slowFactor: 0.34 },
];

function isNearSchoolCrossing(segmentId: string, t: number, padT = 0.025): boolean {
  return SCHOOL_DEFS.some((sc) => sc.segmentId === segmentId && Math.abs(sc.t - t) <= padT);
}

function isNearTollPlaza(segmentId: string, t: number, padT = 0.025): boolean {
  return TOLL_PLACEMENTS.some((tp) => tp.segmentId === segmentId && Math.abs(tp.t - t) <= padT);
}

function isNearRoadsideTurnout(segmentId: string, t: number, x: number, z: number): boolean {
  if (KAHVEHANE_DEFS.some((k) => k.segmentId === segmentId && Math.abs(k.t - t) <= 0.035)) return true;
  if (REST_STOP_DEFS.some((r) => r.segmentId === segmentId && Math.abs(r.t - t) <= 0.035)) return true;
  for (const st of FUEL_STATIONS) {
    if (Math.hypot(x - st.pos.x, z - st.pos.z) < 38) return true;
  }
  for (const st of WASH_STATIONS) {
    if (Math.hypot(x - st.pos.x, z - st.pos.z) < 38) return true;
  }
  return false;
}

interface StaticCollider {
  type: 'box' | 'circle';
  cx: number;
  cz: number;
  halfW: number;
  halfD: number;
  cosY: number;
  sinY: number;
  radius: number;
}

const STATIC_COLLIDER_CELL = 100;

function sampleMinTerrainY(x: number, z: number, r = 10): number {
  return Math.min(
    getTerrainHeight(x, z),
    getTerrainHeight(x - r, z - r),
    getTerrainHeight(x + r, z - r),
    getTerrainHeight(x - r, z + r),
    getTerrainHeight(x + r, z + r)
  );
}

interface TrafficCar {
  mesh: THREE.Group;
  bodyMesh: THREE.Mesh;
  paintMat: THREE.MeshStandardMaterial;
  frontBumper: THREE.Mesh;
  rearBumper: THREE.Mesh;
  leanGroup?: THREE.Group;
  spinWheels?: THREE.Object3D[];
  wheelSpin?: number;
  isMoto?: boolean;
  isSemi?: boolean;
  segmentId: string;
  segLen: number;
  t: number;
  speedT: number;
  baseSpeedT: number;
  laneOffset: number;
  dir: 1 | -1;
  brakeMat: THREE.MeshStandardMaterial;
  halfLen: number;
  halfWid: number;
  worldX: number;
  worldZ: number;
  hitCooldown: number;
  hitTimer: number;
  hitOffsetX: number;
  hitOffsetZ: number;
  hitVelX: number;
  hitVelZ: number;
  hitYaw: number;
  hitSpin: number;
  hitRoll: number;
  dented: boolean;
}

interface CrashParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  isSmoke: boolean;
}

interface RemoteTruckEntry {
  rig: BuiltTruckRig;
  labelSprite: THREE.Sprite;
  labelTex: THREE.CanvasTexture;
  driverRig: BuiltDriverRig;
  driverAppearKey: string;
  driverLabelSprite: THREE.Sprite;
  driverLabelTex: THREE.CanvasTexture;
  state: RemotePlayerState;
  curX: number;
  curZ: number;
  curHeading: number;
  curDriverX: number;
  curDriverZ: number;
  curDriverYaw: number;
  walkPhase: number;
  wheelAngle: number;
  hornFlashTimer: number;
  lastLabelKey: string;
}

interface WorldParkedVehicle {
  id: string;
  truckId: string;
  paintHex: string;
  engineTier: number;
  x: number;
  z: number;
  heading: number;
  rig: BuiltTruckRig;
  shadowDisc: THREE.Mesh;
  labelSprite: THREE.Sprite;
  labelTex: THREE.CanvasTexture;
  isOwnOriginal?: boolean;
}

interface NpcPerson {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  dirX: number;
  dirZ: number;
  span: number;
  speed: number;
  phase: number;
  isWorker: boolean;
  baseHeading: number;
}

interface PedestrianWalkway {
  x: number;
  y: number;
  z: number;
  dirX: number;
  dirZ: number;
  span: number;
}

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onJobDelivered: (elapsedSec: number, damageDelta: number, fuelUsedL: number) => void;
  onLiveInput: (input: LiveInputState) => void;
  onRequestModalPause?: () => void;
  onCameraChanged?: (mode: CameraMode) => void;
  onNotice?: (message: string) => void;
  onPenaltyOrFee?: (kind: 'toll' | 'radar' | 'redlight', amountTry: number, label: string) => void;
  onHornTriggered?: () => void;
  onBoardWorldVehicle?: (truckId: string, paintHex: string, vehicleName: string, isOwnOriginal: boolean) => void;
  onStateSyncRequest?: () => void;
}

export class TruckSimEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private casPass: ShaderPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private isMobile = false;
  private isLowEndMobile = false;
  private tmpSize = new THREE.Vector2();
  private audio = new TruckAudioEngine();

  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private gi: GlobalIlluminationSystem;
  private readonly giSunDir = new THREE.Vector3(0.65, 0.56, 0.51);
  private headlightSpot: THREE.SpotLight;
  private headlightTarget = new THREE.Object3D();
  private skyDome: THREE.Mesh | null = null;
  private sunFlareSprite: THREE.Sprite | null = null;
  private terrainGeo: THREE.PlaneGeometry | null = null;
  private roadMat: THREE.MeshStandardMaterial | null = null;
  private asphaltNoise: AsphaltNoiseHandle | null = null;
  private terrainShader: TerrainShaderHandle | null = null;
  private waterNormalTex: THREE.CanvasTexture | null = null;
  private readonly waterTimeUniform: THREE.IUniform<number> = { value: 0 };
  private marineSystem: BosphorusMarineSystem | null = null;
  private marineStraitCenter = { x: 0, z: 0 };
  private marineIzmirCenter = { x: 0, z: 0 };
  private lastRouteCacheKey = '';
  private lastRouteCityIds: string[] = [];
  private mosqueToolkit: OttomanMosqueToolkit | null = null;
  private mosquePlacements: MosquePlacementInfo[] = [];
  private cityHouseDoors: HouseDoorInfo[] = [];
  private bazaarToolkit: NeighborhoodBazaarToolkit | null = null;
  private ezanPlayer = new PeacefulEzanPlayer();
  private prayerSchedule: PrayerSchedule = getFallbackSchedule('Istanbul');
  private lastTriggeredPrayerKey = '';
  private lastRealPrayerWaveKey = '';
  private isInRealPrayerWindow = false;
  private ezanWaveId = 0;
  private ezanWaveStartSec = 0;
  private lastPrayerPollMs = 0;
  private nextPrayerLabel = 'Öğle';
  private nextPrayerTime = '13:08';
  private trafficToolkit: TrafficVehicleToolkit | null = null;
  private readonly windTimeUniform: THREE.IUniform<number> = { value: 0 };
  private readonly windStrengthUniform: THREE.IUniform<number> = { value: 1.0 };
  private readonly sunDirUniform: THREE.IUniform<THREE.Vector3> = { value: new THREE.Vector3(0.76, 0.28, 0.58).normalize() };
  private readonly sunColorUniform: THREE.IUniform<THREE.Color> = { value: new THREE.Color(0xffe7ad) };
  private lampHaloMat: THREE.MeshBasicMaterial | null = null;
  private lampHaloInst: THREE.InstancedMesh | null = null;
  private roadStudMat: THREE.MeshBasicMaterial | null = null;
  private roadStudInst: THREE.InstancedMesh | null = null;
  private rainOverlayCanvas: HTMLCanvasElement | null = null;
  private rainOverlayCtx: CanvasRenderingContext2D | null = null;
  private rainOverlayDrops: Array<{ x: number; y: number; r: number; vy: number; alpha: number }> = [];
  private rainOverlayVisible = false;
  private skidInst: THREE.InstancedMesh | null = null;
  private skidCursor = 0;
  private skidSpawnAccum = 0;
  private readonly skidMax = 260;
  private readonly _skidDummy = new THREE.Object3D();
  private baseExposure = 1.08;
  private autoExposureGain = 1.0;
  private readonly _sunProjTmp = new THREE.Vector3();
  private readonly _camFwdTmp = new THREE.Vector3();
  private readonly _frustum = new THREE.Frustum();
  private readonly _projScreenMatrix = new THREE.Matrix4();
  private readonly _cullSphere = new THREE.Sphere(new THREE.Vector3(), 1);
  private readonly _colliderVisited = new Set<number>();
  private readonly _collisionResOut = { x: 0, z: 0, hit: false, nx: 0, nz: 0 };
  private readonly _roadInfoOut: NearestRoadInfo = {
    sample: ROAD_SEGMENTS[0].samples[0],
    segment: ROAD_SEGMENTS[0],
    distance: 0,
    signedOffset: 0,
    inPlaza: false,
  };
  private readonly _pedRoadInfoOut: NearestRoadInfo = {
    sample: ROAD_SEGMENTS[0].samples[0],
    segment: ROAD_SEGMENTS[0],
    distance: 0,
    signedOffset: 0,
    inPlaza: false,
  };
  private readonly _bridgeRoadInfoOut: NearestRoadInfo = {
    sample: ROAD_SEGMENTS[0].samples[0],
    segment: ROAD_SEGMENTS[0],
    distance: 0,
    signedOffset: 0,
    inPlaza: false,
  };
  private readonly _soapDummy = new THREE.Object3D();
  private readonly _soapBaseColor = new THREE.Color();
  private readonly _soapFoamColor = new THREE.Color(0xf2f9ff);
  private readonly _soapDustColor = new THREE.Color('#8a7254');
  private loopDt = 0.016;
  private activeCrashParticleCount = 0;
  private trafficCarsBySegment = new Map<string, TrafficCar[]>();
  private washFoamInst: THREE.InstancedMesh | null = null;
  private washFoamParticles: Array<{
    lx: number;
    ly: number;
    lz: number;
    scale: number;
    phase: number;
    dripSpeed: number;
  }> = [];
  private washAnimActive = false;
  private washAnimProgress = 0;
  private washStartDirt = 0;
  private washZoneCooldown = false;
  private emissiveWindowMats: THREE.MeshStandardMaterial[] = [];
  private emissiveLampMats: THREE.MeshStandardMaterial[] = [];
  private emissiveBeaconMats: THREE.MeshStandardMaterial[] = [];
  private atmosphere: HighwayAtmosphere;
  private simMinutes = 9 * 60 + 30; // 09:30 AM default crisp Turkish morning
  private cabPitch = 0;
  private cabRoll = 0;
  private prevSpeedMs = 0;
  private prevThrottle = 0;
  private lastAppliedShadowQ: ShadowQuality | null = null;
  private kahvehanePositions: Array<{ x: number; z: number }> = [];
  private restStopPositions: Array<{ x: number; z: number }> = [];
  public passengerCount = 0;
  public maxPassengers = 42;
  private busSeatedPassengers: BuiltDriverRig[] = [];
  private nearBusStop = false;
  private busDoorsOpen = false;
  private busDoorAnim = 0;
  private boardingWalkers: Array<{
    rig: BuiltDriverRig;
    startX: number;
    targetX: number;
    startZ: number;
    targetZ: number;
    progress: number;
    delay: number;
    walkPhase: number;
  }> = [];

  private tollGates: Array<{
    segmentId: string;
    t: number;
    x: number;
    z: number;
    fwdX: number;
    fwdZ: number;
    leftArm: THREE.Group;
    rightArm: THREE.Group;
    lampMat: THREE.MeshStandardMaterial;
    liftLeft: number;
    liftRight: number;
    passedCooldown: number;
    paidRecentlyTimer: number;
  }> = [];

  private trafficSignals: Array<{
    segmentId: string;
    t: number;
    x: number;
    z: number;
    fwdX: number;
    fwdZ: number;
    phaseOffset: number;
    state: 'green' | 'yellow' | 'red';
    redMats: THREE.MeshStandardMaterial[];
    yellowMats: THREE.MeshStandardMaterial[];
    greenMats: THREE.MeshStandardMaterial[];
    prevAlong: number;
    violationCooldown: number;
  }> = [];

  private policeRadars: Array<{
    segmentId: string;
    t: number;
    x: number;
    z: number;
    speedLimitKmh: number;
    redStrobeMat: THREE.MeshStandardMaterial;
    blueStrobeMat: THREE.MeshStandardMaterial;
    cooldown: number;
    finedRecentlyTimer: number;
  }> = [];

  private hudPoliceRadarAlert: HudSnapshot['policeRadarAlert'] = null;
  private hudTrafficLightAhead: HudSnapshot['trafficLightAhead'] = null;
  private hudTollPlazaAhead: HudSnapshot['tollPlazaAhead'] = null;

  private cargoLoaderGroup: THREE.Group | null = null;
  private cargoLoaderFork: THREE.Group | null = null;
  private loadingSeqTimer = 0;
  private loadingSeqTotal = 2.6;
  private currentSoundSystem: SoundSystemSpec | null = null;
  private currentSoundSettings: SoundSystemSettings = { ...DEFAULT_SOUND_SYSTEM_SETTINGS };
  private bassPulseProvider: (() => number) | null = null;
  private spatialAudioCallback: ((gain01: number, lowpassHz: number) => void) | null = null;
  private lastSpatialUpdateMs = 0;

  public toggleBusDoors(): boolean {
    if (this.currentTruckSpec.vehicleType !== 'bus' || this.onFoot) return false;
    return this.setBusDoorsOpen(!this.busDoorsOpen);
  }

  public playCbRadioChirp(): void {
    this.audio.playCbRadioChirp();
  }

  public setBusDoorsOpen(open: boolean): boolean {
    if (this.currentTruckSpec.vehicleType !== 'bus') return false;
    if (this.busDoorsOpen === open) return this.busDoorsOpen;
    this.busDoorsOpen = open;
    this.audio.playDoorPneumatic(open);
    this.callbacks.onNotice?.(open ? 'Otobüs Kapıları Açıldı' : 'Otobüs Kapıları Kapandı');
    return this.busDoorsOpen;
  }

  private clearBusPassengers(): void {
    for (const rig of this.busSeatedPassengers) {
      this.truckRig.root.remove(rig.root);
      rig.dispose();
    }
    this.busSeatedPassengers = [];
    for (const w of this.boardingWalkers) {
      this.truckRig.root.remove(w.rig.root);
      w.rig.dispose();
    }
    this.boardingWalkers = [];
    this.passengerCount = 0;
    this.busDoorsOpen = false;
    this.busDoorAnim = 0;
    this.truckRig.setBusDoorsOpen?.(0);
  }

  public boardPassengers(): boolean {
    if (this.onFoot) return false;
    if (this.passengerCount >= this.maxPassengers) {
      this.callbacks.onNotice?.('Otobüs zaten tamamen dolu!');
      return false;
    }
    const isBus = this.currentTruckSpec.vehicleType === 'bus';
    if (isBus && !this.busDoorsOpen) {
      this.busDoorsOpen = true;
      this.audio.playDoorPneumatic(true);
    }
    const capacityToAdd = isBus ? 14 : 3;
    const added = Math.min(this.maxPassengers - this.passengerCount, capacityToAdd);
    if (added <= 0) return false;

    this.passengerCount += added;
    this.audio.playDeliveryFanfare();
    this.callbacks.onNotice?.(`+${added} Yolcu Otobüse Bindi! (Toplam Yolcu: ${this.passengerCount}/${this.maxPassengers})`);

    const bodyLen = this.currentTruckSpec.bodyLength ?? 13.0;
    const bodyW = this.currentTruckSpec.cabWidth;
    const frontDoorZ = bodyLen * 0.5 - 1.28;
    const curbX = -bodyW * 0.5 - 0.12;
    const walkerCount = isBus ? Math.min(4, added) : 0;
    const immediateSeats = added - walkerCount;

    for (let i = 0; i < immediateSeats && this.busSeatedPassengers.length < this.maxPassengers; i++) {
      this.seatBusPassengerNow(randomDriverAppearance());
    }
    for (let w = 0; w < walkerCount; w++) {
      const rig = buildDriverCharacterMesh(randomDriverAppearance());
      const sx = curbX - 2.4 - w * 0.85;
      const sz = frontDoorZ - 0.4 - w * 0.45;
      rig.root.position.set(sx, 0.08, sz);
      rig.root.rotation.y = Math.PI * 0.5;
      this.truckRig.root.add(rig.root);
      this.boardingWalkers.push({
        rig,
        startX: sx,
        targetX: curbX + 0.55,
        startZ: sz,
        targetZ: frontDoorZ,
        progress: 0,
        delay: w * 0.35,
        walkPhase: w * 1.1,
      });
    }
    return true;
  }

  private seatBusPassengerNow(appearance: DriverAppearance): void {
    if (this.busSeatedPassengers.length >= this.maxPassengers) return;
    const rig = buildDriverCharacterMesh(appearance);
    const seatIndex = this.busSeatedPassengers.length;
    const row = Math.floor(seatIndex / 2);
    const side = seatIndex % 2 === 0 ? -0.58 : 0.58;
    const localZ = 3.2 - row * 0.85;
    rig.root.position.set(side, 0.42, localZ);
    rig.root.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    animateDriverRig(rig, { phase: 0, speedRatio: 0, sitting: true, idleTime: 0 });
    this.truckRig.root.add(rig.root);
    this.busSeatedPassengers.push(rig);
  }
  private schoolPositions: Array<{ x: number; z: number }> = [];
  private schoolFlags: THREE.Mesh[] = [];
  private landmarkFootprints: Array<{ x: number; z: number; r: number }> = [];
  private mobileCullGroups: Array<{ obj: THREE.Object3D; x: number; z: number; maxDistSq: number; cullRadius: number }> = [];
  private cullFrameCounter = 0;
  private trafficFrameCounter = 0;
  private titleLastRenderMs = 0;
  private lastAudioUpdateMs = 0;
  private personGeos: {
    leg: THREE.BoxGeometry;
    shoe: THREE.BoxGeometry;
    torso: THREE.BoxGeometry;
    stripe: THREE.BoxGeometry;
    sleeve: THREE.BoxGeometry;
    forearm: THREE.BoxGeometry;
    head: THREE.BoxGeometry;
    topCap: THREE.BoxGeometry;
    topHair: THREE.BoxGeometry;
    brim: THREE.BoxGeometry;
  } | null = null;
  private personSharedMats: {
    skin: THREE.MeshStandardMaterial;
    shoe: THREE.MeshStandardMaterial;
    hair: THREE.MeshStandardMaterial;
    vest: THREE.MeshStandardMaterial;
    stripe: THREE.MeshStandardMaterial;
    capYellow: THREE.MeshStandardMaterial;
    capDark: THREE.MeshStandardMaterial;
  } | null = null;
  private personColorMats = new Map<string, THREE.MeshStandardMaterial>();
  private cafeUncles: Array<{
    arm: THREE.Object3D;
    head: THREE.Object3D;
    parentGroup?: THREE.Object3D;
    role: 'tea' | 'tavla';
    phase: number;
  }> = [];
  private leftMirrorRT: THREE.WebGLRenderTarget;
  private rightMirrorRT: THREE.WebGLRenderTarget;
  private leftMirrorCam: THREE.PerspectiveCamera;
  private rightMirrorCam: THREE.PerspectiveCamera;
  private mirrorFrameCounter = 0;
  private lastDashUpdateMs = 0;
  private lastDashCameraMode: CameraMode | null = null;
  private mirrorTmpPos = new THREE.Vector3();
  private mirrorTmpLook = new THREE.Vector3();

  private truckRig: BuiltTruckRig;
  private truckShadowDisc: THREE.Mesh;
  private trailerRig: BuiltTrailerRig | null = null;
  private trailerShadowDisc: THREE.Mesh;
  private deliveryMarkerGroup: THREE.Group;
  private deliveryMarkerRing: THREE.Mesh;

  private currentTruckSpec: TruckSpec;
  private currentPaintHex: string;
  private currentEngineTier = 0;
  private wheelSettings: WheelSettings;
  private screenState: GameScreenState = 'title';
  private renderSuspended = false;
  private activeJob: ActiveJobState | null = null;
  private muted = false;

  private physics: TruckPhysicsState;
  private cameraMode: CameraMode = 'chase';
  private camPosCurrent = new THREE.Vector3();
  private camLookCurrent = new THREE.Vector3();
  private titleAngle = 0.65;
  private orbitYawOffset = 0;
  private orbitPitchOffset = 0.16;
  private pointerDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private keys = new Set<string>();
  private shiftUpPending = false;
  private shiftDownPending = false;
  private directGearPending: number | null = null;
  private rangeHigh = false;
  private prevWheelButtons: boolean[] = [];

  private headlights = true;
  private leftSignal = false;
  private rightSignal = false;
  private hazards = false;
  private handbrakeToggle = false;
  private hornActive = false;
  private wasHornBroadcast = false;
  private wipersOn = false;
  private wiperPhase = 0;
  private beaconsOn = false;
  private retarderOn = false;
  private dirtPercent = 0;
  private currentLivery: LiveryId = 'solid';
  private currentAccessories: TruckAccessories = { ...DEFAULT_ACCESSORIES };
  private suspensionSettings: SuspensionSettings = { height: 'normal', stiffness: 'balanced' };
  private suspension: SuspensionState = createDefaultSuspensionState();
  private staticColliders: StaticCollider[] = [];
  private staticColliderGrid = new Map<number, number[]>();
  private washRollers: Array<{
    root: THREE.Group;
    bones: THREE.Bone[];
    axis: 'x' | 'y';
    stationX: number;
    stationZ: number;
    phase: number;
    spinAngle: number;
  }> = [];
  private npcs: NpcPerson[] = [];
  private pedestrianWalkways: PedestrianWalkway[] = [];
  private onFoot = false;
  private driverAppearance: DriverAppearance = { ...DEFAULT_DRIVER_APPEARANCE };
  private driverName = 'Kaptan';
  private driver: BuiltDriverRig | null = null;
  private driverLabelSprite: THREE.Sprite | null = null;
  private driverLabelTex: THREE.CanvasTexture | null = null;
  private driverX = 0;
  private driverY = 0;
  private driverZ = 0;
  private driverYaw = 0;
  private driverWalkPhase = 0;
  private driverMoveSpeed = 0;
  private driverShadowMesh: THREE.Mesh | null = null;
  private boardingAnim: {
    active: boolean;
    dir: 'enter' | 'exit';
    progress: number;
    duration: number;
    targetType: 'own' | 'world' | 'remote';
    worldSlotId?: string;
    remoteDriverId?: string;
    targetName: string;
    vehicleX: number;
    vehicleY: number;
    vehicleZ: number;
    vehicleHeading: number;
    doorSide: 1 | -1;
    startX: number;
    startY: number;
    startZ: number;
    startYaw: number;
    stepX: number;
    stepY: number;
    stepZ: number;
    seatX: number;
    seatY: number;
    seatZ: number;
    endX: number;
    endY: number;
    endZ: number;
    endYaw: number;
  } | null = null;
  private windTurbineRotors: Array<{ pivot: THREE.Group; speed: number; phase: number }> = [];
  private kids: Array<{
    person: Omit<NpcPerson, 'baseX' | 'baseY' | 'baseZ' | 'dirX' | 'dirZ' | 'span' | 'speed' | 'phase' | 'isWorker' | 'baseHeading'>;
    centerX: number;
    centerY: number;
    centerZ: number;
    radiusX: number;
    radiusZ: number;
    speed: number;
    phase: number;
  }> = [];
  private soccerBalls: Array<{
    mesh: THREE.Mesh;
    centerX: number;
    centerY: number;
    centerZ: number;
    rx: number;
    rz: number;
    phase: number;
  }> = [];
  private lastAppliedDirtInt = -1;
  private signalTimer = 0;
  private deliveryHoldTimer = 0;
  private hitCooldown = 0;
  private shakeTrauma = 0;
  private wheelSpinAngle = 0;
  private wheelSteerVisual = 0;
  private lastHudEmitMs = 0;
  private lastLiveInputEmitMs = 0;
  private lastFrameMs = 0;
  private frameId = 0;
  private disposed = false;

  private trafficCars: TrafficCar[] = [];
  private crashParticles: CrashParticle[] = [];
  private remoteTrucks = new Map<string, RemoteTruckEntry>();
  private worldVehicles: WorldParkedVehicle[] = [];
  private activeWorldSlotId: string | null = null;
  private ownOriginalTruckId: string;
  private ownOriginalPaintHex: string;
  private ownOriginalEngineTier: number;
  private selfMpId: string | null = null;
  private ridingDriverId: string | null = null;
  private passengerCamView: 'cabin' | 'chase' = 'cabin';
  private touchInput: TouchInputState = {
    left: false,
    right: false,
    throttle: false,
    brake: false,
    handbrake: false,
  };
  private resizeObserver: ResizeObserver;
  private contactShadowTex: THREE.CanvasTexture;

  constructor(
    container: HTMLElement,
    initialTruckId: string,
    initialPaint: string,
    initialEngineTier: number,
    initialSettings: WheelSettings,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.currentTruckSpec = getTruckById(initialTruckId);
    this.currentPaintHex = initialPaint || this.currentTruckSpec.defaultColor;
    this.currentEngineTier = initialEngineTier;
    this.ownOriginalTruckId = this.currentTruckSpec.id;
    this.ownOriginalPaintHex = this.currentPaintHex;
    this.ownOriginalEngineTier = initialEngineTier;
    this.wheelSettings = { ...initialSettings };

    // Detect software WebGL (SwiftShader / llvmpipe) to pace rendering smoothly
    this.isSoftwareGl = (() => {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    // Detect mobile/tablet & low-end hardware so the game runs smoothly on every phone
    this.isMobile =
      /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
      (window.matchMedia?.('(pointer: coarse)').matches && Math.min(window.screen.width, window.screen.height) <= 900);
    const cores = navigator.hardwareConcurrency || 4;
    // Keep high-DPI capability on modern phones; only flag true potato/software configurations
    this.isLowEndMobile = this.isSoftwareGl || (this.isMobile && cores <= 1);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isLowEndMobile,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.computeTargetPixelRatio());
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !this.isMobile;
    this.renderer.shadowMap.type = this.isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    if (this.isMobile) {
      this.renderer.shadowMap.autoUpdate = false;
    }
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.imageRendering = 'auto';
    container.appendChild(this.renderer.domElement);

    // Lightweight cockpit raindrop windshield overlay (only visible when raining in cockpit mode)
    const rainC = document.createElement('canvas');
    rainC.width = 512;
    rainC.height = 288;
    rainC.style.position = 'absolute';
    rainC.style.inset = '0';
    rainC.style.width = '100%';
    rainC.style.height = '100%';
    rainC.style.pointerEvents = 'none';
    rainC.style.zIndex = '1';
    rainC.style.display = 'none';
    container.appendChild(rainC);
    this.rainOverlayCanvas = rainC;
    this.rainOverlayCtx = rainC.getContext('2d');
    for (let i = 0; i < 64; i++) {
      this.rainOverlayDrops.push({
        x: Math.random() * 512,
        y: Math.random() * 288,
        r: 1.2 + Math.random() * 2.2,
        vy: 14 + Math.random() * 34,
        alpha: 0.28 + Math.random() * 0.42,
      });
    }

    this.scene = new THREE.Scene();
    this.gi = new GlobalIlluminationSystem(this.renderer, this.scene);

    const camFar = this.isLowEndMobile ? 760 : this.isMobile ? 1050 : 3800;
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, camFar);

    // Desktop hardware GPUs run lightweight MSAA + single-pass CAS + vibrant grading
    // Mobile renders directly without CSS filter (CSS filter kills Android WebView FPS!)
    if (!this.isSoftwareGl && !this.isMobile) {
      const pr = this.renderer.getPixelRatio();
      const rt = new THREE.WebGLRenderTarget(
        Math.max(1, Math.round(w * pr)),
        Math.max(1, Math.round(h * pr)),
        {
          type: THREE.HalfFloatType,
          samples: this.renderer.capabilities.isWebGL2 ? (pr >= 1.5 ? 2 : 4) : 0,
        }
      );
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.round(w * 0.5)), Math.max(1, Math.round(h * 0.5))),
        0.28,
        0.52,
        0.94
      );
      this.composer.addPass(this.bloomPass);
      this.casPass = new ShaderPass(CASSharpenShader);
      this.composer.addPass(this.casPass);
      this.composer.addPass(new OutputPass());
    }

    // Balanced warm/cool lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x8ec5ff, 0x453528, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffbc68, 2.45);
    this.sunLight.position.set(155, 36, 95);
    if (!this.isSoftwareGl && !this.isLowEndMobile) {
      this.sunLight.castShadow = !this.isMobile;
      const bootShadowSz = this.isMobile ? 512 : 2048;
      this.sunLight.shadow.mapSize.set(bootShadowSz, bootShadowSz);
      this.sunLight.shadow.camera.near = 18;
      this.sunLight.shadow.camera.far = 300;
      const d = this.isMobile ? 32 : 58;
      this.sunLight.shadow.camera.left = -d;
      this.sunLight.shadow.camera.right = d;
      this.sunLight.shadow.camera.top = d;
      this.sunLight.shadow.camera.bottom = -d;
      this.sunLight.shadow.bias = -0.00045;
      this.sunLight.shadow.normalBias = 0.028;
      this.sunLight.shadow.radius = this.isMobile ? 1.5 : 2.6;
    }
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Subtle cool sky-bounce fill light (desktop only; mobile folds bounce into hemiLight for faster shaders)
    this.fillLight = new THREE.DirectionalLight(0x93b8e8, 0.68);
    this.fillLight.position.set(-120, 65, -90);
    if (!this.isMobile) {
      this.scene.add(this.fillLight);
    }

    // Dynamic headlight beam attached to truck (mobile attaches SpotLight only at night; daytime uses twin beams)
    this.headlightSpot = new THREE.SpotLight(0xfff4cf, 0, 95, Math.PI / 5, 0.55, 1.4);
    this.scene.add(this.headlightTarget);
    this.headlightSpot.target = this.headlightTarget;
    if (!this.isMobile || this.wheelSettings.timeOfDay === 'night') {
      this.scene.add(this.headlightSpot);
    }
    this.applyGraphicsQuality();

    // Build textures & static scenic world
    const maxAniso = Math.min(
      this.isLowEndMobile ? 4 : this.isMobile ? 8 : 16,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.contactShadowTex = createContactShadowTexture();
    this.atmosphere = new HighwayAtmosphere({ mobile: this.isMobile, lowEnd: this.isLowEndMobile });
    this.scene.add(this.atmosphere.group);
    this.scene.add(this.atmosphere.beamGroup);
    this.buildWorld(maxAniso);

    // Playable customizable Turkish truck driver character (shown when stepping out of the truck)
    this.rebuildDriverMesh(this.driverAppearance, false);

    this.driverShadowMesh = new THREE.Mesh(
      new THREE.CircleGeometry(0.55, 16),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      })
    );
    this.driverShadowMesh.rotation.x = -Math.PI / 2;
    this.driverShadowMesh.visible = false;
    this.scene.add(this.driverShadowMesh);

    // Delivery zone beacon marker
    this.deliveryMarkerGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(4.2, 5.4, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.deliveryMarkerRing = new THREE.Mesh(ringGeo, ringMat);
    this.deliveryMarkerRing.position.y = 0.08;
    this.deliveryMarkerGroup.add(this.deliveryMarkerRing);

    const bayFillGeo = new THREE.PlaneGeometry(7.2, 18.5);
    bayFillGeo.rotateX(-Math.PI / 2);
    const bayFillMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    const bayFill = new THREE.Mesh(bayFillGeo, bayFillMat);
    bayFill.position.y = 0.05;
    this.deliveryMarkerGroup.add(bayFill);

    // Corner beacons
    const pylonGeo = new THREE.CylinderGeometry(0.18, 0.28, 3.4, 8);
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 1.4 });
    [[-3.6, -9], [3.6, -9], [-3.6, 9], [3.6, 9]].forEach(([px, pz]) => {
      const p = new THREE.Mesh(pylonGeo, pylonMat);
      p.position.set(px, 1.7, pz);
      this.deliveryMarkerGroup.add(p);
    });
    this.deliveryMarkerGroup.visible = false;
    this.scene.add(this.deliveryMarkerGroup);

    // Reusable dockside forklift & cargo pallet loader (hidden until freight hookup)
    const loaderG = new THREE.Group();
    const forkYellow = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.35 });
    const forkDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.3 });
    const crateWood = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 });
    const forkBody = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.15, 2.0), forkYellow);
    forkBody.position.set(0, 0.72, 0);
    loaderG.add(forkBody);
    const mastL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.9, 0.16), forkDark);
    mastL.position.set(-0.42, 1.5, 1.05);
    loaderG.add(mastL);
    const mastR = mastL.clone();
    mastR.position.x = 0.42;
    loaderG.add(mastR);
    [-0.45, 0.45].forEach((wx) => {
      [-0.65, 0.65].forEach((wz) => {
        const fw = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 10), forkDark);
        fw.rotation.z = Math.PI / 2;
        fw.position.set(wx * 1.35, 0.28, wz);
        loaderG.add(fw);
      });
    });
    const forkLiftGroup = new THREE.Group();
    const prongL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 1.25), forkDark);
    prongL.position.set(-0.35, 0.45, 1.65);
    forkLiftGroup.add(prongL);
    const prongR = prongL.clone();
    prongR.position.x = 0.35;
    forkLiftGroup.add(prongR);
    const palletCrate = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.92, 1.1), crateWood);
    palletCrate.position.set(0, 0.96, 1.68);
    forkLiftGroup.add(palletCrate);
    loaderG.add(forkLiftGroup);
    loaderG.visible = false;
    this.scene.add(loaderG);
    this.cargoLoaderGroup = loaderG;
    this.cargoLoaderFork = forkLiftGroup;

    // Initialize player spawn outside İstanbul heading east toward the Bosphorus Bridge & Kocaeli!
    const spawnSample = getSegmentSampleAtT(BOSPHORUS_SEGMENT_ID, 0.08);
    this.physics = {
      x: spawnSample.x + spawnSample.nx * LANE_OFFSET,
      z: spawnSample.z + spawnSample.nz * LANE_OFFSET,
      heading: spawnSample.heading,
      speedMs: 0,
      steerAngle: 0,
      trailerHeading: spawnSample.heading,
      hasTrailer: false,
      rpm: 680,
      gear: 0,
      fuelL: this.currentTruckSpec.fuelCapacityL,
      damage: 0,
      cruiseControl: false,
      cruiseTargetKmh: 80,
    };

    // Create live rearview side mirror render targets (desktop only; mobile uses reflective tinted mirror glass to prevent TBDR GPU freezes)
    const mirrorW = this.isMobile ? 2 : this.isSoftwareGl ? 96 : 256;
    const mirrorH = this.isMobile ? 2 : this.isSoftwareGl ? 144 : 384;
    const makeMirrorRT = () => {
      const rt = new THREE.WebGLRenderTarget(mirrorW, mirrorH, {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: true,
      });
      rt.texture.wrapS = THREE.RepeatWrapping;
      rt.texture.repeat.x = -1;
      rt.texture.offset.x = 1;
      return rt;
    };
    this.leftMirrorRT = makeMirrorRT();
    this.rightMirrorRT = makeMirrorRT();
    const mirrorFar = this.isMobile ? 180 : 900;
    this.leftMirrorCam = new THREE.PerspectiveCamera(46, mirrorW / mirrorH, 0.4, mirrorFar);
    this.rightMirrorCam = new THREE.PerspectiveCamera(46, mirrorW / mirrorH, 0.4, mirrorFar);

    // Build player truck & soft contact shadows
    this.truckRig = buildTruckRig(this.currentTruckSpec, this.currentPaintHex, {
      lightweight: this.isLowEndMobile,
    });
    this.bindMirrorMaterials();
    this.scene.add(this.truckRig.root);

    const soundProfile = this.currentTruckSpec.engineSoundProfile ?? 'diesel-euro';
    this.audio.setVehicleAudioProfile(soundProfile, this.currentEngineTier, this.currentTruckSpec.hornPitchHz);

    this.truckShadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, this.currentTruckSpec.vehicleType === 'bus' ? 14.4 : 11.2),
      new THREE.MeshBasicMaterial({ map: this.contactShadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
    );
    this.truckShadowDisc.rotation.x = -Math.PI / 2;
    this.truckShadowDisc.position.y = 0.03;
    this.scene.add(this.truckShadowDisc);

    this.trailerShadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 15.2),
      new THREE.MeshBasicMaterial({ map: this.contactShadowTex, transparent: true, depthWrite: false, opacity: 0.66 })
    );
    this.trailerShadowDisc.rotation.x = -Math.PI / 2;
    this.trailerShadowDisc.position.y = 0.028;
    this.trailerShadowDisc.visible = false;
    this.scene.add(this.trailerShadowDisc);

    // Apply initial atmosphere, compile all world shaders while visible, then run initial mobile culling pass
    this.applyTimeOfDay(this.wheelSettings.timeOfDay);
    this.syncTransforms();
    this.snapCameraImmediate();

    // Events
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.updateMobileCulling(true);

    // Fetch live real-world Turkish Diyanet (method=13) prayer times cleanly in background
    this.ezanPlayer.setVolume((this.wheelSettings.masterVolume ?? 0.7) * (this.wheelSettings.ambientVolume ?? 0.75));
    this.ezanPlayer.setMuted(this.muted);
    const initPrayerInfo = getNextPrayerInfo(this.prayerSchedule);
    this.nextPrayerLabel = initPrayerInfo.nextLabel;
    this.nextPrayerTime = initPrayerInfo.nextTime;
    this.isInRealPrayerWindow = initPrayerInfo.minutesSinceLastPrayer >= 0 && initPrayerInfo.minutesSinceLastPrayer <= 12;
    if (this.isInRealPrayerWindow) {
      this.lastRealPrayerWaveKey = `${initPrayerInfo.dateKey}:${initPrayerInfo.lastPrayerKey}`;
      this.ezanWaveId++;
      this.ezanWaveStartSec = 0;
    }
    void fetchDiyanetPrayerTimes('Istanbul').then((schedule) => {
      if (this.disposed) return;
      this.prayerSchedule = schedule;
      const updated = getNextPrayerInfo(schedule);
      this.nextPrayerLabel = updated.nextLabel;
      this.nextPrayerTime = updated.nextTime;
      const activeWin = updated.minutesSinceLastPrayer >= 0 && updated.minutesSinceLastPrayer <= 12;
      this.isInRealPrayerWindow = activeWin;
      if (activeWin) {
        const key = `${updated.dateKey}:${updated.lastPrayerKey}`;
        if (this.lastRealPrayerWaveKey !== key) {
          this.lastRealPrayerWaveKey = key;
          this.ezanWaveId++;
          this.ezanWaveStartSec = this.signalTimer;
        }
      }
    });

    this.lastFrameMs = performance.now();
    this.loop();
  }

  private registerColliderCells(idx: number, minX: number, maxX: number, minZ: number, maxZ: number): void {
    const cx0 = Math.floor(minX / STATIC_COLLIDER_CELL);
    const cx1 = Math.floor(maxX / STATIC_COLLIDER_CELL);
    const cz0 = Math.floor(minZ / STATIC_COLLIDER_CELL);
    const cz1 = Math.floor(maxZ / STATIC_COLLIDER_CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const key = (cx + 512) * 1024 + (cz + 512);
        let list = this.staticColliderGrid.get(key);
        if (!list) {
          list = [];
          this.staticColliderGrid.set(key, list);
        }
        list.push(idx);
      }
    }
  }

  private addStaticBoxCollider(cx: number, cz: number, halfW: number, halfD: number, rotY = 0): void {
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const idx = this.staticColliders.length;
    this.staticColliders.push({ type: 'box', cx, cz, halfW, halfD, cosY, sinY, radius: 0 });
    const extX = Math.abs(halfW * cosY) + Math.abs(halfD * sinY) + 1;
    const extZ = Math.abs(halfW * sinY) + Math.abs(halfD * cosY) + 1;
    this.registerColliderCells(idx, cx - extX, cx + extX, cz - extZ, cz + extZ);
  }

  private addLocalBoxCollider(
    originX: number,
    originZ: number,
    rotY: number,
    localX: number,
    localZ: number,
    halfW: number,
    halfD: number
  ): void {
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const wx = originX + localX * cosY + localZ * sinY;
    const wz = originZ - localX * sinY + localZ * cosY;
    this.addStaticBoxCollider(wx, wz, halfW, halfD, rotY);
  }

  private addStaticCircleCollider(cx: number, cz: number, radius: number): void {
    const idx = this.staticColliders.length;
    this.staticColliders.push({ type: 'circle', cx, cz, halfW: 0, halfD: 0, cosY: 1, sinY: 0, radius });
    this.registerColliderCells(idx, cx - radius - 1, cx + radius + 1, cz - radius - 1, cz + radius + 1);
  }

  private resolveCircleStaticCollisions(
    px: number,
    pz: number,
    rad: number
  ): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    const cx0 = Math.floor((px - rad - 18) / STATIC_COLLIDER_CELL);
    const cx1 = Math.floor((px + rad + 18) / STATIC_COLLIDER_CELL);
    const cz0 = Math.floor((pz - rad - 18) / STATIC_COLLIDER_CELL);
    const cz1 = Math.floor((pz + rad + 18) / STATIC_COLLIDER_CELL);

    let x = px;
    let z = pz;
    let hit = false;
    let hitNx = 0;
    let hitNz = 0;
    const checked = this._colliderVisited;
    checked.clear();

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const bucket = this.staticColliderGrid.get((cx + 512) * 1024 + (cz + 512));
        if (!bucket) continue;
        for (let bi = 0; bi < bucket.length; bi++) {
          const idx = bucket[bi];
          if (checked.has(idx)) continue;
          checked.add(idx);
          const col = this.staticColliders[idx];
          if (col.type === 'circle') {
            const dx = x - col.cx;
            const dz = z - col.cz;
            const minR = col.radius + rad;
            const d2 = dx * dx + dz * dz;
            if (d2 < minR * minR) {
              const d = Math.sqrt(d2) || 0.001;
              const nx = dx / d;
              const nz = dz / d;
              x = col.cx + nx * minR;
              z = col.cz + nz * minR;
              hit = true;
              hitNx = nx;
              hitNz = nz;
            }
          } else {
            const dx = x - col.cx;
            const dz = z - col.cz;
            const localX = dx * col.cosY - dz * col.sinY;
            const localZ = dx * col.sinY + dz * col.cosY;
            const clampedX = Math.max(-col.halfW, Math.min(col.halfW, localX));
            const clampedZ = Math.max(-col.halfD, Math.min(col.halfD, localZ));
            const vx = localX - clampedX;
            const vz = localZ - clampedZ;
            const d2 = vx * vx + vz * vz;
            if (d2 < rad * rad) {
              let plx = 0;
              let plz = 0;
              if (d2 > 1e-6) {
                const d = Math.sqrt(d2);
                const push = rad - d;
                plx = (vx / d) * push;
                plz = (vz / d) * push;
              } else {
                const penX = col.halfW - Math.abs(localX);
                const penZ = col.halfD - Math.abs(localZ);
                if (penX < penZ) {
                  plx = (localX >= 0 ? 1 : -1) * (penX + rad);
                } else {
                  plz = (localZ >= 0 ? 1 : -1) * (penZ + rad);
                }
              }
              const pushX = plx * col.cosY + plz * col.sinY;
              const pushZ = -plx * col.sinY + plz * col.cosY;
              const pLen = Math.hypot(pushX, pushZ) || 1;
              x += pushX;
              z += pushZ;
              hit = true;
              hitNx = pushX / pLen;
              hitNz = pushZ / pLen;
            }
          }
        }
      }
    }
    const resOut = this._collisionResOut;
    resOut.x = x;
    resOut.z = z;
    resOut.hit = hit;
    resOut.nx = hitNx;
    resOut.nz = hitNz;
    return resOut;
  }

  private mergeStaticGroupByMaterial(group: THREE.Group, skipSet?: Set<THREE.Object3D>): void {
    group.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const relMat = new THREE.Matrix4();
    const buckets = new Map<
      THREE.Material,
      Array<{ mesh: THREE.Mesh; castShadow: boolean; receiveShadow: boolean }>
    >();

    const collect = (obj: THREE.Object3D): void => {
      if (skipSet?.has(obj)) return;
      if (!obj.visible) return;
      if ((obj as THREE.InstancedMesh).isInstancedMesh) return;
      if ((obj as THREE.SkinnedMesh).isSkinnedMesh) return;
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        if (!Array.isArray(mesh.material) && mesh.geometry && mesh.geometry.attributes.position) {
          let list = buckets.get(mesh.material);
          if (!list) {
            list = [];
            buckets.set(mesh.material, list);
          }
          list.push({
            mesh,
            castShadow: mesh.castShadow,
            receiveShadow: mesh.receiveShadow,
          });
        }
        // Still traverse children if a mesh happens to have child meshes (e.g., flag crescent)
      }
      for (const child of obj.children) {
        collect(child);
      }
    };
    collect(group);

    for (const [mat, items] of buckets) {
      if (items.length <= 1) continue;
      const hasUv = items.every((it) => Boolean(it.mesh.geometry.attributes.uv));
      const geoms: THREE.BufferGeometry[] = [];
      let anyCast = false;
      let anyReceive = false;

      for (const it of items) {
        const src = it.mesh.geometry;
        const cloned = src.index ? src.toNonIndexed() : src.clone();
        for (const attrName of Object.keys(cloned.attributes)) {
          if (attrName !== 'position' && attrName !== 'normal' && !(hasUv && attrName === 'uv')) {
            cloned.deleteAttribute(attrName);
          }
        }
        if (!cloned.attributes.normal) {
          cloned.computeVertexNormals();
        }
        cloned.clearGroups();
        relMat.multiplyMatrices(rootInv, it.mesh.matrixWorld);
        cloned.applyMatrix4(relMat);
        geoms.push(cloned);
        if (it.castShadow) anyCast = true;
        if (it.receiveShadow) anyReceive = true;
      }

      const merged = mergeGeometries(geoms, false);
      for (const g of geoms) g.dispose();

      if (merged) {
        merged.computeBoundingSphere();
        merged.computeBoundingBox();
        const mergedMesh = new THREE.Mesh(merged, mat);
        mergedMesh.castShadow = anyCast;
        mergedMesh.receiveShadow = anyReceive;
        group.add(mergedMesh);
        for (const it of items) {
          it.mesh.parent?.remove(it.mesh);
        }
      }
    }
  }

  private registerMobileCullGroup(
    obj: THREE.Object3D,
    x: number,
    z: number,
    maxDistM: number,
    cullRadius = 60
  ): void {
    if (!this.isMobile) return;
    const effectiveDist = this.isLowEndMobile
      ? Math.min(maxDistM, 230)
      : Math.min(maxDistM, maxDistM >= 600 ? 360 : 290);
    this.mobileCullGroups.push({
      obj,
      x,
      z,
      maxDistSq: effectiveDist * effectiveDist,
      cullRadius,
    });
  }

  private updateMobileCulling(force = false): void {
    if (!this.isMobile || this.mobileCullGroups.length === 0) return;
    if (!force && ++this.cullFrameCounter % 3 !== 0) return;
    this.camera.updateMatrixWorld();
    this._projScreenMatrix.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._projScreenMatrix);
    const px = this.physics.x;
    const pz = this.physics.z;
    for (let i = 0; i < this.mobileCullGroups.length; i++) {
      const entry = this.mobileCullGroups[i];
      const dx = entry.x - px;
      const dz = entry.z - pz;
      const dSq = dx * dx + dz * dz;
      let shouldShow = dSq <= entry.maxDistSq;
      if (shouldShow) {
        const nearKeep = entry.cullRadius + 45;
        if (dSq > nearKeep * nearKeep) {
          this._cullSphere.center.set(entry.x, 8, entry.z);
          this._cullSphere.radius = entry.cullRadius;
          shouldShow = this._frustum.intersectsSphere(this._cullSphere);
        }
      }
      if (entry.obj.visible !== shouldShow) {
        entry.obj.visible = shouldShow;
      }
    }
  }

  private sampleMaxTerrainY(x: number, z: number, r = 14): number {
    return Math.max(
      getTerrainHeight(x, z),
      getTerrainHeight(x - r, z - r),
      getTerrainHeight(x + r, z - r),
      getTerrainHeight(x - r, z + r),
      getTerrainHeight(x + r, z + r)
    );
  }

  private getRoadSurfaceY(x: number, z: number): number {
    // Fast AABB pre-check around the Bosphorus Bridge corridor
    if (x < -275 || x > -65 || z < -545 || z > -430) return 0.08;
    const info = getNearestRoadInfo(x, z, this._bridgeRoadInfoOut);
    if (info.segment.id !== BOSPHORUS_SEGMENT_ID || info.distance > ROAD_HALF_WIDTH + 4.5) {
      return 0.08;
    }
    const s = info.sample;
    const dtProj = ((x - s.x) * s.tx + (z - s.z) * s.tz) / Math.max(1, info.segment.lengthM);
    const smoothT = Math.max(0, Math.min(1, s.t + dtProj));
    return 0.08 + getBridgeDeckElevationAtT(BOSPHORUS_SEGMENT_ID, smoothT);
  }

  private getGroundYForPedestrian(x: number, z: number): number {
    const ri = getNearestRoadInfo(x, z, this._pedRoadInfoOut);
    const terrainY = getTerrainHeight(x, z);
    if (ri.distance < ROAD_HALF_WIDTH + 1.8) {
      return Math.max(this.getRoadSurfaceY(x, z), terrainY);
    }
    return Math.max(0.05, terrainY);
  }

  private rebuildTerrainHeights(): void {
    if (!this.terrainGeo) return;
    const posAttr = this.terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      posAttr.setY(i, getTerrainMeshHeight(vx, vz));
    }
    posAttr.needsUpdate = true;
    this.terrainGeo.computeVertexNormals();
  }

  private buildAtaturkMonumentGroup(
    scale: number,
    includeFlags: boolean,
    mats: {
      graniteMat: THREE.Material;
      marbleMat: THREE.Material;
      bronzeMat: THREE.Material;
      goldMat: THREE.Material;
      plaqueMat: THREE.Material;
      medallionMat: THREE.Material;
      flameMat: THREE.Material;
      steelMat: THREE.Material;
      flagMat: THREE.Material;
    }
  ): THREE.Group {
    const mon = new THREE.Group();
    const segs = this.isMobile ? 12 : 18;

    // 1. Monumental Octagonal Granite & Anatolian Travertine Pedestal with Fluted Columns & Torch Urns
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(3.05, 3.3, 0.44, 8), mats.graniteMat);
    step1.rotation.y = Math.PI / 8;
    step1.position.y = 0.22;
    step1.receiveShadow = !this.isLowEndMobile;
    mon.add(step1);

    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.55, 0.48, 8), mats.marbleMat);
    step2.rotation.y = Math.PI / 8;
    step2.position.y = 0.68;
    mon.add(step2);

    const pedestalBand = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.16, 2.42), mats.graniteMat);
    pedestalBand.position.y = 0.98;
    mon.add(pedestalBand);

    const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.08, 2.52, 2.08), mats.marbleMat);
    shaft.position.y = 2.28;
    mon.add(shaft);

    // 4 fluted granite corner pilasters framing the marble obelisk shaft
    [-0.98, 0.98].forEach((px) => {
      [-0.98, 0.98].forEach((pz) => {
        const pilaster = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 2.54, 10), mats.graniteMat);
        pilaster.position.set(px, 2.28, pz);
        mon.add(pilaster);
      });
    });

    const corniceLower = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.14, 2.26), mats.marbleMat);
    corniceLower.position.y = 3.55;
    mon.add(corniceLower);

    const corniceGold = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.16, 2.44), mats.goldMat);
    corniceGold.position.y = 3.69;
    mon.add(corniceGold);

    // Corner eternal-flame bronze torch urns on pedestal terrace
    const urnGeo = new THREE.CylinderGeometry(0.22, 0.13, 0.34, 10);
    const flameGeo = new THREE.ConeGeometry(0.12, 0.32, 8);
    [-1.78, 1.78].forEach((ux) => {
      [-1.78, 1.78].forEach((uz) => {
        const urn = new THREE.Mesh(urnGeo, mats.bronzeMat);
        urn.position.set(ux, 0.61, uz);
        mon.add(urn);
        const flame = new THREE.Mesh(flameGeo, mats.flameMat);
        flame.position.set(ux, 0.90, uz);
        mon.add(flame);
      });
    });

    // Gilded Kocatepe Atatürk Portrait Relief Medallion + Engraved Plaques
    const medallion = new THREE.Mesh(new THREE.CircleGeometry(0.46, 24), mats.medallionMat);
    medallion.position.set(0, 2.94, 1.06);
    mon.add(medallion);

    const plaqueGeo = new THREE.PlaneGeometry(1.74, 0.88);
    const frontPlaque = new THREE.Mesh(plaqueGeo, mats.plaqueMat);
    frontPlaque.position.set(0, 1.84, 1.06);
    mon.add(frontPlaque);
    const backPlaque = new THREE.Mesh(plaqueGeo, mats.plaqueMat);
    backPlaque.position.set(0, 2.24, -1.06);
    backPlaque.rotation.y = Math.PI;
    mon.add(backPlaque);

    // 2. Sculpted Bronze Atatürk Statue in Classic Kocatepe / Statesman Greatcoat & Pelerin
    const statueBaseY = 3.77;
    const bronzePlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.14, 0.18, 16), mats.bronzeMat);
    bronzePlinth.position.y = statueBaseY + 0.09;
    mon.add(bronzePlinth);

    const plinthGoldRim = new THREE.Mesh(new THREE.CylinderGeometry(1.16, 1.18, 0.05, 16), mats.goldMat);
    plinthGoldRim.position.y = statueBaseY + 0.03;
    mon.add(plinthGoldRim);

    const figY = statueBaseY + 0.18;

    // Contoured riding boots & trousers stance (slight natural stride)
    const bootGeo = new THREE.CylinderGeometry(0.105, 0.12, 0.56, 10);
    [-0.17, 0.17].forEach((lx, idx) => {
      const boot = new THREE.Mesh(bootGeo, mats.bronzeMat);
      boot.position.set(lx, figY + 0.27, idx === 0 ? 0.08 : -0.05);
      boot.rotation.x = idx === 0 ? -0.08 : 0.08;
      mon.add(boot);
    });

    // Smooth elliptical tailored greatcoat / overcoat sculpted via LatheGeometry (zero boxy chest!)
    const coatPoints = [
      new THREE.Vector2(0.01, 0.24),
      new THREE.Vector2(0.62, 0.27),
      new THREE.Vector2(0.55, 0.68),
      new THREE.Vector2(0.42, 1.18),
      new THREE.Vector2(0.36, 1.54),
      new THREE.Vector2(0.44, 1.94),
      new THREE.Vector2(0.50, 2.24),
      new THREE.Vector2(0.34, 2.40),
      new THREE.Vector2(0.16, 2.45),
      new THREE.Vector2(0.01, 2.45),
    ];
    const coatGeo = new THREE.LatheGeometry(coatPoints, segs);
    const coat = new THREE.Mesh(coatGeo, mats.bronzeMat);
    coat.scale.set(1.06, 1.0, 0.68);
    coat.position.y = figY;
    mon.add(coat);

    // Sculpted rounded shoulders & contoured chest yoke
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.52, segs, 12), mats.bronzeMat);
    shoulders.scale.set(1.08, 0.44, 0.62);
    shoulders.position.set(0, figY + 2.22, 0.01);
    mon.add(shoulders);

    // Draped asymmetric Pelerin (cape) sweeping gracefully behind the left shoulder
    const capeGeo = new THREE.CylinderGeometry(0.34, 0.64, 1.82, segs, 1, true, Math.PI * 0.55, Math.PI * 0.92);
    const cape = new THREE.Mesh(capeGeo, mats.bronzeMat);
    cape.scale.set(1.06, 1.0, 0.72);
    cape.position.set(-0.08, figY + 1.38, -0.06);
    cape.rotation.z = 0.08;
    mon.add(cape);

    // Tailored coat collar & subtle gilded lapel trim
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.25, 0.16, 14), mats.bronzeMat);
    collar.position.set(0, figY + 2.44, 0.02);
    mon.add(collar);

    const lapelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.18, figY + 2.38, 0.26),
      new THREE.Vector3(0, figY + 1.98, 0.34),
      new THREE.Vector3(0.18, figY + 2.38, 0.26),
    ]);
    const lapelTube = new THREE.Mesh(new THREE.TubeGeometry(lapelCurve, 12, 0.036, 8, false), mats.goldMat);
    mon.add(lapelTube);

    // Contoured Left Arm resting firmly beside coat using smooth TubeGeometry
    const leftArmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.46, figY + 2.24, 0.02),
      new THREE.Vector3(-0.56, figY + 1.86, 0.05),
      new THREE.Vector3(-0.51, figY + 1.48, 0.14),
    ]);
    const leftArm = new THREE.Mesh(new THREE.TubeGeometry(leftArmCurve, 12, 0.095, 10, false), mats.bronzeMat);
    mon.add(leftArm);
    const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), mats.bronzeMat);
    leftHand.position.set(-0.51, figY + 1.45, 0.16);
    mon.add(leftHand);

    // Contoured Right Arm raised with resolute Kocatepe / forward horizon gesture
    const rightArmCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.46, figY + 2.24, 0.02),
      new THREE.Vector3(0.56, figY + 2.18, 0.26),
      new THREE.Vector3(0.58, figY + 2.34, 0.56),
      new THREE.Vector3(0.54, figY + 2.48, 0.84),
    ]);
    const rightArm = new THREE.Mesh(new THREE.TubeGeometry(rightArmCurve, 14, 0.092, 10, false), mats.bronzeMat);
    mon.add(rightArm);
    const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), mats.bronzeMat);
    rightHand.scale.set(0.85, 0.85, 1.35);
    rightHand.position.set(0.53, figY + 2.50, 0.89);
    mon.add(rightHand);

    // Refined Bronze Head Profile (smooth cheekbones, nose bridge, brow arc, chin & swept hair — zero boxes!)
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.145, 0.22, 12), mats.bronzeMat);
    neck.position.set(0, figY + 2.56, 0.03);
    mon.add(neck);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.225, segs, 14), mats.bronzeMat);
    head.scale.set(0.88, 1.14, 0.98);
    head.position.set(0, figY + 2.84, 0.05);
    mon.add(head);

    const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), mats.bronzeMat);
    jaw.scale.set(0.88, 0.82, 0.98);
    jaw.position.set(0, figY + 2.71, 0.09);
    mon.add(jaw);

    const browArc = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), mats.bronzeMat);
    browArc.scale.set(1.06, 0.28, 0.65);
    browArc.position.set(0, figY + 2.91, 0.18);
    mon.add(browArc);

    const noseBridge = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 8), mats.bronzeMat);
    noseBridge.rotation.x = Math.PI * 0.44;
    noseBridge.position.set(0, figY + 2.83, 0.26);
    mon.add(noseBridge);

    // Sculpted swept-back hair crest
    const hairCrown = new THREE.Mesh(new THREE.SphereGeometry(0.23, segs, 10, 0, Math.PI * 2, 0, Math.PI * 0.54), mats.bronzeMat);
    hairCrown.scale.set(0.92, 0.94, 1.06);
    hairCrown.position.set(0, figY + 2.90, 0.02);
    hairCrown.rotation.x = -0.22;
    mon.add(hairCrown);

    // 3. Flanking Turkish Flagpoles & Properly Oriented Waving Al Bayrak Banners
    if (includeFlags) {
      const poleGeo = new THREE.CylinderGeometry(0.06, 0.09, 7.1, 10);
      const finialGeo = new THREE.SphereGeometry(0.14, 10, 10);
      const flagGeo = new THREE.PlaneGeometry(2.05, 1.34, 8, 2);
      flagGeo.translate(1.025, 0, 0); // Anchor at pole x = 0 so both flags wave outward cleanly!
      const fPos = flagGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < fPos.count; i++) {
        const fx = fPos.getX(i);
        const fy = fPos.getY(i);
        fPos.setZ(i, Math.sin(fx * 2.5 + fy * 0.8) * 0.14 * Math.min(1, fx * 0.8));
      }
      flagGeo.computeVertexNormals();

      [-3.15, 3.15].forEach((px, idx) => {
        const pole = new THREE.Mesh(poleGeo, mats.steelMat);
        pole.position.set(px, 3.55, -1.25);
        mon.add(pole);

        const finial = new THREE.Mesh(finialGeo, mats.goldMat);
        finial.position.set(px, 7.2, -1.25);
        mon.add(finial);

        const flag = new THREE.Mesh(flagGeo, mats.flagMat);
        flag.position.set(px, 6.32, -1.25);
        if (idx === 0) flag.scale.x = -1;
        mon.add(flag);
      });
    }

    mon.scale.setScalar(scale);
    return mon;
  }

  private buildWorld(maxAniso: number): void {
    clearFlatTerrainZones();

    // 0. Vast real-time Rayleigh + Mie atmospheric scattering sky dome (sized within mobile camFar!)
    const skyRadius = this.isMobile ? 620 : 2600;
    const skyGeo = new THREE.SphereGeometry(skyRadius, this.isMobile ? 24 : 32, this.isMobile ? 16 : 20);
    const skyMat = createAtmosphericSkyMaterial({ mobile: this.isMobile });
    updateAtmosphericSky(skyMat, {
      tod: this.wheelSettings.timeOfDay,
      weather: this.wheelSettings.weather ?? 'clear',
      sunDir: this.giSunDir,
      flash: 0,
      timeSec: 0,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);

    // 0b. Real 3D solar starburst corona sprite for golden-hour lens flare & sunlit tree backlighting
    const flareTex = createSolarFlareTexture();
    const flareMat = new THREE.SpriteMaterial({
      map: flareTex,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      fog: false,
      opacity: 0.92,
    });
    this.sunFlareSprite = new THREE.Sprite(flareMat);
    const flareDist = this.isMobile ? 560 : 1240;
    const flareScale = Math.round((flareDist / 1240) * 580);
    this.sunFlareSprite.scale.set(flareScale, flareScale, 1);
    this.sunFlareSprite.position.copy(this.giSunDir).multiplyScalar(flareDist);
    this.scene.add(this.sunFlareSprite);

    // 1. Massive 3.3km x 2.5km Turkey terrain mesh with bump-mapped hills, Uludağ & Bolu mountains
    const terrainGeo = new THREE.PlaneGeometry(3300, 2500, this.isMobile ? 72 : 128, this.isMobile ? 54 : 96);
    terrainGeo.rotateX(-Math.PI / 2);
    this.terrainGeo = terrainGeo;
    this.rebuildTerrainHeights();
    const terrainPBR = createTerrainPBR(maxAniso, this.isMobile);
    const terrainMat = new THREE.MeshStandardMaterial({
      map: terrainPBR.map,
      normalMap: terrainPBR.normalMap,
      normalScale: new THREE.Vector2(this.isMobile ? 1.15 : 1.55, this.isMobile ? 1.15 : 1.55),
      roughnessMap: terrainPBR.roughnessMap,
      aoMap: terrainPBR.aoMap,
      aoMapIntensity: 1.18,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.42,
    });
    this.terrainShader = applyTerrainProceduralNoiseShader(terrainMat, this.isMobile);
    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // 2. Multi-province branching highway ribbons (9 distinct highways connecting 7 Turkish cities!)
    const asphaltPBR = createAsphaltPBR(maxAniso, this.isMobile);
    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltPBR.map,
      normalMap: asphaltPBR.normalMap,
      normalScale: new THREE.Vector2(this.isMobile ? 1.08 : 1.42, this.isMobile ? 1.08 : 1.42),
      roughnessMap: asphaltPBR.roughnessMap,
      color: 0xf4f6f8,
      roughness: 1.0,
      metalness: 0.08,
      envMapIntensity: this.isMobile ? 0.95 : 0.92,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.asphaltNoise = applyAsphaltProceduralNoiseShader(roadMat, this.isMobile);
    this.roadMat = roadMat;

    const metalMaps = createBrushedMetalMaps(maxAniso);
    const allSegSamples = ROAD_SEGMENTS.reduce((acc, s) => acc + s.samples.length, 0);
    const postGeo = new THREE.BoxGeometry(0.16, 0.96, 0.16);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      normalMap: metalMaps.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: metalMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.76,
    });
    const postInst = new THREE.InstancedMesh(postGeo, postMat, allSegSamples * 2);

    const railSegGeo = new THREE.BoxGeometry(0.12, 0.34, 11.4);
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xc8d2df,
      normalMap: metalMaps.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: metalMaps.roughnessMap,
      roughness: 0.9,
      metalness: 0.88,
      envMapIntensity: 1.26,
    });
    const railInst = new THREE.InstancedMesh(railSegGeo, railMat, allSegSamples * 2);

    const poleGeo = new THREE.CylinderGeometry(0.085, 0.125, 8.0, 8);
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x333b46,
      normalMap: metalMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: metalMaps.roughnessMap,
      roughness: 1.0,
      metalness: 0.78,
    });
    const maxLamps = Math.ceil(allSegSamples / 6) + 16;
    const poleInst = new THREE.InstancedMesh(poleGeo, poleMat, maxLamps);
    const armGeo = new THREE.BoxGeometry(2.1, 0.12, 0.14);
    const armInst = new THREE.InstancedMesh(armGeo, poleMat, maxLamps);
    const lampHeadGeo = new THREE.BoxGeometry(0.95, 0.16, 0.42);
    const lampHeadMat = new THREE.MeshStandardMaterial({
      color: 0xfff5cc,
      emissive: 0xffc86b,
      emissiveIntensity: 0.4,
      roughness: 0.2,
    });
    this.emissiveLampMats.push(lampHeadMat);
    const headInst = new THREE.InstancedMesh(lampHeadGeo, lampHeadMat, maxLamps);
    // Additive soft amber glow halos beneath streetlamps for dusk/night/rain realism
    const haloTex = createSolarFlareTexture();
    const lampHaloGeo = new THREE.PlaneGeometry(4.2, 4.2);
    lampHaloGeo.rotateX(Math.PI / 2);
    const lampHaloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      color: 0xffc668,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.lampHaloMat = lampHaloMat;
    const lampHaloInst = new THREE.InstancedMesh(lampHaloGeo, lampHaloMat, maxLamps);
    this.lampHaloInst = lampHaloInst;
    // Retro-reflective Cat's-Eye road studs (kedi gözü reflektörler) gleaming along centerlines & shoulders
    const maxStuds = this.isMobile ? 900 : 2200;
    const studGeo = new THREE.BoxGeometry(0.18, 0.06, 0.24);
    const studMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.roadStudMat = studMat;
    const studInst = new THREE.InstancedMesh(studGeo, studMat, maxStuds);
    this.roadStudInst = studInst;
    const cablePts: number[] = [];
    const lastPolePos: Record<string, { x: number; y: number; z: number } | null> = {};

    const dummy = new THREE.Object3D();
    const studCenterColor = new THREE.Color(0xfbbf24);
    const studSideColor = new THREE.Color(0xe0f2fe);
    const roadGeos: THREE.BufferGeometry[] = [];
    let pIdx = 0;
    let rIdx = 0;
    let lIdx = 0;
    let stIdx = 0;

    for (const seg of ROAD_SEGMENTS) {
      const sn = seg.samples.length;
      const positions = new Float32Array(sn * 2 * 3);
      const uvs = new Float32Array(sn * 2 * 2);
      const indices: number[] = [];

      for (let i = 0; i < sn; i++) {
        const s = seg.samples[i];
        const deckY = 0.08 + getBridgeDeckElevationAtT(seg.id, s.t);
        const vCoord = s.lengthSoFar / 18;
        const pOff = i * 6;
        positions[pOff] = s.x - s.nx * ROAD_HALF_WIDTH;
        positions[pOff + 1] = deckY;
        positions[pOff + 2] = s.z - s.nz * ROAD_HALF_WIDTH;
        positions[pOff + 3] = s.x + s.nx * ROAD_HALF_WIDTH;
        positions[pOff + 4] = deckY;
        positions[pOff + 5] = s.z + s.nz * ROAD_HALF_WIDTH;

        const uOff = i * 4;
        uvs[uOff] = 0;
        uvs[uOff + 1] = vCoord;
        uvs[uOff + 2] = 1;
        uvs[uOff + 3] = vCoord;

        if (i < sn - 1) {
          const a = i * 2;
          const b = a + 1;
          const c = a + 2;
          const d = a + 3;
          indices.push(a, b, c, b, d, c);

          const next = seg.samples[i + 1];
          const midX = (s.x + next.x) * 0.5;
          const midZ = (s.z + next.z) * 0.5;
          const segLen = Math.hypot(next.x - s.x, next.z - s.z);
          const segHeading = Math.atan2(next.x - s.x, next.z - s.z);
          const onBridge = isOnBosphorusBridge(seg.id, s.t, 0.012);

          const skipRail =
            (this.isMobile && i % 2 !== 0) ||
            onBridge ||
            isOnTunnelSegment(seg.id, s.t, 0.015) ||
            isNearSchoolCrossing(seg.id, s.t, 0.024) ||
            isNearTollPlaza(seg.id, s.t, 0.024) ||
            isNearRoadsideTurnout(seg.id, s.t, s.x, s.z);
          [-1, 1].forEach((side) => {
            const edgeX = s.x + s.nx * side * (ROAD_HALF_WIDTH + 0.9);
            const edgeZ = s.z + s.nz * side * (ROAD_HALF_WIDTH + 0.9);
            if (!skipRail && !isOnDepotApron(edgeX, edgeZ) && pIdx < postInst.count && rIdx < railInst.count) {
              dummy.position.set(edgeX, 0.48, edgeZ);
              dummy.rotation.set(0, s.heading, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              postInst.setMatrixAt(pIdx++, dummy.matrix);

              dummy.position.set(
                midX + s.nx * side * (ROAD_HALF_WIDTH + 0.85),
                0.7,
                midZ + s.nz * side * (ROAD_HALF_WIDTH + 0.85)
              );
              dummy.rotation.set(0, segHeading, 0);
              dummy.scale.set(1, 1, Math.min(2.6, (segLen * (this.isMobile ? 2 : 1)) / 10.6));
              dummy.updateMatrix();
              railInst.setMatrixAt(rIdx++, dummy.matrix);
            }
          });

          const lampStride = this.isMobile ? 10 : 6;
          if (i > 1 && i < sn - 2 && i % lampStride === 0 && lIdx < maxLamps && !onBridge && !isOnTunnelSegment(seg.id, s.t, 0.02)) {
            const side = lIdx % 2 === 0 ? -1 : 1;
            const lx = s.x + s.nx * side * (ROAD_HALF_WIDTH + 1.85);
            const lz = s.z + s.nz * side * (ROAD_HALF_WIDTH + 1.85);
            if (!isOnDepotApron(lx, lz) && !isNearRoadsideTurnout(seg.id, s.t, lx, lz)) {
              dummy.position.set(lx, 4.0, lz);
              dummy.rotation.set(0, s.heading, 0);
              dummy.scale.set(1, 1, 1);
              dummy.updateMatrix();
              poleInst.setMatrixAt(lIdx, dummy.matrix);

              dummy.position.set(lx - s.nx * side * 0.95, 7.95, lz - s.nz * side * 0.95);
              dummy.rotation.set(0, s.heading, 0);
              dummy.updateMatrix();
              armInst.setMatrixAt(lIdx, dummy.matrix);

              dummy.position.set(lx - s.nx * side * 1.85, 7.85, lz - s.nz * side * 1.85);
              dummy.rotation.set(0, s.heading, 0);
              dummy.updateMatrix();
              headInst.setMatrixAt(lIdx, dummy.matrix);

              dummy.position.set(lx - s.nx * side * 1.85, 7.62, lz - s.nz * side * 1.85);
              dummy.rotation.set(0, 0, 0);
              dummy.updateMatrix();
              lampHaloInst.setMatrixAt(lIdx, dummy.matrix);

              // Catenary sagging utility cable connecting consecutive highway lamp poles on the same side
              const poleKey = `${seg.id}:${side}`;
              const prevP = lastPolePos[poleKey];
              if (prevP && Math.hypot(lx - prevP.x, lz - prevP.z) < 95) {
                const segs = 6;
                for (let c = 0; c < segs; c++) {
                  const t0 = c / segs;
                  const t1 = (c + 1) / segs;
                  const sag0 = 4 * t0 * (1 - t0) * 1.15;
                  const sag1 = 4 * t1 * (1 - t1) * 1.15;
                  cablePts.push(
                    prevP.x + (lx - prevP.x) * t0,
                    prevP.y - sag0,
                    prevP.z + (lz - prevP.z) * t0,
                    prevP.x + (lx - prevP.x) * t1,
                    prevP.y - sag1,
                    prevP.z + (lz - prevP.z) * t1
                  );
                }
              }
              lastPolePos[poleKey] = { x: lx, y: 7.75, z: lz };
              lIdx++;
            }
          }

          // Place retro-reflective cat's-eye studs on centerline & outer edges
          const studStride = this.isMobile ? 5 : 3;
          if (i % studStride === 0 && stIdx + 2 < maxStuds && !isOnTunnelSegment(seg.id, s.t, 0.005)) {
            const studY = deckY + 0.035;
            dummy.position.set(s.x, studY, s.z);
            dummy.rotation.set(0, s.heading, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            studInst.setMatrixAt(stIdx, dummy.matrix);
            studInst.setColorAt(stIdx, studCenterColor);
            stIdx++;

            [-1, 1].forEach((side) => {
              if (stIdx < maxStuds) {
                dummy.position.set(
                  s.x + s.nx * side * (ROAD_HALF_WIDTH - 0.55),
                  studY,
                  s.z + s.nz * side * (ROAD_HALF_WIDTH - 0.55)
                );
                dummy.rotation.set(0, s.heading, 0);
                dummy.updateMatrix();
                studInst.setMatrixAt(stIdx, dummy.matrix);
                studInst.setColorAt(stIdx, studSideColor);
                stIdx++;
              }
            });
          }
        }
      }

      const roadGeo = new THREE.BufferGeometry();
      roadGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      roadGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
      roadGeo.setIndex(indices);
      roadGeo.computeVertexNormals();
      roadGeos.push(roadGeo);
    }

    const mergedRoadGeo = mergeGeometries(roadGeos, false);
    if (mergedRoadGeo) {
      for (const rg of roadGeos) rg.dispose();
      mergedRoadGeo.computeBoundingSphere();
      mergedRoadGeo.computeBoundingBox();
      const roadMesh = new THREE.Mesh(mergedRoadGeo, roadMat);
      roadMesh.receiveShadow = true;
      this.scene.add(roadMesh);
    } else {
      for (const rg of roadGeos) {
        const roadMesh = new THREE.Mesh(rg, roadMat);
        roadMesh.receiveShadow = true;
        this.scene.add(roadMesh);
      }
    }

    postInst.count = pIdx;
    railInst.count = rIdx;
    poleInst.count = lIdx;
    armInst.count = lIdx;
    headInst.count = lIdx;
    lampHaloInst.count = lIdx;
    studInst.count = stIdx;
    postInst.computeBoundingSphere();
    railInst.computeBoundingSphere();
    poleInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    headInst.computeBoundingSphere();
    lampHaloInst.computeBoundingSphere();
    studInst.computeBoundingSphere();
    if (studInst.instanceColor) studInst.instanceColor.needsUpdate = true;
    this.scene.add(postInst, railInst, poleInst, armInst, headInst, lampHaloInst, studInst);

    if (cablePts.length > 0) {
      const cableGeo = new THREE.BufferGeometry();
      cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cablePts, 3));
      const cableMat = new THREE.LineBasicMaterial({ color: 0x161a20, transparent: true, opacity: 0.78 });
      const cables = new THREE.LineSegments(cableGeo, cableMat);
      this.scene.add(cables);
    }

    // Persistent asphalt skidmarks pool (laid down during hard braking / high-speed sliding)
    const skidCanvas = document.createElement('canvas');
    skidCanvas.width = 64;
    skidCanvas.height = 64;
    const skidCtx = skidCanvas.getContext('2d')!;
    const skGradX = skidCtx.createLinearGradient(0, 0, 64, 0);
    skGradX.addColorStop(0.0, 'rgba(11,13,16,0.0)');
    skGradX.addColorStop(0.25, 'rgba(11,13,16,0.85)');
    skGradX.addColorStop(0.5, 'rgba(11,13,16,0.35)');
    skGradX.addColorStop(0.75, 'rgba(11,13,16,0.85)');
    skGradX.addColorStop(1.0, 'rgba(11,13,16,0.0)');
    skidCtx.fillStyle = skGradX;
    skidCtx.fillRect(0, 0, 64, 64);
    skidCtx.globalCompositeOperation = 'destination-in';
    const skGradY = skidCtx.createLinearGradient(0, 0, 0, 64);
    skGradY.addColorStop(0.0, 'rgba(0,0,0,0)');
    skGradY.addColorStop(0.2, 'rgba(0,0,0,1)');
    skGradY.addColorStop(0.8, 'rgba(0,0,0,1)');
    skGradY.addColorStop(1.0, 'rgba(0,0,0,0)');
    skidCtx.fillStyle = skGradY;
    skidCtx.fillRect(0, 0, 64, 64);
    const skidTex = new THREE.CanvasTexture(skidCanvas);
    skidTex.colorSpace = THREE.SRGBColorSpace;
    const skidGeo = new THREE.PlaneGeometry(0.52, 2.4);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      map: skidTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const skidInst = new THREE.InstancedMesh(skidGeo, skidMat, this.skidMax);
    skidInst.frustumCulled = false;
    skidInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    dummy.position.set(0, -50, 0);
    dummy.scale.set(0.001, 0.001, 0.001);
    dummy.updateMatrix();
    for (let i = 0; i < this.skidMax; i++) {
      skidInst.setMatrixAt(i, dummy.matrix);
    }
    skidInst.instanceMatrix.needsUpdate = true;
    this.skidInst = skidInst;
    this.scene.add(skidInst);

    // 2b. Paved Circular Roundabout Plazas with Monumental Atatürk Heykeli, Turkish Flags & Flower Beds
    const plazaAsphaltMat = new THREE.MeshStandardMaterial({
      color: 0x3b424e,
      roughness: 0.86,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -4,
    });
    const islandMat = new THREE.MeshStandardMaterial({
      map: terrainPBR.map,
      normalMap: terrainPBR.normalMap,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: terrainPBR.roughnessMap,
      aoMap: terrainPBR.aoMap,
      aoMapIntensity: 1.1,
      color: 0xd4f0b8,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.45,
    });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.65 });
    const flowerMats = [
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.8 }),
    ];

    const monumentPlaqueTex = createAtaturkPlaqueTexture(maxAniso);
    const monumentMedallionTex = createAtaturkPortraitMedallionTexture(maxAniso);
    const monumentFlagTex = createTurkishFlagTexture();
    const ataturkMats: {
      graniteMat: THREE.Material;
      marbleMat: THREE.Material;
      bronzeMat: THREE.Material;
      goldMat: THREE.Material;
      plaqueMat: THREE.Material;
      medallionMat: THREE.Material;
      flameMat: THREE.Material;
      steelMat: THREE.Material;
      flagMat: THREE.Material;
    } = {
      graniteMat: new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.80, metalness: 0.12 }),
      marbleMat: new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.48, metalness: 0.08 }),
      bronzeMat: new THREE.MeshStandardMaterial({
        color: 0x7c5b37,
        metalness: 0.68,
        roughness: 0.30,
        emissive: 0x261808,
        emissiveIntensity: 0.20,
      }),
      goldMat: new THREE.MeshStandardMaterial({
        color: 0xd9ab4c,
        metalness: 0.82,
        roughness: 0.24,
        emissive: 0x452d08,
        emissiveIntensity: 0.18,
      }),
      plaqueMat: new THREE.MeshBasicMaterial({
        map: monumentPlaqueTex,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      medallionMat: new THREE.MeshBasicMaterial({
        map: monumentMedallionTex,
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      flameMat: new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff6a00,
        emissiveIntensity: 2.2,
        roughness: 0.25,
      }),
      steelMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.26, metalness: 0.80 }),
      flagMat: new THREE.MeshBasicMaterial({ map: monumentFlagTex, side: THREE.DoubleSide }),
    };

    for (const city of CITY_HUBS) {
      const rbGroup = new THREE.Group();
      rbGroup.position.set(city.x, 0, city.z);

      const plaza = new THREE.Mesh(new THREE.CircleGeometry(city.plazaRadius, this.isMobile ? 28 : 40), plazaAsphaltMat);
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.set(0, 0.088, 0);
      plaza.receiveShadow = !this.isLowEndMobile;
      rbGroup.add(plaza);

      // Decorative roundabout island with raised white curb, red-white Turkish flowers & central Atatürk Anıtı
      const curb = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.8, 0.44, this.isMobile ? 20 : 28), curbMat);
      curb.position.set(0, 0.24, 0);
      curb.receiveShadow = !this.isLowEndMobile;
      rbGroup.add(curb);

      const island = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 6.8, 0.50, this.isMobile ? 20 : 28), islandMat);
      island.position.set(0, 0.29, 0);
      island.receiveShadow = !this.isLowEndMobile;
      rbGroup.add(island);

      // Outer ring of Turkish red & white tulips around the Atatürk monument
      for (let f = 0; f < 12; f++) {
        const fa = (f / 12) * Math.PI * 2;
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), flowerMats[f % flowerMats.length]);
        fl.scale.set(1.2, 0.55, 1.2);
        fl.position.set(Math.sin(fa) * 5.25, 0.62, Math.cos(fa) * 5.25);
        rbGroup.add(fl);
      }

      // Grand Mustafa Kemal Atatürk Monument in the center of every city square / entrance
      const outSeg = getOutgoingSegmentFromCity(city.id);
      const outS = getSegmentSampleAtT(outSeg.segment.id, outSeg.dir === 1 ? 0.06 : 0.94);
      const mon = this.buildAtaturkMonumentGroup(1.08, true, ataturkMats);
      mon.position.set(0, 0.52, 0);
      mon.rotation.y = Math.atan2(outS.x - city.x, outS.z - city.z);
      rbGroup.add(mon);

      this.mergeStaticGroupByMaterial(rbGroup);
      this.scene.add(rbGroup);
      this.registerMobileCullGroup(rbGroup, city.x, city.z, 460);
      this.addStaticCircleCollider(city.x, city.z, 7.8);
    }

    // Highway City-Entrance Atatürk Monuments (İstanbul departure + Ankara & İzmir arrival entrances!)
    const heroMonumentPlacements: Array<{ segmentId: string; t: number; side: number; yawOffset: number; scale: number }> = [
      { segmentId: BOSPHORUS_SEGMENT_ID, t: 0.102, side: -1, yawOffset: -Math.PI * 0.42, scale: 0.96 },
      { segmentId: 'kocaeli-ankara', t: 0.905, side: -1, yawOffset: -Math.PI * 0.55, scale: 0.96 },
      { segmentId: 'bursa-izmir', t: 0.905, side: 1, yawOffset: Math.PI * 0.55, scale: 0.96 },
    ];
    const flatZonePad = this.isMobile ? 46 : 28;
    for (const hm of heroMonumentPlacements) {
      const sStart = getSegmentSampleAtT(hm.segmentId, hm.t);
      const lat = hm.side * (ROAD_HALF_WIDTH + 11.8);
      const ax = sStart.x + sStart.nx * lat;
      const az = sStart.z + sStart.nz * lat;
      registerFlatTerrainZone(ax, az, 14 + flatZonePad);
      const ay = 0.06;
      const entryGroup = new THREE.Group();
      entryGroup.position.set(ax, ay, az);
      entryGroup.rotation.y = sStart.heading + hm.yawOffset;

      const pad = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.4, 9.2), ataturkMats.marbleMat);
      pad.position.y = -1.12;
      pad.receiveShadow = true;
      entryGroup.add(pad);
      const mon = this.buildAtaturkMonumentGroup(hm.scale, true, ataturkMats);
      mon.position.y = 0.08;
      entryGroup.add(mon);

      this.mergeStaticGroupByMaterial(entryGroup);
      this.scene.add(entryGroup);
      this.registerMobileCullGroup(entryGroup, ax, az, 360);
      this.addStaticBoxCollider(ax, az, 4.6, 4.6, entryGroup.rotation.y);
      this.landmarkFootprints.push({ x: ax, z: az, r: 12 });
    }

    // 4. Upgraded City Hubs: Concrete yards, corrugated warehouses, stacked containers, floodlight towers & truss gantries
    const concretePBR = createConcretePBR(maxAniso, this.isMobile);
    const concreteMat = new THREE.MeshStandardMaterial({
      map: concretePBR.map,
      normalMap: concretePBR.normalMap,
      normalScale: new THREE.Vector2(this.isMobile ? 0.95 : 1.3, this.isMobile ? 0.95 : 1.3),
      roughnessMap: concretePBR.roughnessMap,
      aoMap: concretePBR.aoMap,
      aoMapIntensity: 0.95,
      color: 0xffffff,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.55,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x242e3b, roughness: 0.56, metalness: 0.4 });
    const containerPaletteHex = ['#0f766e', '#b91c1c', '#1d4ed8', '#c26508'];
    const contBumpRaw = createShippingContainerBumpTexture();
    const contNormalTex = createNormalMapFromTexture(contBumpRaw, 2.2, maxAniso);
    contBumpRaw.dispose();
    const warehouseSidingNormal = createCorrugatedSidingNormalMap(maxAniso);
    const woodNormalTex = createWoodGrainNormalMap(maxAniso);
    const contShadowTex = createContactShadowTexture();
    const contSideMats = containerPaletteHex.map(
      (hex, idx) =>
        new THREE.MeshStandardMaterial({
          map: createShippingContainerTexture(hex, `YKLU 40${idx}819`, false, maxAniso),
          normalMap: contNormalTex,
          normalScale: new THREE.Vector2(this.isMobile ? 0.65 : 0.95, this.isMobile ? 0.65 : 0.95),
          roughness: 0.48,
          metalness: 0.34,
        })
    );
    const contDoorMats = containerPaletteHex.map(
      (hex, idx) =>
        new THREE.MeshStandardMaterial({
          map: createShippingContainerTexture(hex, `YKLU 40${idx}819`, true, maxAniso),
          normalMap: contNormalTex,
          normalScale: new THREE.Vector2(this.isMobile ? 0.58 : 0.85, this.isMobile ? 0.58 : 0.85),
          roughness: 0.46,
          metalness: 0.38,
        })
    );
    const contRoofMats = containerPaletteHex.map(
      (hex) =>
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(hex).multiplyScalar(0.84),
          normalMap: contNormalTex,
          normalScale: new THREE.Vector2(0.55, 0.55),
          roughness: 0.58,
          metalness: 0.3,
        })
    );
    const palletMat = new THREE.MeshStandardMaterial({
      color: 0xa16e3a,
      normalMap: woodNormalTex,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.9,
    });
    const steelTrimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.65 });
    const contShadowMat = new THREE.MeshBasicMaterial({
      map: contShadowTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    const depotApronsGroup = new THREE.Group();
    CITY_HUBS.forEach((city, cityIdx) => {
      const out = getOutgoingSegmentFromCity(city.id);
      const s = getSegmentSampleAtT(out.segment.id, out.dir === 1 ? 0.1 : 0.9);

      // Flush concrete parking apron linking seamlessly to city depot (never floats above road!)
      const apron = new THREE.Mesh(new THREE.BoxGeometry(28, 0.1, 46), concreteMat);
      apron.position.set(city.bayPos.x, 0.022, city.bayPos.z);
      apron.rotation.y = city.bayPos.heading;
      apron.receiveShadow = true;
      depotApronsGroup.add(apron);

      // Corrugated logistic warehouse + office annex
      const building = new THREE.Group();
      const facadeMat = new THREE.MeshStandardMaterial({
        map: createWarehouseWallTexture(city.accentColor, maxAniso),
        normalMap: warehouseSidingNormal,
        normalScale: new THREE.Vector2(this.isMobile ? 0.6 : 0.88, this.isMobile ? 0.6 : 0.88),
        color: 0xffffff,
        roughness: 0.58,
        metalness: 0.28,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(15, 8.2, 30), facadeMat);
      body.position.y = 4.1;
      body.castShadow = !this.isMobile;
      body.receiveShadow = !this.isLowEndMobile;
      building.add(body);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(15.8, 0.85, 30.8), roofMat);
      roof.position.y = 8.4;
      building.add(roof);

      const hvacGeo = new THREE.BoxGeometry(2.6, 1.1, 3.2);
      const hvacMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.5 });
      [-6, 4].forEach((hz) => {
        const u = new THREE.Mesh(hvacGeo, hvacMat);
        u.position.set(0, 9.3, hz);
        building.add(u);
      });

      const doorMat = new THREE.MeshStandardMaterial({ color: 0x1e252f, roughness: 0.44, metalness: 0.5 });
      [-9, -3, 3, 9].forEach((dz) => {
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.8, 3.4), doorMat);
        door.position.set(-7.56, 2.0, dz);
        building.add(door);
      });
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 28), roofMat);
      awning.position.set(-8.6, 4.5, 0);
      awning.rotation.z = 0.14;
      building.add(awning);

      // Detailed corrugated steel shipping containers neatly stacked on concrete yard zone
      const contGeo = new THREE.BoxGeometry(2.55, 2.6, 7.6);
      const contShadowGeo = new THREE.PlaneGeometry(3.4, 8.6);
      for (let c = 0; c < 3; c++) {
        const pIdx = (cityIdx + c) % containerPaletteHex.length;
        const mats: THREE.Material[] = [
          contSideMats[pIdx], // +x
          contSideMats[pIdx], // -x
          contRoofMats[pIdx], // +y
          steelTrimMat,       // -y
          contDoorMats[pIdx], // +z (doors with chrome lock bars)
          contDoorMats[pIdx], // -z
        ];
        const cont = new THREE.Mesh(contGeo, mats);
        const cx = c === 1 ? -0.15 : -3.15;
        const cy = c === 2 ? 3.92 : 1.32;
        const cz = 19.2;
        cont.position.set(cx, cy, cz);
        cont.castShadow = true;
        cont.receiveShadow = true;
        building.add(cont);

        // Ground contact shadow beneath bottom tier containers
        if (c < 2) {
          const sh = new THREE.Mesh(contShadowGeo, contShadowMat);
          sh.rotation.x = -Math.PI / 2;
          sh.position.set(cx, 0.085, cz);
          building.add(sh);
        }
      }

      // Neat stack of wooden euro-pallets beside the loading bays
      for (let p = 0; p < 3; p++) {
        const pal = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.16, 1.05), palletMat);
        pal.position.set(-6.2, 0.16 + p * 0.17, 13.8);
        pal.rotation.y = p * 0.05;
        pal.castShadow = true;
        building.add(pal);
      }

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, 18, 8), poleMat);
      mast.position.set(-6.5, 9, -18.5);
      building.add(mast);
      const crown = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 0.7), lampHeadMat);
      crown.position.set(-6.5, 18.2, -18.5);
      building.add(crown);

      building.position.set(city.depotPos.x, 0, city.depotPos.z);
      building.rotation.y = city.depotPos.heading;
      this.mergeStaticGroupByMaterial(building);
      this.scene.add(building);
      this.registerMobileCullGroup(building, city.depotPos.x, city.depotPos.z, 520);
      // Solid colliders for warehouse building & shipping container stacks
      this.addLocalBoxCollider(city.depotPos.x, city.depotPos.z, city.depotPos.heading, 0, 0, 7.8, 15.2);
      this.addLocalBoxCollider(city.depotPos.x, city.depotPos.z, city.depotPos.heading, -1.65, 19.2, 2.9, 3.9);

      // Overhead steel truss gantry arch over the city's main outgoing highway
      const gantry = new THREE.Group();
      const gPostGeo = new THREE.CylinderGeometry(0.32, 0.44, 9.8, 10);
      const gMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.4, metalness: 0.78 });
      [-1, 1].forEach((side) => {
        const p = new THREE.Mesh(gPostGeo, gMat);
        p.position.set(side * (ROAD_HALF_WIDTH + 1.5), 4.9, 0);
        gantry.add(p);
        const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.76, 0.9, 8), concreteMat);
        foot.position.set(side * (ROAD_HALF_WIDTH + 1.5), 0.45, 0);
        gantry.add(foot);
      });

      const beamTop = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 3.8, 0.34, 0.75), gMat);
      beamTop.position.set(0, 9.65, 0);
      gantry.add(beamTop);
      const beamBot = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 3.8, 0.34, 0.75), gMat);
      beamBot.position.set(0, 8.75, 0);
      gantry.add(beamBot);

      const signTex = createRoadSignTexture(`${city.plateCode} · ${city.name.toUpperCase()}`, city.accentColor);
      const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.36, metalness: 0.12 });
      const signMesh = new THREE.Mesh(new THREE.BoxGeometry(11.8, 3.2, 0.24), signMat);
      signMesh.position.set(0, 9.25, 0.46);
      gantry.add(signMesh);
      const signBack = signMesh.clone();
      signBack.position.z = -0.46;
      signBack.rotation.y = Math.PI;
      gantry.add(signBack);

      gantry.position.set(s.x, 0, s.z);
      gantry.rotation.y = s.heading;
      this.mergeStaticGroupByMaterial(gantry);
      this.scene.add(gantry);
      this.registerMobileCullGroup(gantry, s.x, s.z, 500);
    });
    this.mergeStaticGroupByMaterial(depotApronsGroup);
    this.scene.add(depotApronsGroup);

    // Roadside Turkish white-and-red reflector bollards along highway corridors
    const bollardCount = Math.floor(allSegSamples / 3) * 2;
    const bollardGeo = new THREE.BoxGeometry(0.14, 0.92, 0.08);
    const bollardMat = new THREE.MeshStandardMaterial({ color: 0xeef2f6, roughness: 0.42 });
    const bollardInst = new THREE.InstancedMesh(bollardGeo, bollardMat, bollardCount);
    const capGeo = new THREE.BoxGeometry(0.15, 0.16, 0.09);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    const capInst = new THREE.InstancedMesh(capGeo, capMat, bollardCount);
    let bIdx = 0;
    for (const seg of ROAD_SEGMENTS) {
      for (let i = 2; i < seg.samples.length - 2 && bIdx < bollardCount - 1; i += 3) {
        const s = seg.samples[i];
        if (
          isOnBosphorusBridge(seg.id, s.t, 0.018) ||
          isOnTunnelSegment(seg.id, s.t, 0.02) ||
          isNearSchoolCrossing(seg.id, s.t, 0.022) ||
          isNearTollPlaza(seg.id, s.t, 0.022)
        ) continue;
        [-1, 1].forEach((side) => {
          const bx = s.x + s.nx * side * (ROAD_HALF_WIDTH + 1.38);
          const bz = s.z + s.nz * side * (ROAD_HALF_WIDTH + 1.38);
          if (isOnDepotApron(bx, bz) || isInsideBosphorusStrait(bx, bz, 12, 12)) return;
          dummy.position.set(bx, 0.48, bz);
          dummy.rotation.set(0, s.heading, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          bollardInst.setMatrixAt(bIdx, dummy.matrix);
          dummy.position.set(bx, 0.80, bz);
          dummy.updateMatrix();
          capInst.setMatrixAt(bIdx, dummy.matrix);
          bIdx++;
        });
      }
    }
    bollardInst.count = bIdx;
    capInst.count = bIdx;
    bollardInst.computeBoundingSphere();
    capInst.computeBoundingSphere();
    this.scene.add(bollardInst, capInst);

    // 5. Lush 3-tier Pine / Cypress Trees + Scrub Bushes + Hillside Boulders via InstancedMesh
    const trunkGeo = new THREE.CylinderGeometry(0.26, 0.42, 3.0, 8);
    const barkNormalTex = createBarkNormalMap(maxAniso);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x5c3b24,
      normalMap: barkNormalTex,
      normalScale: new THREE.Vector2(this.isMobile ? 0.85 : 1.15, this.isMobile ? 0.85 : 1.15),
      roughness: 0.94,
    });
    const tier1Geo = new THREE.ConeGeometry(3.2, 5.2, 9);
    const tier2Geo = new THREE.ConeGeometry(2.5, 4.8, 9);
    const tier3Geo = new THREE.ConeGeometry(1.7, 4.2, 8);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });
    applyWindSwayShader(crownMat, this.windTimeUniform, this.windStrengthUniform, 0.34, 'pine', this.sunDirUniform, this.sunColorUniform, this.isMobile);

    const treeCount = this.isLowEndMobile ? 64 : this.isMobile ? 88 : 360;
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const tier1Inst = new THREE.InstancedMesh(tier1Geo, crownMat, treeCount);
    const tier2Inst = new THREE.InstancedMesh(tier2Geo, crownMat, treeCount);
    const tier3Inst = new THREE.InstancedMesh(tier3Geo, crownMat, treeCount);
    const color = new THREE.Color();

    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const isNearFixedVenue = (x: number, z: number, pad = 28): boolean => {
      for (const st of FUEL_STATIONS) {
        if (Math.hypot(x - st.pos.x, z - st.pos.z) < pad) return true;
      }
      for (const st of WASH_STATIONS) {
        if (Math.hypot(x - st.pos.x, z - st.pos.z) < pad) return true;
      }
      for (const def of KAHVEHANE_DEFS) {
        const s = getSegmentSampleAtT(def.segmentId, def.t);
        const lat = def.side * (ROAD_HALF_WIDTH + 17.8);
        if (Math.hypot(x - (s.x + s.nx * lat), z - (s.z + s.nz * lat)) < pad) return true;
      }
      for (const def of SCHOOL_DEFS) {
        const s = getSegmentSampleAtT(def.segmentId, def.t);
        const lat = def.side * (ROAD_HALF_WIDTH + 22);
        if (Math.hypot(x - (s.x + s.nx * lat), z - (s.z + s.nz * lat)) < pad + 4) return true;
      }
      for (const rs of REST_STOP_DEFS) {
        const s = getSegmentSampleAtT(rs.segmentId, rs.t);
        const lat = rs.side * (ROAD_HALF_WIDTH + 15.5);
        if (Math.hypot(x - (s.x + s.nx * lat), z - (s.z + s.nz * lat)) < pad + 2) return true;
      }
      for (const tp of TOLL_PLACEMENTS) {
        const s = getSegmentSampleAtT(tp.segmentId, tp.t);
        if (Math.hypot(x - s.x, z - s.z) < pad) return true;
      }
      return false;
    };
    const isInsideAnyCityZone = (x: number, z: number): boolean => {
      for (const city of CITY_HUBS) {
        if (Math.hypot(x - city.x, z - city.z) < 190) return true;
      }
      return false;
    };

    const scatterW = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX - 240;
    const scatterD = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ - 240;
    for (let attempt = 0; attempt < 2200 && placed < treeCount; attempt++) {
      const tx = WORLD_BOUNDS.minX + 120 + rand() * scatterW;
      const tz = WORLD_BOUNDS.minZ + 120 + rand() * scatterD;
      const roadInfo = getNearestRoadInfo(tx, tz);
      if (roadInfo.distance < ROAD_HALF_WIDTH + 20) continue;
      if (isOnDepotApron(tx, tz)) continue;
      if (isNearAnyTunnel(tx, tz, 28)) continue;
      if (isInsideBosphorusStrait(tx, tz, 16, 16)) continue;
      if (isInsideAnyCityZone(tx, tz) || isNearFixedVenue(tx, tz, 30)) continue;

      const ty = sampleMinTerrainY(tx, tz, 9) - 1.1;
      const scale = 0.85 + rand() * 0.8;
      const rotY = rand() * Math.PI * 2;
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.setScalar(scale);

      dummy.position.set(tx, ty + 1.4 * scale, tz);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(tx, ty + 4.4 * scale, tz);
      dummy.updateMatrix();
      tier1Inst.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(tx, ty + 7.0 * scale, tz);
      dummy.updateMatrix();
      tier2Inst.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(tx, ty + 9.2 * scale, tz);
      dummy.updateMatrix();
      tier3Inst.setMatrixAt(placed, dummy.matrix);

      const shade = 0.78 + rand() * 0.42;
      color.setRGB(0.11 * shade, 0.25 * shade, 0.12 * shade, THREE.SRGBColorSpace);
      tier1Inst.setColorAt(placed, color);
      color.setRGB(0.13 * shade, 0.30 * shade, 0.14 * shade, THREE.SRGBColorSpace);
      tier2Inst.setColorAt(placed, color);
      color.setRGB(0.16 * shade, 0.35 * shade, 0.16 * shade, THREE.SRGBColorSpace);
      tier3Inst.setColorAt(placed, color);
      placed++;
    }
    trunkInst.count = placed;
    tier1Inst.count = placed;
    tier2Inst.count = placed;
    tier3Inst.count = placed;
    trunkInst.computeBoundingSphere();
    tier1Inst.computeBoundingSphere();
    tier2Inst.computeBoundingSphere();
    tier3Inst.computeBoundingSphere();
    if (!this.isSoftwareGl && !this.isMobile) {
      trunkInst.castShadow = true;
      tier1Inst.castShadow = true;
      tier2Inst.castShadow = true;
      tier3Inst.castShadow = true;
      tier1Inst.receiveShadow = true;
      tier2Inst.receiveShadow = true;
    }
    this.scene.add(trunkInst, tier1Inst, tier2Inst, tier3Inst);

    // Scattered natural boulders along hill slopes
    const rockGeo = new THREE.DodecahedronGeometry(1.8, 0);
    const rockNormalTex = createRockNormalMap(maxAniso);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x706c64,
      normalMap: rockNormalTex,
      normalScale: new THREE.Vector2(this.isMobile ? 0.9 : 1.2, this.isMobile ? 0.9 : 1.2),
      roughness: 0.94,
      metalness: 0.04,
    });
    const rockCount = this.isLowEndMobile ? 24 : this.isMobile ? 32 : 140;
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let rPlaced = 0;
    for (let attempt = 0; attempt < 600 && rPlaced < rockCount; attempt++) {
      const rx = WORLD_BOUNDS.minX + 120 + rand() * scatterW;
      const rz = WORLD_BOUNDS.minZ + 120 + rand() * scatterD;
      if (getNearestRoadInfo(rx, rz).distance < ROAD_HALF_WIDTH + 24) continue;
      if (isOnDepotApron(rx, rz)) continue;
      if (isNearAnyTunnel(rx, rz, 28)) continue;
      if (isInsideBosphorusStrait(rx, rz, 16, 16)) continue;
      if (isInsideAnyCityZone(rx, rz) || isNearFixedVenue(rx, rz, 30)) continue;
      const ry = sampleMinTerrainY(rx, rz, 7) - 1.0;
      const sc = 0.8 + rand() * 1.6;
      dummy.position.set(rx, ry + 0.5 * sc, rz);
      dummy.rotation.set(rand(), rand(), rand());
      dummy.scale.set(sc * 1.2, sc * 0.7, sc);
      dummy.updateMatrix();
      rockInst.setMatrixAt(rPlaced++, dummy.matrix);
    }
    rockInst.count = rPlaced;
    rockInst.computeBoundingSphere();
    if (!this.isSoftwareGl && !this.isLowEndMobile) {
      rockInst.castShadow = !this.isMobile;
      rockInst.receiveShadow = !this.isMobile;
    }
    this.scene.add(rockInst);

    // Low Mediterranean scrub / olive bush clusters across hills
    const bushGeo = new THREE.IcosahedronGeometry(1.3, 1);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94 });
    applyWindSwayShader(bushMat, this.windTimeUniform, this.windStrengthUniform, 0.18, 'bush', this.sunDirUniform, this.sunColorUniform, this.isMobile);
    const bushCount = this.isLowEndMobile ? 48 : this.isMobile ? 68 : 320;
    const bushInst = new THREE.InstancedMesh(bushGeo, bushMat, bushCount);
    let buPlaced = 0;
    for (let attempt = 0; attempt < 1300 && buPlaced < bushCount; attempt++) {
      const bx = WORLD_BOUNDS.minX + 100 + rand() * scatterW;
      const bz = WORLD_BOUNDS.minZ + 100 + rand() * scatterD;
      const dRoad = getNearestRoadInfo(bx, bz).distance;
      if (dRoad < ROAD_HALF_WIDTH + 8) continue;
      if (isOnDepotApron(bx, bz)) continue;
      if (isNearAnyTunnel(bx, bz, 26)) continue;
      if (isInsideBosphorusStrait(bx, bz, 16, 16)) continue;
      if (isInsideAnyCityZone(bx, bz) || isNearFixedVenue(bx, bz, 28)) continue;
      const by = sampleMinTerrainY(bx, bz, 6) - 0.85;
      const bs = 0.75 + rand() * 0.95;
      dummy.position.set(bx, by + bs * 0.35, bz);
      dummy.rotation.set(rand() * 0.4, rand() * Math.PI * 2, rand() * 0.4);
      dummy.scale.set(bs * 1.4, bs * 0.62, bs * 1.3);
      dummy.updateMatrix();
      bushInst.setMatrixAt(buPlaced, dummy.matrix);
      const bShade = 0.75 + rand() * 0.45;
      color.setRGB(0.16 * bShade, 0.28 * bShade, 0.13 * bShade, THREE.SRGBColorSpace);
      bushInst.setColorAt(buPlaced, color);
      buPlaced++;
    }
    bushInst.count = buPlaced;
    bushInst.computeBoundingSphere();
    this.scene.add(bushInst);

    // Organic broadleaf trees framing Turkish valleys
    const leafTrunkGeo = new THREE.CylinderGeometry(0.22, 0.36, 4.2, 7);
    const leafGeo = new THREE.IcosahedronGeometry(2.6, 1);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    applyWindSwayShader(leafMat, this.windTimeUniform, this.windStrengthUniform, 0.32, 'broad', this.sunDirUniform, this.sunColorUniform, this.isMobile);
    const broadCount = this.isLowEndMobile ? 36 : this.isMobile ? 48 : 200;
    const leafTrunkInst = new THREE.InstancedMesh(leafTrunkGeo, trunkMat, broadCount);
    const leafCrownInst = new THREE.InstancedMesh(leafGeo, leafMat, broadCount * 3);
    let bTreePlaced = 0;
    let cIdx = 0;
    for (let attempt = 0; attempt < 1100 && bTreePlaced < broadCount; attempt++) {
      const tx = WORLD_BOUNDS.minX + 120 + rand() * scatterW;
      const tz = WORLD_BOUNDS.minZ + 120 + rand() * scatterD;
      if (getNearestRoadInfo(tx, tz).distance < ROAD_HALF_WIDTH + 20) continue;
      if (isOnDepotApron(tx, tz)) continue;
      if (isNearAnyTunnel(tx, tz, 28)) continue;
      if (isInsideBosphorusStrait(tx, tz, 16, 16)) continue;
      if (isInsideAnyCityZone(tx, tz) || isNearFixedVenue(tx, tz, 30)) continue;
      const ty = sampleMinTerrainY(tx, tz, 9) - 1.15;
      const sc = 0.9 + rand() * 0.75;

      dummy.position.set(tx, ty + 2.0 * sc, tz);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      leafTrunkInst.setMatrixAt(bTreePlaced, dummy.matrix);

      const lShade = 0.76 + rand() * 0.44;
      color.setRGB(0.16 * lShade, 0.31 * lShade, 0.14 * lShade, THREE.SRGBColorSpace);
      for (let k = 0; k < 3; k++) {
        const ox = k === 0 ? 0 : (k === 1 ? -1.4 : 1.35) * sc;
        const oz = k === 0 ? 0 : (k === 1 ? 0.9 : -0.8) * sc;
        const oy = (k === 0 ? 5.6 : 4.6 + k * 0.3) * sc;
        const cs = (k === 0 ? 1.15 : 0.86) * sc;
        dummy.position.set(tx + ox, ty + oy, tz + oz);
        dummy.rotation.set(rand(), rand(), rand());
        dummy.scale.set(cs * 1.12, cs * 0.88, cs);
        dummy.updateMatrix();
        leafCrownInst.setMatrixAt(cIdx, dummy.matrix);
        leafCrownInst.setColorAt(cIdx, color);
        cIdx++;
      }
      bTreePlaced++;
    }
    leafTrunkInst.count = bTreePlaced;
    leafCrownInst.count = cIdx;
    leafTrunkInst.computeBoundingSphere();
    leafCrownInst.computeBoundingSphere();
    if (!this.isSoftwareGl && !this.isMobile) {
      leafTrunkInst.castShadow = true;
      leafCrownInst.castShadow = true;
    }
    this.scene.add(leafTrunkInst, leafCrownInst);

    // 5b. Tall Golden-Lit Roadside Plane Tree Boulevards (Çınar Ağaçları) casting dappled shadows across highways!
    const aveTrunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 6.2, 8);
    const aveLeafGeo = new THREE.IcosahedronGeometry(3.2, 1);
    const aveLeafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 });
    applyWindSwayShader(aveLeafMat, this.windTimeUniform, this.windStrengthUniform, 0.38, 'ave', this.sunDirUniform, this.sunColorUniform, this.isMobile);
    const aveMax = this.isLowEndMobile ? 28 : this.isMobile ? 40 : 120;
    const aveTrunks = new THREE.InstancedMesh(aveTrunkGeo, trunkMat, aveMax);
    const aveCrowns = new THREE.InstancedMesh(aveLeafGeo, aveLeafMat, aveMax * 3);
    let aTree = 0;
    let aCrown = 0;
    for (const seg of ROAD_SEGMENTS) {
      for (let i = 3; i < seg.samples.length - 3 && aTree < aveMax; i += 7) {
        const s = seg.samples[i];
        if (isOnBosphorusBridge(seg.id, s.t, 0.03)) continue;
        if (isOnTunnelSegment(seg.id, s.t, 0.04)) continue;
        const side = (i % 14 === 3) ? -1 : 1;
        const ax = s.x + s.nx * side * (ROAD_HALF_WIDTH + 4.8);
        const az = s.z + s.nz * side * (ROAD_HALF_WIDTH + 4.8);
        if (isOnDepotApron(ax, az)) continue;
        if (getNearestRoadInfo(ax, az).inPlaza) continue;
        if (isNearAnyTunnel(ax, az, 22)) continue;
        if (isInsideBosphorusStrait(ax, az, 14, 14)) continue;
        if (isNearFixedVenue(ax, az, 26)) continue;
        const ay = sampleMinTerrainY(ax, az, 6) - 1.0;
        const sc = 0.95 + (i % 3) * 0.16;

        dummy.position.set(ax, ay + 3.0 * sc, az);
        dummy.rotation.set(0, s.heading, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        aveTrunks.setMatrixAt(aTree, dummy.matrix);

        // Warm golden-green autumn/summer foliage tones catching low sunlight!
        const warmShift = (aTree % 3) * 0.04;
        color.setRGB(0.28 + warmShift, 0.40 + warmShift * 0.5, 0.14, THREE.SRGBColorSpace);
        for (let k = 0; k < 3; k++) {
          const ox = (k === 0 ? 0 : k === 1 ? -1.5 : 1.5) * sc;
          const oz = (k === 0 ? 0 : k === 1 ? 1.1 : -1.0) * sc;
          const oy = (k === 0 ? 7.8 : 6.5 + k * 0.4) * sc;
          const cs = (k === 0 ? 1.18 : 0.92) * sc;
          dummy.position.set(ax + ox, ay + oy, az + oz);
          dummy.rotation.set(k * 0.6, aTree * 1.1, k * 0.3);
          dummy.scale.set(cs * 1.15, cs * 0.95, cs);
          dummy.updateMatrix();
          aveCrowns.setMatrixAt(aCrown, dummy.matrix);
          aveCrowns.setColorAt(aCrown, color);
          aCrown++;
        }
        aTree++;
      }
    }
    aveTrunks.count = aTree;
    aveCrowns.count = aCrown;
    aveTrunks.computeBoundingSphere();
    aveCrowns.computeBoundingSphere();
    if (!this.isSoftwareGl && !this.isMobile) {
      aveTrunks.castShadow = true;
      aveCrowns.castShadow = true;
    }
    this.scene.add(aveTrunks, aveCrowns);

    // Distant Anatolian horizon mountain ring encompassing the entire 3.3km map
    const ridgeGeo = new THREE.CylinderGeometry(1850, 2050, 280, 96, 2, true);
    const rPos = ridgeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < rPos.count; i++) {
      const y = rPos.getY(i);
      if (y > 0) {
        const ang = Math.atan2(rPos.getZ(i), rPos.getX(i));
        const hMod =
          0.55 +
          0.25 * Math.sin(ang * 7 + 0.8) +
          0.18 * Math.cos(ang * 13 - 0.5) +
          0.14 * Math.sin(ang * 23 + 1.4);
        rPos.setY(i, Math.max(40, y * hMod * 1.4));
      } else {
        rPos.setY(i, -60);
      }
    }
    ridgeGeo.computeVertexNormals();
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x5c6676,
      roughness: 0.96,
      metalness: 0.02,
      side: THREE.BackSide,
    });
    const ridge = new THREE.Mesh(ridgeGeo, ridgeMat);
    ridge.position.y = 60;
    this.scene.add(ridge);

    // 6. Iconic 7-Province Turkey Landmarks, Bosphorus Bridge, Mosques, Towers, Fuel & Wash Stations
    this.buildIstanbulLandmarks();

    // 6a-bis. 3-Phase Highway Traffic Signals & Roadside Police Speed Radar Checkpoints
    this.buildTrafficSignalsAndPoliceRadars();

    // 6b. Re-evaluate terrain vertices AFTER all landmarks register flat ground zones so grass NEVER clips through sidewalks or shop floors!
    this.rebuildTerrainHeights();

    // 6c. Drivable parked world vehicles (trucks & buses across cities/Mola stops ready to board on foot)
    this.buildWorldParkedVehicles();

    // 7. Ambient AI highway traffic across ALL 9 branching inter-city highways
    this.buildTraffic();
  }

  private createWorldVehicleLabelTexture(title: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 68;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.fillStyle = 'rgba(10, 15, 23, 0.88)';
      ctx.beginPath();
      ctx.roundRect(8, 8, c.width - 16, c.height - 16, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.9)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`[E] BİN · ${title.slice(0, 24)}`, c.width / 2, 34);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private addWorldParkedVehicle(
    id: string,
    truckId: string,
    paintHex: string,
    engineTier: number,
    x: number,
    z: number,
    heading: number,
    isOwnOriginal = false
  ): void {
    const spec = getTruckById(truckId);
    const rig = buildTruckRig(spec, paintHex || spec.defaultColor, {
      lightweight: true,
      skipInterior: true,
    });
    rig.root.position.set(x, 0.08, z);
    rig.root.rotation.y = heading;
    this.scene.add(rig.root);

    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, spec.vehicleType === 'bus' ? 14.4 : 11.2),
      new THREE.MeshBasicMaterial({ map: this.contactShadowTex, transparent: true, depthWrite: false, opacity: 0.65 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.rotation.z = -heading;
    shadowDisc.position.set(x, 0.105, z);
    this.scene.add(shadowDisc);

    const labelTex = this.createWorldVehicleLabelTexture(`${spec.brand} ${spec.model}`);
    const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.scale.set(6.4, 1.36, 1);
    labelSprite.position.set(0, 4.9, 0);
    labelSprite.visible = false;
    rig.root.add(labelSprite);

    this.worldVehicles.push({
      id,
      truckId: spec.id,
      paintHex: paintHex || spec.defaultColor,
      engineTier,
      x,
      z,
      heading,
      rig,
      shadowDisc,
      labelSprite,
      labelTex,
      isOwnOriginal,
    });
  }

  private buildWorldParkedVehicles(): void {
    const flatPad = this.isMobile ? 42 : 26;
    const roadShoulderPlacements: Array<{
      id: string;
      truckId: string;
      paintHex: string;
      segmentId: string;
      t: number;
      side: number;
    }> = [
      // Right beside İstanbul departure road so players immediately see & test boarding a coach & V8 truck!
      { id: 'world-ist-bus', truckId: 'travego-16-shd', paintHex: '#f8fafc', segmentId: BOSPHORUS_SEGMENT_ID, t: 0.088, side: 1 },
      { id: 'world-ist-v8', truckId: 'nordic-v8-580', paintHex: '#b91c1c', segmentId: BOSPHORUS_SEGMENT_ID, t: 0.072, side: -1 },
      { id: 'world-koc-bus', truckId: 'tourismo-16-rhd', paintHex: '#0f766e', segmentId: 'kocaeli-ankara', t: 0.14, side: 1 },
      { id: 'world-bolu-heavy', truckId: 'anatolia-heavy-750', paintHex: '#d97706', segmentId: 'kocaeli-ankara', t: 0.56, side: 1 },
      { id: 'world-ank-dd', truckId: 'setra-double-deck', paintHex: '#1d4ed8', segmentId: 'kocaeli-ankara', t: 0.92, side: 1 },
      { id: 'world-brs-aero', truckId: 'bosphorus-aero-540', paintHex: '#2563eb', segmentId: 'istanbul-bursa', t: 0.88, side: -1 },
      { id: 'world-izm-bus', truckId: 'setra-517-top', paintHex: '#7c2d12', segmentId: 'bursa-izmir', t: 0.86, side: -1 },
      { id: 'world-esk-titan', truckId: 'titan-west-620', paintHex: '#111827', segmentId: 'ankara-eskisehir', t: 0.88, side: 1 },
      { id: 'world-kny-maraton', truckId: 'temsa-maraton-13', paintHex: '#dc2626', segmentId: 'ankara-konya', t: 0.86, side: -1 },
    ];

    const apronMat = new THREE.MeshStandardMaterial({ color: 0x3b424e, roughness: 0.85 });
    const bayPadsGroup = new THREE.Group();

    for (const wp of roadShoulderPlacements) {
      const s = getSegmentSampleAtT(wp.segmentId, wp.t);
      const lat = wp.side * (ROAD_HALF_WIDTH + 6.4);
      const x = s.x + s.nx * lat;
      const z = s.z + s.nz * lat;
      registerFlatTerrainZone(x, z, 14 + flatPad);

      const bayPad = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.4, 17.5), apronMat);
      bayPad.position.set(x, -0.62, z);
      bayPad.rotation.y = s.heading;
      bayPad.receiveShadow = true;
      bayPadsGroup.add(bayPad);

      this.addWorldParkedVehicle(wp.id, wp.truckId, wp.paintHex, 0, x, z, s.heading, false);
    }
    this.mergeStaticGroupByMaterial(bayPadsGroup);
    this.scene.add(bayPadsGroup);
    this.rebuildTerrainHeights();
  }

  private buildIstanbulLandmarks(): void {
    const bldgAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const aptTex = createIstanbulBuildingTexture('apt');
    const towerTex = createIstanbulBuildingTexture('tower');
    const warmTex = createIstanbulBuildingTexture('warm');
    const aptBumpRaw = createIstanbulBuildingBumpTexture('apt');
    const towerBumpRaw = createIstanbulBuildingBumpTexture('tower');
    const warmBumpRaw = createIstanbulBuildingBumpTexture('warm');
    const aptNormal = createNormalMapFromTexture(aptBumpRaw, 2.4, bldgAniso);
    const towerNormal = createNormalMapFromTexture(towerBumpRaw, 2.0, bldgAniso);
    const warmNormal = createNormalMapFromTexture(warmBumpRaw, 2.4, bldgAniso);
    aptBumpRaw.dispose();
    towerBumpRaw.dispose();
    warmBumpRaw.dispose();

    const aptEmissive = createBuildingEmissiveMap('apt');
    const towerEmissive = createBuildingEmissiveMap('tower');
    const warmEmissive = createBuildingEmissiveMap('warm');

    const aptMat = new THREE.MeshStandardMaterial({
      map: aptTex,
      normalMap: aptNormal,
      normalScale: new THREE.Vector2(this.isMobile ? 0.72 : 1.05, this.isMobile ? 0.72 : 1.05),
      emissive: 0xffffff,
      emissiveMap: aptEmissive,
      emissiveIntensity: 0.06,
      roughness: 0.8,
      metalness: 0.05,
    });
    const towerMat = this.isMobile
      ? new THREE.MeshStandardMaterial({
          map: towerTex,
          normalMap: towerNormal,
          normalScale: new THREE.Vector2(0.75, 0.75),
          emissive: 0xffffff,
          emissiveMap: towerEmissive,
          emissiveIntensity: 0.08,
          roughness: 0.16,
          metalness: 0.62,
          envMapIntensity: 1.45,
        })
      : new THREE.MeshPhysicalMaterial({
          map: towerTex,
          normalMap: towerNormal,
          normalScale: new THREE.Vector2(0.95, 0.95),
          emissive: 0xffffff,
          emissiveMap: towerEmissive,
          emissiveIntensity: 0.08,
          roughness: 0.16,
          metalness: 0.56,
          clearcoat: 0.85,
          clearcoatRoughness: 0.08,
          envMapIntensity: 1.4,
        });
    const warmMat = new THREE.MeshStandardMaterial({
      map: warmTex,
      normalMap: warmNormal,
      normalScale: new THREE.Vector2(this.isMobile ? 0.72 : 1.05, this.isMobile ? 0.72 : 1.05),
      emissive: 0xffffff,
      emissiveMap: warmEmissive,
      emissiveIntensity: 0.06,
      roughness: 0.84,
      metalness: 0.04,
    });
    applyInteriorMappingShader(aptMat, 'apt', this.isMobile);
    applyInteriorMappingShader(towerMat, 'tower', this.isMobile);
    applyInteriorMappingShader(warmMat, 'warm', this.isMobile);
    this.emissiveWindowMats.push(aptMat, towerMat, warmMat);
    const bldgMats = [aptMat, towerMat, warmMat];
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86, metalness: 0.1 });
    const concreteTrimMat = new THREE.MeshStandardMaterial({ color: 0xbec7d1, roughness: 0.82, metalness: 0.06 });
    const podiumMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.08 });
    const warmPodiumMat = new THREE.MeshStandardMaterial({ color: 0x6b5a4b, roughness: 0.88, metalness: 0.04 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.42, metalness: 0.7 });
    const solarMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.26, metalness: 0.55 });
    const awningMats = [
      new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 }),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.8 }),
    ];
    const beaconRedMat = new THREE.MeshStandardMaterial({
      color: 0xff4444,
      emissive: 0xff1a1a,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    this.emissiveBeaconMats.push(beaconRedMat);
    const seed = (n: number) => (Math.sin(n * 127.1 + 311.7) * 43758.5453) % 1;

    // Reset shared landmark/building footprint registry for strict zero-overlap checks
    this.landmarkFootprints = [];
    const overlapsLandmark = (x: number, z: number, r: number): boolean => {
      for (const fp of this.landmarkFootprints) {
        if (Math.hypot(x - fp.x, z - fp.z) < r + fp.r) return true;
      }
      return false;
    };
    const isFootprintClearOfRoads = (x: number, z: number, halfW: number, halfD: number, pad: number): boolean => {
      const checks: Array<[number, number]> = [
        [x, z],
        [x - halfW, z - halfD],
        [x + halfW, z - halfD],
        [x - halfW, z + halfD],
        [x + halfW, z + halfD],
      ];
      for (const [cx, cz] of checks) {
        const info = getNearestRoadInfo(cx, cz);
        if (info.distance < ROAD_HALF_WIDTH + pad || info.inPlaza) return false;
        if (isOnDepotApron(cx, cz)) return false;
        if (isNearAnyTunnel(cx, cz, pad + 6)) return false;
      }
      return true;
    };

    // Pre-reserve ALL fixed world structures BEFORE placing mosques, towers, apartments, storefronts, streets & parks!
    CITY_HUBS.forEach((city) => {
      this.landmarkFootprints.push({ x: city.x, z: city.z, r: city.plazaRadius + 8 });
      this.landmarkFootprints.push({ x: city.depotPos.x, z: city.depotPos.z, r: 30 });
      this.landmarkFootprints.push({ x: city.bayPos.x, z: city.bayPos.z, r: 16 });
    });
    FUEL_STATIONS.forEach((st) => {
      this.landmarkFootprints.push({ x: st.pos.x, z: st.pos.z, r: 26 });
    });
    WASH_STATIONS.forEach((st) => {
      this.landmarkFootprints.push({ x: st.pos.x, z: st.pos.z, r: 22 });
    });
    KAHVEHANE_DEFS.forEach((def) => {
      const ks = getSegmentSampleAtT(def.segmentId, def.t);
      const lat = def.side * (ROAD_HALF_WIDTH + 17.8);
      this.landmarkFootprints.push({ x: ks.x + ks.nx * lat, z: ks.z + ks.nz * lat, r: 26 });
    });
    SCHOOL_DEFS.forEach((def) => {
      const ss = getSegmentSampleAtT(def.segmentId, def.t);
      const lat = def.side * (ROAD_HALF_WIDTH + 22);
      this.landmarkFootprints.push({ x: ss.x + ss.nx * lat, z: ss.z + ss.nz * lat, r: 26 });
    });
    REST_STOP_DEFS.forEach((rs) => {
      const s = getSegmentSampleAtT(rs.segmentId, rs.t);
      const lat = rs.side * (ROAD_HALF_WIDTH + 15.5);
      this.landmarkFootprints.push({ x: s.x + s.nx * lat, z: s.z + s.nz * lat, r: 26 });
    });
    TOLL_PLACEMENTS.forEach((tp) => {
      const s = getSegmentSampleAtT(tp.segmentId, tp.t);
      this.landmarkFootprints.push({ x: s.x, z: s.z, r: 22 });
    });
    TUNNEL_DEFS.forEach((def) => {
      const s0 = getSegmentSampleAtT(def.segmentId, def.tStart);
      const s1 = getSegmentSampleAtT(def.segmentId, def.tEnd);
      this.landmarkFootprints.push({ x: s0.x, z: s0.z, r: 32 });
      this.landmarkFootprints.push({ x: s1.x, z: s1.z, r: 32 });
    });

    // 1a. Iconic Ottoman-Turkish Imperial Mosques in İstanbul, Bursa & Ankara — sculpted Blender-quality architecture
    const maxAniso = Math.min(
      this.isLowEndMobile ? 4 : this.isMobile ? 6 : 8,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    const domeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.36, metalness: 0.42 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xeae1d0, roughness: 0.72, metalness: 0.04 });
    const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e8, roughness: 0.52, metalness: 0.06 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a028, roughness: 0.24, metalness: 0.88 });
    const mosqueWinMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.34,
      roughness: 0.28,
    });
    this.mosqueToolkit = createOttomanMosqueToolkit(maxAniso, this.isMobile);
    this.emissiveWindowMats.push(...this.mosqueToolkit.emissiveMaterials);

    const mosqueConfigs: Array<{ cityId: string; baseX: number; baseZ: number }> = [
      { cityId: 'istanbul', baseX: 82, baseZ: 68 },
      { cityId: 'bursa', baseX: -82, baseZ: 58 },
      { cityId: 'ankara', baseX: -94, baseZ: -68 },
    ];
    mosqueConfigs.forEach((cfg) => {
      const city = getCityById(cfg.cityId as 'istanbul' | 'bursa' | 'ankara');
      let mx = city.x + cfg.baseX;
      let mz = city.z + cfg.baseZ;
      let placedOk = isFootprintClearOfRoads(mx, mz, 17, 19, 12) && !overlapsLandmark(mx, mz, 25);
      if (!placedOk) {
        const startAng = Math.atan2(cfg.baseX, cfg.baseZ);
        for (let r = 88; r <= 215 && !placedOk; r += 16) {
          for (let step = 0; step < 18 && !placedOk; step++) {
            const ang = startAng + (step / 18) * Math.PI * 2;
            const cx = city.x + Math.sin(ang) * r;
            const cz = city.z + Math.cos(ang) * r;
            if (isFootprintClearOfRoads(cx, cz, 17, 19, 14) && !overlapsLandmark(cx, cz, 25)) {
              mx = cx;
              mz = cz;
              placedOk = true;
            }
          }
        }
      }
      if (!placedOk) return;
      this.landmarkFootprints.push({ x: mx, z: mz, r: 25 });

      const my = getTerrainHeight(mx, mz);
      const minY = Math.min(
        my,
        getTerrainHeight(mx - 16, mz - 18),
        getTerrainHeight(mx + 16, mz - 18),
        getTerrainHeight(mx - 16, mz + 18),
        getTerrainHeight(mx + 16, mz + 18)
      );
      const groundTop = my + 0.6;
      const plinthDepth = Math.max(4.5, groundTop - minY + 3.5);

      const rotY = Math.atan2(city.x - mx, city.z - mz);
      const mg = this.mosqueToolkit!.buildMosqueGroup({
        x: mx,
        y: groundTop,
        z: mz,
        rotY,
        plinthDepth,
      });

      this.mosquePlacements.push({
        cityId: cfg.cityId,
        x: mx,
        y: groundTop,
        z: mz,
        rotY,
      });

      this.mergeStaticGroupByMaterial(mg);
      this.scene.add(mg);
      this.registerMobileCullGroup(mg, mx, mz, 640);
      this.addStaticBoxCollider(mx, mz, 15.6, 17.6, mg.rotation.y);
    });

    // 1b. Ankara Atakule-inspired landmark spire (registered in footprints so nothing clips it!)
    const ank = getCityById('ankara');
    let atkX = ank.x + 92;
    let atkZ = ank.z + 46;
    if (!isFootprintClearOfRoads(atkX, atkZ, 12, 12, 16) || overlapsLandmark(atkX, atkZ, 16)) {
      atkX = ank.x + 128;
      atkZ = ank.z + 82;
    }
    if (isFootprintClearOfRoads(atkX, atkZ, 12, 12, 14) && !overlapsLandmark(atkX, atkZ, 14)) {
      this.landmarkFootprints.push({ x: atkX, z: atkZ, r: 16 });
      const atkY = getTerrainHeight(atkX, atkZ);
      const towerGroup = new THREE.Group();
      towerGroup.position.set(atkX, atkY - 1.5, atkZ);
      const atkBase = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 11.2, 5.5, 16), marbleMat);
      atkBase.position.y = 2.0;
      towerGroup.add(atkBase);
      const atkShaft = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 68, 16), stoneMat);
      atkShaft.position.y = 35;
      towerGroup.add(atkShaft);
      const atkCupola = new THREE.Mesh(new THREE.CylinderGeometry(7.8, 5.2, 7.6, 20), domeMat);
      atkCupola.position.y = 67;
      towerGroup.add(atkCupola);
      const atkGlassBand = new THREE.Mesh(new THREE.CylinderGeometry(7.92, 7.35, 2.2, 20), mosqueWinMat);
      atkGlassBand.position.y = 68;
      towerGroup.add(atkGlassBand);
      const atkSpire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.0, 18, 10), goldMat);
      atkSpire.position.y = 79;
      towerGroup.add(atkSpire);
      this.mergeStaticGroupByMaterial(towerGroup);
      this.scene.add(towerGroup);
      this.registerMobileCullGroup(towerGroup, atkX, atkZ, 750);
      this.addStaticCircleCollider(atkX, atkZ, 10.6);
    }

    // 1c. Build rich multi-part architectural skylines around EVERY ONE of the 7 Turkish provinces (strict zero-overlap!)
    let bSeed = 1;
    for (const city of CITY_HUBS) {
      const cityBuildingsGroup = new THREE.Group();
      const count = city.id === 'istanbul' || city.id === 'ankara' || city.id === 'izmir' ? 18 : 10;
      for (let i = 0; i < count; i++) {
        bSeed++;
        const isTower =
          (city.id === 'istanbul' && i % 3 === 0) ||
          (city.id === 'ankara' && i % 3 === 0) ||
          (city.id === 'izmir' && i % 4 === 0);
        const w = isTower ? 13 + Math.abs(seed(bSeed + 2)) * 7 : 11 + Math.abs(seed(bSeed + 3)) * 7;
        const d = isTower ? 13 + Math.abs(seed(bSeed + 4)) * 7 : 11 + Math.abs(seed(bSeed + 5)) * 7;
        const h = isTower ? 38 + Math.abs(seed(bSeed + 6)) * 44 : 14 + Math.abs(seed(bSeed + 7)) * 18;
        const fpRad = Math.hypot(w + 2.4, d + 2.4) * 0.56 + 5.0;

        let bx = 0;
        let bz = 0;
        let ang = (i / count) * Math.PI * 2 + seed(bSeed) * 0.35;
        let foundSpot = false;
        for (let tryIdx = 0; tryIdx < 16 && !foundSpot; tryIdx++) {
          const tryAng = ang + tryIdx * 0.28;
          const tryRad = 72 + Math.abs(seed(bSeed + 10 + tryIdx * 3)) * 105 + tryIdx * 8;
          const cx = city.x + Math.sin(tryAng) * tryRad;
          const cz = city.z + Math.cos(tryAng) * tryRad;
          if (!isFootprintClearOfRoads(cx, cz, w * 0.65, d * 0.65, 11)) continue;
          if (overlapsLandmark(cx, cz, fpRad)) continue;
          bx = cx;
          bz = cz;
          ang = tryAng;
          foundSpot = true;
        }
        if (!foundSpot) continue;
        this.landmarkFootprints.push({ x: bx, z: bz, r: fpRad });

        const matIdx = (bSeed + i) % bldgMats.length;
        const mat = isTower ? towerMat : bldgMats[matIdx];
        const isWarm = !isTower && matIdx === 2;
        const by = getTerrainHeight(bx, bz);
        const minCornerY = Math.min(
          by,
          getTerrainHeight(bx - w * 0.55, bz - d * 0.55),
          getTerrainHeight(bx + w * 0.55, bz - d * 0.55),
          getTerrainHeight(bx - w * 0.55, bz + d * 0.55),
          getTerrainHeight(bx + w * 0.55, bz + d * 0.55)
        );
        const topY = by + h;
        const baseY = minCornerY - 4.5;
        const totalH = Math.max(h, topY - baseY);

        const bg = new THREE.Group();
        bg.position.set(bx, 0, bz);
        bg.rotation.y = Math.atan2(city.x - bx, city.z - bz);

        // 1. Main detailed bump-mapped shaft
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, totalH, d), mat);
        shaft.position.y = baseY + totalH * 0.5;
        bg.add(shaft);

        // 2. Stepped ground-floor stone podium extending solidly down to baseY (zero floating corners!)
        const podTopY = by + 4.2;
        const podH = podTopY - baseY;
        const podium = new THREE.Mesh(
          new THREE.BoxGeometry(w + 1.4, podH, d + 1.4),
          isWarm ? warmPodiumMat : podiumMat
        );
        podium.position.y = baseY + podH * 0.5;
        bg.add(podium);

        // 3. Entrance canopy awning anchored directly to the podium street face
        const canopy = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.66, 0.36, 2.2),
          isTower ? metalMat : awningMats[i % awningMats.length]
        );
        canopy.position.set(0, podTopY - 0.5, d * 0.5 + 1.65);
        canopy.rotation.x = 0.08;
        bg.add(canopy);

        if (!isTower) {
          const rot = bg.rotation.y;
          const doorLz = d * 0.5 + 2.25;
          const doorX = bx + doorLz * Math.sin(rot);
          const doorZ = bz + doorLz * Math.cos(rot);
          if (!isInsideBosphorusStrait(doorX, doorZ, 12, 12)) {
            this.cityHouseDoors.push({
              cityId: city.id,
              x: doorX,
              y: getTerrainHeight(doorX, doorZ),
              z: doorZ,
            });
          }
        }

        // 4. Projecting 3D architectural cornice bands & balcony ledges for crisp silhouette shadows
        const bandCount = isTower ? 3 : Math.min(5, Math.max(2, Math.floor(h / 5.5)));
        for (let b = 1; b <= bandCount; b++) {
          const ly = by + 4.8 + ((h - 6.0) * b) / (bandCount + 0.4);
          const ledge = new THREE.Mesh(
            new THREE.BoxGeometry(w + 0.72, 0.46, d + 0.72),
            isTower ? metalMat : concreteTrimMat
          );
          ledge.position.y = ly;
          bg.add(ledge);
        }

        // 5. Recessed roof parapet rim walls + rooftop mechanical details
        const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.8, d + 0.9), concreteTrimMat);
        roofSlab.position.y = topY + 0.2;
        bg.add(roofSlab);

        const paraH = 1.1;
        for (const zs of [-1, 1]) {
          const pw = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, paraH, 0.55), roofMat);
          pw.position.set(0, topY + 0.6 + paraH * 0.5, zs * (d * 0.5 + 0.12));
          bg.add(pw);
        }
        for (const xs of [-1, 1]) {
          const pw = new THREE.Mesh(new THREE.BoxGeometry(0.55, paraH, d + 0.8), roofMat);
          pw.position.set(xs * (w * 0.5 + 0.12), topY + 0.6 + paraH * 0.5, 0);
          bg.add(pw);
        }

        // Elevator penthouse / rooftop HVAC mechanical room
        const pentW = w * (isTower ? 0.52 : 0.36);
        const pentD = d * (isTower ? 0.52 : 0.36);
        const pentH = isTower ? 5.2 : 2.8;
        const pent = new THREE.Mesh(new THREE.BoxGeometry(pentW, pentH, pentD), roofMat);
        pent.position.set(isTower ? 0 : w * 0.18, topY + 0.5 + pentH * 0.5, isTower ? 0 : -d * 0.15);
        bg.add(pent);

        if (isTower) {
          const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.26, 11.5, 8), metalMat);
          spire.position.y = topY + pentH + 6.0;
          bg.add(spire);
          const avLight = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), beaconRedMat);
          avLight.position.y = topY + pentH + 11.8;
          bg.add(avLight);
        } else {
          const panel = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, 0.16, 2.2), solarMat);
          panel.position.set(-w * 0.18, topY + 1.25, d * 0.18);
          panel.rotation.x = 0.32;
          bg.add(panel);
          const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.5, 10), metalMat);
          tank.position.set(-w * 0.22, topY + 1.35, -d * 0.22);
          bg.add(tank);
        }

        cityBuildingsGroup.add(bg);
        this.addStaticBoxCollider(bx, bz, w * 0.5 + 0.65, d * 0.5 + 0.65, bg.rotation.y);
      }
      this.mergeStaticGroupByMaterial(cityBuildingsGroup);
      this.scene.add(cityBuildingsGroup);
      this.registerMobileCullGroup(cityBuildingsGroup, city.x, city.z, 680, 220);
    }

    // İzmir Aegean Sea Bay & Bosphorus Strait water planes with procedural wave ripples
    const waveSize = 256;
    const waveCanvas = document.createElement('canvas');
    waveCanvas.width = waveSize;
    waveCanvas.height = waveSize;
    const waveCtx = waveCanvas.getContext('2d');
    if (waveCtx) {
      const img = waveCtx.createImageData(waveSize, waveSize);
      const data = img.data;
      const tau = Math.PI * 2;
      for (let py = 0; py < waveSize; py++) {
        const v = (py / waveSize) * tau;
        for (let px = 0; px < waveSize; px++) {
          const u = (px / waveSize) * tau;
          const dhdu =
            Math.cos(u * 2 + v * 1) * 0.38 +
            Math.cos(u * 4 - v * 3 + 0.8) * 0.28 +
            Math.cos(u * 7 + v * 5 + 1.7) * 0.18 +
            Math.cos(u * 11 - v * 9 + 0.4) * 0.1;
          const dhdv =
            Math.cos(v * 2 + u * 1) * 0.36 +
            Math.cos(v * 5 - u * 2 + 1.1) * 0.26 +
            Math.cos(v * 8 + u * 6 + 2.3) * 0.18 +
            Math.cos(v * 12 - u * 8 + 0.9) * 0.1;
          const nx = -dhdu * 0.55;
          const ny = -dhdv * 0.55;
          const nz = 1.0;
          const inv = 1 / Math.hypot(nx, ny, nz);
          const idx = (py * waveSize + px) * 4;
          data[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255);
          data[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
          data[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255);
          data[idx + 3] = 255;
        }
      }
      waveCtx.putImageData(img, 0, 0);
    }
    const waterNormalTex = new THREE.CanvasTexture(waveCanvas);
    waterNormalTex.wrapS = THREE.RepeatWrapping;
    waterNormalTex.wrapT = THREE.RepeatWrapping;
    waterNormalTex.repeat.set(22, 22);
    waterNormalTex.anisotropy = maxAniso;
    this.waterNormalTex = waterNormalTex;

    const waterMat = this.isMobile
      ? new THREE.MeshStandardMaterial({
          color: 0x09354d,
          normalMap: waterNormalTex,
          normalScale: new THREE.Vector2(0.9, 0.9),
          roughness: 0.22,
          metalness: 0.26,
          envMapIntensity: 1.15,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x09354d,
          normalMap: waterNormalTex,
          normalScale: new THREE.Vector2(0.9, 0.9),
          roughness: 0.28,
          metalness: 0.16,
          clearcoat: 0.32,
          clearcoatRoughness: 0.28,
          envMapIntensity: 0.65,
        });
    applyWaterWaveShader(waterMat, this.waterTimeUniform, this.sunDirUniform, this.sunColorUniform);
    const izm = getCityById('izmir');
    const aegeanBay = new THREE.Mesh(
      createSubdividedDiscGeometry(240, this.isMobile ? 8 : 14, 40),
      waterMat
    );
    aegeanBay.position.set(izm.x - 245, -0.85, izm.z + 20);
    this.scene.add(aegeanBay);

    // Bosphorus Suspension Bridge (Boğaz Köprüsü) with arched steel deck, concrete parapets, towers, caissons & vertical hangers
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.34, metalness: 0.62 });
    const deckUnderMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.25 });
    const parapetMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.68, metalness: 0.1 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.78 });
    const hangerMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.72 });
    const caissonMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85, metalness: 0.08 });

    const s1 = getSegmentSampleAtT(BOSPHORUS_SEGMENT_ID, BOSPHORUS_TOWER1_T);
    const s2 = getSegmentSampleAtT(BOSPHORUS_SEGMENT_ID, BOSPHORUS_TOWER2_T);
    const sMid = getSegmentSampleAtT(
      BOSPHORUS_SEGMENT_ID,
      (BOSPHORUS_BRIDGE_START_T + BOSPHORUS_BRIDGE_END_T) * 0.5
    );

    // Wide subdivided Bosphorus Strait water channel tucked cleanly behind sculpted European & Anatolian stone seawalls
    const straitGeo = new THREE.PlaneGeometry(720, 128, this.isMobile ? 56 : 104, this.isMobile ? 22 : 40);
    const straitUv = straitGeo.attributes.uv;
    for (let i = 0; i < straitUv.count; i++) {
      straitUv.setY(i, straitUv.getY(i) * (128 / 720));
    }
    straitGeo.rotateX(-Math.PI / 2);
    const strait = new THREE.Mesh(straitGeo, waterMat);
    strait.rotation.y = sMid.heading;
    strait.position.set(sMid.x, -1.45, sMid.z);
    this.scene.add(strait);

    // Skeletal-animated leaping Bosphorus & Aegean fish with splash rings & droplets
    this.marineStraitCenter = { x: sMid.x, z: sMid.z };
    this.marineIzmirCenter = { x: izm.x - 245, z: izm.z + 20 };
    this.marineSystem = createBosphorusMarineSystem({
      straitCenter: { x: sMid.x, z: sMid.z, tx: sMid.tx, tz: sMid.tz, nx: sMid.nx, nz: sMid.nz },
      izmirBayCenter: { x: izm.x - 245, z: izm.z + 20 },
      isMobile: this.isMobile,
    });
    this.scene.add(this.marineSystem.group);

    // Continuous swept steel box-girder underside & safety concrete parapets following the exact curved bridge deck
    const bridgeGroup = new THREE.Group();

    // Sculpted stone shoreline seawalls (Boğaz Rıhtımı) at both European (-54.5m) and Anatolian (+54.5m) banks
    // Hides coarse terrain bank edges cleanly and prevents any water edge gap or terrain spike!
    const seawallStoneMat = new THREE.MeshStandardMaterial({ color: 0x7a8490, roughness: 0.86, metalness: 0.06 });
    const seawallCopingMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.7, metalness: 0.08 });
    [-54.5, 54.5].forEach((shoreAlong) => {
      const bankDir = shoreAlong < 0 ? -1 : 1;
      const wallCenterAlong = shoreAlong + bankDir * 6.5;
      const wall = new THREE.Mesh(new THREE.BoxGeometry(690, 4.6, 15.0), seawallStoneMat);
      wall.position.set(
        sMid.x + sMid.tx * wallCenterAlong,
        -2.25,
        sMid.z + sMid.tz * wallCenterAlong
      );
      wall.rotation.y = sMid.heading;
      wall.receiveShadow = true;
      bridgeGroup.add(wall);

      const coping = new THREE.Mesh(new THREE.BoxGeometry(690, 0.34, 1.35), seawallCopingMat);
      coping.position.set(
        sMid.x + sMid.tx * (shoreAlong - bankDir * 0.65),
        0.16,
        sMid.z + sMid.tz * (shoreAlong - bankDir * 0.65)
      );
      coping.rotation.y = sMid.heading;
      bridgeGroup.add(coping);
    });

    const deckSteps = 64;
    const deckSamples: Array<{ s: ReturnType<typeof getSegmentSampleAtT>; y: number }> = [];
    for (let i = 0; i <= deckSteps; i++) {
      const t =
        BOSPHORUS_BRIDGE_START_T +
        (BOSPHORUS_BRIDGE_END_T - BOSPHORUS_BRIDGE_START_T) * (i / deckSteps);
      const sm = getSegmentSampleAtT(BOSPHORUS_SEGMENT_ID, t);
      const y = 0.08 + getBridgeDeckElevationAtT(BOSPHORUS_SEGMENT_ID, t);
      deckSamples.push({ s: sm, y });
    }

    const deckHalfW = ROAD_HALF_WIDTH + 1.95;
    const girderBottomHalfW = ROAD_HALF_WIDTH - 0.35;
    const girderDepth = 1.48;
    const deckPositions: number[] = [];
    const deckIndices: number[] = [];
    for (let i = 0; i < deckSamples.length; i++) {
      const { s, y } = deckSamples[i];
      // Keep topY safely below road asphalt ribbon (0.08 + elev) so box girder NEVER z-fights road surface!
      const topY = y - 0.085;
      const botY = y - girderDepth;
      deckPositions.push(
        s.x - s.nx * deckHalfW, topY, s.z - s.nz * deckHalfW,
        s.x + s.nx * deckHalfW, topY, s.z + s.nz * deckHalfW,
        s.x + s.nx * girderBottomHalfW, botY, s.z + s.nz * girderBottomHalfW,
        s.x - s.nx * girderBottomHalfW, botY, s.z - s.nz * girderBottomHalfW
      );
      if (i < deckSamples.length - 1) {
        const a = i * 4;
        const b = a + 4;
        deckIndices.push(
          a + 0, b + 0, a + 3, a + 3, b + 0, b + 3,
          a + 1, a + 2, b + 1, a + 2, b + 2, b + 1,
          a + 3, b + 3, a + 2, a + 2, b + 3, b + 2,
          a + 0, a + 1, b + 0, a + 1, b + 1, b + 0
        );
      }
    }
    const deckGeo = new THREE.BufferGeometry();
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(deckPositions, 3));
    deckGeo.setIndex(deckIndices);
    deckGeo.computeVertexNormals();
    const deckMesh = new THREE.Mesh(deckGeo, deckUnderMat);
    deckMesh.castShadow = !this.isLowEndMobile;
    deckMesh.receiveShadow = true;
    bridgeGroup.add(deckMesh);

    // Swept concrete safety parapets & steel guardrails along both bridge edges
    [-1, 1].forEach((side) => {
      const innerEdge = side * (ROAD_HALF_WIDTH - 0.12);
      const outerEdge = side * (ROAD_HALF_WIDTH + 0.62);
      const wallPositions: number[] = [];
      const wallIndices: number[] = [];
      for (let i = 0; i < deckSamples.length; i++) {
        const { s, y } = deckSamples[i];
        const baseY = y - 0.08;
        const topY = y + 1.05;
        wallPositions.push(
          s.x + s.nx * innerEdge, baseY, s.z + s.nz * innerEdge,
          s.x + s.nx * innerEdge, topY, s.z + s.nz * innerEdge,
          s.x + s.nx * outerEdge, topY, s.z + s.nz * outerEdge,
          s.x + s.nx * outerEdge, baseY, s.z + s.nz * outerEdge
        );
        if (i < deckSamples.length - 1) {
          const a = i * 4;
          const b = a + 4;
          if (side > 0) {
            wallIndices.push(
              a + 0, a + 1, b + 0, a + 1, b + 1, b + 0,
              a + 1, a + 2, b + 1, a + 2, b + 2, b + 1,
              a + 2, a + 3, b + 2, a + 3, b + 3, b + 2
            );
          } else {
            wallIndices.push(
              a + 0, b + 0, a + 1, a + 1, b + 0, b + 1,
              a + 1, b + 1, a + 2, a + 2, b + 1, b + 2,
              a + 2, b + 2, a + 3, a + 3, b + 2, b + 3
            );
          }
        }
      }
      const wallGeo = new THREE.BufferGeometry();
      wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallPositions, 3));
      wallGeo.setIndex(wallIndices);
      wallGeo.computeVertexNormals();
      bridgeGroup.add(new THREE.Mesh(wallGeo, parapetMat));
    });

    const towerLegOffset = ROAD_HALF_WIDTH + 1.85;

    // Concrete shoreline anchorages & tapered abutment piers aligned directly under cable ends
    [BOSPHORUS_BRIDGE_START_T, BOSPHORUS_BRIDGE_END_T].forEach((anchT) => {
      const sa = getSegmentSampleAtT(BOSPHORUS_SEGMENT_ID, anchT);
      [-1, 1].forEach((side) => {
        const ab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 4.4, 5.2), caissonMat);
        ab.position.set(
          sa.x + sa.nx * side * towerLegOffset,
          0.35,
          sa.z + sa.nz * side * towerLegOffset
        );
        ab.rotation.y = sa.heading;
        bridgeGroup.add(ab);

        const abCap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.42, 5.6), seawallCopingMat);
        abCap.position.set(
          sa.x + sa.nx * side * towerLegOffset,
          2.65,
          sa.z + sa.nz * side * towerLegOffset
        );
        abCap.rotation.y = sa.heading;
        bridgeGroup.add(abCap);
      });
    });

    // Twin iconic H-frame steel Bosphorus suspension towers with sculpted marine caisson cutwaters & aviation beacons
    const towerTopY = 35.5;
    const buildBridgeTower = (sample: ReturnType<typeof getSegmentSampleAtT>, towerT: number) => {
      const deckY = 0.08 + getBridgeDeckElevationAtT(BOSPHORUS_SEGMENT_ID, towerT);
      const tg = new THREE.Group();
      tg.position.set(sample.x, 0, sample.z);
      tg.rotation.y = sample.heading;
      [-towerLegOffset, towerLegOffset].forEach((lx) => {
        // Massive concrete caisson foundation + pointed ship-cutwater collar sunk deep into strait seabed
        const caisson = new THREE.Mesh(new THREE.BoxGeometry(3.5, 7.6, 5.2), caissonMat);
        caisson.position.set(lx, -2.5, 0);
        tg.add(caisson);

        const cutwater = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.7, 3.8, 6), seawallStoneMat);
        cutwater.position.set(lx, -2.6, 0);
        tg.add(cutwater);

        const caissonCap = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.45, 5.5), seawallCopingMat);
        caissonCap.position.set(lx, 1.35, 0);
        tg.add(caissonCap);

        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.75, towerTopY - 1.2, 2.2), steelMat);
        leg.position.set(lx, 1.2 + (towerTopY - 1.2) * 0.5, 0);
        leg.castShadow = !this.isLowEndMobile;
        tg.add(leg);

        const saddle = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.15, 2.55), steelMat);
        saddle.position.set(lx, towerTopY + 0.1, 0);
        tg.add(saddle);

        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), beaconRedMat);
        beacon.position.set(lx, towerTopY + 0.9, 0);
        tg.add(beacon);

        this.addLocalBoxCollider(sample.x, sample.z, sample.heading, lx, 0, 0.95, 1.15);
      });
      // Under-deck support crossbeam seated cleanly beneath box girder
      const underPier = new THREE.Mesh(new THREE.BoxGeometry(towerLegOffset * 2 + 1.6, 1.15, 2.1), caissonMat);
      underPier.position.set(0, Math.max(0.75, deckY - girderDepth - 0.55), 0);
      tg.add(underPier);
      [17.5, 26.5, 34.2].forEach((by) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(towerLegOffset * 2 + 0.8, 1.35, 1.75), steelMat);
        beam.position.set(0, by, 0);
        tg.add(beam);
      });
      this.mergeStaticGroupByMaterial(tg);
      this.scene.add(tg);
      this.registerMobileCullGroup(tg, sample.x, sample.z, 760);
    };
    buildBridgeTower(s1, BOSPHORUS_TOWER1_T);
    buildBridgeTower(s2, BOSPHORUS_TOWER2_T);

    // Exact height function for the 3-span main suspension cables (backstay -> parabolic main span -> backstay)
    const getMainCableYAtT = (t: number): number => {
      const anchY = 2.55;
      const saddleY = 35.1;
      const midSpanClearY = 0.08 + getBridgeDeckElevationAtT(BOSPHORUS_SEGMENT_ID, (BOSPHORUS_TOWER1_T + BOSPHORUS_TOWER2_T) * 0.5) + 3.2;
      if (t <= BOSPHORUS_TOWER1_T) {
        const u = Math.max(0, Math.min(1, (t - BOSPHORUS_BRIDGE_START_T) / (BOSPHORUS_TOWER1_T - BOSPHORUS_BRIDGE_START_T)));
        return anchY + (saddleY - anchY) * u - 1.1 * Math.sin(Math.PI * u);
      }
      if (t >= BOSPHORUS_TOWER2_T) {
        const u = Math.max(0, Math.min(1, (BOSPHORUS_BRIDGE_END_T - t) / (BOSPHORUS_BRIDGE_END_T - BOSPHORUS_TOWER2_T)));
        return anchY + (saddleY - anchY) * u - 1.1 * Math.sin(Math.PI * u);
      }
      const u = (t - BOSPHORUS_TOWER1_T) / (BOSPHORUS_TOWER2_T - BOSPHORUS_TOWER1_T);
      const centered = (u - 0.5) * 2;
      return midSpanClearY + (saddleY - midSpanClearY) * centered * centered;
    };

    // Spline-aligned main suspension cables, aligned vertical suspender hangers & cantilevered outriggers
    const hangerGeo = new THREE.CylinderGeometry(0.055, 0.055, 1, 6);
    const outriggerGeo = new THREE.BoxGeometry(1.15, 0.24, 0.26);
    const bridgeLampPostGeo = new THREE.CylinderGeometry(0.07, 0.09, 4.6, 6);
    const bridgeLampArmGeo = new THREE.BoxGeometry(1.45, 0.1, 0.12);
    const bridgeLampHeadGeo = new THREE.BoxGeometry(0.75, 0.14, 0.34);
    const bridgeLampHeadMat = new THREE.MeshStandardMaterial({
      color: 0xfff5cc,
      emissive: 0xffc86b,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const bridgeCableLedMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xff6b35,
      emissiveIntensity: 0.65,
      roughness: 0.2,
    });
    this.emissiveLampMats.push(bridgeLampHeadMat, bridgeCableLedMat);
    const cableLedGeo = new THREE.SphereGeometry(0.14, 6, 6);

    [-1, 1].forEach((side) => {
      const cablePtsCurve: THREE.Vector3[] = [];
      const cableSteps = 38;
      for (let i = 0; i <= cableSteps; i++) {
        const t =
          BOSPHORUS_BRIDGE_START_T +
          (BOSPHORUS_BRIDGE_END_T - BOSPHORUS_BRIDGE_START_T) * (i / cableSteps);
        const sm = getSegmentSampleAtT(BOSPHORUS_SEGMENT_ID, t);
        cablePtsCurve.push(
          new THREE.Vector3(
            sm.x + sm.nx * side * towerLegOffset,
            getMainCableYAtT(t),
            sm.z + sm.nz * side * towerLegOffset
          )
        );
      }
      const cableCurve = new THREE.CatmullRomCurve3(cablePtsCurve);
      const cableGeo = new THREE.TubeGeometry(cableCurve, this.isMobile ? 42 : 64, 0.26, 6, false);
      bridgeGroup.add(new THREE.Mesh(cableGeo, cableMat));

      // Vertical suspender hanger cables aligned EXACTLY beneath main cable + cantilevered deck outrigger bracket!
      const hangerCount = 26;
      for (let h = 1; h < hangerCount; h++) {
        const t =
          BOSPHORUS_BRIDGE_START_T +
          (BOSPHORUS_BRIDGE_END_T - BOSPHORUS_BRIDGE_START_T) * (h / hangerCount);
        if (Math.abs(t - BOSPHORUS_TOWER1_T) < 0.015 || Math.abs(t - BOSPHORUS_TOWER2_T) < 0.015) continue;
        const sm = getSegmentSampleAtT(BOSPHORUS_SEGMENT_ID, t);
        const topY = getMainCableYAtT(t);
        const deckY = 0.08 + getBridgeDeckElevationAtT(BOSPHORUS_SEGMENT_ID, t);
        const botY = deckY - 0.35;
        const len = topY - botY;
        if (len > 0.6) {
          const hx = sm.x + sm.nx * side * towerLegOffset;
          const hz = sm.z + sm.nz * side * towerLegOffset;
          const hanger = new THREE.Mesh(hangerGeo, hangerMat);
          hanger.scale.set(1, len, 1);
          hanger.position.set(hx, botY + len * 0.5, hz);
          bridgeGroup.add(hanger);

          const outrigger = new THREE.Mesh(outriggerGeo, steelMat);
          outrigger.position.set(
            sm.x + sm.nx * side * (ROAD_HALF_WIDTH + 1.45),
            deckY - 0.32,
            sm.z + sm.nz * side * (ROAD_HALF_WIDTH + 1.45)
          );
          outrigger.rotation.y = sm.heading;
          bridgeGroup.add(outrigger);

          if (!this.isLowEndMobile && h % 2 === 0) {
            const led = new THREE.Mesh(cableLedGeo, bridgeCableLedMat);
            led.position.set(hx, topY + 0.16, hz);
            bridgeGroup.add(led);
          }
        }
      }

      // Sleek bridge deck lights mounted cleanly on the concrete parapets
      for (let lp = 2; lp <= 14; lp += 2) {
        const t =
          BOSPHORUS_BRIDGE_START_T +
          (BOSPHORUS_BRIDGE_END_T - BOSPHORUS_BRIDGE_START_T) * (lp / 16);
        if (Math.abs(t - BOSPHORUS_TOWER1_T) < 0.018 || Math.abs(t - BOSPHORUS_TOWER2_T) < 0.018) continue;
        const sm = getSegmentSampleAtT(BOSPHORUS_SEGMENT_ID, t);
        const deckY = 0.08 + getBridgeDeckElevationAtT(BOSPHORUS_SEGMENT_ID, t);
        const px = sm.x + sm.nx * side * (ROAD_HALF_WIDTH + 0.35);
        const pz = sm.z + sm.nz * side * (ROAD_HALF_WIDTH + 0.35);
        const post = new THREE.Mesh(bridgeLampPostGeo, steelMat);
        post.position.set(px, deckY + 3.25, pz);
        bridgeGroup.add(post);
        const arm = new THREE.Mesh(bridgeLampArmGeo, steelMat);
        arm.position.set(px - sm.nx * side * 0.65, deckY + 5.5, pz - sm.nz * side * 0.65);
        arm.rotation.y = sm.heading;
        bridgeGroup.add(arm);
        const head = new THREE.Mesh(bridgeLampHeadGeo, bridgeLampHeadMat);
        head.position.set(px - sm.nx * side * 1.25, deckY + 5.44, pz - sm.nz * side * 1.25);
        head.rotation.y = sm.heading;
        bridgeGroup.add(head);
      }
    });

    this.mergeStaticGroupByMaterial(bridgeGroup);
    this.scene.add(bridgeGroup);
    this.registerMobileCullGroup(bridgeGroup, sMid.x, sMid.z, 760);

    // 2. Opet-Inspired YOLPET Service Plazas (Benzinlik + Totem Pylon + Ultramarket)
    const yolpetCanopyTex = createYolpetCanopyTexture(maxAniso);
    const yolpetTotemTex = createYolpetTotemTexture(maxAniso);
    const yolpetMarketTex = createYolpetMarketTexture(maxAniso);
    const yolpetFasciaMat = new THREE.MeshBasicMaterial({ map: yolpetCanopyTex });
    const yolpetTotemFaceMat = new THREE.MeshBasicMaterial({ map: yolpetTotemTex });
    const yolpetMarketSignMat = new THREE.MeshBasicMaterial({ map: yolpetMarketTex });
    const yolpetNavyMat = new THREE.MeshStandardMaterial({ color: 0x0f2d5e, roughness: 0.34, metalness: 0.28 });
    const yolpetYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.18 });
    const yolpetCeilingMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const fuelPadMat = new THREE.MeshStandardMaterial({
      color: 0x2c3440,
      roughness: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const plazaCurbMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 });
    const glassBoothMat = this.isMobile
      ? new THREE.MeshStandardMaterial({
          color: 0x7dd3fc,
          roughness: 0.12,
          metalness: 0.15,
          transparent: true,
          opacity: 0.42,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x7dd3fc,
          roughness: 0.08,
          metalness: 0.1,
          transparent: true,
          opacity: 0.42,
        });
    const fuelGlowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.45, side: THREE.DoubleSide });
    const pumpScreenMat = new THREE.MeshBasicMaterial({ color: 0x4ade80 });
    const marketInteriorMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });

    for (const st of FUEL_STATIONS) {
      const sg = new THREE.Group();
      sg.position.set(st.pos.x, 0.06, st.pos.z);
      sg.rotation.y = st.pos.heading;
      this.landmarkFootprints.push({ x: st.pos.x, z: st.pos.z, r: 22 });

      // Wide concrete/asphalt apron & raised outer curb skirt
      const apron = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.18, 28), fuelPadMat);
      apron.position.set(-2.2, -0.02, 0);
      apron.receiveShadow = true;
      sg.add(apron);

      // Golden bay entry guide ring
      const glow = new THREE.Mesh(new THREE.RingGeometry(4.1, 4.9, 28), fuelGlowMat);
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(0.6, 0.09, 0);
      sg.add(glow);

      // Iconic curved-edge navy & yellow canopy
      const canopyGeo = this.isMobile
        ? new THREE.BoxGeometry(13.2, 1.35, 18.8)
        : new RoundedBoxGeometry(13.2, 1.35, 18.8, 3, 0.24);
      const canopyBody = new THREE.Mesh(canopyGeo, yolpetNavyMat);
      canopyBody.position.set(0, 6.45, 0);
      canopyBody.castShadow = true;
      sg.add(canopyBody);
      const canopyTrim = new THREE.Mesh(new THREE.BoxGeometry(13.45, 0.24, 19.05), yolpetYellowMat);
      canopyTrim.position.set(0, 5.86, 0);
      sg.add(canopyTrim);

      // Illuminated front & back fascia banners
      const fasciaF = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 1.25), yolpetFasciaMat);
      fasciaF.position.set(0, 6.45, 9.48);
      sg.add(fasciaF);
      const fasciaB = fasciaF.clone();
      fasciaB.position.z = -9.48;
      fasciaB.rotation.y = Math.PI;
      sg.add(fasciaB);

      // Side fascia banners
      const fasciaSide = new THREE.Mesh(new THREE.PlaneGeometry(18.2, 1.15), yolpetFasciaMat);
      fasciaSide.position.set(6.66, 6.45, 0);
      fasciaSide.rotation.y = Math.PI / 2;
      sg.add(fasciaSide);
      const fasciaSideL = fasciaSide.clone();
      fasciaSideL.position.x = -6.66;
      fasciaSideL.rotation.y = -Math.PI / 2;
      sg.add(fasciaSideL);

      // Bright recessed LED canopy ceiling panels
      [-3.1, 0, 3.1].forEach((lx) => {
        [-5.2, 0, 5.2].forEach((lz) => {
          const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.8), yolpetCeilingMat);
          panel.rotation.x = Math.PI / 2;
          panel.position.set(lx, 5.75, lz);
          sg.add(panel);
        });
      });

      // Sturdy canopy columns with golden base skirts & crash bollards
      [-5.1, 5.1].forEach((px) => {
        [-6.6, 6.6].forEach((pz) => {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 6.0, 12), yolpetNavyMat);
          col.position.set(px, 3.0, pz);
          col.castShadow = true;
          sg.add(col);
          const colBand = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 1.2, 12), yolpetYellowMat);
          colBand.position.set(px, 0.65, pz);
          sg.add(colBand);
        });
      });

      // Twin multi-part fuel dispenser islands with digital faces & hose loops
      [-4.2, 4.2].forEach((pz) => {
        const islGeo = this.isMobile
          ? new THREE.BoxGeometry(1.65, 0.24, 3.2)
          : new RoundedBoxGeometry(1.65, 0.24, 3.2, 2, 0.06);
        const island = new THREE.Mesh(islGeo, plazaCurbMat);
        island.position.set(-4.2, 0.14, pz);
        sg.add(island);
        const pGeo = this.isMobile
          ? new THREE.BoxGeometry(0.92, 1.95, 1.15)
          : new RoundedBoxGeometry(0.92, 1.95, 1.15, 2, 0.08);
        const pumpBody = new THREE.Mesh(pGeo, yolpetNavyMat);
        pumpBody.position.set(-4.2, 1.2, pz);
        sg.add(pumpBody);
        const pumpHead = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.32, 1.26), yolpetYellowMat);
        pumpHead.position.set(-4.2, 2.26, pz);
        sg.add(pumpHead);
        [-1, 1].forEach((dir) => {
          const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.34), pumpScreenMat);
          screen.position.set(-4.2 + dir * 0.47, 1.62, pz);
          screen.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
          sg.add(screen);
          const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.85, 8), yolpetYellowMat);
          bollard.position.set(-4.2, 0.45, pz + dir * 1.28);
          sg.add(bollard);
        });
        const hoseMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.1 });
        const hose = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 14, Math.PI), hoseMat);
        hose.position.set(-4.2 + 0.46, 1.22, pz + 0.42);
        hose.rotation.z = -Math.PI / 2;
        sg.add(hose);
      });

      // Tall Illuminated Price Totem Pylon beside approach edge
      const totemGroup = new THREE.Group();
      totemGroup.position.set(7.6, 0, 11.4);
      const tBaseGeo = this.isMobile
        ? new THREE.BoxGeometry(2.6, 0.7, 1.2)
        : new RoundedBoxGeometry(2.6, 0.7, 1.2, 2, 0.08);
      const totemBase = new THREE.Mesh(tBaseGeo, plazaCurbMat);
      totemBase.position.y = 0.35;
      totemGroup.add(totemBase);
      const tBodyGeo = this.isMobile
        ? new THREE.BoxGeometry(2.35, 8.6, 0.68)
        : new RoundedBoxGeometry(2.35, 8.6, 0.68, 2, 0.08);
      const totemBody = new THREE.Mesh(tBodyGeo, yolpetNavyMat);
      totemBody.position.y = 4.9;
      totemBody.castShadow = true;
      totemGroup.add(totemBody);
      const tf = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 7.6), yolpetTotemFaceMat);
      tf.position.set(0, 4.9, 0.36);
      totemGroup.add(tf);
      const tb = tf.clone();
      tb.position.z = -0.36;
      tb.rotation.y = Math.PI;
      totemGroup.add(tb);
      sg.add(totemGroup);

      // Ultramarket & Kafe building tucked neatly behind the pump islands
      const market = new THREE.Group();
      market.position.set(-8.6, 0, 0);
      const mShell = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.1, 14.5), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68 }));
      mShell.position.y = 2.05;
      mShell.castShadow = true;
      mShell.receiveShadow = true;
      market.add(mShell);
      const mRoof = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.55, 15.2), yolpetNavyMat);
      mRoof.position.y = 4.3;
      market.add(mRoof);
      const mStripe = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.18, 15.3), yolpetYellowMat);
      mStripe.position.y = 3.96;
      market.add(mStripe);
      // Warm interior & shelves visible through transparent storefront glass
      const mGlowBack = new THREE.Mesh(new THREE.PlaneGeometry(12.2, 2.7), marketInteriorMat);
      mGlowBack.position.set(2.74, 1.55, 0);
      mGlowBack.rotation.y = Math.PI / 2;
      market.add(mGlowBack);
      const mGlass = new THREE.Mesh(new THREE.PlaneGeometry(12.6, 2.9), glassBoothMat);
      mGlass.position.set(2.83, 1.65, 0);
      mGlass.rotation.y = Math.PI / 2;
      market.add(mGlass);
      [-3.5, 0, 3.5].forEach((sz) => {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.55, 2.1), shelfMat);
        shelf.position.set(2.35, 0.85, sz);
        market.add(shelf);
      });
      const mSign = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 1.05), yolpetMarketSignMat);
      mSign.position.set(3.22, 4.32, 0);
      mSign.rotation.y = Math.PI / 2;
      market.add(mSign);
      // Storefront safety bollards
      [-5.2, -1.8, 1.8, 5.2].forEach((bz) => {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.82, 8), yolpetYellowMat);
        b.position.set(3.6, 0.42, bz);
        market.add(b);
      });
      sg.add(market);

      this.mergeStaticGroupByMaterial(sg);
      this.scene.add(sg);
      this.registerMobileCullGroup(sg, st.pos.x, st.pos.z, 460);
      // Register fuel station colliders (ultramarket, price totem, pump islands, canopy columns — driving bays wide open!)
      this.addLocalBoxCollider(st.pos.x, st.pos.z, st.pos.heading, -8.6, 0, 2.9, 7.3);
      this.addLocalBoxCollider(st.pos.x, st.pos.z, st.pos.heading, 7.6, 11.4, 1.3, 0.65);
      [-4.2, 4.2].forEach((pz) => {
        this.addLocalBoxCollider(st.pos.x, st.pos.z, st.pos.heading, -4.2, pz, 0.85, 1.6);
      });
      [-5.1, 5.1].forEach((px) => {
        [-6.6, 6.6].forEach((pz) => {
          this.addLocalBoxCollider(st.pos.x, st.pos.z, st.pos.heading, px, pz, 0.45, 0.45);
        });
      });
    }

    // 3. Automated Glass-and-Steel Truck Wash Tunnels (TIR & DORSE YIKAMA)
    const washSignMat = new THREE.MeshBasicMaterial({ map: createYolpetWashTexture(maxAniso) });
    const washArchMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.28, metalness: 0.36 });
    const washBrushSkinnedMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.06,
      vertexColors: true,
    });
    const washGlowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.48, side: THREE.DoubleSide });
    const washArrowMat = new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide });

    // Pooled 3D bubbly white soap foam & bubbles around the truck during wash cycle (zero runtime allocations)
    const foamGeo = new THREE.IcosahedronGeometry(0.45, 1);
    const foamMat = new THREE.MeshStandardMaterial({
      color: 0xf8fcff,
      emissive: 0xdbeafe,
      emissiveIntensity: 0.18,
      roughness: 0.32,
      metalness: 0.02,
      transparent: true,
      opacity: 0.88,
    });
    const foamCount = this.isMobile ? 42 : 64;
    const washFoamInst = new THREE.InstancedMesh(foamGeo, foamMat, foamCount);
    washFoamInst.frustumCulled = false;
    washFoamInst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    washFoamInst.visible = false;
    this.washFoamParticles = [];
    for (let fi = 0; fi < foamCount; fi++) {
      const sideSign = fi % 2 === 0 ? 1 : -1;
      const zone = fi % 5;
      const lx =
        zone === 0
          ? sideSign * (1.28 + (fi % 3) * 0.14)
          : zone === 1
            ? ((fi % 7) - 3) * 0.36
            : sideSign * (1.1 + (fi % 4) * 0.12);
      const ly =
        zone === 1
          ? 3.45 + (fi % 3) * 0.25
          : 0.85 + ((fi * 0.43) % 2.55);
      const lz = 3.6 - ((fi * 0.67) % 8.4);
      this.washFoamParticles.push({
        lx,
        ly,
        lz,
        scale: 0.55 + (fi % 5) * 0.18,
        phase: fi * 0.73,
        dripSpeed: 0.45 + (fi % 4) * 0.18,
      });
      this._soapDummy.position.set(0, -50, 0);
      this._soapDummy.scale.setScalar(0.001);
      this._soapDummy.updateMatrix();
      washFoamInst.setMatrixAt(fi, this._soapDummy.matrix);
    }
    washFoamInst.instanceMatrix.needsUpdate = true;
    this.washFoamInst = washFoamInst;
    this.scene.add(washFoamInst);

    const createSkeletalWashRoller = (radius: number, height: number, axis: 'x' | 'y', phaseSeed: number): {
      root: THREE.Group;
      bones: THREE.Bone[];
    } => {
      const root = new THREE.Group();
      const radialSegs = this.isLowEndMobile ? 16 : 24;
      const heightSegs = 16;
      const geo = new THREE.CylinderGeometry(radius, radius, height, radialSegs, heightSegs, false);
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      const vCount = posAttr.count;
      const colors = new Float32Array(vCount * 3);
      const skinIndices = new Float32Array(vCount * 4);
      const skinWeights = new Float32Array(vCount * 4);
      const cMainA = new THREE.Color(0x10b981); // emerald-cyan bristle fin
      const cMainB = new THREE.Color(0x06b6d4); // bright cyan bristle fin
      const cBand = new THREE.Color(0xfde047);  // warm yellow foam band
      const tmpCol = new THREE.Color();

      for (let vi = 0; vi < vCount; vi++) {
        const vx = posAttr.getX(vi);
        const vy = posAttr.getY(vi);
        const vz = posAttr.getZ(vi);
        const rXZ = Math.hypot(vx, vz);
        const theta = Math.atan2(vx, vz);
        const ny = (vy + height * 0.5) / height;

        // Protruding helical bristle fins + 3 raised foam collar bands so rotation is unmistakably crisp
        const isBand = Math.abs(vy) < height * 0.055 || Math.abs(Math.abs(vy) - height * 0.28) < height * 0.052;
        if (rXZ > 0.05) {
          const helixFlute = Math.sin(theta * 10 + vy * 1.45);
          const finScale = 1.0 + helixFlute * 0.14 + (isBand ? 0.095 : 0);
          posAttr.setX(vi, vx * finScale);
          posAttr.setZ(vi, vz * finScale);
        }

        if (isBand) {
          tmpCol.copy(cBand);
        } else {
          const stripeWave = Math.sin(theta * 5 + vy * 1.45);
          tmpCol.copy(stripeWave >= 0 ? cMainA : cMainB);
        }
        colors[vi * 3] = tmpCol.r;
        colors[vi * 3 + 1] = tmpCol.g;
        colors[vi * 3 + 2] = tmpCol.b;

        const bt = Math.max(0, Math.min(3.999, ny * 4));
        const b0Idx = Math.floor(bt);
        const b1Idx = b0Idx + 1;
        const w1 = bt - b0Idx;
        const w0 = 1 - w1;
        skinIndices[vi * 4] = b0Idx;
        skinIndices[vi * 4 + 1] = b1Idx;
        skinWeights[vi * 4] = w0;
        skinWeights[vi * 4 + 1] = w1;
      }

      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      geo.setAttribute('skinIndex', new THREE.Float32BufferAttribute(skinIndices, 4));
      geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
      geo.computeVertexNormals();

      const skinnedMesh = new THREE.SkinnedMesh(geo, washBrushSkinnedMat);
      skinnedMesh.frustumCulled = false;

      const bones: THREE.Bone[] = [];
      const segLen = height / 4;
      const b0 = new THREE.Bone();
      b0.position.set(0, -height * 0.5, 0);
      skinnedMesh.add(b0);
      bones.push(b0);
      let prevBone = b0;
      for (let bi = 1; bi < 5; bi++) {
        const b = new THREE.Bone();
        b.position.set(0, segLen, 0);
        prevBone.add(b);
        bones.push(b);
        prevBone = b;
      }

      const skeleton = new THREE.Skeleton(bones);
      skinnedMesh.bind(skeleton);

      if (axis === 'x') {
        const orient = new THREE.Group();
        orient.rotation.z = Math.PI / 2;
        orient.add(skinnedMesh);
        root.add(orient);
      } else {
        root.add(skinnedMesh);
      }
      root.userData.phaseSeed = phaseSeed;
      return { root, bones };
    };
    const wetPadMat = this.isMobile
      ? new THREE.MeshStandardMaterial({
          color: 0x0e7490,
          roughness: 0.14,
          metalness: 0.22,
          transparent: true,
          opacity: 0.45,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        })
      : new THREE.MeshPhysicalMaterial({
          color: 0x0e7490,
          roughness: 0.08,
          metalness: 0.22,
          transparent: true,
          opacity: 0.45,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
    const grateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.65 });

    for (const st of WASH_STATIONS) {
      const wg = new THREE.Group();
      wg.position.set(st.pos.x, 0.06, st.pos.z);
      wg.rotation.y = st.pos.heading;
      this.landmarkFootprints.push({ x: st.pos.x, z: st.pos.z, r: 24 });

      const pad = new THREE.Mesh(new THREE.BoxGeometry(18.0, 0.16, 30), fuelPadMat);
      pad.position.y = -0.02;
      pad.receiveShadow = true;
      wg.add(pad);

      // Wet soapy sheen lane + steel drain grates
      const wetLane = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 24.0), wetPadMat);
      wetLane.rotation.x = -Math.PI / 2;
      wetLane.position.y = 0.08;
      wg.add(wetLane);
      [-2.25, 2.25].forEach((gx) => {
        const grate = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 18.2), grateMat);
        grate.position.set(gx, 0.075, 0);
        wg.add(grate);
      });

      // Entry zone cyan ring & glowing green guide chevrons
      const glow = new THREE.Mesh(new THREE.RingGeometry(4.8, 5.7, 26), washGlowMat);
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.085;
      wg.add(glow);
      [-11.8, -8.5, 8.5, 11.8].forEach((az) => {
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.82, 1.35, 3), washArrowMat);
        arrow.rotation.x = az < 0 ? Math.PI / 2 : -Math.PI / 2;
        arrow.position.set(0, 0.14, az);
        wg.add(arrow);
      });

      // Spacious steel-and-glass wash bay tunnel frame (fits 4.12m tall double-decker coaches & wide rigs!)
      const wRoofGeo = this.isMobile
        ? new THREE.BoxGeometry(12.6, 1.35, 16.4)
        : new RoundedBoxGeometry(12.6, 1.35, 16.4, 3, 0.2);
      const roof = new THREE.Mesh(wRoofGeo, washArchMat);
      roof.position.set(0, 6.65, 0);
      roof.castShadow = true;
      wg.add(roof);
      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.2, 16.6), yolpetYellowMat);
      roofTrim.position.set(0, 6.02, 0);
      wg.add(roofTrim);

      // Front & Back Illuminated Fascia Signs
      const signF = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 1.3), washSignMat);
      signF.position.set(0, 6.65, 8.28);
      wg.add(signF);
      const signB = signF.clone();
      signB.position.z = -8.28;
      signB.rotation.y = Math.PI;
      wg.add(signB);

      // Wide side glass walls with steel structural mullions (±5.8m -> 11.6m exterior width)
      [-5.8, 5.8].forEach((px) => {
        const glassWall = new THREE.Mesh(new THREE.BoxGeometry(0.14, 5.8, 15.6), glassBoothMat);
        glassWall.position.set(px, 3.0, 0);
        wg.add(glassWall);
        [-7.4, -2.5, 2.5, 7.4].forEach((mz) => {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.46, 6.3, 0.46), steelMat);
          post.position.set(px, 3.15, mz);
          wg.add(post);
        });
        const ledBar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 14.2), yolpetCeilingMat);
        ledBar.position.set(px * 0.88, 5.85, 0);
        wg.add(ledBar);
      });

      const stationSkipSet = new Set<THREE.Object3D>();
      // Twin tall spinning vertical skeletal bristle rollers pushed wide (±3.5m) for effortless drive-in
      [-3.5, 3.5].forEach((bx, rIdx) => {
        const { root: brushGroup, bones } = createSkeletalWashRoller(0.86, 4.9, 'y', rIdx * 1.4);
        brushGroup.position.set(bx, 2.65, 0.4);
        wg.add(brushGroup);
        stationSkipSet.add(brushGroup);
        this.washRollers.push({
          root: brushGroup,
          bones,
          axis: 'y',
          stationX: st.pos.x,
          stationZ: st.pos.z,
          phase: rIdx * 1.6,
          spinAngle: rIdx * 1.1,
        });
      });

      // Horizontal overhead skeletal foam brush gantry roller raised cleanly above 4.12m double-deckers
      const { root: topBrush, bones: topBones } = createSkeletalWashRoller(0.6, 5.4, 'x', 3.1);
      topBrush.position.set(0, 4.95, -1.8);
      wg.add(topBrush);
      stationSkipSet.add(topBrush);
      this.washRollers.push({
        root: topBrush,
        bones: topBones,
        axis: 'x',
        stationX: st.pos.x,
        stationZ: st.pos.z,
        phase: 3.1,
        spinAngle: 0.5,
      });

      // Glass Operator Control Booth tucked clear on outer right shoulder
      const booth = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.9, 2.9), steelMat);
      booth.position.set(7.6, 1.45, 4.1);
      wg.add(booth);
      const bGlass = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.45, 2.2), glassBoothMat);
      bGlass.position.set(7.6, 2.0, 4.1);
      wg.add(bGlass);
      const bLight = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), washArrowMat);
      bLight.position.set(7.6, 3.15, 5.2);
      wg.add(bLight);

      this.mergeStaticGroupByMaterial(wg, stationSkipSet);
      this.scene.add(wg);
      this.registerMobileCullGroup(wg, st.pos.x, st.pos.z, 460);

      // Outer glass walls + operator booth colliders only (center 9m wash tunnel lane stays completely open!)
      this.addLocalBoxCollider(st.pos.x, st.pos.z, st.pos.heading, -5.8, 0, 0.45, 7.8);
      this.addLocalBoxCollider(st.pos.x, st.pos.z, st.pos.heading, 5.8, 0, 0.45, 7.8);
      this.addLocalBoxCollider(st.pos.x, st.pos.z, st.pos.heading, 7.6, 4.1, 1.25, 1.55);
    }

    // 4. Roadside HGS/OGS Toll Plazas, Mola Rest Stop Cafes & City Storefronts
    this.buildRoadsidePlaces();

    // 5. Animated 3D People: Station Attendants, Depot Workers & Walking Pedestrians
    this.buildPeople();

    // 5.5. City Side Streets (Sokaklar), Zebra Crosswalks, Sidewalks, Streetlamps & Parked Cars
    this.buildCityStreets();

    // 6. Turkish Neighborhoods (Mahalleler), Parks, Mini Soccer Pitches & Playing Kids!
    this.buildNeighborhoodsAndParks();

    // 7. Giant Spinning Wind Turbines (Rüzgar Gülleri) across Turkey's scenic hills!
    this.buildWindTurbines();

    // 8. Roadside Turkish Kahvehanes (stone walls, cobblestone patio, tea-drinking & tavla-playing dayılar)
    this.buildKahvehanes(
      Math.min(
        this.isLowEndMobile ? 4 : this.isMobile ? 6 : 8,
        this.renderer.capabilities.getMaxAnisotropy()
      )
    );

    // 8.5. 3 Turkish Schools (Okul Bahçesi, Turkish flags, crosswalks, uniformed students & schoolyard audio)
    this.buildSchools();

    // 9. Arched Mountain Highway Tunnels (Bolu Dağı, Orhangazi, Sabuncubeli)
    this.buildMountainTunnels();
  }

  private buildSchools(): void {
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.88 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 });
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, roughness: 0.22, metalness: 0.45, emissive: 0x1e3a8a, emissiveIntensity: 0.14 });
    const doorMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.75 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.75 });
    const courtMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.86 });
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const redFlagMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6, side: THREE.DoubleSide });
    const hoopMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.4 });
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
    const stripeGeo = new THREE.PlaneGeometry(0.95, 4.2);
    stripeGeo.rotateX(-Math.PI / 2);

    const studentUniformTops = [0x38bdf8, 0x1d4ed8, 0xf8fafc, 0x0ea5e9, 0x2563eb, 0x93c5fd];
    const studentPants = [0x1e293b, 0x1e3a8a, 0x334155];
    const packColors = [0xef4444, 0xfacc15, 0x10b981, 0xec4899, 0x8b5cf6];

    const makeSchoolSignTex = (title: string): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 96;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 34px "Chakra Petch", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(title, c.width / 2, c.height / 2 + 2);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    const makeCrossingSignTex = (): THREE.CanvasTexture => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, 112, 112);
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('OKUL', 64, 52);
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('GEÇİDİ', 64, 82);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const crossSignMat = new THREE.MeshBasicMaterial({ map: makeCrossingSignTex() });

    SCHOOL_DEFS.forEach((def, si) => {
      const s = getSegmentSampleAtT(def.segmentId, def.t);
      const distOff = ROAD_HALF_WIDTH + 22;
      const wx = s.x + s.nx * def.side * distOff;
      const wz = s.z + s.nz * def.side * distOff;
      if (isOnDepotApron(wx, wz)) return;

      registerFlatTerrainZone(wx, wz, 24 + (this.isMobile ? 46 : 28));
      this.landmarkFootprints.push({ x: wx, z: wz, r: 22 });
      const wy = Math.max(0.06, this.sampleMaxTerrainY(wx, wz, 15) + 0.02);
      const g = new THREE.Group();
      g.position.set(wx, wy, wz);
      const faceRoadYaw = Math.atan2(-s.nx * def.side, -s.nz * def.side);
      g.rotation.y = faceRoadYaw;

      // Paved schoolyard apron (okul bahçesi) with deep skirt so no corner floats on slopes
      const yard = new THREE.Mesh(new THREE.BoxGeometry(30, 2.8, 24), concreteMat);
      yard.position.y = -1.22;
      yard.receiveShadow = true;
      g.add(yard);

      // Low perimeter wall + fence pillars around courtyard with open front gate
      const wallH = 0.72;
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(30, wallH, 0.45), trimMat);
      backWall.position.set(0, wallH * 0.5, -11.7);
      g.add(backWall);
      [-14.7, 14.7].forEach((sideX) => {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.45, wallH, 23.8), trimMat);
        sw.position.set(sideX, wallH * 0.5, 0);
        g.add(sw);
      });
      // Front walls leaving a wide 6m entrance gate
      [-9.2, 9.2].forEach((fx) => {
        const fw = new THREE.Mesh(new THREE.BoxGeometry(11.4, wallH, 0.45), trimMat);
        fw.position.set(fx, wallH * 0.5, 11.7);
        g.add(fw);
        const rail = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.7, 0.14), fenceMat);
        rail.position.set(fx, wallH + 0.35, 11.7);
        g.add(rail);
      });
      [-3.3, 3.3].forEach((px) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.2, 0.75), trimMat);
        pillar.position.set(px, 1.1, 11.7);
        g.add(pillar);
      });

      // Multi-story Turkish school building
      const wallMat = new THREE.MeshStandardMaterial({ color: def.wallColor, roughness: 0.78 });
      const roofMat = new THREE.MeshStandardMaterial({ color: def.roofColor, roughness: 0.72 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(19, 8.2, 9.2), wallMat);
      body.position.set(0, 4.1, -5.6);
      body.castShadow = !this.isLowEndMobile;
      body.receiveShadow = true;
      g.add(body);

      const roof = new THREE.Mesh(new THREE.ConeGeometry(13.8, 3.4, 4), roofMat);
      roof.position.set(0, 9.8, -5.6);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1.06, 1, 0.58);
      g.add(roof);

      // Portico steps & entrance double doors
      const portico = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.45, 2.6), concreteMat);
      portico.position.set(0, 0.25, -0.2);
      g.add(portico);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 2.4), roofMat);
      canopy.position.set(0, 3.4, -0.2);
      g.add(canopy);
      [-2.2, 2.2].forEach((cx) => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.1, 8), trimMat);
        col.position.set(cx, 1.85, 0.75);
        g.add(col);
      });
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.7, 0.18), doorMat);
      door.position.set(0, 1.55, -0.95);
      g.add(door);

      // Classroom window rows (2 floors)
      for (const floorY of [2.5, 5.7]) {
        for (const wxPos of [-7.2, -4.6, -2.0, 2.0, 4.6, 7.2]) {
          if (floorY < 4 && Math.abs(wxPos) < 2.2) continue;
          const win = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.6, 0.14), glassMat);
          win.position.set(wxPos, floorY, -0.95);
          g.add(win);
        }
      }

      // School signboard above entrance
      const signTex = makeSchoolSignTex(def.title);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(9.6, 1.45, 0.25),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      sign.position.set(0, 7.35, -0.82);
      g.add(sign);

      // Waving Turkish flagpole in courtyard
      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 8.8, 8), poleMat);
      flagPole.position.set(-4.8, 4.4, 5.4);
      g.add(flagPole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.35, 4, 2), redFlagMat);
      flag.position.set(-3.7, 7.9, 5.4);
      g.add(flag);
      const crescent = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.31, 14), trimMat);
      crescent.position.set(-0.2, 0, 0.02);
      flag.add(crescent);
      this.schoolFlags.push(flag);

      // Mini basketball court + hoop in right courtyard
      const court = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.05, 6.4), courtMat);
      court.position.set(7.8, 0.19, 4.8);
      g.add(court);
      const hoopPole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.6, 6), poleMat);
      hoopPole.position.set(11.6, 1.8, 4.8);
      g.add(hoopPole);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 1.7), trimMat);
      board.position.set(11.35, 3.35, 4.8);
      g.add(board);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 12), hoopMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(11.0, 2.95, 4.8);
      g.add(rim);

      const bball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), ballMat);
      const bWorld = new THREE.Vector3(7.8, 0.42, 4.8).applyAxisAngle(new THREE.Vector3(0, 1, 0), faceRoadYaw).add(g.position);
      this.scene.add(bball);
      this.soccerBalls.push({
        mesh: bball,
        centerX: bWorld.x,
        centerY: Math.max(0.32, wy + 0.36),
        centerZ: bWorld.z,
        rx: 2.8,
        rz: 2.1,
        phase: si * 2.1 + 0.6,
      });

      this.mergeStaticGroupByMaterial(g, new Set<THREE.Object3D>(this.schoolFlags));
      this.scene.add(g);
      this.registerMobileCullGroup(g, wx, wz, 460);
      this.schoolPositions.push({ x: wx, z: wz });
      // School building + perimeter yard walls (6m center front entrance gate stays open)
      this.addLocalBoxCollider(wx, wz, faceRoadYaw, 0, -5.6, 9.6, 4.8);
      this.addLocalBoxCollider(wx, wz, faceRoadYaw, 0, -11.7, 15.0, 0.4);
      this.addLocalBoxCollider(wx, wz, faceRoadYaw, -14.7, 0, 0.4, 11.9);
      this.addLocalBoxCollider(wx, wz, faceRoadYaw, 14.7, 0, 0.4, 11.9);
      this.addLocalBoxCollider(wx, wz, faceRoadYaw, -9.2, 11.7, 5.8, 0.45);
      this.addLocalBoxCollider(wx, wz, faceRoadYaw, 9.2, 11.7, 5.8, 0.45);

      const crossGroup = new THREE.Group();
      // Yellow school crosswalk stripes across the highway right in front of the school
      for (let st = -3; st <= 3; st++) {
        const stripe = new THREE.Mesh(stripeGeo, yellowMat);
        stripe.position.set(s.x + s.nx * (st * 1.9), 0.14, s.z + s.nz * (st * 1.9));
        stripe.rotation.y = s.heading;
        crossGroup.add(stripe);
      }

      // Twin OKUL GEÇİDİ warning signs on both shoulders
      ([-1, 1] as const).forEach((sSide) => {
        const sx = s.x + s.nx * sSide * (ROAD_HALF_WIDTH + 1.8);
        const sz = s.z + s.nz * sSide * (ROAD_HALF_WIDTH + 1.8);
        const sy = Math.max(0, getTerrainHeight(sx, sz));
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.1, 6), poleMat);
        sp.position.set(sx, sy + 1.55, sz);
        crossGroup.add(sp);
        const boardSign = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.08), crossSignMat);
        boardSign.position.set(sx, sy + 3.1, sz);
        boardSign.rotation.y = s.heading;
        crossGroup.add(boardSign);
      });
      this.mergeStaticGroupByMaterial(crossGroup);
      this.scene.add(crossGroup);
      this.registerMobileCullGroup(crossGroup, s.x, s.z, 460);

      // Helper to transform local courtyard coords to world coords
      const toWorld = (lx: number, lz: number) => {
        const v = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), faceRoadYaw);
        return { x: wx + v.x, z: wz + v.z };
      };

      // Spawn 6 uniformed Turkish students per school (4 playing inside yard + 2 at gate/crossing)
      for (let k = 0; k < 6; k++) {
        const student = this.createPersonMesh(
          studentUniformTops[(si * 2 + k) % studentUniformTops.length],
          studentPants[(si + k) % studentPants.length],
          false,
          k === 1
        );
        student.root.scale.setScalar(k < 4 ? 0.72 : 0.76);
        // Cute tiny backpack on each student
        const pack = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.38, 0.16),
          new THREE.MeshStandardMaterial({ color: packColors[(si + k) % packColors.length], roughness: 0.7 })
        );
        pack.position.set(0, 1.05, -0.2);
        student.root.add(pack);

        const localX = k < 4 ? (k < 2 ? 6.8 + k * 1.4 : -8.5 + (k - 2) * 3.1) : (k === 4 ? -1.4 : 1.4);
        const localZ = k < 4 ? 4.2 + (k % 2) * 1.8 : 13.4;
        const wc = toWorld(localX, localZ);
        const ky = Math.max(0.18, wy + 0.16);
        student.root.position.set(wc.x, ky, wc.z);
        this.scene.add(student.root);

        if (k < 4) {
          this.kids.push({
            person: student,
            centerX: wc.x,
            centerY: ky,
            centerZ: wc.z,
            radiusX: k < 2 ? 2.8 : 1.8,
            radiusZ: k < 2 ? 2.1 : 1.4,
            speed: 0.9 + k * 0.22,
            phase: si * 1.7 + k * 1.4,
          });
        } else {
          // Students walking gently back & forth along school gate sidewalk waiting to cross
          const dirX = Math.cos(faceRoadYaw);
          const dirZ = -Math.sin(faceRoadYaw);
          this.npcs.push({
            ...student,
            baseX: wc.x,
            baseY: ky,
            baseZ: wc.z,
            baseHeading: faceRoadYaw + (k === 4 ? Math.PI * 0.5 : -Math.PI * 0.5),
            dirX,
            dirZ,
            span: 2.2,
            speed: 0.55 + (k - 4) * 0.15,
            phase: si * 2.3 + k,
            isWorker: false,
          });
        }
      }

      // Extra walking pedestrians near the school shoulder sidewalk
      for (let pw = 0; pw < 2; pw++) {
        const px = s.x + s.nx * def.side * (ROAD_HALF_WIDTH + 3.4) + Math.sin(s.heading) * (pw === 0 ? -12 : 12);
        const pz = s.z + s.nz * def.side * (ROAD_HALF_WIDTH + 3.4) + Math.cos(s.heading) * (pw === 0 ? -12 : 12);
        const py = Math.max(0.12, getTerrainHeight(px, pz));
        const walker = this.createPersonMesh(
          pw === 0 ? 0xf97316 : 0x10b981,
          0x1e293b,
          false,
          pw === 1
        );
        walker.root.position.set(px, py, pz);
        this.scene.add(walker.root);
        this.npcs.push({
          ...walker,
          baseX: px,
          baseY: py,
          baseZ: pz,
          baseHeading: s.heading,
          dirX: Math.sin(s.heading),
          dirZ: Math.cos(s.heading),
          span: 7.5,
          speed: 0.65 + pw * 0.18,
          phase: si * 1.4 + pw * 3.1,
          isWorker: false,
        });
      }
    });
  }

  private buildCityStreets(): void {
    const cityConcNormal = createRawConcreteNormalMap(Math.min(4, this.renderer.capabilities.getMaxAnisotropy()));
    const asphaltMat = new THREE.MeshStandardMaterial({
      color: 0x374151,
      normalMap: cityConcNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const sidewalkMat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      normalMap: cityConcNormal,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.78,
    });
    const stripeMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xffd175,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.7 });
    const headLightMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      emissive: 0xfff0b3,
      emissiveIntensity: 0.35,
      roughness: 0.18,
    });
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xff1e1e,
      emissiveIntensity: 0.55,
      roughness: 0.22,
    });
    this.emissiveLampMats.push(lampMat, headLightMat);
    this.emissiveBeaconMats.push(tailLightMat);
    const carColors = [0xf8fafc, 0x94a3b8, 0x1e3a8a, 0x991b1b, 0x1f2937, 0xfacc15, 0x0f766e];
    const carMats = carColors.map((c) =>
      this.isMobile
        ? new THREE.MeshStandardMaterial({ color: c, roughness: 0.28, metalness: 0.45 })
        : new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, metalness: 0.35, clearcoat: 0.5 })
    );

    const buildParkedCar = (mat: THREE.Material): THREE.Group => {
      const car = new THREE.Group();
      const bodyGeo = this.isMobile
        ? new THREE.BoxGeometry(1.85, 0.72, 4.15)
        : new RoundedBoxGeometry(1.85, 0.72, 4.15, 2, 0.12);
      const body = new THREE.Mesh(bodyGeo, mat);
      body.position.y = 0.64;
      body.castShadow = !this.isMobile;
      car.add(body);
      const cabGeo = this.isMobile
        ? new THREE.BoxGeometry(1.62, 0.62, 2.05)
        : new RoundedBoxGeometry(1.62, 0.62, 2.05, 2, 0.12);
      const cabin = new THREE.Mesh(cabGeo, mat);
      cabin.position.set(0, 1.22, -0.18);
      car.add(cabin);
      const wind = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.46, 2.12), glassMat);
      wind.position.set(0, 1.2, -0.18);
      car.add(wind);
      [[-0.86, 1.22], [0.86, 1.22], [-0.86, -1.22], [0.86, -1.22]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10), tireMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.32, wz);
        car.add(w);
      });
      [-0.6, 0.6].forEach((lx) => {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), headLightMat);
        hl.position.set(lx, 0.72, 2.09);
        car.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.06), tailLightMat);
        tl.position.set(lx, 0.72, -2.09);
        car.add(tl);
      });
      return car;
    };

    const streetLen = 68;
    const roadW = 10.6;
    const sidewalkW = 2.15;

    CITY_HUBS.forEach((city, ci) => {
      const acceptedAngles: number[] = [];
      for (let i = 0; i < 12; i++) {
        if (acceptedAngles.length >= 3) break;
        const angle = (i / 12) * Math.PI * 2 + ci * 0.37;
        if (acceptedAngles.some((a) => Math.abs(Math.atan2(Math.sin(angle - a), Math.cos(angle - a))) < 1.15)) {
          continue;
        }
        const dx = Math.sin(angle);
        const dz = Math.cos(angle);
        const startR = city.plazaRadius - 2.0;

        let blocked = false;
        for (const probeR of [startR + 14, startR + 30, startR + 48, startR + 64]) {
          const px = city.x + dx * probeR;
          const pz = city.z + dz * probeR;
          if (getNearestRoadInfo(px, pz).distance < ROAD_HALF_WIDTH + 10.5) {
            blocked = true;
            break;
          }
          if (isOnDepotApron(px, pz)) {
            blocked = true;
            break;
          }
          if (isNearAnyTunnel(px, pz, 20)) {
            blocked = true;
            break;
          }
          if (this.landmarkFootprints.some((fp) => Math.hypot(px - fp.x, pz - fp.z) < fp.r + 12.5)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        acceptedAngles.push(angle);

        const midR = startR + streetLen * 0.5;
        const sx = city.x + dx * midR;
        const sz = city.z + dz * midR;
        const gY = Math.max(
          getTerrainHeight(city.x + dx * (startR + 6), city.z + dz * (startR + 6)),
          getTerrainHeight(sx, sz),
          0
        );
        const streetY = Math.max(0.08, gY + 0.08);

        const stGroup = new THREE.Group();
        stGroup.position.set(sx, streetY, sz);
        stGroup.rotation.y = angle;

        // Grounded road foundation pad so sloping terrain never creates floating gaps
        const roadDeck = new THREE.Mesh(new THREE.BoxGeometry(roadW, 1.4, streetLen), asphaltMat);
        roadDeck.position.y = -0.68;
        roadDeck.receiveShadow = true;
        stGroup.add(roadDeck);

        // Raised concrete sidewalks on both sides
        [-1, 1].forEach((side) => {
          const walk = new THREE.Mesh(
            new THREE.BoxGeometry(sidewalkW, 1.65, streetLen - 1.5),
            sidewalkMat
          );
          walk.position.set(side * (roadW * 0.5 + sidewalkW * 0.5), -0.58, 0);
          walk.receiveShadow = true;
          stGroup.add(walk);
        });

        // Edge lines + dashed center divider
        [-roadW * 0.44, roadW * 0.44].forEach((ex) => {
          const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.16, streetLen - 6), stripeMat);
          edge.rotation.x = -Math.PI / 2;
          edge.position.set(ex, 0.04, 1.2);
          stGroup.add(edge);
        });
        for (let d = -streetLen * 0.34; d < streetLen * 0.46; d += 7.5) {
          const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 3.2), stripeMat);
          dash.rotation.x = -Math.PI / 2;
          dash.position.set(0, 0.045, d);
          stGroup.add(dash);
        }

        // Crisp Zebra Crosswalk (Yaya Geçidi) at the roundabout junction
        const crossZ = -streetLen * 0.5 + 5.8;
        for (let cx = -roadW * 0.38; cx <= roadW * 0.38; cx += 1.15) {
          const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 3.4), stripeMat);
          bar.rotation.x = -Math.PI / 2;
          bar.position.set(cx, 0.05, crossZ);
          stGroup.add(bar);
        }

        // Streetlamp poles with warm-white glowing luminaires along sidewalks
        [-18, 2, 22].forEach((lz, li) => {
          const side = li % 2 === 0 ? -1 : 1;
          const poleX = side * (roadW * 0.5 + 0.9);
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.2, 6), poleMat);
          pole.position.set(poleX, 3.02, lz);
          stGroup.add(pole);
          const arm = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 0.16), poleMat);
          arm.position.set(poleX - side * 0.72, 6.04, lz);
          stGroup.add(arm);
          const head = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.28), lampMat);
          head.position.set(poleX - side * 1.25, 5.94, lz);
          stGroup.add(head);
        });

        // Grounded parked cars tucked neatly along the curbs
        const parkSlots = [
          { side: -1, z: -8 },
          { side: 1, z: 6 },
          { side: -1, z: 18 },
        ];
        parkSlots.forEach((slot, pi) => {
          const carMat = carMats[(ci * 3 + i + pi) % carMats.length];
          const car = buildParkedCar(carMat);
          car.position.set(slot.side * (roadW * 0.32), 0.02, slot.z);
          if (slot.side < 0) car.rotation.y = Math.PI;
          stGroup.add(car);
        });

        this.mergeStaticGroupByMaterial(stGroup);
        this.scene.add(stGroup);
        this.registerMobileCullGroup(stGroup, sx, sz, 450);
        // Reserve street corridor generously and keep terrain flat beneath side streets
        const flatPadStreet = this.isMobile ? 46 : 26;
        for (const rOff of [startR + 12, startR + 28, startR + 44, startR + 60]) {
          const fx = city.x + dx * rOff;
          const fz = city.z + dz * rOff;
          this.landmarkFootprints.push({ x: fx, z: fz, r: 12.5 });
          registerFlatTerrainZone(fx, fz, 14 + flatPadStreet);
        }
      }
    });
  }

  private buildRoadsidePlaces(): void {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.38, metalness: 0.55 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.62 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
    const glassMat = this.isMobile
      ? new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.14, metalness: 0.25, transparent: true, opacity: 0.72 })
      : new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.2, clearcoat: 0.9, transparent: true, opacity: 0.72 });
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.9 });
    const warmWallMat = new THREE.MeshStandardMaterial({ color: 0xf1e7d5, roughness: 0.82 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.86 });
    const roofSlateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.3 });
    const awningRedMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.75 });
    const awningGreenMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.75 });
    const awningAmberMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.75 });
    const greenLedMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const hgsBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.3 });
    const hgsSignMat = new THREE.MeshBasicMaterial({
      map: createStationSignTexture('HGS · OGS', 'OTOMATİK GEÇİŞ GİŞESİ', '#fef08a', '#1e3a8a'),
    });
    const molaSignMat = new THREE.MeshBasicMaterial({
      map: createStationSignTexture('MOLA · ÇAY & KAHVE', 'DİNLENME TESİSİ • 24 SAAT', '#fef3c7', '#14532d'),
    });
    const marketSignMat = new THREE.MeshBasicMaterial({
      map: createStationSignTexture('MARKET', 'GIDA & İÇECEK', '#fde047', '#0f766e'),
    });
    const lokantaSignMat = new THREE.MeshBasicMaterial({
      map: createStationSignTexture('LOKANTA', 'EV YEMEKLERİ & IZGARA', '#fef08a', '#991b1b'),
    });
    const otelSignMat = new THREE.MeshBasicMaterial({
      map: createStationSignTexture('OTEL', 'KONAKLAMA & OTOPARK', '#e0f2fe', '#1e3a8a'),
    });
    const caySignMat = new THREE.MeshBasicMaterial({
      map: createStationSignTexture('ÇAY BAHÇESİ', 'TAZE ÇAY & BÖREK', '#dcfce7', '#166534'),
    });
    const shopSignMats = [marketSignMat, lokantaSignMat, otelSignMat, caySignMat];
    const shopAwningMats = [awningGreenMat, awningRedMat, hgsBlueMat, awningAmberMat];
    const shopWallPalette = [0xf8fafc, 0xfef3c7, 0xe2e8f0, 0xfce7f3];
    const umbrellaPalette = [0xdc2626, 0x0284c7, 0x16a34a, 0xd97706];

    // 1. HGS / OGS Toll Plazas (booths on outer edges & slim median so wide lanes stay clear for trailers!)
    const tollPlacements = TOLL_PLACEMENTS;
    for (const tp of tollPlacements) {
      const s = getSegmentSampleAtT(tp.segmentId, tp.t);
      const tg = new THREE.Group();
      tg.position.set(s.x, 0.06, s.z);
      tg.rotation.y = s.heading;

      // Overhead steel gantry canopy spanning the whole highway
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 5.8, 1.35, 6.2), hgsBlueMat);
      canopy.position.set(0, 6.8, 0);
      tg.add(canopy);
      const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 2 + 6.2, 0.28, 6.5), steelMat);
      roofTrim.position.set(0, 7.55, 0);
      tg.add(roofTrim);

      // Front & rear HGS/OGS signs
      const signF = new THREE.Mesh(new THREE.PlaneGeometry(16.0, 1.9), hgsSignMat);
      signF.position.set(0, 6.85, 3.16);
      tg.add(signF);
      const signB = signF.clone();
      signB.position.z = -3.16;
      signB.rotation.y = Math.PI;
      tg.add(signB);

      // Glowing green pass arrows above both driving lanes
      [-LANE_OFFSET, LANE_OFFSET].forEach((lx) => {
        [3.18, -3.18].forEach((lz) => {
          const arrow = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 0.14), greenLedMat);
          arrow.position.set(lx, 5.72, lz);
          tg.add(arrow);
        });
      });

      // Outer support columns + toll booths & slim central median island booth
      const islandPositions = [-(ROAD_HALF_WIDTH + 1.4), 0, ROAD_HALF_WIDTH + 1.4];
      islandPositions.forEach((ix, idx) => {
        const isCenter = idx === 1;
        const islW = isCenter ? 1.15 : 2.2;
        const island = new THREE.Mesh(new THREE.BoxGeometry(islW, 0.34, 8.2), concreteMat);
        island.position.set(ix, 0.17, 0);
        tg.add(island);

        const col = new THREE.Mesh(new THREE.BoxGeometry(isCenter ? 0.38 : 0.56, 6.8, 0.56), steelMat);
        col.position.set(ix, 3.4, -2.0);
        tg.add(col);
        const col2 = col.clone();
        col2.position.z = 2.0;
        tg.add(col2);

        // Toll booth kiosk with glass windows
        const bW = isCenter ? 0.96 : 1.7;
        const booth = new THREE.Mesh(new THREE.BoxGeometry(bW, 2.75, 2.8), steelMat);
        booth.position.set(ix, 1.55, 0);
        tg.add(booth);
        const win = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.06, 1.05, 1.9), glassMat);
        win.position.set(ix, 2.05, 0);
        tg.add(win);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.25, 0.22, 3.1), darkSteelMat);
        cap.position.set(ix, 3.0, 0);
        tg.add(cap);
      });

      // Animated dual HGS toll barrier arms (in tollSkipSet so mergeStaticGroupByMaterial leaves pivots intact)
      const tollSkipSet = new Set<THREE.Object3D>();
      const boomLen = ROAD_HALF_WIDTH - 0.72;
      const boomRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
      const boomWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
      const statusLampMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.4,
        roughness: 0.2,
      });

      const makeTollArm = (laneDir: -1 | 1): THREE.Group => {
        const pivot = new THREE.Group();
        pivot.position.set(laneDir * 0.62, 1.15, 0);
        const segs = 4;
        const segW = boomLen / segs;
        for (let bi = 0; bi < segs; bi++) {
          const piece = new THREE.Mesh(
            new THREE.BoxGeometry(segW, 0.11, 0.11),
            bi % 2 === 0 ? boomRedMat : boomWhiteMat
          );
          piece.position.set(laneDir * (segW * (bi + 0.5)), 0, 0);
          pivot.add(piece);
          tollSkipSet.add(piece);
        }
        tg.add(pivot);
        tollSkipSet.add(pivot);
        return pivot;
      };
      const leftArm = makeTollArm(-1);
      const rightArm = makeTollArm(1);

      const indicatorBulb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.42, 0.35), statusLampMat);
      indicatorBulb.position.set(0, 4.95, 0);
      tg.add(indicatorBulb);
      tollSkipSet.add(indicatorBulb);

      this.mergeStaticGroupByMaterial(tg, tollSkipSet);
      this.scene.add(tg);
      this.registerMobileCullGroup(tg, s.x, s.z, 460);
      this.tollGates.push({
        segmentId: tp.segmentId,
        t: tp.t,
        x: s.x,
        z: s.z,
        fwdX: Math.sin(s.heading),
        fwdZ: Math.cos(s.heading),
        leftArm,
        rightArm,
        lampMat: statusLampMat,
        liftLeft: 0,
        liftRight: 0,
        passedCooldown: 0,
        paidRecentlyTimer: 0,
      });
      // Toll booth islands + center divider collider (driving lanes stay wide clear!)
      this.addLocalBoxCollider(s.x, s.z, s.heading, -(ROAD_HALF_WIDTH + 1.4), 0, 1.1, 4.1);
      this.addLocalBoxCollider(s.x, s.z, s.heading, 0, 0, 0.65, 4.1);
      this.addLocalBoxCollider(s.x, s.z, s.heading, ROAD_HALF_WIDTH + 1.4, 0, 1.1, 4.1);
    }

    // 2. Mola & Dinlenme Tesisleri (Roadside Rest Stop Cafes with awnings, picnic tables & parked trucks)
    const restStops = REST_STOP_DEFS;
    restStops.forEach((rs, rIdx) => {
      const s = getSegmentSampleAtT(rs.segmentId, rs.t);
      const lateral = rs.side * (ROAD_HALF_WIDTH + 15.5);
      const rx = s.x + s.nx * lateral;
      const rz = s.z + s.nz * lateral;
      registerFlatTerrainZone(rx, rz, 24 + (this.isMobile ? 46 : 28));
      this.landmarkFootprints.push({ x: rx, z: rz, r: 22 });
      const ry = this.sampleMaxTerrainY(rx, rz, 14);
      const rg = new THREE.Group();
      rg.position.set(rx, Math.max(0.06, ry), rz);
      rg.rotation.y = s.heading;

      // Paved rest area apron linking beside the highway shoulder (deep skirt avoids floating corners)
      const pad = new THREE.Mesh(new THREE.BoxGeometry(19, 2.8, 34), apronMat);
      pad.position.y = -1.24;
      pad.receiveShadow = true;
      rg.add(pad);

      // Café main building offset away from road
      const backSign = rs.side; // +1 means highway is at -X, -1 means highway is at +X
      const bldgX = backSign * 4.2;
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.4, 16), warmWallMat);
      bldg.position.set(bldgX, 2.2, 0);
      bldg.castShadow = true;
      rg.add(bldg);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.5, 17.2), roofSlateMat);
      roof.position.set(bldgX, 4.6, 0);
      rg.add(roof);

      // Storefront glass & awning facing the highway
      const frontX = bldgX - backSign * 3.65;
      const shopWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.2, 12.2), glassMat);
      shopWin.position.set(frontX, 1.55, 0);
      rg.add(shopWin);

      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 15.0), awningGreenMat);
      awning.position.set(frontX - backSign * 1.25, 3.3, 0);
      awning.rotation.z = backSign * 0.18;
      rg.add(awning);

      // Mola roof sign facing highway & oncoming traffic
      const signFace = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 2.0), molaSignMat);
      signFace.position.set(frontX - backSign * 0.4, 5.85, 0);
      signFace.rotation.y = backSign > 0 ? -Math.PI / 2 : Math.PI / 2;
      rg.add(signFace);

      // Outdoor wooden picnic tables + umbrellas on terrace
      [-4.2, 0, 4.2].forEach((tz, ti) => {
        const tx = frontX - backSign * 2.2;
        const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 2.1), woodMat);
        tableTop.position.set(tx, 0.78, tz);
        rg.add(tableTop);
        [-0.55, 0.55].forEach((lx) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.78, 1.8), woodMat);
          leg.position.set(tx + lx, 0.39, tz);
          rg.add(leg);
        });
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), darkSteelMat);
        pole.position.set(tx, 1.3, tz);
        rg.add(pole);
        const umb = new THREE.Mesh(
          new THREE.ConeGeometry(1.65, 0.58, 8),
          new THREE.MeshStandardMaterial({ color: umbrellaPalette[(rIdx + ti) % umbrellaPalette.length], roughness: 0.7 })
        );
        umb.position.set(tx, 2.68, tz);
        rg.add(umb);
      });

      // Parked resting box truck in side bay
      const truckG = new THREE.Group();
      const boxMesh = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.9, 6.2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 }));
      boxMesh.position.set(0, 2.05, -0.8);
      truckG.add(boxMesh);
      const cabMesh = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.35, 2.1), new THREE.MeshStandardMaterial({ color: rIdx % 2 === 0 ? 0x1d4ed8 : 0xb91c1c, roughness: 0.35, metalness: 0.4 }));
      cabMesh.position.set(0, 1.78, 3.4);
      truckG.add(cabMesh);
      [-1.05, 1.05].forEach((wx) => {
        [-2.8, 0.8, 3.2].forEach((wz) => {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.32, 10), darkSteelMat);
          wh.rotation.z = Math.PI / 2;
          wh.position.set(wx, 0.46, wz);
          truckG.add(wh);
        });
      });
      truckG.position.set(-backSign * 4.5, 0.14, 12.2);
      rg.add(truckG);

      // Warm terrace lamp posts
      [-8, 8].forEach((lz) => {
        const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 4.8, 6), darkSteelMat);
        lp.position.set(frontX - backSign * 3.8, 2.4, lz);
        rg.add(lp);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
        bulb.position.set(frontX - backSign * 3.8, 4.9, lz);
        rg.add(bulb);
      });

      this.mergeStaticGroupByMaterial(rg);
      this.scene.add(rg);
      this.registerMobileCullGroup(rg, rx, rz, 460);
      this.restStopPositions.push({ x: rx, z: rz });
      this.addLocalBoxCollider(rx, rz, s.heading, bldgX, 0, 3.8, 8.2);

      // Register pedestrian promenade along the terrace
      const walkLocalX = frontX - backSign * 3.6;
      const cosH = Math.cos(s.heading);
      const sinH = Math.sin(s.heading);
      this.pedestrianWalkways.push({
        x: rx + walkLocalX * cosH,
        y: Math.max(0.18, ry + 0.04),
        z: rz - walkLocalX * sinH,
        dirX: sinH,
        dirZ: cosH,
        span: 6.5,
      });
    });

    // 3. City Venue / Storefront Rows (Market, Lokanta, Otel, Çay Bahçesi) near all 7 province hubs
    CITY_HUBS.forEach((city, ci) => {
      let rowPlaced = false;
      for (let attempt = 0; attempt < 24 && !rowPlaced; attempt++) {
        const ang = ci * 0.95 + attempt * 0.36;
        const rad = city.plazaRadius + 24 + (attempt > 12 ? 18 : 0);
        const cx = city.x + Math.sin(ang) * rad;
        const cz = city.z + Math.cos(ang) * rad;
        if (getNearestRoadInfo(cx, cz).distance < ROAD_HALF_WIDTH + 18) continue;
        if (isOnDepotApron(cx, cz)) continue;
        if (isNearAnyTunnel(cx, cz, 24)) continue;
        if (this.landmarkFootprints.some((fp) => {
          // Ignore the city's own roundabout plaza circle when checking storefronts hugging the plaza rim
          if (Math.hypot(fp.x - city.x, fp.z - city.z) < 2) return false;
          return Math.hypot(cx - fp.x, cz - fp.z) < fp.r + 20;
        })) continue;

        registerFlatTerrainZone(cx, cz, 26 + (this.isMobile ? 48 : 30));
        this.landmarkFootprints.push({ x: cx, z: cz, r: 21 });
        const cy = this.sampleMaxTerrainY(cx, cz, 16);
        const faceHeading = Math.atan2(city.x - cx, city.z - cz);
        const rowG = new THREE.Group();
        rowG.position.set(cx, Math.max(0.08, cy + 0.04), cz);
        rowG.rotation.y = faceHeading;

        // Deep concrete sidewalk foundation apron in front of and beneath all shops (zero grass clipping!)
        const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(30.8, 2.8, 13.6), concreteMat);
        sidewalk.position.set(0, -1.21, 1.4);
        sidewalk.receiveShadow = true;
        rowG.add(sidewalk);

        const clearShopGlassMat = this.isMobile
          ? new THREE.MeshStandardMaterial({
              color: 0xe0f2fe,
              roughness: 0.1,
              metalness: 0.12,
              transparent: true,
              opacity: 0.28,
              depthWrite: false,
            })
          : new THREE.MeshPhysicalMaterial({
              color: 0xe0f2fe,
              roughness: 0.06,
              metalness: 0.1,
              transparent: true,
              opacity: 0.28,
              depthWrite: false,
            });
        const intWallMat = new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.88 });
        const intFloorMat = new THREE.MeshStandardMaterial({ color: 0xc2b29b, roughness: 0.78 });
        const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
        const tableClothMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.88 });
        const plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
        const shelfColors = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0xa855f7];
        const patronShirts = [0x2563eb, 0xdc2626, 0x0f766e, 0xd97706, 0x475569];
        const skinMatShop = new THREE.MeshStandardMaterial({ color: 0xddae87, roughness: 0.7 });
        const hairMatShop = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.9 });

        const addMiniSeatedPatron = (px: number, pz: number, rotY: number, shirtHex: number) => {
          const pg = new THREE.Group();
          pg.position.set(px, 0.22, pz);
          pg.rotation.y = rotY;
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.42), woodMat);
          seat.position.y = 0.22;
          pg.add(seat);
          const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.08), woodMat);
          back.position.set(0, 0.66, -0.18);
          pg.add(back);
          const torso = new THREE.Mesh(
            new THREE.BoxGeometry(0.36, 0.50, 0.24),
            new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.85 })
          );
          torso.position.set(0, 0.72, 0.02);
          pg.add(torso);
          const legs = new THREE.Mesh(
            new THREE.BoxGeometry(0.34, 0.16, 0.38),
            new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 })
          );
          legs.position.set(0, 0.48, 0.14);
          pg.add(legs);
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), skinMatShop);
          head.position.set(0, 1.12, 0.04);
          pg.add(head);
          const hair = new THREE.Mesh(new THREE.SphereGeometry(0.138, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMatShop);
          hair.position.set(0, 1.15, 0.03);
          pg.add(hair);
          rowG.add(pg);
        };

        for (let sIdx = 0; sIdx < 4; sIdx++) {
          const sx = -10.8 + sIdx * 7.2;
          const bH = sIdx === 2 ? 7.8 : 4.8; // Otel is taller 2-story!
          const wMat = new THREE.MeshStandardMaterial({ color: shopWallPalette[(ci + sIdx) % shopWallPalette.length], roughness: 0.78 });

          // Hollow 3D shop shell (back, left, right walls, upper fascia, floor) so real interior is visible through glass!
          const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.8, bH, 0.36), wMat);
          backWall.position.set(sx, bH * 0.5, -4.62);
          rowG.add(backWall);
          [-3.22, 3.22].forEach((sideX) => {
            const sideWall = new THREE.Mesh(new THREE.BoxGeometry(0.36, bH, 6.4), wMat);
            sideWall.position.set(sx + sideX, bH * 0.5, -1.6);
            rowG.add(sideWall);
          });
          const upperFascia = new THREE.Mesh(new THREE.BoxGeometry(6.8, bH - 2.65, 0.42), wMat);
          upperFascia.position.set(sx, 2.65 + (bH - 2.65) * 0.5, 1.54);
          rowG.add(upperFascia);
          const shopFloor = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.24, 6.2), intFloorMat);
          shopFloor.position.set(sx, 0.12, -1.55);
          rowG.add(shopFloor);
          const innerBack = new THREE.Mesh(new THREE.BoxGeometry(6.1, 3.2, 0.08), intWallMat);
          innerBack.position.set(sx, 1.75, -4.40);
          rowG.add(innerBack);

          // Upper story windows on Otel
          if (sIdx === 2) {
            [-1.8, 0, 1.8].forEach((wxOff) => {
              const uWin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.45, 0.12), glassMat);
              uWin.position.set(sx + wxOff, 5.4, 1.76);
              rowG.add(uWin);
              const uSill = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 0.24), concreteMat);
              uSill.position.set(sx + wxOff, 4.65, 1.8);
              rowG.add(uSill);
            });
          }

          // Warm hanging ceiling lamps inside every shop
          [-1.5, 1.5].forEach((lxOff) => {
            const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6), darkSteelMat);
            cord.position.set(sx + lxOff, 3.45, -1.3);
            rowG.add(cord);
            const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 0.22, 10), lampGlowMat);
            shade.position.set(sx + lxOff, 3.05, -1.3);
            rowG.add(shade);
          });

          // Distinct Real 3D Interiors per shop type!
          if (sIdx === 0) {
            // MARKET: colorful product shelves, beverage cooler, checkout counter & clerk
            [-2.2, 2.2].forEach((ox) => {
              const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.1, 3.4), darkSteelMat);
              shelf.position.set(sx + ox, 1.25, -2.0);
              rowG.add(shelf);
              for (let row = 0; row < 3; row++) {
                const goods = new THREE.Mesh(
                  new THREE.BoxGeometry(0.7, 0.36, 3.1),
                  new THREE.MeshStandardMaterial({ color: shelfColors[(row + ci) % shelfColors.length], roughness: 0.55 })
                );
                goods.position.set(sx + ox, 0.75 + row * 0.62, -2.0);
                rowG.add(goods);
              }
            });
            const cooler = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 0.65), glassMat);
            cooler.position.set(sx, 1.32, -4.05);
            rowG.add(cooler);
            const counter = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 0.65), woodMat);
            counter.position.set(sx, 0.68, -0.5);
            rowG.add(counter);
          } else if (sIdx === 1) {
            // LOKANTA: food display vitrin, 2 dining tables with red tablecloths, plates & seated diners!
            const vitrin = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 0.9), steelMat);
            vitrin.position.set(sx, 0.78, -3.65);
            rowG.add(vitrin);
            const vitrinGlass = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.65, 0.85), clearShopGlassMat);
            vitrinGlass.position.set(sx, 1.65, -3.65);
            rowG.add(vitrinGlass);
            [-1.45, 1.45].forEach((txOff, ti) => {
              const tblTop = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.08, 1.05), tableClothMat);
              tblTop.position.set(sx + txOff, 0.86, -0.85);
              rowG.add(tblTop);
              const tblLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.14), woodMat);
              tblLeg.position.set(sx + txOff, 0.5, -0.85);
              rowG.add(tblLeg);
              [-0.25, 0.25].forEach((po) => {
                const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.1, 0.03, 10), plateMat);
                plate.position.set(sx + txOff + po, 0.92, -0.85);
                rowG.add(plate);
              });
              addMiniSeatedPatron(sx + txOff, -1.6, 0, patronShirts[(ci + ti) % patronShirts.length]);
              addMiniSeatedPatron(sx + txOff, -0.1, Math.PI, patronShirts[(ci + ti + 2) % patronShirts.length]);
            });
          } else if (sIdx === 2) {
            // OTEL: reception desk, lounge sofa & warm lobby
            const desk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.05, 0.8), woodMat);
            desk.position.set(sx, 0.74, -3.2);
            rowG.add(desk);
            const sofa = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.7, 0.9), awningRedMat);
            sofa.position.set(sx - 1.2, 0.58, -0.75);
            rowG.add(sofa);
          } else {
            // ÇAY BAHÇESİ: counter, samovar, indoor tables + seated tea-drinking patrons!
            const bar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.98, 0.75), woodMat);
            bar.position.set(sx, 0.70, -3.55);
            rowG.add(bar);
            const samovar = new THREE.Mesh(
              new THREE.CylinderGeometry(0.2, 0.24, 0.55, 10),
              new THREE.MeshStandardMaterial({ color: 0xc26d2d, roughness: 0.28, metalness: 0.8 })
            );
            samovar.position.set(sx - 0.8, 1.45, -3.55);
            rowG.add(samovar);
            [-1.4, 1.4].forEach((txOff, ti) => {
              const tblTop = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.0), awningGreenMat);
              tblTop.position.set(sx + txOff, 0.86, -0.75);
              rowG.add(tblTop);
              const tblLeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.14), woodMat);
              tblLeg.position.set(sx + txOff, 0.5, -0.75);
              rowG.add(tblLeg);
              addMiniSeatedPatron(sx + txOff - 0.78, -0.75, Math.PI * 0.5, patronShirts[(ci + ti + 1) % patronShirts.length]);
              addMiniSeatedPatron(sx + txOff + 0.78, -0.75, -Math.PI * 0.5, patronShirts[(ci + ti + 3) % patronShirts.length]);
            });
          }

          // Roof overhang, clear front glass window frame, awning & signboard
          const shopRoof = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.42, 6.9), roofSlateMat);
          shopRoof.position.set(sx, bH + 0.16, -1.6);
          rowG.add(shopRoof);

          const winFrameTop = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.14, 0.18), darkSteelMat);
          winFrameTop.position.set(sx, 2.6, 1.56);
          rowG.add(winFrameTop);
          const winGlass = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.38, 0.06), clearShopGlassMat);
          winGlass.position.set(sx, 1.42, 1.56);
          rowG.add(winGlass);
          [-1.35, 1.35].forEach((mullX) => {
            const mull = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.4, 0.14), darkSteelMat);
            mull.position.set(sx + mullX, 1.42, 1.56);
            rowG.add(mull);
          });

          const awn = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.18, 2.0), shopAwningMats[sIdx % shopAwningMats.length]);
          awn.position.set(sx, 3.05, 2.5);
          awn.rotation.x = 0.22;
          rowG.add(awn);

          const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.18), shopSignMats[sIdx % shopSignMats.length]);
          sign.position.set(sx, 3.85, 1.78);
          rowG.add(sign);
        }

        // Benches & outdoor seated chatting patrons along sidewalk edge
        [-8.2, 8.2].forEach((bx, bi) => {
          const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.6), woodMat);
          bench.position.set(bx, 0.38, 5.2);
          rowG.add(bench);
          addMiniSeatedPatron(bx - 0.55, 5.2, 0, patronShirts[(ci + bi) % patronShirts.length]);
          addMiniSeatedPatron(bx + 0.55, 5.2, 0, patronShirts[(ci + bi + 2) % patronShirts.length]);
        });

        this.mergeStaticGroupByMaterial(rowG);
        this.scene.add(rowG);
        this.registerMobileCullGroup(rowG, cx, cz, 450);
        for (let sIdx = 0; sIdx < 4; sIdx++) {
          this.addLocalBoxCollider(cx, cz, faceHeading, -10.8 + sIdx * 7.2, -1.6, 3.45, 3.25);
        }

        // Register gentle standing/chatting spot (NO pacing back and forth!)
        const cosH = Math.cos(faceHeading);
        const sinH = Math.sin(faceHeading);
        const walkLocalZ = 3.8;
        this.pedestrianWalkways.push({
          x: cx + walkLocalZ * sinH,
          y: Math.max(0.22, cy + 0.04),
          z: cz + walkLocalZ * cosH,
          dirX: cosH,
          dirZ: -sinH,
          span: 0,
        });
        rowPlaced = true;
      }
    });
  }

  private buildTrafficSignalsAndPoliceRadars(): void {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.6 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.55, metalness: 0.3 });
    const stopLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.78 });

    // 1. Synchronized 3-Phase Highway Junction Traffic Signal Gantries
    const signalDefs: Array<{ segmentId: string; t: number; phaseOffset: number }> = [
      { segmentId: 'istanbul-kocaeli', t: 0.09, phaseOffset: 0 },
      { segmentId: 'kocaeli-ankara', t: 0.13, phaseOffset: 6.5 },
      { segmentId: 'eskisehir-ankara', t: 0.38, phaseOffset: 13.0 },
      { segmentId: 'tekirdag-istanbul', t: 0.72, phaseOffset: 4.0 },
      { segmentId: 'bursa-izmir', t: 0.32, phaseOffset: 10.5 },
    ];

    for (const def of signalDefs) {
      const s = getSegmentSampleAtT(def.segmentId, def.t);
      const sg = new THREE.Group();
      sg.position.set(s.x, 0.08, s.z);
      sg.rotation.y = s.heading;
      const skipSet = new Set<THREE.Object3D>();

      // White asphalt stop bars on both lanes
      [-LANE_OFFSET, LANE_OFFSET].forEach((lx) => {
        const stopLine = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WIDTH - 1.1, 0.55), stopLineMat);
        stopLine.rotation.x = -Math.PI / 2;
        stopLine.position.set(lx, 0.03, lx > 0 ? -4.2 : 4.2);
        sg.add(stopLine);
      });

      const redMats: THREE.MeshStandardMaterial[] = [];
      const yellowMats: THREE.MeshStandardMaterial[] = [];
      const greenMats: THREE.MeshStandardMaterial[] = [];

      ([-1, 1] as const).forEach((side) => {
        const postX = side * (ROAD_HALF_WIDTH + 1.2);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.2, 8), poleMat);
        post.position.set(postX, 3.1, 0);
        sg.add(post);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(ROAD_HALF_WIDTH * 0.9, 0.18, 0.18), poleMat);
        arm.position.set(side * (ROAD_HALF_WIDTH * 0.55), 5.95, 0);
        sg.add(arm);

        const box = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.55, 0.42), housingMat);
        box.position.set(side * LANE_OFFSET, 5.45, 0);
        sg.add(box);

        const makeLamp = (yOff: number, colHex: number) => {
          const mat = new THREE.MeshStandardMaterial({
            color: colHex,
            emissive: colHex,
            emissiveIntensity: 0.15,
            roughness: 0.2,
          });
          const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.48, 10), mat);
          bulb.rotation.x = Math.PI / 2;
          bulb.position.set(side * LANE_OFFSET, 5.45 + yOff, 0);
          sg.add(bulb);
          skipSet.add(bulb);
          return mat;
        };
        redMats.push(makeLamp(0.44, 0xef4444));
        yellowMats.push(makeLamp(0, 0xf59e0b));
        greenMats.push(makeLamp(-0.44, 0x22c55e));
        this.addLocalBoxCollider(s.x, s.z, s.heading, postX, 0, 0.4, 0.4);
      });

      this.mergeStaticGroupByMaterial(sg, skipSet);
      this.scene.add(sg);
      this.registerMobileCullGroup(sg, s.x, s.z, 360);
      this.trafficSignals.push({
        segmentId: def.segmentId,
        t: def.t,
        x: s.x,
        z: s.z,
        fwdX: Math.sin(s.heading),
        fwdZ: Math.cos(s.heading),
        phaseOffset: def.phaseOffset,
        state: 'green',
        redMats,
        yellowMats,
        greenMats,
        prevAlong: 0,
        violationCooldown: 0,
      });
    }

    // 2. Turkish Highway Police Patrol SUVs & Roadside Speed Radar Checkpoints
    const radarDefs: Array<{ segmentId: string; t: number; side: 1 | -1; speedLimitKmh: number }> = [
      { segmentId: 'tekirdag-istanbul', t: 0.42, side: 1, speedLimitKmh: 90 },
      { segmentId: 'istanbul-kocaeli', t: 0.44, side: -1, speedLimitKmh: 90 },
      { segmentId: 'kocaeli-ankara', t: 0.50, side: 1, speedLimitKmh: 85 },
      { segmentId: 'kocaeli-bursa', t: 0.58, side: -1, speedLimitKmh: 90 },
      { segmentId: 'bursa-izmir', t: 0.62, side: 1, speedLimitKmh: 90 },
    ];

    const whiteBodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.3 });
    const navyMat = new THREE.MeshStandardMaterial({ color: 0x0f2759, roughness: 0.32, metalness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.7 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 });
    const radarBoxMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.45 });
    const policeSignMat = new THREE.MeshBasicMaterial({
      map: createStationSignTexture('POLİS RADAR', 'HIZ KONTROLÜ', '#fef08a', '#0f2759'),
    });
    const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.86 });

    for (const rd of radarDefs) {
      const s = getSegmentSampleAtT(rd.segmentId, rd.t);
      const lat = rd.side * (ROAD_HALF_WIDTH + 4.4);
      const rx = s.x + s.nx * lat;
      const rz = s.z + s.nz * lat;
      registerFlatTerrainZone(rx, rz, 14);

      const pg = new THREE.Group();
      pg.position.set(rx, Math.max(0.06, this.sampleMaxTerrainY(rx, rz, 6)), rz);
      pg.rotation.y = s.heading;
      const skipSet = new Set<THREE.Object3D>();

      const pad = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 12.0), asphaltMat);
      pad.position.set(0, -0.4, 0);
      pg.add(pad);

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.72, 4.7), whiteBodyMat);
      chassis.position.set(0, 0.68, 0);
      pg.add(chassis);
      const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.24, 2.2), navyMat);
      hoodStripe.position.set(0, 0.74, 1.25);
      pg.add(hoodStripe);
      const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(2.09, 0.26, 2.8), navyMat);
      sideStripe.position.set(0, 0.72, -0.5);
      pg.add(sideStripe);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.66, 2.35), whiteBodyMat);
      cabin.position.set(0, 1.32, -0.35);
      pg.add(cabin);
      const windows = new THREE.Mesh(new THREE.BoxGeometry(1.91, 0.50, 2.15), glassMat);
      windows.position.set(0, 1.34, -0.35);
      pg.add(windows);

      [-0.96, 0.96].forEach((wx) => {
        [-1.45, 1.45].forEach((wz) => {
          const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 10), tireMat);
          wh.rotation.z = Math.PI / 2;
          wh.position.set(wx, 0.38, wz);
          pg.add(wh);
        });
      });

      // Roof Red / Blue LED Strobe Lightbar (excluded from merge so strobes flash smoothly!)
      const redStrobeMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xff1e1e,
        emissiveIntensity: 2.2,
        roughness: 0.15,
      });
      const blueStrobeMat = new THREE.MeshStandardMaterial({
        color: 0x3b82f6,
        emissive: 0x2563eb,
        emissiveIntensity: 0.2,
        roughness: 0.15,
      });
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.08, 0.28), housingMat);
      barBase.position.set(0, 1.69, -0.2);
      pg.add(barBase);
      const barRed = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.24), redStrobeMat);
      barRed.position.set(-0.34, 1.75, -0.2);
      pg.add(barRed);
      skipSet.add(barRed);
      const barBlue = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.24), blueStrobeMat);
      barBlue.position.set(0.34, 1.75, -0.2);
      pg.add(barBlue);
      skipSet.add(barBlue);

      // Tripod Speed Radar Camera & RADAR warning sign beside cruiser
      const triLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 1.35, 6), housingMat);
      triLeg.position.set(-rd.side * 1.45, 0.68, 3.2);
      pg.add(triLeg);
      const radHead = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.48), radarBoxMat);
      radHead.position.set(-rd.side * 1.45, 1.45, 3.2);
      pg.add(radHead);
      const radPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6), poleMat);
      radPost.position.set(-rd.side * 1.45, 1.15, -3.8);
      pg.add(radPost);
      const radSignF = new THREE.Mesh(new THREE.PlaneGeometry(1.65, 0.72), policeSignMat);
      radSignF.position.set(-rd.side * 1.45, 2.45, -3.78);
      pg.add(radSignF);
      const radSignB = radSignF.clone();
      radSignB.position.z = -3.82;
      radSignB.rotation.y = Math.PI;
      pg.add(radSignB);

      this.mergeStaticGroupByMaterial(pg, skipSet);
      this.scene.add(pg);
      this.registerMobileCullGroup(pg, rx, rz, 420);
      this.addLocalBoxCollider(rx, rz, s.heading, 0, 0, 1.15, 2.45);
      this.policeRadars.push({
        segmentId: rd.segmentId,
        t: rd.t,
        x: rx,
        z: rz,
        speedLimitKmh: rd.speedLimitKmh,
        redStrobeMat,
        blueStrobeMat,
        cooldown: 0,
        finedRecentlyTimer: 0,
      });
    }
  }

  private createPersonMesh(shirtHex: number, pantsHex: number, hasVest: boolean, hasCap: boolean): Omit<NpcPerson, 'baseX' | 'baseY' | 'baseZ' | 'dirX' | 'dirZ' | 'span' | 'speed' | 'phase' | 'isWorker' | 'baseHeading'> {
    if (!this.personGeos) {
      this.personGeos = {
        leg: new THREE.BoxGeometry(0.18, 0.72, 0.20),
        shoe: new THREE.BoxGeometry(0.19, 0.12, 0.30),
        torso: new THREE.BoxGeometry(0.46, 0.58, 0.26),
        stripe: new THREE.BoxGeometry(0.48, 0.08, 0.28),
        sleeve: new THREE.BoxGeometry(0.14, 0.32, 0.14),
        forearm: new THREE.BoxGeometry(0.12, 0.32, 0.12),
        head: new THREE.BoxGeometry(0.28, 0.30, 0.28),
        topCap: new THREE.BoxGeometry(0.30, 0.12, 0.30),
        topHair: new THREE.BoxGeometry(0.30, 0.10, 0.30),
        brim: new THREE.BoxGeometry(0.28, 0.04, 0.14),
      };
    }
    if (!this.personSharedMats) {
      this.personSharedMats = {
        skin: new THREE.MeshStandardMaterial({ color: 0xe0ac84, roughness: 0.68 }),
        shoe: new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.9 }),
        hair: new THREE.MeshStandardMaterial({ color: 0x2a1f18, roughness: 0.9 }),
        vest: new THREE.MeshStandardMaterial({ color: 0x84cc16, emissive: 0x4d7c0f, emissiveIntensity: 0.25, roughness: 0.55 }),
        stripe: new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 }),
        capYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 }),
        capDark: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }),
      };
    }
    const getColorMat = (prefix: 's' | 'p', hex: number, roughness: number) => {
      const key = `${prefix}_${hex}`;
      let mat = this.personColorMats.get(key);
      if (!mat) {
        mat = new THREE.MeshStandardMaterial({ color: hex, roughness });
        this.personColorMats.set(key, mat);
      }
      return mat;
    };

    const geos = this.personGeos;
    const shared = this.personSharedMats;
    const shirtMat = getColorMat('s', shirtHex, 0.85);
    const pantsMat = getColorMat('p', pantsHex, 0.88);
    const capMat = hasVest ? shared.capYellow : shared.capDark;

    const root = new THREE.Group();
    if (this.isMobile) root.visible = false;

    const aoDiscGeo = new THREE.PlaneGeometry(0.75, 0.75);
    aoDiscGeo.rotateX(-Math.PI / 2);
    const aoMat = new THREE.MeshBasicMaterial({
      color: 0x05070a,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const aoDisc = new THREE.Mesh(aoDiscGeo, aoMat);
    aoDisc.position.y = 0.012;
    root.add(aoDisc);

    // Legs pivoted at hip height (y = 0.82)
    const makeLeg = (ox: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(ox, 0.82, 0);
      const leg = new THREE.Mesh(geos.leg, pantsMat);
      leg.position.y = -0.36;
      pivot.add(leg);
      const shoe = new THREE.Mesh(geos.shoe, shared.shoe);
      shoe.position.set(0, -0.76, 0.05);
      pivot.add(shoe);
      root.add(pivot);
      return pivot;
    };
    const leftLeg = makeLeg(-0.12);
    const rightLeg = makeLeg(0.12);

    // Torso
    const torso = new THREE.Mesh(geos.torso, hasVest ? shared.vest : shirtMat);
    torso.position.y = 1.12;
    root.add(torso);
    if (hasVest) {
      const stripe = new THREE.Mesh(geos.stripe, shared.stripe);
      stripe.position.y = 1.02;
      root.add(stripe);
    }

    // Arms pivoted at shoulder height (y = 1.36)
    const makeArm = (ox: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(ox, 1.36, 0);
      const sleeve = new THREE.Mesh(geos.sleeve, shirtMat);
      sleeve.position.y = -0.15;
      pivot.add(sleeve);
      const forearm = new THREE.Mesh(geos.forearm, shared.skin);
      forearm.position.y = -0.44;
      pivot.add(forearm);
      root.add(pivot);
      return pivot;
    };
    const leftArm = makeArm(-0.31);
    const rightArm = makeArm(0.31);

    // Head + hair/cap
    const head = new THREE.Mesh(geos.head, shared.skin);
    head.position.y = 1.59;
    root.add(head);
    const topPiece = new THREE.Mesh(hasCap ? geos.topCap : geos.topHair, hasCap ? capMat : shared.hair);
    topPiece.position.y = 1.75;
    root.add(topPiece);
    if (hasCap) {
      const brim = new THREE.Mesh(geos.brim, capMat);
      brim.position.set(0, 1.71, 0.17);
      root.add(brim);
    }

    return { root, leftLeg, rightLeg, leftArm, rightArm };
  }

  private buildPeople(): void {
    const shirtColors = [0x2563eb, 0xdc2626, 0x0f766e, 0xd97706, 0x7c3aed, 0xe11d48, 0x334155, 0x0284c7];
    const pantsColors = [0x1e293b, 0x334155, 0x3f6212, 0x4b5563, 0x1e3a8a];

    const addNpc = (
      x: number,
      y: number,
      z: number,
      heading: number,
      shirtHex: number,
      pantsHex: number,
      hasVest: boolean,
      hasCap: boolean,
      isWorker: boolean,
      dirX = 0,
      dirZ = 1,
      span = 0,
      speed = 0,
      phase = 0
    ) => {
      const mesh = this.createPersonMesh(shirtHex, pantsHex, hasVest, hasCap);
      mesh.root.position.set(x, y, z);
      mesh.root.rotation.y = heading;
      this.scene.add(mesh.root);
      this.npcs.push({
        ...mesh,
        baseX: x,
        baseY: y,
        baseZ: z,
        dirX,
        dirZ,
        span,
        speed,
        phase,
        isWorker,
        baseHeading: heading,
      });
    };

    // 1. High-vis vest attendants at every Fuel Station
    FUEL_STATIONS.forEach((st, i) => {
      const cosH = Math.cos(st.pos.heading);
      const sinH = Math.sin(st.pos.heading);
      [-2.2, 2.2].forEach((lz, wi) => {
        const lx = -2.4;
        const wx = st.pos.x + lx * cosH + lz * sinH;
        const wz = st.pos.z - lx * sinH + lz * cosH;
        addNpc(wx, 0.1, wz, st.pos.heading + Math.PI * 0.5, 0x1e3a8a, 0x1e293b, true, true, true, 0, 0, 0, 0, i * 1.3 + wi * 2.1);
      });
    });

    // 2. High-vis wash bay technicians at every Truck Wash Station
    WASH_STATIONS.forEach((st, i) => {
      const cosH = Math.cos(st.pos.heading);
      const sinH = Math.sin(st.pos.heading);
      [-6.5, 6.5].forEach((lz, wi) => {
        const lx = 3.2 * (wi === 0 ? -1 : 1);
        const wx = st.pos.x + lx * cosH + lz * sinH;
        const wz = st.pos.z - lx * sinH + lz * cosH;
        addNpc(wx, 0.1, wz, st.pos.heading + (wi === 0 ? 0.5 : -0.5), 0x0284c7, 0x1e293b, true, true, true, 0, 0, 0, 0, i * 1.9 + wi * 1.7);
      });
    });

    // 3. Logistics workers near all 7 city delivery bays
    CITY_HUBS.forEach((city, ci) => {
      const cosH = Math.cos(city.bayPos.heading);
      const sinH = Math.sin(city.bayPos.heading);
      [-8, 8].forEach((lz, wi) => {
        const lx = -8.5;
        const wx = city.bayPos.x + lx * cosH + lz * sinH;
        const wz = city.bayPos.z - lx * sinH + lz * cosH;
        addNpc(
          wx,
          0.1,
          wz,
          city.bayPos.heading + Math.PI * 0.5,
          shirtColors[(ci + wi) % shirtColors.length],
          0x1e293b,
          true,
          true,
          true,
          sinH,
          cosH,
          wi === 0 ? 3.2 : 0,
          wi === 0 ? 0.65 : 0,
          ci * 1.1 + wi * 2.4
        );
      });
    });

    // 4. Natural chatting pairs outside city storefronts & Mola terraces (stationary — NO robotic pacing back & forth!)
    this.pedestrianWalkways.forEach((w, wi) => {
      const pairCount = 2;
      for (let k = 0; k < pairCount; k++) {
        const offsetAlong = k === 0 ? -3.4 : 3.4;
        const shirtA = shirtColors[(wi * 3 + k * 2) % shirtColors.length];
        const pantsA = pantsColors[(wi + k) % pantsColors.length];
        const shirtB = shirtColors[(wi * 3 + k * 2 + 1) % shirtColors.length];
        const pantsB = pantsColors[(wi + k + 1) % pantsColors.length];
        const baseX = w.x + w.dirX * offsetAlong;
        const baseZ = w.z + w.dirZ * offsetAlong;
        const faceH = Math.atan2(w.dirX, w.dirZ);
        addNpc(baseX - w.dirX * 0.48, w.y, baseZ - w.dirZ * 0.48, faceH, shirtA, pantsA, false, k % 2 === 0, false, 0, 0, 0, 0, wi + k * 1.6);
        addNpc(baseX + w.dirX * 0.48, w.y, baseZ + w.dirZ * 0.48, faceH + Math.PI, shirtB, pantsB, false, false, false, 0, 0, 0, 0, wi + k * 2.4 + 0.8);
      }
    });
  }

  private buildNeighborhoodsAndParks(): void {
    const lawnMat = new THREE.MeshStandardMaterial({ color: 0x3f8f3b, roughness: 0.94 });
    const pitchMat = new THREE.MeshStandardMaterial({ color: 0x22753a, roughness: 0.9 });
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const pathMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.88 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.7 });
    const slideMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 });
    const roofTileMat = new THREE.MeshStandardMaterial({ color: 0xa1412b, roughness: 0.84 });
    const aptPalette = [0xfde68a, 0xfecaca, 0xbfdbfe, 0xfef3c7, 0xe9d5ff, 0xf5f0e6];
    const parkedCarColors = [0xdc2626, 0x2563eb, 0xf8fafc, 0x475569, 0xeab308, 0x0f766e];
    const kidShirts = [0xef4444, 0x3b82f6, 0xfacc15, 0x10b981, 0xf97316, 0xec4899];
    const kidPants = [0x1e293b, 0x1e3a8a, 0x334155, 0x78350f];
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });

    // Place a vibrant Mahalle (residential apartments + green park + soccer pitch + kids playing) near EVERY city!
    CITY_HUBS.forEach((city, ci) => {
      let placed = false;
      for (let attempt = 0; attempt < 48 && !placed; attempt++) {
        const ang = ci * 1.15 + 1.8 + attempt * 0.34;
        const rad = city.plazaRadius + 82 + Math.floor(attempt / 16) * 28;
        const nx = city.x + Math.sin(ang) * rad;
        const nz = city.z + Math.cos(ang) * rad;
        const faceH = Math.atan2(city.x - nx, city.z - nz);
        const cosH = Math.cos(faceH);
        const sinH = Math.sin(faceH);
        const toWorld = (lx: number, lz: number) => ({
          x: nx + lx * cosH + lz * sinH,
          z: nz - lx * sinH + lz * cosH,
        });
        const cornersClear = [
          [0, 0],
          [-24, -20],
          [24, -20],
          [-24, 18],
          [24, 18],
        ].every(([lx, lz]) => {
          const wp = toWorld(lx, lz);
          const ri = getNearestRoadInfo(wp.x, wp.z);
          return ri.distance >= ROAD_HALF_WIDTH + 12 && !isOnDepotApron(wp.x, wp.z) && !isNearAnyTunnel(wp.x, wp.z, 26);
        });
        if (!cornersClear) continue;
        if (this.landmarkFootprints.some((fp) => Math.hypot(nx - fp.x, nz - fp.z) < fp.r + 32)) continue;
        this.landmarkFootprints.push({ x: nx, z: nz, r: 32 });

        const ny = getTerrainHeight(nx, nz);
        const minParkY = Math.min(
          ny,
          getTerrainHeight(nx - 24, nz - 20),
          getTerrainHeight(nx + 24, nz - 20),
          getTerrainHeight(nx - 24, nz + 18),
          getTerrainHeight(nx + 24, nz + 18)
        );

        const mg = new THREE.Group();
        mg.position.set(nx, Math.max(0.05, ny - 0.12), nz);
        mg.rotation.y = faceH;

        // 1. Lush Neighborhood Park Lawn with deep terrain-skirting foundation so zero corners float on slopes!
        const skirtH = Math.max(2.6, ny - minParkY + 2.4);
        const lawn = new THREE.Mesh(new THREE.BoxGeometry(46, skirtH, 34), lawnMat);
        lawn.position.set(0, 0.16 - skirtH * 0.5, 0);
        lawn.receiveShadow = true;
        mg.add(lawn);

        const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(48, 0.20, 4.2), pathMat);
        sidewalk.position.set(0, 0.06, 15.2);
        mg.add(sidewalk);

        // Mini Soccer Pitch (Halı Saha / Mahalle Sahası) on left side
        const pitchX = -10.5;
        const pitchZ = 1.0;
        const pitch = new THREE.Mesh(new THREE.BoxGeometry(19, 0.06, 13), pitchMat);
        pitch.position.set(pitchX, 0.18, pitchZ);
        mg.add(pitch);
        const lineCenter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 12.6), lineMat);
        lineCenter.position.set(pitchX, 0.22, pitchZ);
        mg.add(lineCenter);
        const ring = new THREE.Mesh(new THREE.RingGeometry(1.9, 2.08, 20), lineMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pitchX, 0.225, pitchZ);
        mg.add(ring);

        // Twin Soccer Goals
        [-9.2, 9.2].forEach((gx) => {
          const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.1, 6), steelMat);
          postL.position.set(pitchX + gx, 1.2, pitchZ - 2.1);
          mg.add(postL);
          const postR = postL.clone();
          postR.position.z = pitchZ + 2.1;
          mg.add(postR);
          const cross = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.3, 6), steelMat);
          cross.rotation.x = Math.PI / 2;
          cross.position.set(pitchX + gx, 2.25, pitchZ);
          mg.add(cross);
        });

        // 2. Playground Area (Swing set + Yellow slide + Park benches) on right side
        const pgX = 11.5;
        const pgZ = 2.0;
        // Swing frame
        [-2.2, 2.2].forEach((sx) => {
          const legA = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), steelMat);
          legA.position.set(pgX + sx, 1.5, pgZ - 0.8);
          legA.rotation.x = 0.24;
          mg.add(legA);
          const legB = legA.clone();
          legB.position.z = pgZ + 0.8;
          legB.rotation.x = -0.24;
          mg.add(legB);
        });
        const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.8, 6), steelMat);
        topBar.rotation.z = Math.PI / 2;
        topBar.position.set(pgX, 2.95, pgZ);
        mg.add(topBar);
        // Swing seats
        [-0.9, 0.9].forEach((sx) => {
          const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.36), woodMat);
          seat.position.set(pgX + sx, 0.85, pgZ);
          mg.add(seat);
          const rope = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 0.04), steelMat);
          rope.position.set(pgX + sx, 1.9, pgZ);
          mg.add(rope);
        });
        // Yellow slide (Kaydırak)
        const slideTower = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.1, 1.5), steelMat);
        slideTower.position.set(pgX + 5.2, 1.15, pgZ - 1.5);
        mg.add(slideTower);
        const chute = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.14, 3.8), slideMat);
        chute.position.set(pgX + 5.2, 1.05, pgZ + 0.9);
        chute.rotation.x = 0.45;
        mg.add(chute);

        // Wooden park benches
        [-3, 3.5].forEach((bx) => {
          const bench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.48, 0.65), woodMat);
          bench.position.set(bx, 0.42, 10.5);
          mg.add(bench);
        });

        // 3. Detailed Turkish Neighborhood Apartment Blocks (windows, sills, doors, balcony railings, chimneys & solar panels)
        const aptWinMat = new THREE.MeshStandardMaterial({
          color: 0x334155,
          emissive: 0xfde68a,
          emissiveIntensity: 0.1,
          roughness: 0.25,
        });
        this.emissiveWindowMats.push(aptWinMat);
        const railMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.6 });
        const solarAptMat = new THREE.MeshStandardMaterial({ color: 0x0f2a52, roughness: 0.22, metalness: 0.7 });
        for (let ai = 0; ai < 3; ai++) {
          const ax = -15 + ai * 15;
          const aH = 10 + ((ci + ai) % 3) * 3.8;
          const aptMat = new THREE.MeshStandardMaterial({ color: aptPalette[(ci + ai) % aptPalette.length], roughness: 0.78 });
          const block = new THREE.Mesh(new THREE.BoxGeometry(11.5, aH, 9.5), aptMat);
          block.position.set(ax, aH * 0.5, -13.5);
          mg.add(block);
          const plinth = new THREE.Mesh(new THREE.BoxGeometry(11.9, 1.3, 9.9), pathMat);
          plinth.position.set(ax, 0.65, -13.5);
          mg.add(plinth);
          const roof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 2.8, 4), roofTileMat);
          roof.rotation.y = Math.PI * 0.25;
          roof.position.set(ax, aH + 1.3, -13.5);
          mg.add(roof);
          const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2.1, 0.9), roofTileMat);
          chimney.position.set(ax + 2.8, aH + 1.8, -14.8);
          mg.add(chimney);
          const solar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 1.4), solarAptMat);
          solar.position.set(ax - 2.4, aH + 1.65, -12.6);
          solar.rotation.x = 0.36;
          mg.add(solar);
          // Entrance door + small canopy
          const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.18), woodMat);
          door.position.set(ax, 1.15, -8.72);
          mg.add(door);
          const dCanopy = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.16, 1.1), railMat);
          dCanopy.position.set(ax, 2.45, -8.25);
          mg.add(dCanopy);
          const aptDoorWorld = toWorld(ax, -7.75);
          if (!isInsideBosphorusStrait(aptDoorWorld.x, aptDoorWorld.z, 12, 12)) {
            this.cityHouseDoors.push({
              cityId: city.id,
              x: aptDoorWorld.x,
              y: Math.max(0.05, ny),
              z: aptDoorWorld.z,
            });
          }
          // Windows & balconies with wrought-iron railings facing park
          const floors = Math.max(2, Math.floor(aH / 3.4));
          for (let fl = 1; fl < floors; fl++) {
            const wy = fl * 3.25 + 0.35;
            [-3.4, 3.4].forEach((wx) => {
              const win = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.5, 0.14), aptWinMat);
              win.position.set(ax + wx, wy, -8.72);
              mg.add(win);
              const sill = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 0.28), pathMat);
              sill.position.set(ax + wx, wy - 0.8, -8.68);
              mg.add(sill);
            });
            const balcFloor = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.35), pathMat);
            balcFloor.position.set(ax, wy - 0.82, -8.15);
            mg.add(balcFloor);
            const balcRail = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.82, 0.08), railMat);
            balcRail.position.set(ax, wy - 0.35, -7.52);
            mg.add(balcRail);
            const bDoor = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.0, 0.12), aptWinMat);
            bDoor.position.set(ax, wy + 0.1, -8.72);
            mg.add(bDoor);
          }
        }

        // Parked neighborhood cars beside sidewalk
        [-14, 14].forEach((cxOff, pki) => {
          const carG = new THREE.Group();
          const bodyM = new THREE.MeshStandardMaterial({ color: parkedCarColors[(ci + pki) % parkedCarColors.length], roughness: 0.3, metalness: 0.5 });
          const cBody = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.72, 4.1), bodyM);
          cBody.position.y = 0.62;
          carG.add(cBody);
          const cTop = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.58, 2.2), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15 }));
          cTop.position.set(0, 1.22, -0.2);
          carG.add(cTop);
          carG.position.set(cxOff, 0.12, 13.6);
          carG.rotation.y = Math.PI * 0.5;
          mg.add(carG);
        });

        this.mergeStaticGroupByMaterial(mg);
        this.scene.add(mg);
        this.registerMobileCullGroup(mg, nx, nz, 480);
        for (let ai = 0; ai < 3; ai++) {
          this.addLocalBoxCollider(nx, nz, faceH, -15 + ai * 15, -13.5, 6.0, 5.0);
        }

        // 4. Bouncing Soccer Ball + Energetic Playing Kids (smaller scale 0.68!)
        const ballWorld = toWorld(pitchX, pitchZ);
        const ballMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), ballMat);
        ballMesh.position.set(ballWorld.x, Math.max(0.28, ny + 0.45), ballWorld.z);
        this.scene.add(ballMesh);
        this.soccerBalls.push({
          mesh: ballMesh,
          centerX: ballWorld.x,
          centerY: Math.max(0.28, ny + 0.35),
          centerZ: ballWorld.z,
          rx: 5.5,
          rz: 3.6,
          phase: ci * 1.4,
        });

        for (let k = 0; k < 5; k++) {
          const person = this.createPersonMesh(
            kidShirts[(ci + k) % kidShirts.length],
            kidPants[(ci + k) % kidPants.length],
            false,
            k % 2 === 0
          );
          person.root.scale.setScalar(0.68);
          const isSoccerKid = k < 3;
          const localCx = isSoccerKid ? pitchX : pgX + (k === 3 ? -1.5 : 3.2);
          const localCz = isSoccerKid ? pitchZ : pgZ + 1.8;
          const wc = toWorld(localCx, localCz);
          const ky = Math.max(0.18, ny + 0.12);
          person.root.position.set(wc.x, ky, wc.z);
          this.scene.add(person.root);
          this.kids.push({
            person,
            centerX: wc.x,
            centerY: ky,
            centerZ: wc.z,
            radiusX: isSoccerKid ? 5.8 : 2.6,
            radiusZ: isSoccerKid ? 3.8 : 2.1,
            speed: isSoccerKid ? 0.95 + k * 0.18 : 0.72 + (k - 3) * 0.16,
            phase: k * 1.9 + ci * 0.8,
          });
        }

        placed = true;
      }
    });

    // Build authentic PBR + Blender-sculpted Turkish Neighborhood Bazaars (Kasap, Nalbur, Taş Fırın, Berber, Manav, Eczane)
    // + GPU-skinned citizens & Mosque Worshippers walking through courtyards into mosques!
    const maxAniso = Math.min(
      this.isLowEndMobile ? 2 : this.isMobile ? 4 : 8,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.bazaarToolkit = createNeighborhoodBazaarToolkit(maxAniso, this.isMobile);
    this.emissiveWindowMats.push(...this.bazaarToolkit.emissiveMaterials);

    this.mosquePlacements.forEach((mosque, idx) => {
      this.bazaarToolkit!.spawnMosqueWorshippers(this.scene, mosque, idx, this.cityHouseDoors);
    });

    CITY_HUBS.forEach((city, ci) => {
      let shopPlaced = false;
      for (let attempt = 0; attempt < 56 && !shopPlaced; attempt++) {
        const ang = ci * 1.45 + 0.55 + attempt * 0.28;
        const rad = city.plazaRadius + 52 + Math.floor(attempt / 18) * 24;
        const bx = city.x + Math.sin(ang) * rad;
        const bz = city.z + Math.cos(ang) * rad;
        if (isInsideBosphorusStrait(bx, bz, 36, 36)) continue;

        const faceH = Math.atan2(city.x - bx, city.z - bz);
        const cosH = Math.cos(faceH);
        const sinH = Math.sin(faceH);
        const toWorld = (lx: number, lz: number) => ({
          x: bx + lx * cosH + lz * sinH,
          z: bz - lx * sinH + lz * cosH,
        });
        const cornersClear = [
          [0, 0],
          [-16, -6],
          [16, -6],
          [-16, 8],
          [16, 8],
        ].every(([lx, lz]) => {
          const wp = toWorld(lx, lz);
          const ri = getNearestRoadInfo(wp.x, wp.z);
          return (
            ri.distance >= ROAD_HALF_WIDTH + 10 &&
            !isOnDepotApron(wp.x, wp.z) &&
            !isNearAnyTunnel(wp.x, wp.z, 24) &&
            !isInsideBosphorusStrait(wp.x, wp.z, 28, 28)
          );
        });
        if (!cornersClear) continue;
        if (this.landmarkFootprints.some((fp) => Math.hypot(bx - fp.x, bz - fp.z) < fp.r + 22)) continue;
        this.landmarkFootprints.push({ x: bx, z: bz, r: 22 });

        const by = getTerrainHeight(bx, bz);
        const minFloorY = Math.min(
          by,
          getTerrainHeight(bx - 16, bz - 6),
          getTerrainHeight(bx + 16, bz - 6),
          getTerrainHeight(bx - 16, bz + 8),
          getTerrainHeight(bx + 16, bz + 8)
        );
        const floorY = Math.max(0.08, by - 0.08);
        const rowG = this.bazaarToolkit!.buildBazaarRow({
          x: bx,
          y: floorY,
          z: bz,
          faceHeading: faceH,
          cityIndex: ci,
          minFloorY,
        });
        this.mergeStaticGroupByMaterial(rowG, this.bazaarToolkit!.dynamicObjects);
        this.scene.add(rowG);
        this.registerMobileCullGroup(rowG, bx, bz, 480);
        for (let sIdx = 0; sIdx < 4; sIdx++) {
          this.addLocalBoxCollider(bx, bz, faceH, -10.8 + sIdx * 7.2, -1.6, 3.4, 3.2);
        }
        this.bazaarToolkit!.spawnBazaarCitizens(this.scene, bx, floorY, bz, faceH, ci);
        shopPlaced = true;
      }
    });
  }

  private buildWindTurbines(): void {
    const towerMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38, metalness: 0.25 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.3 });
    const bladeGeo = new THREE.BoxGeometry(0.95, 19.5, 0.32);

    // Pre-build 1 merged rotor blade+nose geometry (4 -> 1 draw call per spinning turbine)
    const rotorParts: THREE.BufferGeometry[] = [];
    const noseSrc = new THREE.ConeGeometry(1.15, 2.8, 12);
    noseSrc.rotateX(Math.PI / 2);
    noseSrc.translate(0, 0, 0.9);
    rotorParts.push(noseSrc);
    const bladeMat4 = new THREE.Matrix4();
    const bladeArmMat4 = new THREE.Matrix4();
    const bladeLocalMat4 = new THREE.Matrix4();
    const bladeQuat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.16, 0));
    bladeLocalMat4.compose(new THREE.Vector3(0, 9.8, 0), bladeQuat, new THREE.Vector3(1, 1, 1));
    for (let b = 0; b < 3; b++) {
      const bPart = bladeGeo.clone();
      bladeArmMat4.makeRotationZ((b / 3) * Math.PI * 2);
      bladeMat4.multiplyMatrices(bladeArmMat4, bladeLocalMat4);
      bPart.applyMatrix4(bladeMat4);
      rotorParts.push(bPart);
    }
    const mergedRotorGeo = mergeGeometries(rotorParts, false);
    for (const rp of rotorParts) rp.dispose();
    bladeGeo.dispose();

    const windStaticGroup = new THREE.Group();

    // 14 iconic giant wind turbines (Rüzgar Gülleri) along rolling Turkish hills (inspired by ETS2 reference photo!)
    const placements: Array<[number, number]> = [
      [-640, -680], [-520, -700], [-360, -660], // Tekirdağ / Thrace ridge
      [-120, -620], [180, -610], [420, -580],   // Marmara / Bolu northern hills
      [680, -470], [880, -340], [920, -180],    // Ankara wind farm
      [-860, -240], [-920, 120], [-880, 440],   // Aegean coast turbines
      [-280, 45], [220, 160],                   // Bursa / Eskişehir valley ridges
    ];

    placements.forEach(([tx, tz], i) => {
      if (getNearestRoadInfo(tx, tz).distance < ROAD_HALF_WIDTH + 32) return;
      if (this.landmarkFootprints.some((fp) => Math.hypot(tx - fp.x, tz - fp.z) < fp.r + 24)) return;
      const ty = sampleMinTerrainY(tx, tz, 12) - 1.6;
      const rotY = 0.55 + (i % 5) * 0.22;

      const staticG = new THREE.Group();
      staticG.position.set(tx, ty, tz);
      staticG.rotation.y = rotY;
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 2.25, 48, 12), towerMat);
      tower.position.y = 22.5;
      staticG.add(tower);
      const nacelle = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 6.2), hubMat);
      nacelle.position.set(0, 46.5, 0.8);
      staticG.add(nacelle);
      windStaticGroup.add(staticG);

      const rotorHost = new THREE.Group();
      rotorHost.position.set(tx, ty, tz);
      rotorHost.rotation.y = rotY;
      const rotor = new THREE.Group();
      rotor.position.set(0, 46.5, 4.1);
      if (mergedRotorGeo) {
        rotor.add(new THREE.Mesh(mergedRotorGeo, towerMat));
      } else {
        const nose = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.8, 12), hubMat);
        nose.rotation.x = Math.PI / 2;
        nose.position.z = 0.9;
        rotor.add(nose);
      }
      rotorHost.add(rotor);
      this.scene.add(rotorHost);
      this.registerMobileCullGroup(rotorHost, tx, tz, 650, 35);
      this.windTurbineRotors.push({ pivot: rotor, speed: 0.72 + (i % 4) * 0.14, phase: i * 1.1 });
    });

    this.mergeStaticGroupByMaterial(windStaticGroup);
    this.scene.add(windStaticGroup);
  }

  private buildKahvehanes(maxAniso: number): void {
    const stonePBR = createStoneWallPBR(maxAniso);
    const cobblePBR = createCobblestonePBR(maxAniso);
    const tavlaTex = createTavlaBoardTexture();

    const stoneMat = new THREE.MeshStandardMaterial({
      map: stonePBR.map,
      normalMap: stonePBR.normalMap,
      normalScale: new THREE.Vector2(this.isMobile ? 1.15 : 1.5, this.isMobile ? 1.15 : 1.5),
      roughnessMap: stonePBR.roughnessMap,
      aoMap: stonePBR.aoMap,
      aoMapIntensity: 1.0,
      roughness: 1.0,
      metalness: 0.02,
      envMapIntensity: 0.45,
    });
    const cobbleMat = new THREE.MeshStandardMaterial({
      map: cobblePBR.map,
      normalMap: cobblePBR.normalMap,
      normalScale: new THREE.Vector2(this.isMobile ? 1.2 : 1.55, this.isMobile ? 1.2 : 1.55),
      roughnessMap: cobblePBR.roughnessMap,
      aoMap: cobblePBR.aoMap,
      aoMapIntensity: 1.0,
      roughness: 1.0,
      metalness: 0.04,
      envMapIntensity: 0.62,
    });
    const terracottaNormal = createTerracottaTileNormalMap(maxAniso);
    const kahveWoodNormal = createWoodGrainNormalMap(maxAniso);
    const terracottaRoofMat = new THREE.MeshStandardMaterial({
      color: 0x9a4228,
      normalMap: terracottaNormal,
      normalScale: new THREE.Vector2(this.isMobile ? 0.85 : 1.15, this.isMobile ? 0.85 : 1.15),
      roughness: 0.84,
      metalness: 0.05,
    });
    const trimStoneMat = new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.85 });
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x6b3e1f,
      normalMap: kahveWoodNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.8,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x452611,
      normalMap: kahveWoodNormal,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.82,
    });
    const baizeMat = new THREE.MeshStandardMaterial({ color: 0x155e43, roughness: 0.92 });
    const awningMat = new THREE.MeshStandardMaterial({ color: 0x0f5f47, roughness: 0.78 });
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.24,
      roughness: 0.35,
    });
    this.emissiveWindowMats.push(windowGlowMat);
    const copperMat = new THREE.MeshStandardMaterial({ color: 0xc26d2d, roughness: 0.26, metalness: 0.82 });
    const teaGlassMat = this.isMobile
      ? new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.12, metalness: 0.15 })
      : new THREE.MeshPhysicalMaterial({
          color: 0xb91c1c,
          roughness: 0.08,
          metalness: 0.1,
          clearcoat: 1.0,
        });
    const saucerMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3 });
    const tavlaMat = new THREE.MeshStandardMaterial({ map: tavlaTex, roughness: 0.6 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xdcb391, roughness: 0.72 });
    const mustacheMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.9 });
    const checkerWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const checkerBlackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

    const cafeAtaturkMats: {
      graniteMat: THREE.Material;
      marbleMat: THREE.Material;
      bronzeMat: THREE.Material;
      goldMat: THREE.Material;
      plaqueMat: THREE.Material;
      medallionMat: THREE.Material;
      flameMat: THREE.Material;
      steelMat: THREE.Material;
      flagMat: THREE.Material;
    } = {
      graniteMat: new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.82, metalness: 0.08 }),
      marbleMat: trimStoneMat,
      bronzeMat: new THREE.MeshStandardMaterial({
        color: 0x6e5338,
        metalness: 0.62,
        roughness: 0.34,
        emissive: 0x201508,
        emissiveIntensity: 0.16,
      }),
      goldMat: new THREE.MeshStandardMaterial({
        color: 0xd4a64a,
        metalness: 0.78,
        roughness: 0.28,
        emissive: 0x422c07,
        emissiveIntensity: 0.12,
      }),
      plaqueMat: new THREE.MeshBasicMaterial({
        map: createAtaturkPlaqueTexture(maxAniso),
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      }),
      medallionMat: new THREE.MeshBasicMaterial({
        map: createAtaturkPortraitMedallionTexture(maxAniso),
        transparent: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
      flameMat: new THREE.MeshStandardMaterial({
        color: 0xffb347,
        emissive: 0xff6a00,
        emissiveIntensity: 2.2,
        roughness: 0.25,
      }),
      steelMat: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.3, metalness: 0.75 }),
      flagMat: new THREE.MeshBasicMaterial({ map: createTurkishFlagTexture(), side: THREE.DoubleSide }),
    };

    const kahvehaneDefs = KAHVEHANE_DEFS;

    const vestColors = [0x334155, 0x4b5563, 0x6d2828, 0x2f4f4f, 0x5c4033];
    const capColors = [0x374151, 0x57534e, 0x1e293b, 0x44403c];
    const shirtColors = [0xe2e8f0, 0xdbeafe, 0xfef3c7, 0xe5e7eb];
    const pantsColors = [0x1f2937, 0x334155, 0x292524];

    const createSeatedUncle = (
      x: number,
      z: number,
      rotY: number,
      role: 'tea' | 'tavla',
      idx: number,
      parentGroup: THREE.Group,
      uncleSkipSet: Set<THREE.Object3D>
    ): THREE.Group => {
      const ug = new THREE.Group();
      ug.position.set(x, 0.18, z);
      ug.rotation.y = rotY;

      // Wooden low stool (tabure)
      const stoolSeat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.42), woodMat);
      stoolSeat.position.y = 0.46;
      ug.add(stoolSeat);
      for (const sx of [-0.16, 0.16]) {
        for (const sz of [-0.16, 0.16]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.46, 0.05), darkWoodMat);
          leg.position.set(sx, 0.23, sz);
          ug.add(leg);
        }
      }

      const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColors[idx % pantsColors.length], roughness: 0.88 });
      const vestMat = new THREE.MeshStandardMaterial({ color: vestColors[idx % vestColors.length], roughness: 0.85 });
      const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColors[idx % shirtColors.length], roughness: 0.82 });
      const capMat = new THREE.MeshStandardMaterial({ color: capColors[idx % capColors.length], roughness: 0.9 });

      // Seated thighs & lower legs
      for (const lx of [-0.11, 0.11]) {
        const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.14, 0.42), pantsMat);
        thigh.position.set(lx, 0.56, 0.16);
        ug.add(thigh);
        const shin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.44, 0.14), pantsMat);
        shin.position.set(lx, 0.28, 0.34);
        ug.add(shin);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.24), mustacheMat);
        shoe.position.set(lx, 0.045, 0.4);
        ug.add(shoe);
      }

      // Torso (waistcoat over shirt)
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 0.26), vestMat);
      torso.position.set(0, 0.88, 0);
      torso.castShadow = true;
      ug.add(torso);

      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.28), shirtMat);
      collar.position.set(0, 1.12, 0.01);
      ug.add(collar);

      // Head pivot with classic Turkish mustache & kasket cap
      const headPivot = new THREE.Group();
      headPivot.position.set(0, 1.24, 0.02);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), skinMat);
      headPivot.add(head);
      const stache = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.06), mustacheMat);
      stache.position.set(0, -0.04, 0.13);
      headPivot.add(stache);
      const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.155, 0.09, 12), capMat);
      capTop.position.set(0, 0.12, -0.01);
      headPivot.add(capTop);
      const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.025, 0.13), capMat);
      capBrim.position.set(0, 0.09, 0.12);
      capBrim.rotation.x = 0.12;
      headPivot.add(capBrim);
      ug.add(headPivot);

      // Left resting arm
      const leftArmPivot = new THREE.Group();
      leftArmPivot.position.set(0.26, 1.07, 0);
      const lUpper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.34, 0.11), shirtMat);
      lUpper.position.set(0, -0.16, 0.06);
      lUpper.rotation.x = -0.35;
      leftArmPivot.add(lUpper);
      ug.add(leftArmPivot);

      // Right animated arm (sips tea glass OR slams tavla checkers!)
      const rightArmPivot = new THREE.Group();
      rightArmPivot.position.set(-0.26, 1.07, 0);
      const rUpper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.38, 0.11), shirtMat);
      rUpper.position.set(0, -0.16, 0.14);
      rUpper.rotation.x = -0.82;
      rightArmPivot.add(rUpper);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
      hand.position.set(0, -0.26, 0.3);
      rightArmPivot.add(hand);

      if (role === 'tea') {
        const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.028, 0.095, 10), teaGlassMat);
        glass.position.set(0, -0.24, 0.34);
        rightArmPivot.add(glass);
      } else {
        const checker = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.022, 10), checkerWhiteMat);
        checker.position.set(0, -0.27, 0.33);
        rightArmPivot.add(checker);
      }

      ug.add(rightArmPivot);
      uncleSkipSet.add(ug);
      this.cafeUncles.push({ arm: rightArmPivot, head: headPivot, parentGroup, role, phase: idx * 1.45 });
      return ug;
    };

    kahvehaneDefs.forEach((def, kIdx) => {
      const s = getSegmentSampleAtT(def.segmentId, def.t);
      const lateral = def.side * (ROAD_HALF_WIDTH + 17.8);
      const wx = s.x + s.nx * lateral;
      const wz = s.z + s.nz * lateral;
      registerFlatTerrainZone(wx, wz, 22 + (this.isMobile ? 46 : 28));
      const wy = Math.max(0.06, this.sampleMaxTerrainY(wx, wz, 14) + 0.02);

      this.kahvehanePositions.push({ x: wx, z: wz });

      const g = new THREE.Group();
      const uncleSkipSet = new Set<THREE.Object3D>();
      g.position.set(wx, wy, wz);
      g.rotation.y = s.heading;

      // In world.ts (nx, nz) points along local -X when rotation.y = heading.
      // So backSign = -def.side puts the stone building away from the road and the patio/awning/sign/dayılar facing the highway!
      const backSign = -def.side;

      // Cobblestone patio slab with deep skirt foundation so grass never pierces patio stones
      const patio = new THREE.Mesh(new THREE.BoxGeometry(20.2, 2.6, 22.8), cobbleMat);
      patio.position.set(0, -1.12, 0);
      patio.receiveShadow = true;
      g.add(patio);

      // Decorative low stone wall + wooden fence along highway side & corners (ETS2 photo vibe)
      const edgeX = -backSign * 9.5;
      [-7.2, 7.2].forEach((fz) => {
        const wallBase = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 6.2), stoneMat);
        wallBase.position.set(edgeX, 0.54, fz);
        g.add(wallBase);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 6.4), trimStoneMat);
        cap.position.set(edgeX, 0.94, fz);
        g.add(cap);
        for (let p = -2.6; p <= 2.6; p += 1.3) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.82, 0.1), darkWoodMat);
          post.position.set(edgeX, 1.36, fz + p);
          g.add(post);
        }
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 5.8), woodMat);
        rail.position.set(edgeX, 1.56, fz);
        g.add(rail);
      });

      // Side wooden fences
      [-10.8, 10.8].forEach((sz) => {
        for (let px = -8; px <= 6; px += 2.8) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.25, 0.14), darkWoodMat);
          post.position.set(px, 0.76, sz);
          g.add(post);
        }
        const railTop = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.11, 0.09), woodMat);
        railTop.position.set(-1.0, 1.18, sz);
        g.add(railTop);
        const railMid = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.11, 0.09), woodMat);
        railMid.position.set(-1.0, 0.76, sz);
        g.add(railMid);
      });

      // Traditional Turkish stone Kahvehane building (HOLLOW with visible warm interior & clear front windows!)
      const bldgX = backSign * 4.4;
      const clearGlassCafeMat = this.isMobile
        ? new THREE.MeshStandardMaterial({
            color: 0xfef3c7,
            roughness: 0.12,
            metalness: 0.12,
            transparent: true,
            opacity: 0.24,
            depthWrite: false,
          })
        : new THREE.MeshPhysicalMaterial({
            color: 0xfef3c7,
            roughness: 0.08,
            metalness: 0.1,
            transparent: true,
            opacity: 0.24,
            depthWrite: false,
          });
      const cafeIntFloorMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.85 });
      const backWallCafe = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 15.8), stoneMat);
      backWallCafe.position.set(bldgX + backSign * 4.0, 2.48, 0);
      backWallCafe.castShadow = !this.isMobile;
      g.add(backWallCafe);
      [-7.7, 7.7].forEach((sz) => {
        const sWall = new THREE.Mesh(new THREE.BoxGeometry(8.4, 4.6, 0.45), stoneMat);
        sWall.position.set(bldgX, 2.48, sz);
        g.add(sWall);
      });
      const cafeCeiling = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.35, 15.8), trimStoneMat);
      cafeCeiling.position.set(bldgX, 4.68, 0);
      g.add(cafeCeiling);
      const cafeFloor = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.16, 15.4), cafeIntFloorMat);
      cafeFloor.position.set(bldgX, 0.18, 0);
      g.add(cafeFloor);

      // Stone plinth base around sides/back
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(8.7, 0.55, 16.1), trimStoneMat);
      plinth.position.set(bldgX, 0.44, 0);
      plinth.visible = false; // replaced by hollow perimeter floor
      g.add(plinth);

      // Pitched terracotta gable roof
      const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.34, 17.2), terracottaRoofMat);
      roofLeft.position.set(bldgX - 2.25, 5.55, 0);
      roofLeft.rotation.z = 0.38;
      roofLeft.castShadow = !this.isMobile;
      g.add(roofLeft);

      const roofRight = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.34, 17.2), terracottaRoofMat);
      roofRight.position.set(bldgX + 2.25, 5.55, 0);
      roofRight.rotation.z = -0.38;
      roofRight.castShadow = !this.isMobile;
      g.add(roofRight);

      // Stone chimney
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.6, 1.0), stoneMat);
      chimney.position.set(bldgX + backSign * 1.4, 6.9, -4.6);
      g.add(chimney);

      // Front facade with open doorway & large clear glass windows revealing interior tables & uncles!
      const frontX = bldgX - backSign * 4.05;
      [-7.4, -1.5, 1.5, 7.4].forEach((pz) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.8), stoneMat);
        pier.position.set(frontX, 2.48, pz);
        g.add(pier);
      });
      const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.15, 15.8), stoneMat);
      frontHeader.position.set(frontX, 4.05, 0);
      g.add(frontHeader);
      [-4.45, 4.45].forEach((wzOff) => {
        const sill = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.9, 5.2), stoneMat);
        sill.position.set(frontX, 0.62, wzOff);
        g.add(sill);
        const glass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.45, 5.1), clearGlassCafeMat);
        glass.position.set(frontX, 2.28, wzOff);
        g.add(glass);
      });
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.45, 1.35), darkWoodMat);
      door.position.set(frontX - backSign * 0.12, 1.4, 0.55);
      door.rotation.y = 0.7; // slightly open welcoming door
      g.add(door);

      // Warm hanging lamps inside Kahvehane
      [-3.8, 0, 3.8].forEach((lz) => {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), darkWoodMat);
        cord.position.set(bldgX, 4.1, lz);
        g.add(cord);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), windowGlowMat);
        bulb.position.set(bldgX, 3.55, lz);
        g.add(bulb);
      });

      // Indoor shelves & 2 indoor tea uncles so the interior feels alive!
      const shelfCafe = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.1, 5.8), darkWoodMat);
      shelfCafe.position.set(bldgX + backSign * 3.4, 1.35, 0);
      g.add(shelfCafe);
      const inTbl1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.3), baizeMat);
      inTbl1.position.set(bldgX, 0.92, -4.4);
      g.add(inTbl1);
      g.add(createSeatedUncle(bldgX, -5.35, 0, 'tea', kIdx * 8 + 4, g, uncleSkipSet));
      g.add(createSeatedUncle(bldgX, -3.45, Math.PI, 'tea', kIdx * 8 + 5, g, uncleSkipSet));
      const inTbl2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 1.3), baizeMat);
      inTbl2.position.set(bldgX, 0.92, 4.4);
      g.add(inTbl2);
      g.add(createSeatedUncle(bldgX, 3.45, 0, 'tavla', kIdx * 8 + 6, g, uncleSkipSet));
      g.add(createSeatedUncle(bldgX, 5.35, Math.PI, 'tavla', kIdx * 8 + 7, g, uncleSkipSet));

      // Green café awning over outdoor tables
      const awning = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.16, 15.6), awningMat);
      awning.position.set(frontX - backSign * 2.05, 3.65, 0);
      awning.rotation.z = backSign * 0.2;
      awning.castShadow = !this.isMobile;
      g.add(awning);
      [-6.8, 6.8].forEach((pz) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.25, 8), darkWoodMat);
        pole.position.set(frontX - backSign * 3.85, 1.78, pz);
        g.add(pole);
      });

      // Kahvehane title sign facing highway & oncoming drivers
      const signTex = createKahvehaneSignTexture(def.title);
      const signMat = new THREE.MeshBasicMaterial({ map: signTex });
      const signBack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.65, 8.2), darkWoodMat);
      signBack.position.set(frontX - backSign * 0.28, 4.9, 0);
      g.add(signBack);
      const signFace = new THREE.Mesh(new THREE.PlaneGeometry(8.0, 1.5), signMat);
      signFace.position.set(frontX - backSign * 0.42, 4.9, 0);
      signFace.rotation.y = backSign > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(signFace);

      // Tea counter & shiny copper semovar (semaver)
      const counterX = frontX - backSign * 1.15;
      const counter = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.96, 2.2), woodMat);
      counter.position.set(counterX, 0.66, -1.6);
      g.add(counter);
      const semovarBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.56, 12), copperMat);
      semovarBase.position.set(counterX, 1.42, -1.6);
      g.add(semovarBase);
      const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), copperMat);
      teapot.position.set(counterX, 1.82, -1.6);
      g.add(teapot);

      // Standing Çaycı (tea waiter) holding a round copper tray with red tea glasses
      const waiter = this.createPersonMesh(0xf8fafc, 0x1e293b, false, false);
      waiter.root.position.set(counterX - backSign * 1.6, 0.18, 0.2);
      waiter.root.rotation.y = backSign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 0.03, 12), copperMat);
      tray.position.set(0.32, 1.1, 0.35);
      waiter.root.add(tray);
      [-0.08, 0.08].forEach((go) => {
        const tg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.09, 8), teaGlassMat);
        tg.position.set(0.32 + go, 1.16, 0.35);
        waiter.root.add(tg);
      });
      g.add(waiter.root);

      // Outdoor Table 1 (front-left): TAVLA table with two animated playing uncles (Dayılar)
      const t1X = frontX - backSign * 3.8;
      const t1Z = -4.2;
      const tbl1 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 1.35), baizeMat);
      tbl1.position.set(t1X, 0.92, t1Z);
      g.add(tbl1);
      const tbl1Rim = new THREE.Mesh(new THREE.BoxGeometry(1.13, 0.06, 1.43), woodMat);
      tbl1Rim.position.set(t1X, 0.89, t1Z);
      g.add(tbl1Rim);
      const tbl1Leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.16), darkWoodMat);
      tbl1Leg.position.set(t1X, 0.52, t1Z);
      g.add(tbl1Leg);

      const tavlaBoard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.045, 0.74), tavlaMat);
      tavlaBoard.position.set(t1X, 0.985, t1Z);
      g.add(tavlaBoard);
      for (const ci of [-0.14, 0.12]) {
        const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 8), checkerWhiteMat);
        cw.position.set(t1X - 0.1, 1.02, t1Z + ci);
        g.add(cw);
        const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.02, 8), checkerBlackMat);
        cb.position.set(t1X + 0.1, 1.02, t1Z - ci);
        g.add(cb);
      }

      // 2 uncles playing tavla across the outdoor table
      g.add(createSeatedUncle(t1X, t1Z - 0.96, 0, 'tavla', kIdx * 8 + 0, g, uncleSkipSet));
      g.add(createSeatedUncle(t1X, t1Z + 0.96, Math.PI, 'tavla', kIdx * 8 + 1, g, uncleSkipSet));

      // Outdoor Table 2 (front-right): TEA table with saucers, ince belli tea glasses & 2 tea-drinking uncles
      const t2X = frontX - backSign * 3.8;
      const t2Z = 4.2;
      const tbl2 = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.08, 1.35), baizeMat);
      tbl2.position.set(t2X, 0.92, t2Z);
      g.add(tbl2);
      const tbl2Rim = new THREE.Mesh(new THREE.BoxGeometry(1.13, 0.06, 1.43), woodMat);
      tbl2Rim.position.set(t2X, 0.89, t2Z);
      g.add(tbl2Rim);
      const tbl2Leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.16), darkWoodMat);
      tbl2Leg.position.set(t2X, 0.52, t2Z);
      g.add(tbl2Leg);

      [-0.28, 0.28].forEach((oz) => {
        const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.018, 10), saucerMat);
        saucer.position.set(t2X, 0.97, t2Z + oz);
        g.add(saucer);
        const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.11, 10), teaGlassMat);
        glass.position.set(t2X, 1.03, t2Z + oz);
        g.add(glass);
      });

      // 2 uncles drinking tea across the outdoor table
      g.add(createSeatedUncle(t2X, t2Z - 0.96, 0, 'tea', kIdx * 8 + 2, g, uncleSkipSet));
      g.add(createSeatedUncle(t2X, t2Z + 0.96, Math.PI, 'tea', kIdx * 8 + 3, g, uncleSkipSet));

      // Extra Outdoor Table 3 (center front): extra tea-drinking pair!
      const t3X = frontX - backSign * 6.5;
      const t3Z = 0;
      const tbl3 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 1.25), baizeMat);
      tbl3.position.set(t3X, 0.92, t3Z);
      g.add(tbl3);
      const tbl3Leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.72, 0.16), darkWoodMat);
      tbl3Leg.position.set(t3X, 0.52, t3Z);
      g.add(tbl3Leg);
      [-0.24, 0.24].forEach((oz) => {
        const gCup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.11, 10), teaGlassMat);
        gCup.position.set(t3X, 1.02, t3Z + oz);
        g.add(gCup);
      });
      g.add(createSeatedUncle(t3X, t3Z - 0.92, 0, 'tea', kIdx * 8 + 8, g, uncleSkipSet));
      g.add(createSeatedUncle(t3X, t3Z + 0.92, Math.PI, 'tea', kIdx * 8 + 9, g, uncleSkipSet));

      // Iconic shading çınar (plane tree) next to every Kahvehane
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.52, 5.2, 8), darkWoodMat);
      trunk.position.set(frontX - backSign * 5.8, 2.75, 8.2);
      trunk.castShadow = !this.isMobile;
      g.add(trunk);
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3b6e2f, roughness: 0.92 });
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(3.2, 1), foliageMat);
      crown.position.set(frontX - backSign * 5.8, 6.2, 8.2);
      crown.castShadow = !this.isMobile;
      g.add(crown);

      // Dedicated Mustafa Kemal Atatürk Monument terrace beside every Kahvehane courtyard facing the highway!
      const monTerrace = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.8, 5.2), cobbleMat);
      monTerrace.position.set(frontX - backSign * 5.6, -0.72, -13.2);
      g.add(monTerrace);
      const cafeMon = this.buildAtaturkMonumentGroup(0.68, true, cafeAtaturkMats);
      cafeMon.position.set(frontX - backSign * 5.6, 0.18, -13.2);
      cafeMon.rotation.y = backSign > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(cafeMon);

      this.mergeStaticGroupByMaterial(g, uncleSkipSet);
      this.scene.add(g);
      this.registerMobileCullGroup(g, wx, wz, 460);
      this.addLocalBoxCollider(wx, wz, s.heading, bldgX, 0, 4.3, 8.0);
      this.addLocalBoxCollider(wx, wz, s.heading, frontX - backSign * 5.6, -13.2, 2.7, 2.7);
    });
  }

  private buildMountainTunnels(): void {
    const tunnelConcNormal = createRawConcreteNormalMap(Math.min(4, this.renderer.capabilities.getMaxAnisotropy()));
    const innerConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x56606f,
      normalMap: tunnelConcNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.9,
      metalness: 0.04,
      side: THREE.DoubleSide,
    });
    const outerConcreteMat = new THREE.MeshStandardMaterial({
      color: 0x6f7b8c,
      normalMap: tunnelConcNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.86,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    const portalMat = new THREE.MeshStandardMaterial({
      color: 0x8692a2,
      normalMap: tunnelConcNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.82,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x9aa6b6,
      roughness: 0.78,
      metalness: 0.08,
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x9ca3af,
      normalMap: tunnelConcNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
    const hillMat = new THREE.MeshStandardMaterial({
      color: 0x4b6a38,
      roughness: 0.96,
      metalness: 0.0,
      side: THREE.DoubleSide,
    });
    const fanHousingMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 });
    const strutMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.75 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffd98a,
      emissiveIntensity: 1.95,
      roughness: 0.2,
    });
    const hazardMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });

    const rx = ROAD_HALF_WIDTH + 2.4;
    const ry = rx * 0.88;
    const wallThick = 1.1;
    const archSegs = 24;
    const ringStations = 22;

    // Shared helper to stitch a continuous, watertight swept ribbon along road curve samples
    const buildSweptArch = (
      samples: ReturnType<typeof getSegmentSampleAtT>[],
      radiusX: number,
      radiusY: number,
      yBase: number,
      mat: THREE.Material
    ): THREE.Mesh => {
      const positions: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      const stride = archSegs + 1;

      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const vCoord = i / Math.max(1, samples.length - 1);
        for (let a = 0; a <= archSegs; a++) {
          const theta = (a / archSegs) * Math.PI; // 0 = right, PI/2 = top, PI = left
          const lx = Math.cos(theta) * radiusX;
          const ly = yBase + Math.sin(theta) * radiusY;
          positions.push(s.x + s.nx * lx, ly, s.z + s.nz * lx);
          uvs.push(a / archSegs, vCoord * 6);
        }
      }

      for (let i = 0; i < samples.length - 1; i++) {
        for (let a = 0; a < archSegs; a++) {
          const a0 = i * stride + a;
          const a1 = a0 + 1;
          const b0 = a0 + stride;
          const b1 = b0 + 1;
          indices.push(a0, b0, a1);
          indices.push(a1, b0, b1);
        }
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      return mesh;
    };

    // Single HOLE-FREE arched portal contour (avoids Earcut coincident-edge triangulation corruption!)
    const pHalfW = rx + 4.4;
    const pTopY = ry + 3.2;
    const pBotY = -2.2;
    const portalShape = new THREE.Shape();
    portalShape.moveTo(-pHalfW, pBotY);
    portalShape.lineTo(-rx, pBotY);
    for (let a = 0; a <= archSegs; a++) {
      const theta = Math.PI - (a / archSegs) * Math.PI;
      portalShape.lineTo(Math.cos(theta) * rx, Math.sin(theta) * ry);
    }
    portalShape.lineTo(rx, pBotY);
    portalShape.lineTo(pHalfW, pBotY);
    portalShape.lineTo(pHalfW, pTopY);
    portalShape.lineTo(-pHalfW, pTopY);
    portalShape.closePath();

    const portalGeo = new THREE.ExtrudeGeometry(portalShape, {
      depth: 3.2,
      bevelEnabled: false,
      curveSegments: 24,
    });
    portalGeo.translate(0, 0, -1.6);

    // Continuous grounded side emergency walkways inside tunnel
    const buildSweptCurb = (
      samples: ReturnType<typeof getSegmentSampleAtT>[],
      sideSign: 1 | -1
    ): THREE.Mesh => {
      const positions: number[] = [];
      const indices: number[] = [];
      const innerX = ROAD_HALF_WIDTH + 0.55;
      const outerX = rx + 0.2;
      const topY = 0.52;
      const botY = -0.6;

      for (let i = 0; i < samples.length; i++) {
        const s = samples[i];
        const xIn = sideSign * innerX;
        const xOut = sideSign * outerX;
        positions.push(
          s.x + s.nx * xIn, botY, s.z + s.nz * xIn,
          s.x + s.nx * xIn, topY, s.z + s.nz * xIn,
          s.x + s.nx * xOut, topY, s.z + s.nz * xOut,
          s.x + s.nx * xOut, botY, s.z + s.nz * xOut
        );
      }
      for (let i = 0; i < samples.length - 1; i++) {
        const base = i * 4;
        const nxt = base + 4;
        for (let k = 0; k < 3; k++) {
          indices.push(base + k, nxt + k, base + k + 1);
          indices.push(base + k + 1, nxt + k, nxt + k + 1);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, curbMat);
    };

    // Single closed green hillside dome strictly recessed behind both concrete portal headwalls
    const buildClosedHillDome = (
      samples: ReturnType<typeof getSegmentSampleAtT>[]
    ): THREE.Mesh => {
      const positions: number[] = [];
      const indices: number[] = [];
      const innerRx = rx + wallThick + 0.35;
      const innerRy = ry + wallThick * 0.95;
      const profileSegs = 12;
      const stride = profileSegs + 1;
      const startIdx = 1;
      const endIdx = samples.length - 2;

      for (let i = startIdx; i <= endIdx; i++) {
        const s = samples[i];
        const tLocal = (i - startIdx) / Math.max(1, endIdx - startIdx);
        const swell = Math.sin(tLocal * Math.PI);
        const spanX = innerRx + 9.5 + swell * 5.0;
        const crestY = Math.min(pTopY - 0.35, innerRy + 0.45) + swell * 5.4;

        for (let p = 0; p <= profileSegs; p++) {
          const theta = (p / profileSegs) * Math.PI; // 0 = right ground, PI/2 = crest, PI = left ground
          const lx = Math.cos(theta) * spanX;
          const archH = Math.sin(theta);
          const ly = p === 0 || p === profileSegs ? -2.2 : Math.max(innerRy * 0.98 * archH + 0.25, crestY * Math.pow(archH, 0.72));
          positions.push(s.x + s.nx * lx, ly, s.z + s.nz * lx);
        }
      }
      const rings = endIdx - startIdx + 1;
      for (let i = 0; i < rings - 1; i++) {
        for (let p = 0; p < profileSegs; p++) {
          const a0 = i * stride + p;
          const a1 = a0 + 1;
          const b0 = a0 + stride;
          const b1 = b0 + 1;
          indices.push(a0, b0, a1);
          indices.push(a1, b0, b1);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return new THREE.Mesh(geo, hillMat);
    };

    const ribbonMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, side: THREE.DoubleSide });

    TUNNEL_DEFS.forEach((def) => {
      const samples: Array<ReturnType<typeof getSegmentSampleAtT>> = [];
      for (let i = 0; i <= ringStations; i++) {
        const t = def.tStart + (def.tEnd - def.tStart) * (i / ringStations);
        samples.push(getSegmentSampleAtT(def.segmentId, t));
      }

      const tunnelGroup = new THREE.Group();

      // 1. Seamless continuous inner concrete lining & outer concrete barrel
      tunnelGroup.add(buildSweptArch(samples, rx, ry, 0.06, innerConcreteMat));
      tunnelGroup.add(buildSweptArch(samples, rx + wallThick, ry + wallThick * 0.92, -0.6, outerConcreteMat));

      // 2. Seamless grounded side emergency walkways on both edges
      tunnelGroup.add(buildSweptCurb(samples, -1));
      tunnelGroup.add(buildSweptCurb(samples, 1));

      // 3. Closed green mountain embankment tucked strictly behind both portal headwalls
      tunnelGroup.add(buildClosedHillDome(samples));

      // 4. Curve-swept flush LED light ribbons directly ON the inner tunnel arch wall (ZERO floating!)
      const buildSweptLightRibbon = (
        sList: ReturnType<typeof getSegmentSampleAtT>[],
        startIdx: number,
        endIdx: number,
        sideSign: 1 | -1
      ): THREE.Mesh => {
        const thetaLow = sideSign > 0 ? 0.56 : Math.PI - 0.62;
        const thetaHigh = sideSign > 0 ? 0.62 : Math.PI - 0.56;
        const lRx = rx - 0.08;
        const lRy = ry - 0.08;
        const positions: number[] = [];
        const indices: number[] = [];
        for (let idx = startIdx; idx <= endIdx; idx++) {
          const s = sList[idx];
          positions.push(
            s.x + s.nx * Math.cos(thetaLow) * lRx, 0.06 + Math.sin(thetaLow) * lRy, s.z + s.nz * Math.cos(thetaLow) * lRx,
            s.x + s.nx * Math.cos(thetaHigh) * lRx, 0.06 + Math.sin(thetaHigh) * lRy, s.z + s.nz * Math.cos(thetaHigh) * lRx
          );
        }
        for (let k = 0; k < endIdx - startIdx; k++) {
          const a = k * 2;
          indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return new THREE.Mesh(geo, ribbonMat);
      };

      for (let i = 1; i < ringStations - 1; i += 2) {
        tunnelGroup.add(buildSweptLightRibbon(samples, i, Math.min(ringStations - 1, i + 1), -1));
        tunnelGroup.add(buildSweptLightRibbon(samples, i, Math.min(ringStations - 1, i + 1), 1));
      }

      this.mergeStaticGroupByMaterial(tunnelGroup);
      this.scene.add(tunnelGroup);
      const midS = samples[Math.floor(samples.length / 2)];
      this.registerMobileCullGroup(tunnelGroup, midS.x, midS.z, 460);

      // Ceiling jet ventilation fans bolted directly into the concrete vault via wide steel anchor plates
      const fanGeo = new THREE.CylinderGeometry(0.56, 0.56, 2.2, 12);
      fanGeo.rotateX(Math.PI / 2);
      const flangeGeo = new THREE.BoxGeometry(1.15, 0.28, 1.9);
      const strutGeo = new THREE.BoxGeometry(0.18, 1.25, 0.18);

      for (let i = 3; i < ringStations - 2; i += 4) {
        const s = samples[i];
        const stationGroup = new THREE.Group();
        stationGroup.position.set(s.x, 0.06, s.z);
        stationGroup.rotation.y = s.heading;

        for (const fx of [-2.4, 2.4]) {
          const ceilY = Math.sqrt(Math.max(0.1, 1 - (fx / rx) * (fx / rx))) * ry;
          const fanCenterY = ceilY - 0.92;
          const fan = new THREE.Mesh(fanGeo, fanHousingMat);
          fan.position.set(fx, fanCenterY, 0);
          stationGroup.add(fan);

          // Wide bolted ceiling flange seated directly inside the concrete arch surface
          const flange = new THREE.Mesh(flangeGeo, strutMat);
          flange.position.set(fx, ceilY + 0.06, 0);
          flange.rotation.z = (fx > 0 ? -1 : 1) * 0.22;
          stationGroup.add(flange);

          for (const sz of [-0.62, 0.62]) {
            const strut = new THREE.Mesh(strutGeo, strutMat);
            strut.position.set(fx, ceilY - 0.3, sz);
            stationGroup.add(strut);
          }
        }

        this.mergeStaticGroupByMaterial(stationGroup);
        this.scene.add(stationGroup);
        this.registerMobileCullGroup(stationGroup, s.x, s.z, 450);
      }

      // 5. Watertight hole-free arched concrete portal headwalls aligned strictly to smooth road tangent
      const signTex = createTunnelSignTexture(def.name, def.lengthLabel);
      const signMat = new THREE.MeshBasicMaterial({ map: signTex });

      ([0, ringStations] as const).forEach((idx) => {
        const s = samples[idx];
        this.landmarkFootprints.push({ x: s.x, z: s.z, r: 26 });
        const faceYaw = idx === 0
          ? Math.atan2(-s.tx, -s.tz)
          : Math.atan2(s.tx, s.tz);

        const pg = new THREE.Group();
        pg.position.set(s.x, 0.06, s.z);
        pg.rotation.y = faceYaw;

        const headwall = new THREE.Mesh(portalGeo, portalMat);
        headwall.castShadow = true;
        headwall.receiveShadow = true;
        pg.add(headwall);

        // Clean top concrete cornice cap
        const cap = new THREE.Mesh(new THREE.BoxGeometry(pHalfW * 2 + 0.8, 0.68, 3.65), trimMat);
        cap.position.set(0, pTopY + 0.26, 0);
        pg.add(cap);

        // Grounded hazard chevron markers & subtle outer concrete buttresses flush on front face
        for (const sideSign of [-1, 1]) {
          const chev = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.8, 0.26), hazardMat);
          chev.position.set(sideSign * (rx + 0.82), 1.5, 1.68);
          pg.add(chev);

          const buttress = new THREE.Mesh(new THREE.BoxGeometry(1.5, 6.2, 3.2), trimMat);
          buttress.position.set(sideSign * (pHalfW - 0.55), 1.8, 0.45);
          pg.add(buttress);
        }

        // Crisp green Turkish highway tunnel signboard centered cleanly above the arch crown
        const signPlane = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 2.25), signMat);
        signPlane.position.set(0, ry + 1.58, 1.66);
        pg.add(signPlane);

        this.mergeStaticGroupByMaterial(pg);
        this.scene.add(pg);
        this.registerMobileCullGroup(pg, s.x, s.z, 550);
      });
    });
  }

  private buildTraffic(): void {
    const carColors = [0xdc2626, 0x2563eb, 0xf1f5f9, 0x15803d, 0xeab308, 0x475569, 0x0f766e];
    const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.25, 14);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.27, 10);
    rimGeo.rotateZ(Math.PI / 2);
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.28, metalness: 0.85 });
    const glassM = this.isMobile
      ? new THREE.MeshStandardMaterial({ color: 0x162436, roughness: 0.14, metalness: 0.35 })
      : new THREE.MeshPhysicalMaterial({ color: 0x162436, roughness: 0.08, metalness: 0.2, clearcoat: 1.0 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x1e242d, roughness: 0.65 });

    // Reusable crash spark & smoke puff particle pool (zero runtime allocations on impact!)
    const sparkGeo = new THREE.BoxGeometry(0.18, 0.18, 0.36);
    const smokeGeo = new THREE.SphereGeometry(0.42, 6, 5);
    for (let p = 0; p < 28; p++) {
      const isSmoke = p >= 18;
      const mat = isSmoke
        ? new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.0 })
        : new THREE.MeshBasicMaterial({ color: p % 2 === 0 ? 0xfacc15 : 0xf97316, transparent: true, opacity: 0.0 });
      const mesh = new THREE.Mesh(isSmoke ? smokeGeo : sparkGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.crashParticles.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.6, isSmoke });
    }

    const mergeAtOffsets = (
      srcGeo: THREE.BufferGeometry,
      offsets: Array<[number, number, number]>
    ): THREE.BufferGeometry => {
      const parts = offsets.map(([ox, oy, oz]) => {
        const g = srcGeo.clone();
        g.translate(ox, oy, oz);
        return g;
      });
      const merged = mergeGeometries(parts, false) ?? srcGeo.clone();
      for (const g of parts) g.dispose();
      return merged;
    };

    const archetypeGeos = ([0, 1, 2] as const).map((arch) => {
      const bodyH = arch === 2 ? 1.55 : arch === 1 ? 0.92 : 0.7;
      const bodyL = arch === 2 ? 5.6 : arch === 1 ? 4.6 : 4.4;
      const bodyW = arch === 2 ? 2.1 : 1.92;
      const bodyGeo = this.isMobile
        ? new THREE.BoxGeometry(bodyW, bodyH, bodyL)
        : new RoundedBoxGeometry(bodyW, bodyH, bodyL, 3, 0.14);
      const cabGeo =
        arch === 2
          ? (this.isMobile
              ? new THREE.BoxGeometry(bodyW * 0.9, 0.72, 0.14)
              : new RoundedBoxGeometry(bodyW * 0.9, 0.72, 0.14, 2, 0.04))
          : (this.isMobile
              ? new THREE.BoxGeometry(bodyW * 0.86, arch === 1 ? 0.74 : 0.6, arch === 1 ? 2.8 : 2.2)
              : new RoundedBoxGeometry(bodyW * 0.86, arch === 1 ? 0.74 : 0.6, arch === 1 ? 2.8 : 2.2, 3, 0.12));
      const bumperGeo = new THREE.BoxGeometry(bodyW + 0.04, 0.22, 0.16);
      const wzOffset = bodyL * 0.31;
      const wheelOffsets: Array<[number, number, number]> = [
        [-bodyW * 0.48, 0.34, wzOffset],
        [bodyW * 0.48, 0.34, wzOffset],
        [-bodyW * 0.48, 0.34, -wzOffset],
        [bodyW * 0.48, 0.34, -wzOffset],
      ];
      const tiresGeo = mergeAtOffsets(tireGeo, wheelOffsets);
      const rimsGeo = mergeAtOffsets(rimGeo, wheelOffsets);
      const hlBase = new THREE.BoxGeometry(0.42, 0.16, 0.08);
      const hlGeo = mergeAtOffsets(hlBase, [
        [-bodyW * 0.34, 0.74, bodyL * 0.5 + 0.03],
        [bodyW * 0.34, 0.74, bodyL * 0.5 + 0.03],
      ]);
      hlBase.dispose();
      const tlBase = new THREE.BoxGeometry(0.46, 0.17, 0.08);
      const tlGeo = mergeAtOffsets(tlBase, [
        [-bodyW * 0.34, 0.76, -bodyL * 0.5 - 0.03],
        [bodyW * 0.34, 0.76, -bodyL * 0.5 - 0.03],
      ]);
      tlBase.dispose();
      return { bodyH, bodyL, bodyW, bodyGeo, cabGeo, bumperGeo, tiresGeo, rimsGeo, hlGeo, tlGeo };
    });

    const trafficAniso = Math.min(
      this.isLowEndMobile ? 2 : this.isMobile ? 4 : 8,
      this.renderer.capabilities.getMaxAnisotropy()
    );
    this.trafficToolkit = createTrafficVehicleToolkit(this.isMobile, trafficAniso);

    const carCount = this.isLowEndMobile ? 12 : this.isMobile ? 16 : 60;
    const baseHighwayCount = this.isMobile ? Math.floor(carCount * 0.55) : 18;
    for (let i = 0; i < carCount; i++) {
      const mod = i % 10;
      const isSemi = mod === 2 || mod === 7;
      const isMoto = mod === 4 || mod === 9;

      let car: THREE.Group;
      let body: THREE.Mesh;
      let paint: THREE.MeshStandardMaterial;
      let bF: THREE.Mesh;
      let bR: THREE.Mesh;
      let brakeMat: THREE.MeshStandardMaterial;
      let bodyL: number;
      let bodyW: number;
      let leanGroup: THREE.Group | undefined;
      let spinWheels: THREE.Object3D[] | undefined;

      if (isMoto || isSemi) {
        const built: BuiltTrafficActor = isMoto
          ? this.trafficToolkit.buildMotorcycle(i)
          : this.trafficToolkit.buildSemiTruck(i);
        car = built.root;
        body = built.bodyMesh;
        paint = built.paintMat;
        bF = built.frontBumper;
        bR = built.rearBumper;
        brakeMat = built.brakeMat;
        leanGroup = built.leanGroup;
        spinWheels = built.spinWheels;
        bodyL = built.halfLen * 2;
        bodyW = built.halfWid * 2;
      } else {
        car = new THREE.Group();
        const archetype = i % 3; // 0 = Sedan, 1 = SUV, 2 = Cargo Delivery Van
        const ag = archetypeGeos[archetype];
        paint = this.isMobile
          ? new THREE.MeshStandardMaterial({
              color: archetype === 2 ? 0xe5e7eb : carColors[i % carColors.length],
              roughness: 0.28,
              metalness: archetype === 2 ? 0.2 : 0.55,
            })
          : new THREE.MeshPhysicalMaterial({
              color: archetype === 2 ? 0xe5e7eb : carColors[i % carColors.length],
              roughness: 0.26,
              metalness: archetype === 2 ? 0.2 : 0.6,
              clearcoat: 0.9,
            });

        const { bodyH } = ag;
        bodyL = ag.bodyL;
        bodyW = ag.bodyW;

        body = new THREE.Mesh(ag.bodyGeo, paint);
        body.position.y = archetype === 2 ? 1.15 : 0.72;
        car.add(body);

        if (archetype === 0 || archetype === 1) {
          const cabH = archetype === 1 ? 0.74 : 0.6;
          const cab = new THREE.Mesh(ag.cabGeo, glassM);
          cab.position.set(0, body.position.y + bodyH * 0.5 + cabH * 0.42, archetype === 1 ? -0.35 : -0.18);
          car.add(cab);
        } else {
          const ws = new THREE.Mesh(ag.cabGeo, glassM);
          ws.position.set(0, 1.56, bodyL * 0.5 - 0.04);
          car.add(ws);
        }

        bF = new THREE.Mesh(ag.bumperGeo, bumperMat);
        bF.position.set(0, 0.45, bodyL * 0.5);
        car.add(bF);
        bR = new THREE.Mesh(ag.bumperGeo, bumperMat);
        bR.position.set(0, 0.45, -bodyL * 0.5);
        car.add(bR);

        car.add(new THREE.Mesh(ag.tiresGeo, tireMat));
        car.add(new THREE.Mesh(ag.rimsGeo, rimMat));
        car.add(new THREE.Mesh(ag.hlGeo, hlMat));

        brakeMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xff2222,
          emissiveIntensity: 0.45,
          roughness: 0.35,
        });
        car.add(new THREE.Mesh(ag.tlGeo, brakeMat));
      }

      // Most vehicles clustered inside busy corridors while keeping wide spacing
      const isClusterCar = i >= baseHighwayCount;
      const zone = isClusterCar ? TRAFFIC_ZONES[(i - baseHighwayCount) % TRAFFIC_ZONES.length] : null;
      const seg = zone
        ? (ROAD_SEGMENTS.find((rs) => rs.id === zone.segmentId) ?? ROAD_SEGMENTS[0])
        : ROAD_SEGMENTS[i % ROAD_SEGMENTS.length];
      const dir: 1 | -1 = isClusterCar
        ? ((i % 2 === 0 ? 1 : -1) as 1 | -1)
        : (Math.floor(i / ROAD_SEGMENTS.length) % 2 === 0 ? 1 : -1);
      // Heavy semi-trucks keep right lane; agile cars & motorcycles also use inner passing lane
      const useInnerLane = !isSemi && (isMoto ? i % 2 === 0 : i % 4 === 3);
      const laneAbs = useInnerLane ? 2.15 : 6.30;
      const laneOffset = dir === 1 ? laneAbs : -laneAbs;
      const baseSpeedMs = isSemi
        ? 20.5 + (i % 3) * 1.4
        : isMoto
          ? (useInnerLane ? 36 : 31)
          : useInnerLane
            ? (i % 3 === 2 ? 28 : 34)
            : (i % 3 === 2 ? 22 : i % 3 === 1 ? 26 : 29);
      const varianceMs = (i % 4) * 1.2;
      const baseSpeedT = (dir * (baseSpeedMs + varianceMs)) / Math.max(120, seg.lengthM);
      const slotInZone = Math.floor((i - baseHighwayCount) / TRAFFIC_ZONES.length);
      const zMinSafe = zone ? Math.max(0.12, zone.tMin) : 0.14;
      const zMaxSafe = zone ? Math.min(0.88, zone.tMax) : 0.86;
      let spawnT = zone
        ? zMinSafe + ((slotInZone * 0.062) % Math.max(0.08, zMaxSafe - zMinSafe))
        : 0.14 + ((i * 0.27) % 0.72);
      const spawnRef = this.physics ?? getSegmentSampleAtT(BOSPHORUS_SEGMENT_ID, 0.08);
      const spTest = getSegmentSampleAtT(seg.id, spawnT);
      if (Math.hypot(spTest.x - spawnRef.x, spTest.z - spawnRef.z) < 56) {
        spawnT = spawnT > 0.5 ? Math.max(0.14, spawnT - 0.18) : Math.min(0.86, spawnT + 0.18);
      }

      this.scene.add(car);
      this.trafficCars.push({
        mesh: car,
        bodyMesh: body,
        paintMat: paint,
        frontBumper: bF,
        rearBumper: bR,
        leanGroup,
        spinWheels,
        wheelSpin: 0,
        isMoto,
        isSemi,
        segmentId: seg.id,
        segLen: Math.max(120, seg.lengthM),
        t: spawnT,
        speedT: baseSpeedT,
        baseSpeedT,
        laneOffset,
        dir,
        brakeMat,
        halfLen: bodyL * 0.5,
        halfWid: bodyW * 0.5,
        worldX: 0,
        worldZ: 0,
        hitCooldown: 0,
        hitTimer: 0,
        hitOffsetX: 0,
        hitOffsetZ: 0,
        hitVelX: 0,
        hitVelZ: 0,
        hitYaw: 0,
        hitSpin: 0,
        hitRoll: 0,
        dented: false,
      });
    }
    this.trafficCarsBySegment.clear();
    for (const tc of this.trafficCars) {
      let bucket = this.trafficCarsBySegment.get(tc.segmentId);
      if (!bucket) {
        bucket = [];
        this.trafficCarsBySegment.set(tc.segmentId, bucket);
      }
      bucket.push(tc);
    }
    this.applyTrafficVisibility();
  }

  private applyTrafficVisibility(): void {
    const enabled = this.wheelSettings.trafficEnabled !== false;
    for (let i = 0; i < this.trafficCars.length; i++) {
      const car = this.trafficCars[i];
      if (!enabled) {
        car.mesh.visible = false;
      } else {
        car.mesh.visible = true;
      }
    }
    if (!enabled) {
      this.hudTrafficLightAhead = null;
      this.hudPoliceRadarAlert = null;
    }
  }

  private applyAtmosphereAndFog(): void {
    if (!this.sunLight || !this.hemiLight || !this.fillLight) return;
    const tod = this.wheelSettings.timeOfDay;
    const weather = this.wheelSettings.weather ?? 'clear';
    const isRain = weather === 'rain' || weather === 'storm';
    const isStorm = weather === 'storm';
    const isFog = weather === 'fog';
    const isCloudy = weather === 'cloudy';

    let skyHex = 0x1a5ab8;
    let fogHex = 0x9acaf2;
    let fogDensity = 0.00017;
    let sunHex = 0xffe6ba;
    let sunInt = 3.85;
    let hemiSky = 0x6ea8f0;
    let hemiGround = 0x2e3f24;
    let hemiInt = 0.56;
    let fillHex = 0x4b87d9;
    let fillInt = 0.34;
    let exposure = 1.08;
    let flareOpacity = 0.52;
    let flareVisible = true;

    if (tod === 'sunset') {
      skyHex = 0xd97d42;
      fogHex = 0xe89458;
      fogDensity = 0.00028;
      sunHex = 0xff9e3d;
      sunInt = 4.1;
      hemiSky = 0x5c84d6;
      hemiGround = 0x382419;
      hemiInt = 0.46;
      fillHex = 0x3d73c9;
      fillInt = 0.38;
      exposure = 1.06;
      flareOpacity = 0.92;
    } else if (tod === 'night') {
      skyHex = 0x050c1d;
      fogHex = 0x081329;
      fogDensity = 0.00125;
      sunHex = 0x9cbcf7;
      sunInt = 1.05;
      hemiSky = 0x264173;
      hemiGround = 0x0f1520;
      hemiInt = 0.36;
      fillHex = 0x26457a;
      fillInt = 0.22;
      exposure = 1.24;
      flareVisible = false;
    }

    // Blend lighting & fog dynamically with weather condition
    if (isStorm) {
      skyHex = tod === 'night' ? 0x060911 : 0x3b495e;
      fogHex = tod === 'night' ? 0x080d18 : 0x4a596e;
      fogDensity = Math.max(fogDensity, tod === 'night' ? 0.0024 : 0.00165);
      sunInt *= 0.34;
      hemiInt *= 0.78;
      fillInt *= 0.7;
      exposure += 0.06;
      flareVisible = false;
    } else if (weather === 'rain') {
      skyHex = tod === 'night' ? 0x070d1a : 0x627891;
      fogHex = tod === 'night' ? 0x0a1222 : 0x788da4;
      fogDensity = Math.max(fogDensity, tod === 'night' ? 0.0021 : 0.00118);
      sunInt *= 0.56;
      hemiInt *= 0.88;
      flareVisible = false;
    } else if (isFog) {
      fogHex = tod === 'night' ? 0x111a2b : tod === 'sunset' ? 0xd0bca8 : 0xbdd0e0;
      skyHex = fogHex;
      fogDensity = Math.max(fogDensity, 0.0034);
      sunInt *= 0.62;
      flareVisible = false;
    } else if (isCloudy) {
      fogDensity = Math.max(fogDensity, 0.00058);
      sunInt *= 0.78;
      flareOpacity *= 0.35;
    }

    // Dynamic PBR emissive response: lit building windows, lamps & beacons glow vividly at dusk, bad weather & night
    const windowEmissive =
      tod === 'night' ? 1.65 : tod === 'sunset' ? 0.85 : isStorm ? 0.72 : isRain || isFog ? 0.48 : 0.06;
    for (const m of this.emissiveWindowMats) {
      m.emissiveIntensity = windowEmissive;
    }
    const lampEmissive =
      tod === 'night' ? 2.35 : tod === 'sunset' ? 1.45 : isStorm ? 1.65 : isRain || isFog ? 1.15 : 0.22;
    for (const m of this.emissiveLampMats) {
      m.emissiveIntensity = lampEmissive;
    }
    const beaconEmissive =
      tod === 'night' ? 2.6 : tod === 'sunset' ? 1.85 : isRain || isFog ? 1.7 : 1.05;
    for (const m of this.emissiveBeaconMats) {
      m.emissiveIntensity = beaconEmissive;
    }

    // Dynamic wet asphalt puddles & specular reflections during rain/storm
    if (this.roadMat && 'roughness' in this.roadMat) {
      this.roadMat.roughness = isRain ? 0.56 : isFog ? 0.82 : 0.96;
      this.roadMat.metalness = isRain ? 0.24 : 0.08;
      this.roadMat.envMapIntensity = isRain ? 1.8 : this.isMobile ? 0.98 : 0.92;
    }
    if (this.asphaltNoise) {
      this.asphaltNoise.wetness.value = isStorm ? 1.0 : isRain ? 0.86 : isFog ? 0.26 : 0.0;
    }
    // Dynamic wind intensity for GPU foliage sway shader
    this.windStrengthUniform.value = isStorm ? 2.6 : isRain ? 1.55 : isCloudy ? 1.2 : 0.82;
    // Dynamic glowing streetlamp halos at dusk, night, rain, storm & fog
    if (this.lampHaloMat && this.lampHaloInst) {
      const haloOp =
        tod === 'night' ? 0.72 : tod === 'sunset' ? 0.42 : isStorm ? 0.52 : isRain || isFog ? 0.34 : 0.0;
      this.lampHaloMat.opacity = haloOp;
      this.lampHaloInst.visible = haloOp > 0.02;
    }
    // Retro-reflective Cat's-Eye road studs glow brightly at night, dusk, rain & fog
    if (this.roadStudMat && this.roadStudInst) {
      const studOp =
        tod === 'night' ? 0.96 : tod === 'sunset' ? 0.72 : isStorm || isFog ? 0.76 : isRain ? 0.58 : 0.16;
      this.roadStudMat.opacity = studOp;
      this.roadStudInst.visible = studOp > 0.05;
    }
    // Selective HDR Bloom tuning per lighting mood
    if (this.bloomPass) {
      this.bloomPass.strength =
        tod === 'night' ? 0.42 : tod === 'sunset' ? 0.36 : isStorm ? 0.34 : isRain ? 0.3 : 0.24;
    }

    // Update sun direction matching syncTransforms() EXACTLY for sky scattering, shadows, flare & GI
    if (tod === 'sunset') {
      this.giSunDir.set(0.84, 0.20, 0.50).normalize();
    } else if (tod === 'night') {
      this.giSunDir.set(0.38, 0.81, -0.38).normalize();
    } else {
      this.giSunDir.set(0.76, 0.28, 0.58).normalize();
    }

    // Update real-time Rayleigh + Mie atmospheric scattering sky dome
    if (this.skyDome) {
      updateAtmosphericSky(this.skyDome.material as THREE.ShaderMaterial, {
        tod,
        weather,
        sunDir: this.giSunDir,
        timeSec: this.signalTimer,
      });
    }

    // Tune single-pass 3-way filmic Color Grading shader uniforms for crisp, unmistakably cinematic look
    if (this.casPass) {
      const enabled = this.wheelSettings.cinematicGrade !== false;
      this.casPass.uniforms.uCinematic.value = enabled ? 1.0 : 0.0;
      this.casPass.uniforms.uExposure.value =
        isStorm ? 0.94 : isFog ? 0.96 : tod === 'night' ? 1.12 : tod === 'sunset' ? 1.04 : 1.0;
      this.casPass.uniforms.uWarmth.value =
        isRain || isStorm ? -0.042 : tod === 'sunset' ? 0.094 : tod === 'night' ? -0.035 : 0.044;
      this.casPass.uniforms.uSaturation.value =
        isStorm ? 0.9 : weather === 'rain' ? 1.0 : isFog ? 0.88 : tod === 'sunset' ? 1.36 : 1.29;
      this.casPass.uniforms.uContrast.value = isFog ? 1.06 : isStorm ? 1.21 : 1.18;
      this.casPass.uniforms.uVignette.value = tod === 'night' ? 0.3 : isStorm ? 0.26 : 0.19;
      const shTint = this.casPass.uniforms.uShadowTint.value as THREE.Color;
      const hiTint = this.casPass.uniforms.uHighlightTint.value as THREE.Color;
      if (isStorm || weather === 'rain') {
        shTint.setRGB(0.84, 0.93, 1.1);
        hiTint.setRGB(0.95, 1.0, 1.06);
      } else if (isFog) {
        shTint.setRGB(0.92, 0.97, 1.04);
        hiTint.setRGB(1.02, 1.01, 0.98);
      } else if (tod === 'sunset') {
        shTint.setRGB(0.85, 0.89, 1.16);
        hiTint.setRGB(1.16, 1.02, 0.82);
      } else if (tod === 'night') {
        shTint.setRGB(0.80, 0.91, 1.18);
        hiTint.setRGB(1.1, 1.01, 0.9);
      } else {
        shTint.setRGB(0.88, 0.95, 1.1);
        hiTint.setRGB(1.09, 1.03, 0.91);
      }
    }

    this.scene.background = new THREE.Color(skyHex);
    const effectiveFogDensity = this.isMobile ? Math.max(fogDensity, 0.00032) : fogDensity;
    this.scene.fog = new THREE.FogExp2(fogHex, effectiveFogDensity);
    this.sunLight.color.setHex(sunHex);
    this.sunLight.intensity = sunInt;
    this.sunDirUniform.value.copy(this.giSunDir).normalize();
    this.sunColorUniform.value.setHex(sunHex);
    if (this.terrainShader) {
      this.terrainShader.fogColor.value.setHex(fogHex);
      this.terrainShader.fogStrength.value = isFog ? 0.62 : isRain || isStorm ? 0.5 : tod === 'sunset' ? 0.48 : 0.38;
    }
    this.gi.applyAtmosphere({
      tod,
      weather,
      isMobile: this.isMobile,
      sunDir: this.giSunDir,
      skyHex: hemiSky,
      fogHex,
      groundHex: hemiGround,
      sunHex,
      fillHex,
    });
    // Slightly soften HemisphereLight since SH9 LightProbe now delivers true multi-bounce sky/horizon/ground GI
    this.hemiLight.color.setHex(hemiSky);
    this.hemiLight.groundColor.setHex(hemiGround);
    this.hemiLight.intensity = this.isMobile ? hemiInt * 0.85 : hemiInt * 0.78;
    this.fillLight.color.setHex(fillHex);
    this.fillLight.intensity = fillInt;
    if (this.headlightSpot) {
      const wantSpot = !this.isMobile || tod === 'night';
      if (wantSpot && !this.headlightSpot.parent) {
        this.scene.add(this.headlightSpot);
      } else if (!wantSpot && this.headlightSpot.parent) {
        this.scene.remove(this.headlightSpot);
      }
    }
    const effectiveExposure = exposure * (this.isMobile ? 1.04 : 1.0);
    this.baseExposure = effectiveExposure;
    this.renderer.toneMappingExposure = effectiveExposure * this.autoExposureGain;
    if (this.sunFlareSprite) {
      this.sunFlareSprite.visible = flareVisible;
      (this.sunFlareSprite.material as THREE.SpriteMaterial).opacity = flareOpacity;
    }
  }

  public applyTimeOfDay(tod: TimeOfDay): void {
    this.wheelSettings.timeOfDay = tod;
    if (tod === 'morning') this.simMinutes = 9 * 60 + 30;
    else if (tod === 'sunset') this.simMinutes = 18 * 60 + 25;
    else this.simMinutes = 22 * 60 + 15;

    this.applyAtmosphereAndFog();
  }

  public setWeather(weather: WeatherType): void {
    this.wheelSettings.weather = weather;
    this.applyAtmosphereAndFog();
    if ((weather === 'rain' || weather === 'storm') && !this.wipersOn) {
      this.wipersOn = true;
    }
  }

  public getClockLabel(): string {
    const mins = ((Math.floor(this.simMinutes) % 1440) + 1440) % 1440;
    const hh = String(Math.floor(mins / 60)).padStart(2, '0');
    const mm = String(mins % 60).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  public captureScreenshot(): void {
    // Render crisp current frame immediately before grabbing PNG buffer
    if (this.composer && (this.wheelSettings.casSharpness ?? 0.44) > 0.01) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    try {
      const dataUrl = this.renderer.domElement.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `yolkaptan-${Date.now()}.png`;
      a.click();
    } catch {
      // ignore export errors
    }
  }

  public shiftUp(): void {
    if (this.wheelSettings.transmission === 'automatic') {
      this.wheelSettings.transmission = 'sequential';
    }
    this.shiftUpPending = true;
  }

  public shiftDown(): void {
    if (this.wheelSettings.transmission === 'automatic') {
      this.wheelSettings.transmission = 'sequential';
    }
    this.shiftDownPending = true;
  }

  public setDirectGear(gear: number): void {
    if (this.wheelSettings.transmission === 'automatic') {
      this.wheelSettings.transmission = 'h-shifter';
    }
    this.directGearPending = Math.max(-1, Math.min(12, Math.round(gear)));
  }

  public toggleRangeHigh(): boolean {
    this.rangeHigh = !this.rangeHigh;
    this.audio.playGearShift();
    return this.rangeHigh;
  }

  private createNameTagTexture(name: string, accentHex = '#f59e0b', sub?: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 64);
      ctx.fillStyle = 'rgba(10, 15, 24, 0.86)';
      ctx.beginPath();
      ctx.roundRect(10, 8, 236, 48, 12);
      ctx.fill();
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = sub ? `${name.slice(0, 13)} · ${sub}` : name.slice(0, 18);
      ctx.fillText(label, 128, 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private refreshLocalDriverLabel(): void {
    if (!this.driver) return;
    if (this.driverLabelSprite) {
      this.driver.root.remove(this.driverLabelSprite);
      (this.driverLabelSprite.material as THREE.SpriteMaterial).dispose();
      this.driverLabelSprite = null;
    }
    if (this.driverLabelTex) {
      this.driverLabelTex.dispose();
      this.driverLabelTex = null;
    }
    const tex = this.createNameTagTexture(this.driverName || 'Kaptan', '#f59e0b');
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const spr = new THREE.Sprite(mat);
    spr.scale.set(2.5, 0.62, 1);
    spr.position.set(0, 2.38, 0);
    this.driver.root.add(spr);
    this.driverLabelTex = tex;
    this.driverLabelSprite = spr;
  }

  private rebuildDriverMesh(appearance: DriverAppearance, visible: boolean): void {
    const clean = sanitizeDriverAppearance(appearance);
    this.driverAppearance = clean;
    if (this.driver) {
      this.scene.remove(this.driver.root);
      this.driver.dispose();
      this.driver = null;
    }
    if (this.driverLabelSprite) {
      (this.driverLabelSprite.material as THREE.SpriteMaterial).dispose();
      this.driverLabelSprite = null;
    }
    if (this.driverLabelTex) {
      this.driverLabelTex.dispose();
      this.driverLabelTex = null;
    }
    const built = buildDriverCharacterMesh(clean);
    built.root.visible = visible;
    built.root.position.set(this.driverX, this.driverY, this.driverZ);
    built.root.rotation.y = this.driverYaw;
    built.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = !this.isLowEndMobile;
        obj.receiveShadow = true;
      }
    });
    this.driver = built;
    this.refreshLocalDriverLabel();
    this.scene.add(built.root);
  }

  public setDriverAppearance(appearance: DriverAppearance): void {
    this.rebuildDriverMesh(appearance, this.onFoot);
  }

  public setDriverName(name: string): void {
    const clean = sanitizeDriverName(name, 'Kaptan');
    if (clean === this.driverName && this.driverLabelSprite) return;
    this.driverName = clean;
    this.refreshLocalDriverLabel();
  }

  public setSelfMpId(id: string | null): void {
    this.selfMpId = id;
    if (!id && this.ridingDriverId) {
      this.exitRemotePassenger();
    }
  }

  public isOnFoot(): boolean {
    return this.onFoot;
  }

  public getNearBoardableVehicle(): { id: string; name: string; isOwn: boolean; dist: number } | null {
    if (!this.onFoot) return null;
    const ownName = `${this.currentTruckSpec.brand} ${this.currentTruckSpec.model}`;
    const ownDist = Math.hypot(this.driverX - this.physics.x, this.driverZ - this.physics.z);
    let best: { id: string; name: string; isOwn: boolean; dist: number } | null =
      ownDist <= 12.5 ? { id: '__own__', name: ownName, isOwn: true, dist: ownDist } : null;

    for (const wv of this.worldVehicles) {
      const d = Math.hypot(this.driverX - wv.x, this.driverZ - wv.z);
      if (d <= 11.5 && (!best || d < best.dist)) {
        const sp = getTruckById(wv.truckId);
        best = { id: wv.id, name: `${sp.brand} ${sp.model}`, isOwn: Boolean(wv.isOwnOriginal), dist: d };
      }
    }
    return best;
  }

  public getNearTruckToBoard(): boolean {
    return Boolean(this.getNearBoardableVehicle());
  }

  public getNearRemoteToBoard(): { id: string; name: string; truckName: string } | null {
    if (this.screenState !== 'playing' || this.ridingDriverId) return null;
    const px = this.onFoot ? this.driverX : this.physics.x;
    const pz = this.onFoot ? this.driverZ : this.physics.z;
    const maxDist = this.onFoot ? 12.5 : 14.0;
    let best: { id: string; name: string; truckName: string; dist: number } | null = null;
    for (const [id, entry] of this.remoteTrucks) {
      if (entry.state.onFoot || entry.state.ridingDriverId) continue;
      const d = Math.hypot(px - entry.curX, pz - entry.curZ);
      if (d <= maxDist && (!best || d < best.dist)) {
        const sp = getTruckById(entry.state.truckId);
        best = { id, name: entry.state.name, truckName: `${sp.brand} ${sp.model}`, dist: d };
      }
    }
    return best ? { id: best.id, name: best.name, truckName: best.truckName } : null;
  }

  private setOnFootInternal(next: boolean): void {
    this.onFoot = next;
    if (this.driver) this.driver.root.visible = next;
    if (this.driverShadowMesh) this.driverShadowMesh.visible = next;
    if (!next) {
      for (const wv of this.worldVehicles) {
        wv.labelSprite.visible = false;
      }
    }
  }

  private startBoardingSequence(opts: {
    dir: 'enter' | 'exit';
    targetType: 'own' | 'world' | 'remote';
    targetName: string;
    vehicleX: number;
    vehicleZ: number;
    vehicleHeading: number;
    isTallCab: boolean;
    doorSide: 1 | -1;
    worldSlotId?: string;
    remoteDriverId?: string;
  }): void {
    const hSin = Math.sin(opts.vehicleHeading);
    const hCos = Math.cos(opts.vehicleHeading);
    const leftX = hCos;
    const leftZ = -hSin;
    const vy = this.getRoadSurfaceY(opts.vehicleX, opts.vehicleZ);

    const stepX = opts.vehicleX + leftX * opts.doorSide * 1.92 + hSin * 1.15;
    const stepZ = opts.vehicleZ + leftZ * opts.doorSide * 1.92 + hCos * 1.15;
    const stepY = vy;

    const seatX = opts.vehicleX + leftX * opts.doorSide * 0.58 + hSin * 1.42;
    const seatZ = opts.vehicleZ + leftZ * opts.doorSide * 0.58 + hCos * 1.42;
    const seatY = vy + (opts.isTallCab ? 1.38 : 0.42);

    const standX = opts.vehicleX + leftX * opts.doorSide * 3.1 + hSin * 1.1;
    const standZ = opts.vehicleZ + leftZ * opts.doorSide * 3.1 + hCos * 1.1;
    const standY = vy;

    const outwardYaw = opts.vehicleHeading + opts.doorSide * Math.PI * 0.5;
    const inwardYaw = opts.vehicleHeading - opts.doorSide * Math.PI * 0.5;

    if (opts.dir === 'exit') {
      this.driverX = seatX;
      this.driverY = seatY;
      this.driverZ = seatZ;
      this.driverYaw = opts.vehicleHeading;
      this.setOnFootInternal(true);
      if (this.driver) {
        this.driver.root.visible = true;
        this.driver.root.position.set(seatX, seatY, seatZ);
        this.driver.root.rotation.y = this.driverYaw;
      }
      if (this.driverShadowMesh) {
        this.driverShadowMesh.visible = true;
        this.driverShadowMesh.position.set(standX, standY + 0.04, standZ);
      }
    }

    this.boardingAnim = {
      active: true,
      dir: opts.dir,
      progress: 0,
      duration: opts.dir === 'enter' ? 1.28 : 0.92,
      targetType: opts.targetType,
      worldSlotId: opts.worldSlotId,
      remoteDriverId: opts.remoteDriverId,
      targetName: opts.targetName,
      vehicleX: opts.vehicleX,
      vehicleY: vy,
      vehicleZ: opts.vehicleZ,
      vehicleHeading: opts.vehicleHeading,
      doorSide: opts.doorSide,
      startX: opts.dir === 'enter' ? this.driverX : seatX,
      startY: opts.dir === 'enter' ? this.driverY : seatY,
      startZ: opts.dir === 'enter' ? this.driverZ : seatZ,
      startYaw: opts.dir === 'enter' ? this.driverYaw : opts.vehicleHeading,
      stepX,
      stepY,
      stepZ,
      seatX,
      seatY,
      seatZ,
      endX: opts.dir === 'enter' ? seatX : standX,
      endY: opts.dir === 'enter' ? seatY : standY,
      endZ: opts.dir === 'enter' ? seatZ : standZ,
      endYaw: opts.dir === 'enter' ? inwardYaw : outwardYaw,
    };
  }

  private updateBoardingAnim(dt: number): void {
    const anim = this.boardingAnim;
    if (!anim || !anim.active || !this.driver) {
      this.boardingAnim = null;
      return;
    }
    anim.progress = Math.min(1, anim.progress + dt / anim.duration);
    const p = anim.progress;

    if (anim.dir === 'enter') {
      if (p < 0.24) {
        const w = p / 0.24;
        const sw = w * w * (3 - 2 * w);
        this.driverX = anim.startX + (anim.stepX - anim.startX) * sw;
        this.driverZ = anim.startZ + (anim.stepZ - anim.startZ) * sw;
        this.driverY = anim.startY + (anim.stepY - anim.startY) * sw;
        const dYaw = normalizeAngle(anim.endYaw - anim.startYaw);
        this.driverYaw = normalizeAngle(anim.startYaw + dYaw * sw);
        this.driverWalkPhase += dt * 10.5;
        animateDriverRig(this.driver, {
          phase: this.driverWalkPhase,
          speedRatio: 0.72,
          sprinting: false,
          sitting: false,
          idleTime: this.signalTimer,
        });
      } else {
        const u = (p - 0.24) / 0.76;
        const su = u * u * (3 - 2 * u);
        this.driverX = anim.stepX + (anim.seatX - anim.stepX) * su;
        this.driverZ = anim.stepZ + (anim.seatZ - anim.stepZ) * su;
        this.driverY = anim.stepY + (anim.seatY - anim.stepY) * su;
        const seatTurnT = Math.max(0, (u - 0.65) / 0.35);
        const sTurn = seatTurnT * seatTurnT * (3 - 2 * seatTurnT);
        const dYaw = normalizeAngle(anim.vehicleHeading - anim.endYaw);
        this.driverYaw = normalizeAngle(anim.endYaw + dYaw * sTurn);
        animateDriverRig(this.driver, {
          phase: 0,
          speedRatio: 0,
          boardingProgress: u,
          boardingDir: 'enter',
          idleTime: this.signalTimer,
        });
      }
    } else {
      if (p < 0.76) {
        const u = p / 0.76;
        const su = u * u * (3 - 2 * u);
        this.driverX = anim.seatX + (anim.stepX - anim.seatX) * su;
        this.driverZ = anim.seatZ + (anim.stepZ - anim.seatZ) * su;
        this.driverY = anim.seatY + (anim.stepY - anim.seatY) * su;
        const outTurn = Math.min(1, u * 1.8);
        const dYaw = normalizeAngle(anim.endYaw - anim.startYaw);
        this.driverYaw = normalizeAngle(anim.startYaw + dYaw * outTurn);
        animateDriverRig(this.driver, {
          phase: 0,
          speedRatio: 0,
          boardingProgress: u,
          boardingDir: 'exit',
          idleTime: this.signalTimer,
        });
      } else {
        const w = (p - 0.76) / 0.24;
        const sw = w * w * (3 - 2 * w);
        this.driverX = anim.stepX + (anim.endX - anim.stepX) * sw;
        this.driverZ = anim.stepZ + (anim.endZ - anim.stepZ) * sw;
        this.driverY = anim.stepY + (anim.endY - anim.stepY) * sw;
        this.driverYaw = anim.endYaw;
        this.driverWalkPhase += dt * 9.0;
        animateDriverRig(this.driver, {
          phase: this.driverWalkPhase,
          speedRatio: 0.55 * (1 - sw),
          sprinting: false,
          sitting: false,
          idleTime: this.signalTimer,
        });
      }
    }

    this.driver.root.position.set(this.driverX, this.driverY, this.driverZ);
    this.driver.root.rotation.y = this.driverYaw;
    if (this.driverShadowMesh) {
      this.driverShadowMesh.position.set(this.driverX, anim.stepY + 0.04, this.driverZ);
    }

    if (p < 1) return;

    // Animation complete — commit final seated or standing state
    this.boardingAnim = null;
    if (anim.dir === 'enter') {
      if (anim.targetType === 'own') {
        this.setOnFootInternal(false);
        this.orbitYawOffset = 0;
        this.orbitPitchOffset = 0.16;
        this.audio.playGearShift();
        this.callbacks.onNotice?.(`${anim.targetName} aracına bindiniz — iyi yolculuklar!`);
        this.callbacks.onStateSyncRequest?.();
      } else if (anim.targetType === 'world' && anim.worldSlotId) {
        this.commitBoardWorldVehicleSlot(anim.worldSlotId);
      } else if (anim.targetType === 'remote' && anim.remoteDriverId) {
        this.commitBoardRemotePassenger(anim.remoteDriverId);
      }
    } else {
      this.driverWalkPhase = 0;
      this.driverMoveSpeed = 0;
      this.orbitYawOffset = 0;
      this.orbitPitchOffset = 0.22;
      this.callbacks.onStateSyncRequest?.();
    }
  }

  private commitBoardWorldVehicleSlot(slotId: string): boolean {
    const idx = this.worldVehicles.findIndex((v) => v.id === slotId);
    if (idx < 0) return false;
    const target = this.worldVehicles[idx];
    this.worldVehicles.splice(idx, 1);

    const leaveSlotId = this.activeWorldSlotId || '__own_original__';
    this.addWorldParkedVehicle(
      leaveSlotId,
      this.currentTruckSpec.id,
      this.currentPaintHex,
      this.currentEngineTier,
      this.physics.x,
      this.physics.z,
      this.physics.heading,
      leaveSlotId === '__own_original__'
    );

    this.scene.remove(target.rig.root);
    target.rig.dispose();
    this.scene.remove(target.shadowDisc);
    target.shadowDisc.geometry.dispose();
    (target.shadowDisc.material as THREE.Material).dispose();
    target.labelTex.dispose();
    (target.labelSprite.material as THREE.SpriteMaterial).dispose();

    const newSpec = getTruckById(target.truckId);
    if (newSpec.vehicleType === 'bus' && this.activeJob) {
      this.cancelJob();
    }
    this.activeWorldSlotId = target.isOwnOriginal ? null : target.id;
    this.physics.x = target.x;
    this.physics.z = target.z;
    this.physics.heading = target.heading;
    this.physics.trailerHeading = target.heading;
    this.physics.speedMs = 0;
    this.physics.gear = 0;
    this.physics.steerAngle = 0;
    this.handbrakeToggle = false;

    this.applyTruckRigDirect(target.truckId, target.paintHex, target.engineTier);
    this.setOnFootInternal(false);
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0.16;
    this.audio.playGearShift();
    this.snapCameraImmediate();
    const vName = `${newSpec.brand} ${newSpec.model}`;
    this.callbacks.onBoardWorldVehicle?.(target.truckId, target.paintHex, vName, Boolean(target.isOwnOriginal));
    this.callbacks.onNotice?.(`${vName} aracına bindiniz — iyi yolculuklar!`);
    this.callbacks.onStateSyncRequest?.();
    return true;
  }

  private commitBoardRemotePassenger(driverId: string): boolean {
    const host = this.remoteTrucks.get(driverId);
    if (!host || host.state.onFoot || host.state.ridingDriverId) {
      this.setOnFootInternal(true);
      this.callbacks.onNotice?.('Bu sürücü şu an araç kullanmıyor.');
      return false;
    }
    if (this.onFoot) {
      this.setOnFootInternal(false);
    } else {
      this.handbrakeToggle = true;
      this.physics.speedMs = 0;
    }
    this.ridingDriverId = driverId;
    this.passengerCamView = 'cabin';
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0.14;
    this.audio.playGearShift();
    this.callbacks.onNotice?.(`${host.state.name} aracına yolcu olarak bindiniz! Kamera [C], İn [E]`);
    this.callbacks.onStateSyncRequest?.();
    return true;
  }

  public boardRemotePassenger(driverId: string): boolean {
    if (this.screenState !== 'playing' || this.boardingAnim?.active) return false;
    const host = this.remoteTrucks.get(driverId);
    if (!host || host.state.onFoot || host.state.ridingDriverId) {
      this.callbacks.onNotice?.('Bu sürücü şu an araç kullanmıyor.');
      return false;
    }
    if (this.onFoot && this.driver) {
      const sp = getTruckById(host.state.truckId);
      this.startBoardingSequence({
        dir: 'enter',
        targetType: 'remote',
        targetName: host.state.name,
        vehicleX: host.curX,
        vehicleZ: host.curZ,
        vehicleHeading: host.curHeading,
        isTallCab: sp.vehicleType === 'truck' || sp.vehicleType === 'bus',
        doorSide: -1,
        remoteDriverId: driverId,
      });
      return true;
    }
    return this.commitBoardRemotePassenger(driverId);
  }

  public exitRemotePassenger(): void {
    if (!this.ridingDriverId) return;
    const host = this.remoteTrucks.get(this.ridingDriverId);
    this.ridingDriverId = null;

    if (host && this.driver) {
      const sp = getTruckById(host.state.truckId);
      this.startBoardingSequence({
        dir: 'exit',
        targetType: 'remote',
        targetName: host.state.name,
        vehicleX: host.curX,
        vehicleZ: host.curZ,
        vehicleHeading: host.curHeading,
        isTallCab: sp.vehicleType === 'truck' || sp.vehicleType === 'bus',
        doorSide: -1,
      });
      this.audio.playAirBrake();
      this.callbacks.onNotice?.('Arkadaşının aracından indiniz — yürümek için WASD, kendi aracın için [E].');
      return;
    }

    const hSin = Math.sin(this.physics.heading);
    const hCos = Math.cos(this.physics.heading);
    this.driverX = this.physics.x + hCos * 3.1 + hSin * 1.1;
    this.driverZ = this.physics.z - hSin * 3.1 + hCos * 1.1;
    this.driverYaw = this.physics.heading + Math.PI * 0.5;
    this.driverY = Math.max(0.06, getTerrainHeight(this.driverX, this.driverZ));
    this.driverWalkPhase = 0;
    this.driverMoveSpeed = 0;
    this.orbitYawOffset = 0;
    this.orbitPitchOffset = 0.22;
    this.setOnFootInternal(true);
    if (this.driver) {
      this.driver.root.position.set(this.driverX, this.driverY, this.driverZ);
      this.driver.root.rotation.y = this.driverYaw;
    }
    if (this.driverShadowMesh) {
      this.driverShadowMesh.position.set(this.driverX, this.driverY + 0.04, this.driverZ);
    }
    this.audio.playAirBrake();
    this.callbacks.onNotice?.('Arkadaşının aracından indiniz — yürümek için WASD, kendi aracın için [E].');
    this.callbacks.onStateSyncRequest?.();
  }

  public toggleOnFoot(): boolean {
    if (this.screenState !== 'playing') return this.onFoot;
    if (this.boardingAnim?.active) return this.onFoot;

    if (this.ridingDriverId) {
      this.exitRemotePassenger();
      return true;
    }

    if (!this.onFoot) {
      const speedKmh = Math.abs(this.physics.speedMs) * 3.6;
      if (speedKmh > 14) {
        this.callbacks.onNotice?.('İnmek için önce tırı yavaşlatın veya durdurun.');
        return false;
      }
      this.handbrakeToggle = true;
      this.physics.speedMs = 0;
      this.hornActive = false;
      this.audio.playAirBrake();
      if (this.driver) {
        this.startBoardingSequence({
          dir: 'exit',
          targetType: 'own',
          targetName: `${this.currentTruckSpec.brand} ${this.currentTruckSpec.model}`,
          vehicleX: this.physics.x,
          vehicleZ: this.physics.z,
          vehicleHeading: this.physics.heading,
          isTallCab: this.currentTruckSpec.vehicleType === 'truck' || this.currentTruckSpec.vehicleType === 'bus',
          doorSide: 1,
        });
      }
      this.callbacks.onNotice?.('Araçtan iniyorsunuz — WASD ile yürüyün, park halindeki araçlara [E] ile binin.');
      this.callbacks.onStateSyncRequest?.();
      return true;
    }

    // Re-enter own vehicle OR board nearest parked world vehicle via full skeletal climbing animation!
    const nearOwnOrWorld = this.getNearBoardableVehicle();
    if (nearOwnOrWorld && this.driver) {
      if (nearOwnOrWorld.isOwn && nearOwnOrWorld.id === '__own__') {
        this.startBoardingSequence({
          dir: 'enter',
          targetType: 'own',
          targetName: nearOwnOrWorld.name,
          vehicleX: this.physics.x,
          vehicleZ: this.physics.z,
          vehicleHeading: this.physics.heading,
          isTallCab: this.currentTruckSpec.vehicleType === 'truck' || this.currentTruckSpec.vehicleType === 'bus',
          doorSide: 1,
        });
        return false;
      }
      const wv = this.worldVehicles.find((v) => v.id === nearOwnOrWorld.id);
      if (wv) {
        const sp = getTruckById(wv.truckId);
        this.startBoardingSequence({
          dir: 'enter',
          targetType: 'world',
          targetName: nearOwnOrWorld.name,
          vehicleX: wv.x,
          vehicleZ: wv.z,
          vehicleHeading: wv.heading,
          isTallCab: sp.vehicleType === 'truck' || sp.vehicleType === 'bus',
          doorSide: 1,
          worldSlotId: wv.id,
        });
        return false;
      }
    }

    const nearRemote = this.getNearRemoteToBoard();
    if (nearRemote && this.boardRemotePassenger(nearRemote.id)) {
      return false;
    }

    this.callbacks.onNotice?.('Binmek için bir araca biraz daha yaklaşın.');
    return true;
  }

  private updateOnFoot(dt: number): void {
    if (!this.driver) return;
    let moveForward = 0;
    let turnInput = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchInput.throttle) moveForward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchInput.brake) moveForward -= 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchInput.left) turnInput += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchInput.right) turnInput -= 1;

    // Classic comfortable turning with A/D (or left/right touch pads)
    if (turnInput !== 0) {
      this.driverYaw = normalizeAngle(this.driverYaw + turnInput * 2.6 * dt);
    }

    const sprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const maxWalkSpeed = sprinting ? 9.2 : 5.4;
    const targetSpeed = moveForward * maxWalkSpeed;
    const accel = 1 - Math.exp(-10 * dt);
    this.driverMoveSpeed += (targetSpeed - this.driverMoveSpeed) * accel;

    if (Math.abs(this.driverMoveSpeed) > 0.05) {
      this.driverX += Math.sin(this.driverYaw) * this.driverMoveSpeed * dt;
      this.driverZ += Math.cos(this.driverYaw) * this.driverMoveSpeed * dt;
    }

    // Clamp to world bounds safely
    this.driverX = Math.max(WORLD_BOUNDS.minX + 60, Math.min(WORLD_BOUNDS.maxX - 60, this.driverX));
    this.driverZ = Math.max(WORLD_BOUNDS.minZ + 60, Math.min(WORLD_BOUNDS.maxZ - 60, this.driverZ));

    // Gentle push-out so the driver never clips straight through their own or world vehicles
    const pushOutFromVehicle = (vx: number, vz: number, vHeading: number, halfBack: number) => {
      const relX = this.driverX - vx;
      const relZ = this.driverZ - vz;
      const hSin = Math.sin(vHeading);
      const hCos = Math.cos(vHeading);
      const localForward = relX * hSin + relZ * hCos;
      const localSide = relX * hCos - relZ * hSin;
      const halfW = 1.95;
      const halfFront = 4.5;
      if (Math.abs(localSide) < halfW && localForward < halfFront && localForward > -halfBack) {
        const pushSide = localSide >= 0 ? halfW : -halfW;
        this.driverX = vx + hSin * localForward + hCos * pushSide;
        this.driverZ = vz + hCos * localForward - hSin * pushSide;
      }
    };

    pushOutFromVehicle(this.physics.x, this.physics.z, this.physics.heading, this.physics.hasTrailer ? 14.5 : 4.5);
    for (const wv of this.worldVehicles) {
      const distSq = (this.driverX - wv.x) ** 2 + (this.driverZ - wv.z) ** 2;
      wv.labelSprite.visible = distSq <= 24 * 24;
      if (distSq <= 16 * 16) {
        const sp = getTruckById(wv.truckId);
        pushOutFromVehicle(wv.x, wv.z, wv.heading, sp.vehicleType === 'bus' ? 6.8 : 4.4);
      }
    }

    // Never walk through buildings, monuments, walls, or fuel pumps
    const walkHit = this.resolveCircleStaticCollisions(this.driverX, this.driverZ, 0.55);
    if (walkHit.hit) {
      this.driverX = walkHit.x;
      this.driverZ = walkHit.z;
    }

    // Keep feet planted cleanly on roads, plazas, and rolling hills
    const roadInfo = getNearestRoadInfo(this.driverX, this.driverZ, this._roadInfoOut);
    const onFlat =
      roadInfo.distance < ROAD_HALF_WIDTH + 4 || roadInfo.inPlaza || isOnDepotApron(this.driverX, this.driverZ);
    const roadY = this.getRoadSurfaceY(this.driverX, this.driverZ);
    const targetY = onFlat
      ? Math.max(roadY, getTerrainHeight(this.driverX, this.driverZ))
      : Math.max(0.05, getTerrainHeight(this.driverX, this.driverZ));
    this.driverY += (targetY - this.driverY) * (1 - Math.exp(-14 * dt));

    // Animate walking / sprinting legs, arms & slight vertical bob
    const absSpeed = Math.abs(this.driverMoveSpeed);
    const bob = absSpeed > 0.2 ? Math.abs(Math.sin(this.driverWalkPhase)) * (sprinting ? 0.09 : 0.055) : 0;
    if (absSpeed > 0.2) {
      this.driverWalkPhase += dt * (sprinting ? 12.5 : 8.2) * (absSpeed / maxWalkSpeed + 0.35);
    } else {
      this.driverWalkPhase = 0;
    }
    animateDriverRig(this.driver, {
      phase: this.driverWalkPhase,
      speedRatio: absSpeed > 0.2 ? Math.min(1, absSpeed / maxWalkSpeed) : 0,
      sprinting,
      sitting: false,
      idleTime: this.signalTimer,
    });

    this.driver.root.position.set(this.driverX, this.driverY + bob, this.driverZ);
    this.driver.root.rotation.y = this.driverYaw;
    if (this.driverShadowMesh) {
      this.driverShadowMesh.position.set(this.driverX, this.driverY + 0.04, this.driverZ);
    }
  }

  public captureSelfieDataUrl(frontAngle = true): string {
    const savedPos = this.camera.position.clone();
    const savedQuat = this.camera.quaternion.clone();
    const savedFov = this.camera.fov;

    if (this.onFoot && this.driver) {
      // Frame the driver standing beside the truck for a crisp hero selfie
      const fx = Math.sin(this.driverYaw);
      const fz = Math.cos(this.driverYaw);
      const rx = Math.cos(this.driverYaw);
      const rz = -Math.sin(this.driverYaw);
      const camX = this.driverX + fx * 3.8 + (frontAngle ? rx * 1.4 : -rx * 1.4);
      const camZ = this.driverZ + fz * 3.8 + (frontAngle ? rz * 1.4 : -rz * 1.4);
      const camGround = Math.max(getTerrainHeight(camX, camZ), 0);
      this.camera.position.set(camX, Math.max(this.driverY, camGround) + 1.85, camZ);
      this.camera.fov = 50;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(
        (this.driverX * 0.72 + this.physics.x * 0.28),
        this.driverY + 1.38,
        (this.driverZ * 0.72 + this.physics.z * 0.28)
      );
    } else if (frontAngle) {
      // Frame a crisp 3/4 hero selfie right in front of the truck cabin & decorations
      const hSin = Math.sin(this.physics.heading);
      const hCos = Math.cos(this.physics.heading);
      const rightX = -hCos;
      const rightZ = hSin;
      const camX = this.physics.x + hSin * 8.4 + rightX * 3.8;
      const camZ = this.physics.z + hCos * 8.4 + rightZ * 3.8;
      const groundY = Math.max(this.getRoadSurfaceY(camX, camZ), getTerrainHeight(camX, camZ), 0);
      this.camera.position.set(camX, groundY + 2.47, camZ);
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(
        this.physics.x + hSin * 1.1,
        Math.max(this.getRoadSurfaceY(this.physics.x, this.physics.z), getTerrainHeight(this.physics.x, this.physics.z), 0) + 2.17,
        this.physics.z + hCos * 1.1
      );
    }

    if (this.composer && (this.wheelSettings.casSharpness ?? 0.44) > 0.01) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    let dataUrl = '';
    try {
      dataUrl = this.renderer.domElement.toDataURL('image/jpeg', 0.88);
    } catch {
      dataUrl = '';
    }

    // Restore gameplay camera cleanly
    this.camera.position.copy(savedPos);
    this.camera.quaternion.copy(savedQuat);
    this.camera.fov = savedFov;
    this.camera.updateProjectionMatrix();
    return dataUrl;
  }

  public setRenderSuspended(suspended: boolean): void {
    this.renderSuspended = suspended;
    this.audio.setSuspended(suspended);
    if (!suspended) {
      this.lastFrameMs = performance.now();
    }
  }

  public setScreenState(state: GameScreenState): void {
    const prev = this.screenState;
    this.screenState = state;
    if (state === 'title' && this.onFoot) {
      this.setOnFootInternal(false);
    }
    if (state === 'playing') {
      this.audio.unlock();
      this.keys.clear();
      if (prev === 'title') {
        this.snapCameraImmediate();
      }
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.audio.setVolumes(this.wheelSettings.masterVolume, this.wheelSettings.engineVolume, muted);
    this.ezanPlayer.setMuted(muted);
  }

  public toggleEzanPreview(): void {
    if (this.ezanPlayer.isPlaying()) {
      this.ezanPlayer.stop();
      this.callbacks.onNotice?.('Ezan sesi durduruldu');
      return;
    }
    const label = `${this.nextPrayerLabel} Vakti`;
    this.ezanPlayer.setMuted(this.muted);
    this.ezanPlayer.setVolume((this.wheelSettings.masterVolume ?? 0.7) * (this.wheelSettings.ambientVolume ?? 0.75));
    this.ezanPlayer.start(label);
    this.ezanWaveId++;
    this.ezanWaveStartSec = this.signalTimer;
    this.callbacks.onNotice?.(`Huzurlu Makam Ezan Okunuyor (${label})`);
  }

  private computeTargetPixelRatio(): number {
    const mode = this.wheelSettings.upscaleMode ?? 'balanced';
    const preset = getUpscalePreset(mode);
    const rawDpr = window.devicePixelRatio || 1;
    const isUltra = mode === 'ultra';
    const isQuality = mode === 'quality';
    if (this.isSoftwareGl) {
      return Math.min(1, preset.renderScale);
    }
    if (this.isMobile) {
      if (this.isLowEndMobile) {
        return Math.min(rawDpr, 1.15);
      }
      if (isUltra || isQuality) {
        return Math.min(rawDpr, 1.5);
      }
      if (mode === 'balanced') {
        return Math.min(rawDpr, 1.38);
      }
      return Math.min(rawDpr, 1.25);
    }
    const maxAllowedPr = isUltra ? Math.min(Math.max(rawDpr, 1.5), 2.5) : Math.min(Math.max(rawDpr, 1.25), 2.0);
    return isUltra
      ? Math.min(maxAllowedPr, Math.max(rawDpr, 1.5))
      : Math.max(1.0, Math.min(maxAllowedPr, rawDpr * preset.renderScale));
  }

  private applyGraphicsQuality(): void {
    const sharpness = this.wheelSettings.casSharpness ?? 0.44;
    const shadowQ: ShadowQuality = this.wheelSettings.shadowQuality ?? 'ultra';
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const targetPr = this.computeTargetPixelRatio();
    this.renderer.getSize(this.tmpSize);
    const sizeChanged =
      Math.abs(this.renderer.getPixelRatio() - targetPr) > 0.001 ||
      Math.abs(this.tmpSize.x - w) > 0.5 ||
      Math.abs(this.tmpSize.y - h) > 0.5;
    if (sizeChanged) {
      this.renderer.setPixelRatio(targetPr);
      this.renderer.setSize(w, h);
    }

    // Dynamic shadow map resolution (mobile keeps soft contact shadows for 60fps zero-spike performance across all presets)
    const effectiveShadowQ: ShadowQuality =
      this.isSoftwareGl || this.isLowEndMobile || this.isMobile ? 'off' : shadowQ;
    if (!this.isSoftwareGl && this.lastAppliedShadowQ !== effectiveShadowQ) {
      this.lastAppliedShadowQ = effectiveShadowQ;
      const enabled = effectiveShadowQ !== 'off';
      this.renderer.shadowMap.enabled = enabled;
      if (this.sunLight) {
        this.sunLight.castShadow = enabled;
        const mapSz = effectiveShadowQ === 'ultra' ? 2048 : 1024;
        if (enabled && this.sunLight.shadow.mapSize.x !== mapSz) {
          this.sunLight.shadow.mapSize.set(mapSz, mapSz);
          this.sunLight.shadow.map?.dispose();
          this.sunLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = enabled;
    }

    if (this.composer && this.casPass) {
      if (sizeChanged) {
        this.composer.setPixelRatio(targetPr);
        this.composer.setSize(w, h);
        this.bloomPass?.setSize(Math.max(1, Math.round(w * 0.5)), Math.max(1, Math.round(h * 0.5)));
      }
      const resUniform = this.casPass.uniforms.uResolution.value as THREE.Vector2;
      resUniform.set(Math.max(1, Math.round(w * targetPr)), Math.max(1, Math.round(h * targetPr)));
      this.casPass.uniforms.uSharpness.value = Math.max(0, Math.min(1, sharpness));
      this.casPass.uniforms.uCinematic.value = this.wheelSettings.cinematicGrade !== false ? 1.0 : 0.0;
    }
    this.applyAtmosphereAndFog();
    if (sizeChanged) {
      if (this.composer && (sharpness > 0.01 || this.wheelSettings.cinematicGrade !== false)) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }
  }

  public updateWheelSettings(settings: WheelSettings): void {
    const todChanged = settings.timeOfDay !== this.wheelSettings.timeOfDay;
    const weatherChanged = settings.weather !== this.wheelSettings.weather;
    const trafficChanged =
      (settings.trafficEnabled !== false) !== (this.wheelSettings.trafficEnabled !== false);
    const gfxChanged =
      settings.upscaleMode !== this.wheelSettings.upscaleMode ||
      settings.casSharpness !== this.wheelSettings.casSharpness ||
      settings.shadowQuality !== this.wheelSettings.shadowQuality ||
      settings.cinematicGrade !== this.wheelSettings.cinematicGrade ||
      settings.graphicsPreset !== this.wheelSettings.graphicsPreset;
    this.wheelSettings = { ...settings };
    this.audio.setVolumes(
      settings.masterVolume,
      settings.engineVolume,
      this.muted,
      settings.ambientVolume ?? 0.75
    );
    this.ezanPlayer.setMuted(this.muted);
    this.ezanPlayer.setVolume((settings.masterVolume ?? 0.7) * (settings.ambientVolume ?? 0.75));
    if (todChanged) this.applyTimeOfDay(settings.timeOfDay);
    if (weatherChanged) this.setWeather(settings.weather ?? 'clear');
    if (trafficChanged) this.applyTrafficVisibility();
    if (gfxChanged) this.applyGraphicsQuality();
  }

  private bindMirrorMaterials(): void {
    if (this.isMobile) {
      // Zero-cost crisp PMREM mirror glass reflecting the sky, clouds, sun & horizon without offscreen double-scene freezes
      const mobileMirrorMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        metalness: 0.98,
        roughness: 0.03,
        envMapIntensity: 1.65,
      });
      this.truckRig.leftMirrorGlassMesh.material = mobileMirrorMat;
      this.truckRig.rightMirrorGlassMesh.material = mobileMirrorMat;
      return;
    }
    this.truckRig.leftMirrorGlassMat.map = this.leftMirrorRT.texture;
    this.truckRig.leftMirrorGlassMat.color.setHex(0xffffff);
    this.truckRig.leftMirrorGlassMat.needsUpdate = true;
    this.truckRig.rightMirrorGlassMat.map = this.rightMirrorRT.texture;
    this.truckRig.rightMirrorGlassMat.color.setHex(0xffffff);
    this.truckRig.rightMirrorGlassMat.needsUpdate = true;
  }

  private applyTruckRigDirect(truckId: string, paintHex: string, engineTier: number): void {
    this.clearBusPassengers();
    this.currentTruckSpec = getTruckById(truckId);
    this.currentPaintHex = paintHex;
    this.currentEngineTier = engineTier;
    this.scene.remove(this.truckRig.root);
    this.truckRig.dispose();
    this.truckRig = buildTruckRig(this.currentTruckSpec, paintHex, {
      lightweight: this.isLowEndMobile,
    });
    this.bindMirrorMaterials();
    this.truckRig.applyLivery(this.currentLivery, paintHex);
    this.truckRig.applyAccessories(this.currentAccessories);
    this.truckRig.setSoundSystem?.(this.currentSoundSystem);
    this.truckRig.applyDirt(this.dirtPercent, paintHex, this.currentLivery);
    this.scene.add(this.truckRig.root);
    this.physics.fuelL = Math.min(this.physics.fuelL, this.currentTruckSpec.fuelCapacityL);
    if (this.physics.fuelL < 80) this.physics.fuelL = this.currentTruckSpec.fuelCapacityL;
    this.beaconsOn = Boolean(this.currentTruckSpec.defaultBeacon);
    this.truckShadowDisc.scale.y = this.currentTruckSpec.vehicleType === 'bus' ? 1.28 : 1.0;
    this.audio.setVehicleAudioProfile(
      this.currentTruckSpec.engineSoundProfile ?? 'diesel-euro',
      engineTier,
      this.currentTruckSpec.hornPitchHz
    );
    this.syncTransforms();
  }

  public setActiveTruck(truckId: string, paintHex: string, engineTier: number): void {
    this.ownOriginalTruckId = truckId;
    this.ownOriginalPaintHex = paintHex;
    this.ownOriginalEngineTier = engineTier;
    this.activeWorldSlotId = null;
    const origIdx = this.worldVehicles.findIndex((v) => v.isOwnOriginal || v.id === '__own_original__');
    if (origIdx >= 0) {
      const old = this.worldVehicles[origIdx];
      this.worldVehicles.splice(origIdx, 1);
      this.scene.remove(old.rig.root);
      old.rig.dispose();
      this.scene.remove(old.shadowDisc);
      old.shadowDisc.geometry.dispose();
      (old.shadowDisc.material as THREE.Material).dispose();
      old.labelTex.dispose();
      (old.labelSprite.material as THREE.SpriteMaterial).dispose();
    }
    if (this.ridingDriverId) {
      this.ridingDriverId = null;
    }
    this.applyTruckRigDirect(truckId, paintHex, engineTier);
  }

  public setSuspensionSettings(settings: SuspensionSettings): void {
    const heightChanged = settings.height !== this.suspensionSettings.height;
    this.suspensionSettings = { ...settings };
    if (heightChanged) {
      this.audio.playSuspensionAir();
    }
  }

  public cycleSuspensionHeight(): SuspensionHeightMode {
    const order: SuspensionHeightMode[] = ['low', 'normal', 'high'];
    const idx = order.indexOf(this.suspensionSettings.height);
    const next = order[(idx + 1) % order.length];
    this.suspensionSettings = { ...this.suspensionSettings, height: next };
    this.audio.playSuspensionAir();
    const label = next === 'low' ? 'Alçak (Spor/Otoyol)' : next === 'high' ? 'Yüksek (Arazi/Rampa)' : 'Normal (Standart)';
    this.callbacks.onNotice?.(`Havalı Süspansiyon: ${label}`);
    return next;
  }

  public setPaintColor(hex: string): void {
    this.currentPaintHex = hex;
    this.truckRig.applyLivery(this.currentLivery, hex);
    this.truckRig.applyDirt(this.dirtPercent, hex, this.currentLivery);
  }

  public setLivery(livery: LiveryId): void {
    this.currentLivery = livery;
    this.truckRig.applyLivery(livery, this.currentPaintHex);
    this.truckRig.applyDirt(this.dirtPercent, this.currentPaintHex, livery);
  }

  public setAccessories(acc: TruckAccessories): void {
    this.currentAccessories = { ...acc };
    this.truckRig.applyAccessories(this.currentAccessories);
  }

  public setSoundSystem(spec: SoundSystemSpec | null, settings?: SoundSystemSettings): void {
    this.currentSoundSystem = spec;
    if (settings) {
      this.currentSoundSettings = { ...settings };
    }
    this.truckRig.setSoundSystem?.(spec);
  }

  public setSoundSystemSettings(settings: SoundSystemSettings): void {
    this.currentSoundSettings = { ...settings };
  }

  public setBassPulseProvider(provider: (() => number) | null): void {
    this.bassPulseProvider = provider;
  }

  public setSpatialAudioCallback(cb: ((gain01: number, lowpassHz: number) => void) | null): void {
    this.spatialAudioCallback = cb;
  }

  public toggleWipers(): void {
    this.wipersOn = !this.wipersOn;
  }

  public toggleBeacons(): void {
    this.beaconsOn = !this.beaconsOn;
  }

  public toggleRetarder(): void {
    this.retarderOn = !this.retarderOn;
  }

  public completeRefuel(): void {
    this.physics.fuelL = this.currentTruckSpec.fuelCapacityL;
    this.audio.playFuelPumpChime();
  }

  private startWashCycle(playSound = true): void {
    this.washStartDirt = this.dirtPercent;
    this.washAnimActive = true;
    this.washAnimProgress = 0;
    this.dirtPercent = 0;
    this.lastAppliedDirtInt = 0;
    if (playSound) {
      this.audio.playWashCycleSound();
    }
  }

  public completeWash(): void {
    this.startWashCycle(true);
  }

  public getNearStationInfo(): NearStationInfo | null {
    const st = getNearestServiceStation(this.physics.x, this.physics.z, 24);
    if (!st) return null;
    if (st.kind === 'fuel') {
      const missing = Math.max(0, this.currentTruckSpec.fuelCapacityL - this.physics.fuelL);
      const cost = Math.round(missing * 44); // realistic TR diesel feel scaled for gameplay
      return { id: st.id, kind: 'fuel', name: st.name, cost, neededAmount: Math.round(missing) };
    }
    const dirt = Math.round(this.dirtPercent);
    const cost = dirt > 5 ? 450 + Math.round(dirt * 8) : 0;
    return { id: st.id, kind: 'wash', name: st.name, cost, neededAmount: dirt };
  }

  public startJob(job: FreightJob): void {
    this.activeJob = {
      job,
      startedAtMs: performance.now(),
      elapsedSec: 0,
      damageAtStart: this.physics.damage,
      fuelAtStart: this.physics.fuelL,
    };

    const isBus = this.currentTruckSpec.vehicleType === 'bus';

    // Spawn truck or coach on the outgoing highway segment headed straight toward destination!
    const origin = getCityById(job.originCityId);
    const out = getOutgoingSegmentFromCity(origin.id, job.destinationCityId);
    const spawnT = out.dir === 1 ? 0.08 : 0.92;
    const s = getSegmentSampleAtT(out.segment.id, spawnT);
    const heading = out.dir === 1 ? s.heading : normalizeAngle(s.heading + Math.PI);
    const laneSign = out.dir === 1 ? 1 : -1;
    this.physics.x = s.x + s.nx * laneSign * LANE_OFFSET;
    this.physics.z = s.z + s.nz * laneSign * LANE_OFFSET;
    this.physics.heading = heading;
    this.physics.trailerHeading = heading;
    this.physics.speedMs = 0;
    this.physics.gear = 0;
    this.physics.steerAngle = 0;
    this.physics.hasTrailer = !isBus;
    this.physics.fuelL = this.currentTruckSpec.fuelCapacityL;
    this.handbrakeToggle = false;
    this.deliveryHoldTimer = 0;

    if (this.trailerRig) {
      this.scene.remove(this.trailerRig.root);
      this.trailerRig.dispose();
      this.trailerRig = null;
    }
    if (!isBus) {
      this.trailerRig = buildTrailerRig(job.trailerType, job.trailerColor, job.cargoName, {
        lightweight: this.isLowEndMobile,
      });
      this.trailerRig.setLandingGear?.(0);
      this.scene.add(this.trailerRig.root);
      this.trailerShadowDisc.visible = true;
      this.loadingSeqTotal = 2.6;
      this.loadingSeqTimer = this.loadingSeqTotal;
      this.audio.playHitchCouple();
      this.callbacks.onNotice?.(`🚚 ${job.cargoName} yükleniyor, dorse ayakları kaldırılıyor...`);
    } else {
      this.trailerShadowDisc.visible = false;
      this.loadingSeqTimer = 0;
      if (this.cargoLoaderGroup) this.cargoLoaderGroup.visible = false;
      this.setBusDoorsOpen(true);
      this.boardPassengers();
    }

    const dest = getCityById(job.destinationCityId);
    this.deliveryMarkerGroup.position.set(dest.bayPos.x, 0, dest.bayPos.z);
    this.deliveryMarkerGroup.rotation.y = dest.bayPos.heading;
    this.deliveryMarkerGroup.visible = true;

    this.updateMobileCulling(true);
    this.syncTransforms();
    this.snapCameraImmediate();
  }

  public cancelJob(): void {
    this.activeJob = null;
    this.physics.hasTrailer = false;
    this.loadingSeqTimer = 0;
    if (this.cargoLoaderGroup) this.cargoLoaderGroup.visible = false;
    if (this.trailerRig) {
      this.scene.remove(this.trailerRig.root);
      this.trailerRig.dispose();
      this.trailerRig = null;
    }
    this.trailerShadowDisc.visible = false;
    this.deliveryMarkerGroup.visible = false;
  }

  public cycleCamera(): CameraMode {
    const order: CameraMode[] = ['chase', 'cockpit', 'hood', 'orbit'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.orbitYawOffset = 0;
    this.callbacks.onCameraChanged?.(this.cameraMode);
    return this.cameraMode;
  }

  public setCameraMode(mode: CameraMode, orbitYaw = 0): CameraMode {
    if (this.onFoot && mode === 'cockpit') {
      this.setOnFootInternal(false);
    }
    this.cameraMode = mode;
    this.orbitYawOffset = orbitYaw;
    this.callbacks.onCameraChanged?.(this.cameraMode);
    return this.cameraMode;
  }

  public resetTruckOnRoad(): void {
    if (this.onFoot) this.setOnFootInternal(false);
    const info = getNearestRoadInfo(this.physics.x, this.physics.z);
    this.physics.x = info.sample.x + info.sample.nx * LANE_OFFSET;
    this.physics.z = info.sample.z + info.sample.nz * LANE_OFFSET;
    this.physics.heading = info.sample.heading;
    this.physics.trailerHeading = info.sample.heading;
    this.physics.speedMs = 0;
    this.physics.steerAngle = 0;
    this.handbrakeToggle = false;
    this.physics.damage = Math.max(0, this.physics.damage - 10);
    this.updateMobileCulling(true);
    this.syncTransforms();
    this.snapCameraImmediate();
  }

  public teleportToCity(cityId: string): void {
    if (this.onFoot) this.setOnFootInternal(false);
    const city = getCityById(cityId);
    const out = getOutgoingSegmentFromCity(city.id, this.activeJob?.job.destinationCityId);
    const spawnT = out.dir === 1 ? 0.16 : 0.84;
    const s = getSegmentSampleAtT(out.segment.id, spawnT);
    const heading = out.dir === 1 ? s.heading : normalizeAngle(s.heading + Math.PI);
    const laneSign = out.dir === 1 ? 1 : -1;
    this.physics.x = s.x + s.nx * laneSign * LANE_OFFSET;
    this.physics.z = s.z + s.nz * laneSign * LANE_OFFSET;
    this.physics.heading = heading;
    this.physics.trailerHeading = heading;
    this.physics.speedMs = 0;
    this.physics.gear = 0;
    this.physics.steerAngle = 0;
    this.handbrakeToggle = false;
    this.updateMobileCulling(true);
    this.syncTransforms();
    this.snapCameraImmediate();
  }

  public teleportNearPosition(targetX: number, targetZ: number, targetHeading: number): void {
    if (this.onFoot) this.setOnFootInternal(false);
    // Place truck ~15m behind and 4.2m beside target convoy driver so trucks never overlap
    const sinH = Math.sin(targetHeading);
    const cosH = Math.cos(targetHeading);
    this.physics.x = targetX - sinH * 15 + cosH * 4.2;
    this.physics.z = targetZ - cosH * 15 - sinH * 4.2;
    this.physics.heading = targetHeading;
    this.physics.trailerHeading = targetHeading;
    this.physics.speedMs = 0;
    this.physics.gear = 0;
    this.physics.steerAngle = 0;
    this.handbrakeToggle = false;
    this.updateMobileCulling(true);
    this.syncTransforms();
    this.snapCameraImmediate();
  }

  public repairAndRefuel(): void {
    this.physics.damage = 0;
    this.physics.fuelL = this.currentTruckSpec.fuelCapacityL;
  }

  public triggerFfbTest(): void {
    const gps = navigator.getGamepads ? Array.from(navigator.getGamepads()) : [];
    const gp = gps.find((g) => g && g.connected);
    if (!gp || !('vibrationActuator' in gp)) return;
    const actuator = gp.vibrationActuator as GamepadHapticActuator | null;
    actuator?.playEffect?.('dual-rumble', {
      startDelay: 0,
      duration: 280,
      weakMagnitude: this.wheelSettings.ffbStrength * 0.6,
      strongMagnitude: this.wheelSettings.ffbStrength,
    });
  }

  private pollInputs(): LiveInputState {
    // 1. Check real Gamepad / Steering Wheel via Gamepad API
    let gp: Gamepad | null = null;
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const pads = navigator.getGamepads();
      if (this.wheelSettings.preferredGamepadId) {
        for (const p of pads) {
          if (p && p.connected && p.id === this.wheelSettings.preferredGamepadId) {
            gp = p;
            break;
          }
        }
      }
      if (!gp) {
        for (const p of pads) {
          if (p && p.connected) {
            gp = p;
            break;
          }
        }
      }
    }

    const rawAxes = gp ? Array.from(gp.axes) : [];
    const rawButtons = gp ? gp.buttons.map((b) => b.pressed) : [];

    let wheelSteer = 0;
    let wheelThrottle = 0;
    let wheelBrake = 0;
    let wheelClutch = 0;
    let wheelActive = false;

    if (gp && this.wheelSettings.wheelEnabled) {
      const sRaw = rawAxes[this.wheelSettings.steeringAxis.axisIndex] ?? 0;
      const tRaw = rawAxes[this.wheelSettings.throttleAxis.axisIndex] ?? 1;
      const bRaw = rawAxes[this.wheelSettings.brakeAxis.axisIndex] ?? 1;
      const cRaw = rawAxes[this.wheelSettings.clutchAxis.axisIndex] ?? 1;

      wheelSteer = applySteeringAxis(
        sRaw,
        this.wheelSettings.steeringAxis,
        this.wheelSettings.steeringDeadzone,
        this.wheelSettings.steeringSensitivity,
        this.wheelSettings.steeringNonLinearity,
        this.wheelSettings.steeringRotationDeg
      );
      wheelThrottle = applyPedalAxis(tRaw, this.wheelSettings.throttleAxis, this.wheelSettings.pedalDeadzone);
      wheelBrake = applyPedalAxis(bRaw, this.wheelSettings.brakeAxis, this.wheelSettings.pedalDeadzone);
      wheelClutch = applyPedalAxis(cRaw, this.wheelSettings.clutchAxis, this.wheelSettings.pedalDeadzone);

      if (Math.abs(wheelSteer) > 0.02 || wheelThrottle > 0.04 || wheelBrake > 0.04) {
        wheelActive = true;
      }

      // Edge-triggered wheel buttons (paddles & accessories)
      const pressedNow = (idx: number) => idx >= 0 && Boolean(rawButtons[idx]) && !Boolean(this.prevWheelButtons[idx]);
      if (pressedNow(this.wheelSettings.gearButtonNext)) this.shiftUpPending = true;
      if (pressedNow(this.wheelSettings.gearButtonPrev)) this.shiftDownPending = true;
      if (pressedNow(this.wheelSettings.lightsButton)) this.headlights = !this.headlights;
      if (pressedNow(this.wheelSettings.cameraButton)) this.cycleCamera();
      if (pressedNow(this.wheelSettings.handbrakeButton)) this.handbrakeToggle = !this.handbrakeToggle;
      if (rawButtons[this.wheelSettings.hornButton]) this.hornActive = true;

      // H-Shifter direct gate support (Logitech G29/G920/G923, Thrustmaster TH8A, Moza HGP)
      const hMap = this.wheelSettings.hShifterButtons;
      if (hMap && this.wheelSettings.transmission === 'h-shifter') {
        const rangeBtn = hMap.range;
        if (typeof rangeBtn === 'number' && pressedNow(rangeBtn)) {
          this.rangeHigh = !this.rangeHigh;
          this.audio.playGearShift();
        }
        let matchedGear: number | null = null;
        if (typeof hMap.R === 'number' && hMap.R >= 0 && rawButtons[hMap.R]) matchedGear = -1;
        else if (typeof hMap.N === 'number' && hMap.N >= 0 && rawButtons[hMap.N]) matchedGear = 0;
        else {
          for (let g = 1; g <= 6; g++) {
            const btnIdx = hMap[String(g)];
            if (typeof btnIdx === 'number' && btnIdx >= 0 && rawButtons[btnIdx]) {
              matchedGear = this.rangeHigh ? g + 6 : g;
              break;
            }
          }
        }
        if (matchedGear !== null && matchedGear !== this.physics.gear) {
          this.directGearPending = matchedGear;
        }
      }

      this.prevWheelButtons = rawButtons;
    }

    // 2. Keyboard + Mobile Touch hybrid control
    let kbSteer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchInput.left) kbSteer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchInput.right) kbSteer += 1;

    const kbThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchInput.throttle ? 1 : 0;
    const kbBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchInput.brake ? 1 : 0;
    const kbHandbrake = this.keys.has('Space') || this.touchInput.handbrake;

    const useWheel = wheelActive && (Math.abs(kbSteer) === 0 && kbThrottle === 0 && kbBrake === 0);

    return {
      steer: useWheel ? wheelSteer : kbSteer !== 0 ? kbSteer : wheelSteer,
      throttle: useWheel ? wheelThrottle : Math.max(kbThrottle, wheelThrottle),
      brake: useWheel ? wheelBrake : Math.max(kbBrake, wheelBrake),
      clutch: wheelClutch,
      handbrake: kbHandbrake || this.handbrakeToggle,
      rawGamepadConnected: Boolean(gp),
      rawGamepadName: gp?.id ?? '',
      rawAxes,
      rawButtons,
      activeSource: useWheel ? 'wheel' : 'keyboard',
    };
  }

  public setTouchInput(partial: Partial<TouchInputState>): void {
    this.touchInput = { ...this.touchInput, ...partial };
  }

  public setHorn(active: boolean): void {
    this.hornActive = active;
  }

  public toggleHeadlights(): void {
    this.headlights = !this.headlights;
  }

  public toggleHandbrake(): void {
    this.handbrakeToggle = !this.handbrakeToggle;
  }

  public getBroadcastState(driverName: string): {
    name: string;
    truckId: string;
    paintHex: string;
    cityName: string;
    x: number;
    z: number;
    heading: number;
    speedKmh: number;
    headlights: boolean;
    brake: boolean;
    leftSignal: boolean;
    rightSignal: boolean;
    hornActive: boolean;
    onFoot: boolean;
    driverX: number;
    driverZ: number;
    driverYaw: number;
    ridingDriverId: string | null;
    driverAppearance: DriverAppearance;
  } {
    const p = this.physics;
    const cleanName = sanitizeDriverName(driverName, this.driverName);
    const activeX = this.onFoot ? this.driverX : p.x;
    const activeZ = this.onFoot ? this.driverZ : p.z;
    return {
      name: cleanName,
      truckId: this.currentTruckSpec.id,
      paintHex: this.currentPaintHex,
      cityName: getNearestCity(activeX, activeZ).name,
      x: p.x,
      z: p.z,
      heading: p.heading,
      speedKmh: Math.round(Math.abs(p.speedMs) * 3.6),
      headlights: this.headlights,
      brake: p.speedMs <= 0.1 || this.keys.has('KeyS') || this.keys.has('Space') || this.touchInput.brake,
      leftSignal: this.leftSignal || this.hazards,
      rightSignal: this.rightSignal || this.hazards,
      hornActive: this.hornActive,
      onFoot: this.onFoot,
      driverX: this.driverX,
      driverZ: this.driverZ,
      driverYaw: this.driverYaw,
      ridingDriverId: this.ridingDriverId,
      driverAppearance: this.driverAppearance,
    };
  }

  public handleRemoteConvoyHorn(ev: {
    fromId: string;
    fromName: string;
    truckId: string;
    x: number;
    z: number;
  }): void {
    const dx = ev.x - this.physics.x;
    const dz = ev.z - this.physics.z;
    const dist = Math.hypot(dx, dz);
    const entry = this.remoteTrucks.get(ev.fromId);
    if (entry) {
      entry.hornFlashTimer = 0.65;
    }
    if (dist < 750) {
      const gain01 = Math.max(0.18, 1 - dist / 750);
      const spec = getTruckById(ev.truckId);
      this.audio.playRemoteHornGreeting(gain01, spec.hornPitchHz);
    }
    if (dist < 450) {
      this.callbacks.onNotice?.(`📣 ${ev.fromName} korna selamı verdi!`);
    }
  }

  private createDriverLabelTexture(name: string, speedKmh: number, badgeText?: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 64;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 64);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.beginPath();
      ctx.roundRect(10, 8, 236, 46, 12);
      ctx.fill();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const tail = badgeText ?? `${Math.round(speedKmh)}`;
      ctx.fillText(`${name.slice(0, 14)} · ${tail}`, 128, 32);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public upsertRemotePlayer(p: RemotePlayerState): void {
    const appear = sanitizeDriverAppearance(p.driverAppearance);
    const appearKey = JSON.stringify(appear);
    const existing = this.remoteTrucks.get(p.id);

    if (this.ridingDriverId === p.id && (p.onFoot || p.ridingDriverId)) {
      this.exitRemotePassenger();
    }

    if (existing) {
      if (existing.state.truckId !== p.truckId || existing.state.paintHex !== p.paintHex) {
        this.removeRemotePlayer(p.id);
      } else {
        existing.state = p;
        const speedRounded = Math.round(p.speedKmh);
        const modeTag = p.onFoot ? 'Park' : p.ridingDriverId ? 'Yolcu' : `${speedRounded}`;
        const labelKey = `${p.name}|${modeTag}`;
        if (labelKey !== existing.lastLabelKey) {
          existing.lastLabelKey = labelKey;
          existing.labelTex.dispose();
          existing.labelTex = this.createDriverLabelTexture(p.name, p.speedKmh, p.onFoot ? 'Park' : undefined);
          (existing.labelSprite.material as THREE.SpriteMaterial).map = existing.labelTex;
          (existing.labelSprite.material as THREE.SpriteMaterial).needsUpdate = true;

          existing.driverLabelTex.dispose();
          existing.driverLabelTex = this.createNameTagTexture(
            p.name,
            p.ridingDriverId ? '#38bdf8' : '#10b981',
            p.ridingDriverId ? 'Yolcu' : 'Yaya'
          );
          (existing.driverLabelSprite.material as THREE.SpriteMaterial).map = existing.driverLabelTex;
          (existing.driverLabelSprite.material as THREE.SpriteMaterial).needsUpdate = true;
        }
        if (appearKey !== existing.driverAppearKey) {
          existing.driverAppearKey = appearKey;
          const prevVisible = existing.driverRig.root.visible;
          existing.driverRig.root.remove(existing.driverLabelSprite);
          this.scene.remove(existing.driverRig.root);
          existing.driverRig.dispose();
          existing.driverRig = buildDriverCharacterMesh(appear);
          existing.driverRig.root.visible = prevVisible;
          existing.driverRig.root.add(existing.driverLabelSprite);
          this.scene.add(existing.driverRig.root);
        }
        return;
      }
    }

    const spec = getTruckById(p.truckId);
    const rig = buildTruckRig(spec, p.paintHex || spec.defaultColor, {
      lightweight: true,
      skipInterior: true,
    });
    rig.root.position.set(p.x, 0.08, p.z);
    rig.root.rotation.y = p.heading;
    this.scene.add(rig.root);

    const labelTex = this.createDriverLabelTexture(p.name, p.speedKmh, p.onFoot ? 'Park' : undefined);
    const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
    const labelSprite = new THREE.Sprite(labelMat);
    labelSprite.scale.set(6.2, 1.55, 1);
    labelSprite.position.set(0, 5.2, 0);
    rig.root.add(labelSprite);

    const driverRig = buildDriverCharacterMesh(appear);
    driverRig.root.visible = Boolean(p.onFoot || p.ridingDriverId);
    const dx = typeof p.driverX === 'number' ? p.driverX : p.x + 3.0;
    const dz = typeof p.driverZ === 'number' ? p.driverZ : p.z;
    const dyaw = typeof p.driverYaw === 'number' ? p.driverYaw : p.heading;
    driverRig.root.position.set(dx, Math.max(0.06, getTerrainHeight(dx, dz)), dz);
    driverRig.root.rotation.y = dyaw;

    const driverLabelTex = this.createNameTagTexture(
      p.name,
      p.ridingDriverId ? '#38bdf8' : '#10b981',
      p.ridingDriverId ? 'Yolcu' : 'Yaya'
    );
    const dLabelMat = new THREE.SpriteMaterial({ map: driverLabelTex, transparent: true, depthTest: false });
    const driverLabelSprite = new THREE.Sprite(dLabelMat);
    driverLabelSprite.scale.set(2.6, 0.65, 1);
    driverLabelSprite.position.set(0, 2.38, 0);
    driverRig.root.add(driverLabelSprite);
    this.scene.add(driverRig.root);

    const modeTag = p.onFoot ? 'Park' : p.ridingDriverId ? 'Yolcu' : `${Math.round(p.speedKmh)}`;
    this.remoteTrucks.set(p.id, {
      rig,
      labelSprite,
      labelTex,
      driverRig,
      driverAppearKey: appearKey,
      driverLabelSprite,
      driverLabelTex,
      state: p,
      curX: p.x,
      curZ: p.z,
      curHeading: p.heading,
      curDriverX: dx,
      curDriverZ: dz,
      curDriverYaw: dyaw,
      walkPhase: 0,
      wheelAngle: 0,
      hornFlashTimer: 0,
      lastLabelKey: `${p.name}|${modeTag}`,
    });
  }

  public removeRemotePlayer(id: string): void {
    if (this.ridingDriverId === id) {
      this.ridingDriverId = null;
      this.exitRemotePassenger();
    }
    const entry = this.remoteTrucks.get(id);
    if (!entry) return;
    this.scene.remove(entry.rig.root);
    entry.rig.dispose();
    entry.labelTex.dispose();
    (entry.labelSprite.material as THREE.SpriteMaterial).dispose();
    this.scene.remove(entry.driverRig.root);
    entry.driverRig.dispose();
    entry.driverLabelTex.dispose();
    (entry.driverLabelSprite.material as THREE.SpriteMaterial).dispose();
    this.remoteTrucks.delete(id);
  }

  public clearRemotePlayers(): void {
    if (this.ridingDriverId) {
      this.ridingDriverId = null;
      this.setOnFootInternal(false);
    }
    for (const id of Array.from(this.remoteTrucks.keys())) {
      this.removeRemotePlayer(id);
    }
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private onContextRestored = (): void => {
    if (this.disposed) return;
    this.applyGraphicsQuality();
    this.applyTimeOfDay(this.wheelSettings.timeOfDay);
    this.loop();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target instanceof HTMLTextAreaElement) {
      return;
    }
    this.keys.add(e.code);

    if (this.screenState !== 'playing') return;

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      e.preventDefault();
    }
    if (e.code === 'KeyC') {
      if (this.ridingDriverId) {
        this.passengerCamView = this.passengerCamView === 'cabin' ? 'chase' : 'cabin';
        this.orbitYawOffset = 0;
        this.callbacks.onNotice?.(this.passengerCamView === 'cabin' ? 'Kamera: Yolcu Koltuğu' : 'Kamera: Dış Takip');
      } else {
        this.cycleCamera();
      }
    }
    if (e.code === 'KeyL') this.headlights = !this.headlights;
    if (e.code === 'KeyQ') {
      this.leftSignal = !this.leftSignal;
      if (this.leftSignal) this.rightSignal = false;
    }
    if (e.code === 'KeyE') {
      if (this.ridingDriverId || this.onFoot || Math.abs(this.physics.speedMs) * 3.6 <= 14) {
        this.toggleOnFoot();
      } else {
        this.rightSignal = !this.rightSignal;
        if (this.rightSignal) this.leftSignal = false;
      }
    }
    if (e.code === 'KeyF') {
      const nearFriend = this.getNearRemoteToBoard();
      if (nearFriend && !this.ridingDriverId) {
        this.boardRemotePassenger(nearFriend.id);
      } else {
        this.hazards = !this.hazards;
      }
    }
    if (e.code === 'KeyK') {
      this.physics.cruiseControl = !this.physics.cruiseControl;
      if (this.physics.cruiseControl) {
        this.physics.cruiseTargetKmh = Math.max(40, Math.round(Math.abs(this.physics.speedMs) * 3.6));
      }
    }
    if (e.code === 'KeyH') this.hornActive = true;
    if (e.code === 'KeyP') this.boardPassengers();
    if (e.code === 'KeyV') this.wipersOn = !this.wipersOn;
    if (e.code === 'KeyO') this.beaconsOn = !this.beaconsOn;
    if (e.code === 'KeyB') this.retarderOn = !this.retarderOn;
    if (e.code === 'KeyU') this.cycleSuspensionHeight();
    if (e.code === 'KeyR') this.resetTruckOnRoad();
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'BracketRight') && !this.onFoot) {
      this.shiftUpPending = true;
      this.audio.playGearShift();
    }
    if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'BracketLeft') {
      this.shiftDownPending = true;
      this.audio.playGearShift();
    }
    // Direct keyboard gear shifting (0 = N, Z = R, 1..6 = G1..G6 / G7..G12, X = Range toggle)
    if (e.code === 'KeyX') {
      this.rangeHigh = !this.rangeHigh;
      this.audio.playGearShift();
    } else if (e.code === 'KeyZ' && this.wheelSettings.transmission !== 'automatic') {
      this.directGearPending = -1;
    } else if (e.code === 'Digit0' && this.wheelSettings.transmission !== 'automatic') {
      this.directGearPending = 0;
    } else if (/^Digit[1-6]$/.test(e.code) && this.wheelSettings.transmission !== 'automatic') {
      const baseG = Number(e.code.replace('Digit', ''));
      this.directGearPending = this.rangeHigh ? baseG + 6 : baseG;
    }
    if (e.code === 'KeyP') {
      if (this.currentTruckSpec.vehicleType === 'bus' && !this.onFoot) {
        this.boardPassengers();
        return;
      }
      this.callbacks.onRequestModalPause?.();
    }
    if (e.code === 'Escape') {
      this.callbacks.onRequestModalPause?.();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
    if (e.code === 'KeyH') this.hornActive = false;
    if (e.code === 'Space') this.audio.playAirBrake();
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.hornActive = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.hornActive = false;
    } else {
      this.lastFrameMs = performance.now();
    }
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.pointerDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.audio.unlock();
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerDragging) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.orbitYawOffset -= dx * 0.0065;
    if (this.cameraMode === 'cockpit') {
      // Allow smooth left/right head turn up to ±125° to check side mirrors, doors & sleeper bunk!
      this.orbitYawOffset = Math.max(-2.18, Math.min(2.18, this.orbitYawOffset));
    }
    this.orbitPitchOffset = Math.max(0.06, Math.min(0.65, this.orbitPitchOffset + dy * 0.004));
  };

  private onPointerUp = (): void => {
    this.pointerDragging = false;
  };

  private handleResize(): void {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.applyGraphicsQuality();
  }

  private syncTransforms(): void {
    const p = this.physics;
    const hSin = Math.sin(p.heading);
    const hCos = Math.cos(p.heading);
    const truckY = this.getRoadSurfaceY(p.x, p.z);
    const yFront = this.getRoadSurfaceY(p.x + hSin * 2.5, p.z + hCos * 2.5);
    const yBack = this.getRoadSurfaceY(p.x - hSin * 2.5, p.z - hCos * 2.5);
    const roadPitch = Math.atan2(yFront - yBack, 5.0);

    this.truckRig.root.position.set(p.x, truckY, p.z);
    this.truckRig.root.rotation.order = 'YXZ';
    this.truckRig.root.rotation.y = p.heading;
    this.truckRig.root.rotation.x = -roadPitch;
    this.truckRig.root.rotation.z = 0;
    this.truckRig.applySuspensionVisual(
      this.suspension.heave,
      this.suspension.pitch,
      this.suspension.roll,
      this.suspension.rideHeightOffset
    );

    this.truckShadowDisc.position.set(p.x, truckY + 0.03, p.z);
    this.truckShadowDisc.rotation.z = -p.heading;

    // Update steering front wheels & spinning axles
    for (const pivot of this.truckRig.frontWheelPivots) {
      pivot.rotation.y = -this.wheelSteerVisual * 0.52;
    }
    for (const w of this.truckRig.spinWheels) {
      w.rotation.x = this.wheelSpinAngle;
    }
    // Rotate interior cockpit steering wheel matching turn direction (A = LEFT/CCW, D = RIGHT/CW)
    const maxWheelRad = (this.wheelSettings.steeringRotationDeg * Math.PI) / 360;
    const wheelRotZ = this.wheelSteerVisual * Math.min(maxWheelRad * 0.35, Math.PI * 0.34);
    this.truckRig.steeringWheelMesh.rotation.z = wheelRotZ;
    this.truckRig.updateDriverArms(wheelRotZ);

    // Animated windshield wipers sweep
    if (this.wipersOn) {
      this.wiperPhase += 0.14;
      const sweep = (Math.sin(this.wiperPhase) * 0.5 + 0.5) * 1.48;
      this.truckRig.wiperPivots.forEach((wp) => {
        wp.rotation.z = 0.06 + sweep;
      });
    } else {
      this.truckRig.wiperPivots.forEach((wp) => {
        wp.rotation.z += (0.06 - wp.rotation.z) * 0.18;
      });
    }

    // Swaying interior Turkish pennant flag
    this.truckRig.cabFlagPivot.rotation.z =
      this.wheelSteerVisual * 0.35 + Math.sin(this.signalTimer * 3.1) * (0.04 + Math.min(0.14, Math.abs(p.speedMs) * 0.005));

    const animateAmbientBg = !this.isLowEndMobile || this.cullFrameCounter % 2 === 0;
    if (this.waterNormalTex && animateAmbientBg) {
      this.waterNormalTex.offset.set((this.signalTimer * 0.016) % 1, (this.signalTimer * 0.01) % 1);
    }

    // Check wash tunnel proximity for automatic soapy->clean wash cycle + skeletal brush animation
    let minWashDistSq = Infinity;
    for (let wi = 0; wi < WASH_STATIONS.length; wi++) {
      const ws = WASH_STATIONS[wi];
      const dxW = p.x - ws.pos.x;
      const dzW = p.z - ws.pos.z;
      const d2W = dxW * dxW + dzW * dzW;
      if (d2W < minWashDistSq) minWashDistSq = d2W;
    }
    if (this.screenState === 'playing' && !this.onFoot && minWashDistSq < 7.5 * 7.5) {
      if (!this.washZoneCooldown && !this.washAnimActive) {
        this.washZoneCooldown = true;
        this.startWashCycle(true);
      }
    } else if (minWashDistSq > 17 * 17) {
      this.washZoneCooldown = false;
    }

    // Spin & bend skeletal car wash brush rollers smoothly using their 5-bone Skeleton
    const isNearAnyWash = minWashDistSq < 15 * 15;
    const washBoost = this.washAnimActive || isNearAnyWash;
    for (let ri = 0; ri < this.washRollers.length; ri++) {
      const r = this.washRollers[ri];
      if (this.isMobile && r.root.parent && !r.root.parent.visible) continue;
      const dxR = r.stationX - p.x;
      const dzR = r.stationZ - p.z;
      if (dxR * dxR + dzR * dzR > 165 * 165) continue;

      const spinSpeed = washBoost ? 11.5 : 3.4;
      r.spinAngle += spinSpeed * this.loopDt;
      const bones = r.bones;
      if (bones.length >= 5) {
        bones[0].rotation.y = r.spinAngle;
        const flexAmp = washBoost ? 0.14 : 0.032;
        const flexFreq = washBoost ? 10.5 : 3.2;
        const w1 = Math.sin(this.signalTimer * flexFreq + r.phase);
        const w2 = Math.cos(this.signalTimer * (flexFreq * 1.15) + r.phase * 1.3);
        bones[1].rotation.z = w1 * flexAmp * 0.45;
        bones[2].rotation.z = w2 * flexAmp * 0.78;
        bones[3].rotation.x = w1 * flexAmp * 0.85;
        bones[4].rotation.z = -w2 * flexAmp;
        const flare = washBoost ? 1.0 + Math.sin(this.signalTimer * 14 + r.phase) * 0.06 : 1.0;
        bones[2].scale.set(flare, 1, flare);
        bones[3].scale.set(flare, 1, flare);
      }
    }

    // Drive soapy foam coating -> brush scrub -> sparkling clean vehicle transition
    if (this.washAnimActive && this.washFoamInst) {
      this.washAnimProgress += this.loopDt / 4.2;
      if (this.washAnimProgress >= 1.0) {
        this.washAnimActive = false;
        this.washAnimProgress = 0;
        this.washFoamInst.visible = false;
        this.dirtPercent = 0;
        this.lastAppliedDirtInt = 0;
        this.truckRig.applyDirt(0, this.currentPaintHex, this.currentLivery);
      } else {
        const pr = this.washAnimProgress;
        const soapFactor =
          pr < 0.35
            ? pr / 0.35
            : pr < 0.72
              ? 1.0
              : Math.max(0, 1.0 - (pr - 0.72) / 0.28);
        const dirtFactor = Math.max(0, Math.min(1, (this.washStartDirt / 100) * Math.max(0, 1 - pr * 1.5)));

        const paintMat = this.truckRig.paintMaterial;
        this._soapBaseColor.set(this.currentLivery === 'solid' ? this.currentPaintHex : '#ffffff');
        if (dirtFactor > 0.001) {
          this._soapBaseColor.lerp(this._soapDustColor, dirtFactor * 0.62);
        }
        paintMat.color.copy(this._soapBaseColor).lerp(this._soapFoamColor, soapFactor * 0.72);
        paintMat.roughness = 0.22 + dirtFactor * 0.56 * (1 - soapFactor) + soapFactor * 0.14;
        if (paintMat instanceof THREE.MeshPhysicalMaterial) {
          paintMat.clearcoat = 0.65 * (1 - dirtFactor * 0.85) + soapFactor * 0.3;
          paintMat.clearcoatRoughness = 0.12 * (1 - soapFactor * 0.5);
        }

        // Update pooled bubbly white soap suds clinging to and rinsing off the vehicle
        const dummy = this._soapDummy;
        const rinseDrop = pr > 0.65 ? (pr - 0.65) / 0.35 : 0;
        this.washFoamInst.visible = soapFactor > 0.02;
        for (let fi = 0; fi < this.washFoamParticles.length; fi++) {
          const fp = this.washFoamParticles[fi];
          const bubbleWave = 0.82 + 0.22 * Math.sin(this.signalTimer * 7.5 + fp.phase);
          const curScale = fp.scale * soapFactor * bubbleWave;
          const dropY = fp.ly - rinseDrop * (1.1 + fp.dripSpeed);
          const swirlX = fp.lx + Math.sin(this.signalTimer * 5.2 + fp.phase) * 0.14 * (1 - rinseDrop);
          const swirlZ = fp.lz + Math.cos(this.signalTimer * 4.4 + fp.phase) * 0.16;
          const wx = p.x + swirlX * hCos + swirlZ * hSin;
          const wz = p.z - swirlX * hSin + swirlZ * hCos;
          dummy.position.set(wx, Math.max(truckY + 0.25, truckY + dropY), wz);
          dummy.rotation.set(fp.phase + this.signalTimer * 1.4, p.heading, 0);
          dummy.scale.setScalar(Math.max(0.001, curScale));
          dummy.updateMatrix();
          this.washFoamInst.setMatrixAt(fi, dummy.matrix);
        }
        this.washFoamInst.instanceMatrix.needsUpdate = true;
      }
    }

    this.camera.getWorldDirection(this._camFwdTmp);
    const camPosX = this.camera.position.x;
    const camPosZ = this.camera.position.z;
    const camFwdX = this._camFwdTmp.x;
    const camFwdZ = this._camFwdTmp.z;

    // Animate 3D pedestrians & station/depot workers smoothly (hidden & skipped outside cull radius or behind camera)
    const tSec = this.signalTimer;
    const cullDist = this.isLowEndMobile ? 95 : this.isMobile ? 125 : 99999;
    const cullDistSq = cullDist * cullDist;
    for (const npc of this.npcs) {
      let npcVisible = !this.isMobile || (Math.abs(npc.baseX - p.x) <= cullDist && Math.abs(npc.baseZ - p.z) <= cullDist);
      if (npcVisible) {
        const toCamX = npc.baseX - camPosX;
        const toCamZ = npc.baseZ - camPosZ;
        const camD2 = toCamX * toCamX + toCamZ * toCamZ;
        if (camD2 > cullDistSq || (camD2 > 32 * 32 && toCamX * camFwdX + toCamZ * camFwdZ < -14)) {
          npcVisible = false;
        }
      }
      if (npc.root.visible !== npcVisible) npc.root.visible = npcVisible;
      if (!npcVisible) continue;

      if (npc.span > 0.2 && npc.speed > 0.01) {
        const arg = tSec * npc.speed + npc.phase;
        const offset = Math.sin(arg) * npc.span;
        const vel = Math.cos(arg);
        npc.root.position.set(
          npc.baseX + npc.dirX * offset,
          npc.baseY + Math.abs(Math.sin(arg * 8.0)) * 0.04,
          npc.baseZ + npc.dirZ * offset
        );
        const travelHeading = Math.atan2(npc.dirX * (vel >= 0 ? 1 : -1), npc.dirZ * (vel >= 0 ? 1 : -1));
        npc.root.rotation.y = travelHeading;
        const swing = Math.sin(arg * 8.0) * 0.55;
        npc.leftLeg.rotation.x = swing;
        npc.rightLeg.rotation.x = -swing;
        npc.leftArm.rotation.x = -swing * 0.85;
        npc.rightArm.rotation.x = swing * 0.85;
      } else {
        // Stationary station attendant / depot worker: gentle breathing & welcoming wave
        const wave = Math.sin(tSec * 2.1 + npc.phase);
        npc.root.rotation.y = npc.baseHeading + wave * 0.12;
        npc.rightArm.rotation.z = npc.isWorker ? -0.35 - Math.abs(Math.sin(tSec * 2.8 + npc.phase)) * 0.45 : 0;
        npc.leftArm.rotation.x = wave * 0.08;
      }
    }

    // Rotate giant wind turbines smoothly across Turkish hills (culled beyond 450m or behind camera)
    if (animateAmbientBg) {
      for (const wt of this.windTurbineRotors) {
        if (wt.pivot.parent) {
          const gp = wt.pivot.parent.position;
          if (!wt.pivot.parent.visible) continue;
          if (this.isMobile && (Math.abs(gp.x - p.x) > 450 || Math.abs(gp.z - p.z) > 450)) continue;
          const toWtX = gp.x - camPosX;
          const toWtZ = gp.z - camPosZ;
          if (toWtX * toWtX + toWtZ * toWtZ > 55 * 55 && toWtX * camFwdX + toWtZ * camFwdZ < -25) continue;
        }
        wt.pivot.rotation.z = tSec * wt.speed + wt.phase;
      }
    }

    // Animate lively kids playing in neighborhood parks & soccer pitches (hidden & skipped outside cull radius or behind camera)
    for (const k of this.kids) {
      let kidVisible = !this.isMobile || (Math.abs(k.centerX - p.x) <= cullDist && Math.abs(k.centerZ - p.z) <= cullDist);
      if (kidVisible) {
        const toKX = k.centerX - camPosX;
        const toKZ = k.centerZ - camPosZ;
        if (toKX * toKX + toKZ * toKZ > 32 * 32 && toKX * camFwdX + toKZ * camFwdZ < -14) {
          kidVisible = false;
        }
      }
      if (k.person.root.visible !== kidVisible) k.person.root.visible = kidVisible;
      if (!kidVisible) continue;

      const a = tSec * k.speed + k.phase;
      const nx = k.centerX + Math.sin(a) * k.radiusX;
      const nz = k.centerZ + Math.cos(a * 1.15) * k.radiusZ;
      const vx = Math.cos(a) * k.radiusX;
      const vz = -Math.sin(a * 1.15) * k.radiusZ * 1.15;
      k.person.root.position.set(nx, k.centerY + Math.abs(Math.sin(a * 6.5)) * 0.08, nz);
      k.person.root.rotation.y = Math.atan2(vx, vz);
      const sw = Math.sin(a * 6.5) * 0.72;
      k.person.leftLeg.rotation.x = sw;
      k.person.rightLeg.rotation.x = -sw;
      k.person.leftArm.rotation.x = -sw * 0.9;
      k.person.rightArm.rotation.x = sw * 0.9;
    }

    // Animate seated Turkish uncles (Dayılar) sipping tea & slapping tavla checkers
    if (animateAmbientBg) {
      for (const u of this.cafeUncles) {
        if (this.isMobile && u.parentGroup && !u.parentGroup.visible) continue;
        if (u.role === 'tea') {
          const sip = Math.max(0, Math.sin(tSec * 1.1 + u.phase));
          u.arm.rotation.x = -sip * 0.95;
          u.head.rotation.x = -sip * 0.16;
        } else {
          const play = Math.sin(tSec * 3.4 + u.phase);
          u.arm.rotation.x = -0.25 + play * 0.42;
          u.head.rotation.x = 0.28 + Math.abs(play) * 0.12;
        }
      }

      // Gentle wind wave on Turkish school flags (skipped when school culled on mobile)
      for (let fi = 0; fi < this.schoolFlags.length; fi++) {
        const fl = this.schoolFlags[fi];
        if (this.isMobile && fl.parent && !fl.parent.visible) continue;
        fl.rotation.y = Math.sin(tSec * 2.6 + fi * 1.3) * 0.16;
      }
    }

    // Animate bouncing neighborhood soccer balls (hidden & skipped outside cull radius or behind camera)
    for (const sb of this.soccerBalls) {
      let ballVisible = !this.isMobile || (Math.abs(sb.centerX - p.x) <= cullDist && Math.abs(sb.centerZ - p.z) <= cullDist);
      if (ballVisible) {
        const toSX = sb.centerX - camPosX;
        const toSZ = sb.centerZ - camPosZ;
        if (toSX * toSX + toSZ * toSZ > 32 * 32 && toSX * camFwdX + toSZ * camFwdZ < -14) {
          ballVisible = false;
        }
      }
      if (sb.mesh.visible !== ballVisible) sb.mesh.visible = ballVisible;
      if (!ballVisible) continue;

      const a = tSec * 1.35 + sb.phase;
      sb.mesh.position.set(
        sb.centerX + Math.sin(a) * sb.rx,
        sb.centerY + Math.abs(Math.sin(a * 3.8)) * 0.75,
        sb.centerZ + Math.cos(a * 1.2) * sb.rz
      );
      sb.mesh.rotation.x += 0.08;
      sb.mesh.rotation.z += 0.06;
    }

    // Lights, flashing beacons & turn signals
    const blinkOn = Math.floor(this.signalTimer * 2.4) % 2 === 0;
    const beaconFlash = Math.floor(this.signalTimer * 5.2) % 2 === 0;
    const hlIntensity = this.headlights ? (this.wheelSettings.timeOfDay === 'night' ? 3.5 : 1.1) : 0.05;
    for (const m of this.truckRig.headlightMeshes) m.emissiveIntensity = hlIntensity;
    this.truckRig.beaconLightMat.emissiveIntensity =
      (this.beaconsOn || this.currentAccessories.roofBeacons || this.currentTruckSpec.cabStyle === 'heavy-construction') && beaconFlash
        ? 3.6
        : 0.15;
    this.truckRig.leftSignalMat.emissiveIntensity = (this.leftSignal || this.hazards) && blinkOn ? 3.2 : 0;
    this.truckRig.rightSignalMat.emissiveIntensity = (this.rightSignal || this.hazards) && blinkOn ? 3.2 : 0;
    this.truckRig.brakeLightMat.emissiveIntensity = p.speedMs <= 0.1 || this.keys.has('KeyS') || this.keys.has('Space') ? 2.6 : 0.28;

    // Live animated interior dashboard gauges only when cockpit is visible — throttled to avoid 1024x288 canvas upload every frame on phones!
    if (this.cameraMode === 'cockpit') {
      const nowDashMs = performance.now();
      const dashIntervalMs = this.isMobile ? 110 : 45;
      if (this.lastDashCameraMode !== 'cockpit' || nowDashMs - this.lastDashUpdateMs >= dashIntervalMs) {
        this.lastDashUpdateMs = nowDashMs;
        this.lastDashCameraMode = 'cockpit';
        this.truckRig.updateDashboard({
          speedKmh: Math.abs(p.speedMs) * 3.6,
          rpm: p.rpm,
          gearLabel: formatGearLabel(p.gear),
          fuelPct: (p.fuelL / this.currentTruckSpec.fuelCapacityL) * 100,
          dirtPct: this.dirtPercent,
          damagePct: p.damage,
          signalLeft: this.leftSignal || this.hazards,
          signalRight: this.rightSignal || this.hazards,
          headlightsOn: this.headlights,
          beaconsOn: this.beaconsOn || this.currentAccessories.roofBeacons || this.currentTruckSpec.cabStyle === 'heavy-construction',
          retarderOn: this.retarderOn,
          handbrake: this.handbrakeToggle || this.keys.has('Space') || this.touchInput.handbrake,
          blinkOn,
        });
      }
    } else {
      this.lastDashCameraMode = this.cameraMode;
    }

    // Real-time 3D subwoofer cone excursion + RGB LED sync when sound system is mounted
    if (this.currentSoundSystem) {
      const shouldPulse =
        this.cameraMode === 'cockpit' ||
        this.onFoot ||
        this.currentSoundSettings.exteriorAudible;
      const bass = shouldPulse && this.bassPulseProvider ? this.bassPulseProvider() : 0;
      this.truckRig.updateSoundSystemAudio?.(bass, this.signalTimer, this.currentSoundSettings);
    }
    if (this.spatialAudioCallback) {
      const nowSp = performance.now();
      if (nowSp - this.lastSpatialUpdateMs > 90) {
        this.lastSpatialUpdateMs = nowSp;
        if (!this.onFoot) {
          // Inside vehicle cockpit or chase cam
          const insideCab = this.cameraMode === 'cockpit';
          this.spatialAudioCallback(
            insideCab ? 1.0 : this.currentSoundSettings.exteriorAudible ? 0.92 : 0.65,
            insideCab ? 20000 : this.currentSoundSettings.exteriorAudible ? 14500 : 4200
          );
        } else {
          // Walking on foot near vs far from the truck
          const d = Math.hypot(this.driverX - p.x, this.driverZ - p.z);
          if (!this.currentSoundSettings.exteriorAudible) {
            const leak = Math.max(0.04, 0.22 * (1 - Math.min(1, d / 26)));
            this.spatialAudioCallback(leak, 320);
          } else {
            const atten = Math.max(0.06, 1 - Math.min(1, Math.max(0, d - 3) / 48));
            const lp = 320 + atten * 13500;
            this.spatialAudioCallback(atten, lp);
          }
        }
      }
    }

    // Position real headlight spotlight cone ahead of truck when attached
    if (this.headlightSpot.parent) {
      this.headlightSpot.intensity = this.headlights ? (this.wheelSettings.timeOfDay === 'night' ? 160 : 28) : 0;
      const hx = p.x + hSin * 3.8;
      const hz = p.z + hCos * 3.8;
      const tx = p.x + hSin * 40;
      const tz = p.z + hCos * 40;
      this.headlightSpot.position.set(hx, truckY + 1.52, hz);
      this.headlightTarget.position.set(tx, this.getRoadSurfaceY(tx, tz) - 0.08, tz);
    }

    // Keep sky dome, low golden shadow frustum & starburst solar flare seamlessly centered on truck
    if (this.skyDome) this.skyDome.position.set(p.x, 0, p.z);
    this.sunLight.target.position.set(p.x, 0, p.z);
    if (this.wheelSettings.timeOfDay === 'sunset') {
      this.sunLight.position.set(p.x + 168, 40, p.z + 100);
    } else if (this.wheelSettings.timeOfDay === 'morning') {
      // Exact match to giSunDir (0.76, 0.28, 0.58) so sky sun, flare & shadows align seamlessly!
      this.sunLight.position.set(p.x + 152, 56, p.z + 116);
    } else {
      this.sunLight.position.set(p.x + 40, 85, p.z - 40);
    }
    if (this.sunFlareSprite && this.wheelSettings.timeOfDay !== 'night') {
      const flareDist = this.isMobile ? 560 : 1240;
      this.sunFlareSprite.position.set(
        p.x + this.giSunDir.x * flareDist,
        Math.max(40, this.giSunDir.y * flareDist),
        p.z + this.giSunDir.z * flareDist
      );
    }

    // Update articulated trailer position attached to 5th-wheel hitch
    if (this.trailerRig && p.hasTrailer) {
      const hitchWorldX = p.x + hSin * this.truckRig.hitchLocalZ;
      const hitchWorldZ = p.z + hCos * this.truckRig.hitchLocalZ;
      const tSin = Math.sin(p.trailerHeading);
      const tCos = Math.cos(p.trailerHeading);
      const hitchY = this.getRoadSurfaceY(hitchWorldX, hitchWorldZ);
      const rearY = this.getRoadSurfaceY(hitchWorldX - tSin * 10.2, hitchWorldZ - tCos * 10.2);
      const trailerPitch = Math.atan2(hitchY - rearY, 10.2);
      this.trailerRig.root.position.set(hitchWorldX, hitchY, hitchWorldZ);
      this.trailerRig.root.rotation.order = 'YXZ';
      this.trailerRig.root.rotation.y = p.trailerHeading;
      this.trailerRig.root.rotation.x = -trailerPitch;
      for (const w of this.trailerRig.spinWheels) {
        w.rotation.x = this.wheelSpinAngle;
      }
      this.trailerRig.brakeLightMat.emissiveIntensity = this.truckRig.brakeLightMat.emissiveIntensity;
      this.trailerRig.leftSignalMat.emissiveIntensity = this.truckRig.leftSignalMat.emissiveIntensity;
      this.trailerRig.rightSignalMat.emissiveIntensity = this.truckRig.rightSignalMat.emissiveIntensity;

      const tShX = hitchWorldX - tSin * 5.2;
      const tShZ = hitchWorldZ - tCos * 5.2;
      this.trailerShadowDisc.position.set(
        tShX,
        this.getRoadSurfaceY(tShX, tShZ) + 0.025,
        tShZ
      );
      this.trailerShadowDisc.rotation.z = -p.trailerHeading;
    }
  }

  private snapCameraImmediate(): void {
    const p = this.physics;
    const isBus = this.currentTruckSpec.vehicleType === 'bus';
    const liftY = this.getRoadSurfaceY(p.x, p.z) - 0.08;
    if (this.screenState === 'title') {
      // Heroic front 3/4 angle: truck sits cleanly in right half opposite left-side title lockup
      const angle = p.heading + 0.56;
      const dist = isBus ? 15.8 : 12.2;
      this.camPosCurrent.set(
        p.x + Math.sin(angle) * dist,
        liftY + (isBus ? 4.1 : 3.6),
        p.z + Math.cos(angle) * dist
      );
      this.camLookCurrent.set(
        p.x - Math.cos(p.heading) * 2.2,
        liftY + 2.15,
        p.z + Math.sin(p.heading) * 2.2
      );
    } else {
      const dist = isBus ? 19.2 : 14.5;
      this.camPosCurrent.set(
        p.x - Math.sin(p.heading) * dist,
        liftY + (isBus ? 6.2 : 5.4),
        p.z - Math.cos(p.heading) * dist
      );
      this.camLookCurrent.set(
        p.x + Math.sin(p.heading) * 6,
        liftY + 2.1,
        p.z + Math.cos(p.heading) * 6
      );
    }
    this.camera.position.copy(this.camPosCurrent);
    this.camera.lookAt(this.camLookCurrent);
  }

  private updateCamera(dt: number): void {
    const p = this.physics;
    const isBus = this.currentTruckSpec.vehicleType === 'bus';
    if (this.screenState === 'title') {
      // Gentle heroic front 3/4 breathing sway around our gleaming flagship truck
      this.titleAngle += dt * 0.16;
      const radius = isBus ? 15.8 : 12.2;
      const angle = p.heading + 0.62 + Math.sin(this.titleAngle) * 0.14;
      _camDesired.set(
        p.x + Math.sin(angle) * radius,
        (isBus ? 3.8 : 3.2) + Math.sin(this.titleAngle * 0.6) * 0.28,
        p.z + Math.cos(angle) * radius
      );
      _camTarget.set(
        p.x - Math.cos(p.heading) * 2.0,
        2.1,
        p.z + Math.sin(p.heading) * 2.0
      );
      const damp = 1 - Math.exp(-4.5 * dt);
      this.camPosCurrent.lerp(_camDesired, damp);
      this.camLookCurrent.lerp(_camTarget, damp);
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
      if (Math.abs(48 - this.camera.fov) > 0.01) {
        this.camera.fov = 48;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    if (this.ridingDriverId) {
      const host = this.remoteTrucks.get(this.ridingDriverId);
      if (host) {
        const hostSpec = getTruckById(host.state.truckId);
        const hostIsBus = hostSpec.vehicleType === 'bus';
        const hSin = Math.sin(host.curHeading);
        const hCos = Math.cos(host.curHeading);
        if (this.passengerCamView === 'cabin') {
          if (this.camera.near !== 0.12) {
            this.camera.near = 0.12;
            this.camera.updateProjectionMatrix();
          }
          if (Math.abs(74 - this.camera.fov) > 0.05) {
            this.camera.fov = 74;
            this.camera.updateProjectionMatrix();
          }
          const eyeLocal = host.rig.cockpitCameraLocalPos;
          const passX = -eyeLocal.x * (hostIsBus ? 1.05 : 1.0);
          const passY = eyeLocal.y;
          const passZ = eyeLocal.z + 0.06;
          _camDesired.set(
            host.curX + passX * hCos + passZ * hSin,
            passY,
            host.curZ - passX * hSin + passZ * hCos
          );
          const lookYaw = host.curHeading + this.orbitYawOffset;
          _camTarget.set(
            _camDesired.x + Math.sin(lookYaw) * 24,
            _camDesired.y - 2.2,
            _camDesired.z + Math.cos(lookYaw) * 24
          );
          this.camera.position.copy(_camDesired);
          this.camera.lookAt(_camTarget);
          return;
        } else {
          if (this.camera.near !== 0.5) {
            this.camera.near = 0.5;
            this.camera.updateProjectionMatrix();
          }
          if (Math.abs(58 - this.camera.fov) > 0.05) {
            this.camera.fov = 58;
            this.camera.updateProjectionMatrix();
          }
          const dist = hostIsBus ? 18.8 : 13.6;
          const height = hostIsBus ? 6.0 : 5.0;
          const yaw = host.curHeading + this.orbitYawOffset * 0.5;
          _camDesired.set(
            host.curX - Math.sin(yaw) * dist,
            height,
            host.curZ - Math.cos(yaw) * dist
          );
          _camTarget.set(
            host.curX + Math.sin(host.curHeading) * 4.5,
            2.15,
            host.curZ + Math.cos(host.curHeading) * 4.5
          );
          const damp = 1 - Math.exp(-8.5 * dt);
          this.camPosCurrent.lerp(_camDesired, damp);
          this.camLookCurrent.lerp(_camTarget, damp);
          this.camera.position.copy(this.camPosCurrent);
          this.camera.lookAt(this.camLookCurrent);
          return;
        }
      }
    }

    if (this.boardingAnim?.active && this.driver) {
      const a = this.boardingAnim;
      const hSin = Math.sin(a.vehicleHeading);
      const hCos = Math.cos(a.vehicleHeading);
      const sideX = hCos * a.doorSide;
      const sideZ = -hSin * a.doorSide;
      _camDesired.set(
        a.vehicleX + sideX * 5.6 - hSin * 3.8,
        a.vehicleY + 2.75,
        a.vehicleZ + sideZ * 5.6 - hCos * 3.8
      );
      _camTarget.set(this.driverX, this.driverY + 1.12, this.driverZ);
      const damp = 1 - Math.exp(-8.5 * dt);
      this.camPosCurrent.lerp(_camDesired, damp);
      this.camLookCurrent.lerp(_camTarget, damp);
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
      return;
    }

    if (this.onFoot && this.driver) {
      let projDirty = false;
      if (this.camera.near !== 0.35) {
        this.camera.near = 0.35;
        projDirty = true;
      }
      const nextFov = this.camera.fov + (56 - this.camera.fov) * (1 - Math.exp(-6 * dt));
      if (Math.abs(nextFov - this.camera.fov) > 0.01) {
        this.camera.fov = nextFov;
        projDirty = true;
      }
      if (projDirty) {
        this.camera.updateProjectionMatrix();
      }
      const followDist = 6.2;
      const followHeight = 2.6 + Math.sin(this.orbitPitchOffset) * 2.2;
      const camYaw = this.driverYaw + this.orbitYawOffset;
      _camDesired.set(
        this.driverX - Math.sin(camYaw) * followDist,
        this.driverY + followHeight,
        this.driverZ - Math.cos(camYaw) * followDist
      );
      _camTarget.set(
        this.driverX + Math.sin(this.driverYaw) * 1.4,
        this.driverY + 1.42,
        this.driverZ + Math.cos(this.driverYaw) * 1.4
      );
      const damp = 1 - Math.exp(-9.0 * dt);
      this.camPosCurrent.lerp(_camDesired, damp);
      this.camLookCurrent.lerp(_camTarget, damp);
      this.camera.position.copy(this.camPosCurrent);
      this.camera.lookAt(this.camLookCurrent);
      return;
    }

    const liftY = this.getRoadSurfaceY(p.x, p.z) - 0.08;
    const speedKmh = Math.abs(p.speedMs) * 3.6;
    const targetFov =
      this.cameraMode === 'cockpit'
        ? 76 + Math.min(4.5, speedKmh * 0.038)
        : 56 + Math.min(12, speedKmh * 0.095);
    const nextFov = this.camera.fov + (targetFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
    let projDirty = false;
    if (Math.abs(nextFov - this.camera.fov) > 0.01) {
      this.camera.fov = nextFov;
      projDirty = true;
    }

    if (this.cameraMode === 'cockpit') {
      if (this.camera.near !== 0.16) {
        this.camera.near = 0.16;
        projDirty = true;
      }
      if (projDirty) this.camera.updateProjectionMatrix();
      _vecA.copy(this.truckRig.cockpitCameraLocalPos);
      _vecA.applyAxisAngle(_vecC.set(0, 1, 0), p.heading);
      // Subtle micro road vibration + G-force accel/brake surge & cornering head lean inside cockpit
      const roadVib = Math.min(0.018, speedKmh * 0.00016);
      const vibX = Math.sin(this.signalTimer * 31.0) * roadVib;
      const vibY = Math.cos(this.signalTimer * 43.0) * roadVib * 0.85;
      const gSurgeY = THREE.MathUtils.clamp(this.cabPitch * 0.55, -0.055, 0.055);
      const gLeanX = THREE.MathUtils.clamp(this.cabRoll * 0.9, -0.08, 0.08);
      const rX = -Math.cos(p.heading);
      const rZ = Math.sin(p.heading);
      _camDesired.set(
        p.x + _vecA.x + vibX + rX * gLeanX,
        liftY + _vecA.y + this.suspension.heave + this.suspension.rideHeightOffset + vibY,
        p.z + _vecA.z + rZ * gLeanX
      );
      const lookYaw = p.heading + this.orbitYawOffset;
      _camTarget.set(
        _camDesired.x + Math.sin(lookYaw) * 24,
        _camDesired.y - 2.65 + gSurgeY * 18.0,
        _camDesired.z + Math.cos(lookYaw) * 24
      );
      this.camera.position.copy(_camDesired);
      this.camera.lookAt(_camTarget);
      this.camera.rotation.z += this.cabRoll * 0.28;
      return;
    } else {
      if (this.camera.near !== 0.5) {
        this.camera.near = 0.5;
        projDirty = true;
      }
      if (projDirty) this.camera.updateProjectionMatrix();
    }

    if (this.cameraMode === 'hood') {
      _vecA.copy(this.truckRig.hoodCameraLocalPos);
      _vecA.applyAxisAngle(_vecC.set(0, 1, 0), p.heading);
      _camDesired.set(p.x + _vecA.x, liftY + _vecA.y + this.suspension.heave + this.suspension.rideHeightOffset, p.z + _vecA.z);
      _camTarget.set(
        _camDesired.x + Math.sin(p.heading) * 32,
        _camDesired.y - 0.8,
        _camDesired.z + Math.cos(p.heading) * 32
      );
      this.camera.position.copy(_camDesired);
      this.camera.lookAt(_camTarget);
      return;
    }

    if (this.cameraMode === 'orbit') {
      const dist = p.hasTrailer ? 20 : isBus ? 18 : 14;
      const yaw = p.heading + Math.PI + this.orbitYawOffset;
      _camDesired.set(
        p.x + Math.sin(yaw) * dist * Math.cos(this.orbitPitchOffset),
        liftY + 2.5 + Math.sin(this.orbitPitchOffset) * dist,
        p.z + Math.cos(yaw) * dist * Math.cos(this.orbitPitchOffset)
      );
      _camTarget.set(p.x, liftY + 2.2, p.z);
    } else {
      // Classic ETS2 Chase Cam (pulled higher & further back for articulated trailer or 14m coach!)
      const followDist = p.hasTrailer ? 26.8 : isBus ? 19.2 : 13.8;
      const followHeight = p.hasTrailer ? 8.4 : isBus ? 6.2 : 5.1;
      const yaw = p.heading + this.orbitYawOffset * 0.5;
      _camDesired.set(
        p.x - Math.sin(yaw) * followDist,
        liftY + followHeight,
        p.z - Math.cos(yaw) * followDist
      );
      _camTarget.set(
        p.x + Math.sin(p.heading) * (p.hasTrailer ? 2.0 : 5.5),
        liftY + (p.hasTrailer ? 2.0 : 2.15),
        p.z + Math.cos(p.heading) * (p.hasTrailer ? 2.0 : 5.5)
      );
    }

    const damp = 1 - Math.exp(-7.5 * dt);
    this.camPosCurrent.lerp(_camDesired, damp);
    this.camLookCurrent.lerp(_camTarget, damp);

    // Subtle impact shake
    if (this.shakeTrauma > 0.005) {
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
      const s = this.shakeTrauma * this.shakeTrauma * 0.45;
      this.camera.position.set(
        this.camPosCurrent.x + (Math.random() - 0.5) * s,
        this.camPosCurrent.y + (Math.random() - 0.5) * s,
        this.camPosCurrent.z + (Math.random() - 0.5) * s
      );
    } else {
      this.camera.position.copy(this.camPosCurrent);
    }
    this.camera.lookAt(this.camLookCurrent);
  }

  private spawnCrashBurst(x: number, y: number, z: number, intensity: number): void {
    this.activeCrashParticleCount = this.crashParticles.length;
    for (const p of this.crashParticles) {
      if (p.isSmoke) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.2 + Math.random() * 2.5;
        p.vx = Math.cos(ang) * spd;
        p.vy = 2.4 + Math.random() * 2.6;
        p.vz = Math.sin(ang) * spd;
        p.maxLife = 0.75 + Math.random() * 0.4;
      } else {
        const ang = Math.random() * Math.PI * 2;
        const spd = (4.5 + Math.random() * 8.5) * Math.min(1.5, 0.7 + intensity);
        p.vx = Math.cos(ang) * spd;
        p.vy = 3.2 + Math.random() * 5.2;
        p.vz = Math.sin(ang) * spd;
        p.maxLife = 0.38 + Math.random() * 0.25;
      }
      p.life = p.maxLife;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(p.isSmoke ? 0.65 : 1.0);
      p.mesh.visible = true;
    }
  }

  private updateTraffic(dt: number): void {
    if (this.wheelSettings.trafficEnabled === false) {
      return;
    }
    const wavePulse = 0.72 + 0.28 * Math.sin(this.signalTimer * 0.65);
    const smoothLerp = 1 - Math.exp(-3.2 * dt);
    const hazardBlink = Math.floor(this.signalTimer * 4.5) % 2 === 0;

    // Player truck bumper point for accurate NPC car collision detection
    const truckFwdX = Math.sin(this.physics.heading);
    const truckFwdZ = Math.cos(this.physics.heading);
    const truckHitX = this.physics.x + truckFwdX * 2.1;
    const truckHitZ = this.physics.z + truckFwdZ * 2.1;
    this.camera.getWorldDirection(this._camFwdTmp);
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;
    const camFwdX = this._camFwdTmp.x;
    const camFwdZ = this._camFwdTmp.z;
    this.trafficFrameCounter++;
    const canCollide = this.screenState === 'playing';

    for (let i = 0; i < this.trafficCars.length; i++) {
      const car = this.trafficCars[i];
      const isFarMobile =
        this.isMobile &&
        (Math.abs(car.worldX - this.physics.x) > 240 || Math.abs(car.worldZ - this.physics.z) > 240);
      if (isFarMobile && (i + this.trafficFrameCounter) % 4 !== 0) {
        if (car.mesh.visible) car.mesh.visible = false;
        continue;
      }
      const carDt = isFarMobile ? Math.min(0.2, dt * 4) : dt;
      if (car.hitCooldown > 0) car.hitCooldown -= carDt;

      let targetSpeedT = car.baseSpeedT;
      let braking = false;

      // Slow down realistically inside localized busy traffic / school crossing zones
      for (const z of TRAFFIC_ZONES) {
        if (car.segmentId === z.segmentId && car.t >= z.tMin && car.t <= z.tMax) {
          targetSpeedT = car.baseSpeedT * z.slowFactor * wavePulse;
          braking = true;
          break;
        }
      }

      // Brief pause while recovering from a bump
      if (car.hitTimer > 0) {
        targetSpeedT *= 0.12;
        braking = true;
      }

      // Maintain safe queue spacing behind other vehicles in the SAME lane accounting for vehicle lengths (semi-trucks!)
      if (!isFarMobile) {
        const segLen = car.segLen;
        const segList = this.trafficCarsBySegment.get(car.segmentId) ?? this.trafficCars;
        for (let j = 0; j < segList.length; j++) {
          const other = segList[j];
          if (other === car || other.dir !== car.dir) continue;
          if (Math.abs(other.laneOffset - car.laneOffset) > 1.8) continue;
          const safeGapT = (car.halfLen + other.halfLen + 11.5) / segLen;
          const ahead = (other.t - car.t) * car.dir;
          if (ahead > 0 && ahead < safeGapT) {
            targetSpeedT *= Math.max(0.04, (ahead / safeGapT) * 0.4);
            braking = true;
          }
        }
        // Stop realistically at Red / Yellow traffic signal intersections in this segment
        for (let si = 0; si < this.trafficSignals.length; si++) {
          const sig = this.trafficSignals[si];
          if (sig.segmentId !== car.segmentId || sig.state === 'green') continue;
          const aheadM = (sig.t - car.t) * car.dir * segLen - car.halfLen;
          if (aheadM > 3.5 && aheadM < 28) {
            const stopRatio = Math.max(0, (aheadM - 5.5) / 22.5);
            targetSpeedT *= stopRatio * stopRatio * 0.25;
            braking = true;
          }
        }
      }

      // Smoothly brake & yield when the player truck is right ahead in this car's lane (no blind rear-ending!)
      if (canCollide && !isFarMobile) {
        const curS = getSegmentSampleAtT(car.segmentId, car.t);
        const curYaw = car.dir === 1 ? curS.heading : curS.heading + Math.PI;
        const cFwdX = Math.sin(curYaw);
        const cFwdZ = Math.cos(curYaw);
        const cRightX = Math.cos(curYaw);
        const cRightZ = -Math.sin(curYaw);
        const toTruckX = this.physics.x - (curS.x + curS.nx * car.laneOffset);
        const toTruckZ = this.physics.z - (curS.z + curS.nz * car.laneOffset);
        const lonAhead = toTruckX * cFwdX + toTruckZ * cFwdZ;
        const latOff = Math.abs(toTruckX * cRightX + toTruckZ * cRightZ);
        if (latOff < 2.6 && lonAhead > 2.5 && lonAhead < 24) {
          const factor = Math.max(0, (lonAhead - 7.5) / 16.5);
          targetSpeedT *= factor * 0.45;
          braking = true;
        }
      }

      car.speedT += (targetSpeedT - car.speedT) * smoothLerp;
      car.brakeMat.emissiveIntensity = car.hitTimer > 0
        ? (hazardBlink ? 3.8 : 0.6)
        : braking
          ? 2.6
          : 0.42;

      car.t += car.speedT * carDt;
      // Clean end-of-road loop inside SAME lane (never flips sideways across the highway into the player!)
      if (car.dir === 1 && car.t > 0.89) {
        const cand = getSegmentSampleAtT(car.segmentId, 0.12);
        if (Math.hypot(cand.x - this.physics.x, cand.z - this.physics.z) > 65) {
          car.t = 0.12;
          car.hitTimer = 0;
          car.hitOffsetX = 0;
          car.hitOffsetZ = 0;
          car.hitYaw = 0;
        } else {
          car.t = 0.89;
          car.speedT = 0;
        }
      } else if (car.dir === -1 && car.t < 0.11) {
        const cand = getSegmentSampleAtT(car.segmentId, 0.88);
        if (Math.hypot(cand.x - this.physics.x, cand.z - this.physics.z) > 65) {
          car.t = 0.88;
          car.hitTimer = 0;
          car.hitOffsetX = 0;
          car.hitOffsetZ = 0;
          car.hitYaw = 0;
        } else {
          car.t = 0.11;
          car.speedT = 0;
        }
      }

      const s = getSegmentSampleAtT(car.segmentId, car.t);
      const baseX = s.x + s.nx * car.laneOffset;
      const baseZ = s.z + s.nz * car.laneOffset;

      // Animate knockback offset, spin sway, and smooth recovery after impact
      if (car.hitTimer > 0) {
        car.hitTimer = Math.max(0, car.hitTimer - dt);
        car.hitOffsetX += car.hitVelX * dt;
        car.hitOffsetZ += car.hitVelZ * dt;
        const damp = Math.exp(-3.8 * dt);
        car.hitVelX *= damp;
        car.hitVelZ *= damp;
        car.hitYaw += car.hitSpin * dt;
        car.hitSpin *= Math.exp(-3.4 * dt);
        car.hitRoll = Math.sin(car.hitTimer * 16) * 0.12 * Math.min(1, car.hitTimer);
      } else {
        const rec = Math.exp(-1.8 * dt);
        car.hitOffsetX *= rec;
        car.hitOffsetZ *= rec;
        car.hitYaw *= rec;
        car.hitRoll *= rec;
      }

      // Clamp knockback sway so hit cars never fly completely off the highway shoulder
      const offMag = Math.hypot(car.hitOffsetX, car.hitOffsetZ);
      if (offMag > 3.2) {
        const sScale = 3.2 / offMag;
        car.hitOffsetX *= sScale;
        car.hitOffsetZ *= sScale;
      }

      car.worldX = baseX + car.hitOffsetX;
      car.worldZ = baseZ + car.hitOffsetZ;
      const toCarX = car.worldX - camX;
      const toCarZ = car.worldZ - camZ;
      const behindCamera =
        toCarX * toCarX + toCarZ * toCarZ > 45 * 45 && toCarX * camFwdX + toCarZ * camFwdZ < -18;
      const carVisible =
        !behindCamera &&
        (!this.isMobile || (Math.abs(car.worldX - this.physics.x) <= 340 && Math.abs(car.worldZ - this.physics.z) <= 340));
      if (car.mesh.visible !== carVisible) car.mesh.visible = carVisible;
      const carY = 0.08 + getBridgeDeckElevationAtT(car.segmentId, car.t);
      const carYaw = (car.dir === 1 ? s.heading : s.heading + Math.PI) + car.hitYaw;
      if (carVisible) {
        const yStep =
          getBridgeDeckElevationAtT(car.segmentId, Math.min(1, car.t + 0.008 * car.dir)) -
          getBridgeDeckElevationAtT(car.segmentId, Math.max(0, car.t - 0.008 * car.dir));
        const carPitch = Math.atan2(yStep, Math.max(1, car.segLen * 0.016));
        car.mesh.position.set(car.worldX, carY, car.worldZ);
        car.mesh.rotation.order = 'YXZ';
        car.mesh.rotation.y = carYaw;
        car.mesh.rotation.x = -carPitch;
        car.mesh.rotation.z = car.hitRoll;

        if (car.spinWheels && car.spinWheels.length > 0) {
          const speedMs = Math.abs(car.speedT) * car.segLen;
          car.wheelSpin = (car.wheelSpin ?? 0) + (speedMs * carDt) / (car.isMoto ? 0.31 : 0.48);
          for (const w of car.spinWheels) w.rotation.x = car.wheelSpin;
        }
        if (car.leanGroup) {
          const sNext = getSegmentSampleAtT(car.segmentId, Math.min(1, Math.max(0, car.t + 0.012 * car.dir)));
          const dHead = normalizeAngle(sNext.heading - s.heading) * car.dir;
          const targetLean = THREE.MathUtils.clamp(-dHead * 4.5, -0.32, 0.32);
          car.leanGroup.rotation.z += (targetLean - car.leanGroup.rotation.z) * Math.min(1, carDt * 8);
        }
      }

      // Tight oriented-box collision check (fast AABB reject outside 22m avoids trig for distant cars)
      if (canCollide && car.hitCooldown <= 0 && Math.abs(car.worldX - truckHitX) < 22 && Math.abs(car.worldZ - truckHitZ) < 22) {
        const dx = car.worldX - truckHitX;
        const dz = car.worldZ - truckHitZ;
        const cosY = Math.cos(carYaw);
        const sinY = Math.sin(carYaw);
        const localLat = Math.abs(dx * cosY - dz * sinY);
        const localLon = Math.abs(dx * sinY + dz * cosY);
        const maxLat = car.halfWid + 1.05;
        const maxLon = car.halfLen + 1.65;
        if (localLat < maxLat && localLon < maxLon) {
          const dist = Math.hypot(dx, dz) || 0.01;
          const pushX = dx / dist;
          const pushZ = dz / dist;
          const overlap = Math.max(0.2, Math.min(maxLat - localLat, maxLon - localLon));
          const speedAbs = Math.abs(this.physics.speedMs);
          const impact = Math.min(1.6, Math.max(0.28, speedAbs / 16));

          // Knock NPC car aside with rocking spin animation & subtle permanent bumper/body dent
          car.hitCooldown = 0.65;
          car.hitTimer = 1.9;
          car.hitVelX = pushX * (6.5 + impact * 7.0) + truckFwdX * speedAbs * 0.32;
          car.hitVelZ = pushZ * (6.5 + impact * 7.0) + truckFwdZ * speedAbs * 0.32;
          car.hitOffsetX += pushX * overlap * 0.9;
          car.hitOffsetZ += pushZ * overlap * 0.9;
          const cross = truckFwdX * pushZ - truckFwdZ * pushX;
          car.hitSpin = (cross >= 0 ? 1 : -1) * (1.8 + impact * 2.4);

          if (!car.dented) {
            car.dented = true;
            const sideSign = cross >= 0 ? 1 : -1;
            car.bodyMesh.rotation.z = sideSign * 0.045;
            car.bodyMesh.rotation.x = 0.032;
            car.frontBumper.rotation.z = -sideSign * 0.14;
            car.frontBumper.position.y -= 0.08;
            car.rearBumper.rotation.z = sideSign * 0.1;
            car.paintMat.color.multiplyScalar(0.84);
          }

          // Mild realistic effect on player's truck (cab jolt, slight damage, shake, crunch audio, sparks!)
          const dmgMult = 1 - (this.currentTruckSpec.damageResistance ?? 0);
          const dmgAdd = Math.min(7.5, (1.4 + impact * 3.2) * dmgMult);
          this.physics.damage = Math.min(100, this.physics.damage + dmgAdd);
          this.physics.speedMs *= Math.max(0.55, 0.82 - impact * 0.14);
          this.cabPitch -= 0.048 * Math.min(1.4, impact);
          this.cabRoll += (cross >= 0 ? -1 : 1) * 0.045 * Math.min(1.4, impact);
          this.shakeTrauma = Math.max(this.shakeTrauma, Math.min(0.95, 0.42 + impact * 0.38));
          this.audio.playImpact();
          if (this.wheelSettings.ffbEnabled) this.triggerFfbTest();

          this.spawnCrashBurst(
            (car.worldX + truckHitX) * 0.5,
            1.15,
            (car.worldZ + truckHitZ) * 0.5,
            impact
          );
        }
      }
    }

    // Update active crash sparks & smoke puffs (completely skipped when idle)
    if (this.activeCrashParticleCount > 0) {
      let alive = 0;
      for (let pi = 0; pi < this.crashParticles.length; pi++) {
        const p = this.crashParticles[pi];
        if (p.life <= 0) continue;
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          continue;
        }
        alive++;
        const ratio = p.life / p.maxLife;
        if (p.isSmoke) {
          p.vy *= Math.exp(-1.2 * dt);
          p.mesh.scale.setScalar(0.75 + (1 - ratio) * 2.1);
        } else {
          p.vy -= 14.5 * dt;
        }
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y = Math.max(0.12, p.mesh.position.y + p.vy * dt);
        p.mesh.position.z += p.vz * dt;
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = ratio * (p.isSmoke ? 0.52 : 0.95);
      }
      this.activeCrashParticleCount = alive;
    }

    // Smoothly interpolate real-time remote multiplayer trucks, pedestrians & seated passengers!
    const lerpF = 1 - Math.exp(-9 * dt);
    const blinkOn = Math.floor(this.signalTimer * 2.2) % 2 === 0;
    for (const [remoteId, entry] of this.remoteTrucks) {
      const target = entry.state;
      entry.curX += (target.x - entry.curX) * lerpF;
      entry.curZ += (target.z - entry.curZ) * lerpF;
      const dYaw = normalizeAngle(target.heading - entry.curHeading);
      entry.curHeading += dYaw * lerpF;

      const isPassenger = Boolean(target.ridingDriverId);
      entry.rig.root.visible = !isPassenger;
      if (!isPassenger) {
        const remoteY = this.getRoadSurfaceY(entry.curX, entry.curZ);
        entry.rig.root.position.set(entry.curX, remoteY, entry.curZ);
        entry.rig.root.rotation.y = entry.curHeading;
        entry.wheelAngle += ((target.speedKmh / 3.6) * dt) / 0.54;
        for (const w of entry.rig.spinWheels) {
          w.rotation.x = entry.wheelAngle;
        }
        entry.rig.brakeLightMat.emissiveIntensity = target.brake ? 2.4 : 0.25;
        if (target.hornActive) {
          entry.hornFlashTimer = Math.max(entry.hornFlashTimer, 0.22);
        } else if (entry.hornFlashTimer > 0) {
          entry.hornFlashTimer = Math.max(0, entry.hornFlashTimer - dt);
        }
        const hornBlink = entry.hornFlashTimer > 0 && Math.floor(this.signalTimer * 16) % 2 === 0;
        const hlI = hornBlink ? 3.8 : target.headlights ? 1.8 : 0.1;
        for (const m of entry.rig.headlightMeshes) m.emissiveIntensity = hlI;
        entry.rig.leftSignalMat.emissiveIntensity = target.leftSignal && blinkOn ? 2.6 : 0;
        entry.rig.rightSignalMat.emissiveIntensity = target.rightSignal && blinkOn ? 2.6 : 0;
      }

      const dRig = entry.driverRig;
      if (isPassenger && target.ridingDriverId) {
        dRig.root.visible = true;
        // Seat pose inside either our own truck or another remote player's cab/bus
        let hostX = 0;
        let hostZ = 0;
        let hostHeading = 0;
        let hostSeatLocal = this.truckRig.cockpitCameraLocalPos;
        let hostValid = false;

        if (this.selfMpId && target.ridingDriverId === this.selfMpId) {
          hostX = this.physics.x;
          hostZ = this.physics.z;
          hostHeading = this.physics.heading;
          hostSeatLocal = this.truckRig.cockpitCameraLocalPos;
          hostValid = true;
        } else {
          const hostEntry = this.remoteTrucks.get(target.ridingDriverId);
          if (hostEntry && !hostEntry.state.ridingDriverId) {
            hostX = hostEntry.curX;
            hostZ = hostEntry.curZ;
            hostHeading = hostEntry.curHeading;
            hostSeatLocal = hostEntry.rig.cockpitCameraLocalPos;
            hostValid = true;
          }
        }

        if (hostValid) {
          const hSin = Math.sin(hostHeading);
          const hCos = Math.cos(hostHeading);
          const seatLX = -hostSeatLocal.x;
          const seatLY = Math.max(0.4, hostSeatLocal.y - 1.38);
          const seatLZ = hostSeatLocal.z + 0.08;
          dRig.root.position.set(
            hostX + seatLX * hCos + seatLZ * hSin,
            seatLY,
            hostZ - seatLX * hSin + seatLZ * hCos
          );
          dRig.root.rotation.y = hostHeading;
          animateDriverRig(dRig, {
            phase: 0,
            speedRatio: 0,
            sitting: true,
            idleTime: this.signalTimer,
          });
        } else {
          dRig.root.visible = false;
        }
      } else if (target.onFoot) {
        dRig.root.visible = true;
        const tdx = typeof target.driverX === 'number' ? target.driverX : target.x + 3.0;
        const tdz = typeof target.driverZ === 'number' ? target.driverZ : target.z;
        const tdyaw = typeof target.driverYaw === 'number' ? target.driverYaw : target.heading;
        const moveDist = Math.hypot(tdx - entry.curDriverX, tdz - entry.curDriverZ);
        entry.curDriverX += (tdx - entry.curDriverX) * lerpF;
        entry.curDriverZ += (tdz - entry.curDriverZ) * lerpF;
        entry.curDriverYaw += normalizeAngle(tdyaw - entry.curDriverYaw) * lerpF;
        if (moveDist > 0.04) {
          entry.walkPhase += dt * 9.5;
        } else {
          entry.walkPhase = 0;
        }
        animateDriverRig(dRig, {
          phase: entry.walkPhase,
          speedRatio: moveDist > 0.04 ? Math.min(1, moveDist / Math.max(0.05, dt * 5.2)) : 0,
          sitting: false,
          idleTime: this.signalTimer,
        });
        const dy = Math.max(0.06, getTerrainHeight(entry.curDriverX, entry.curDriverZ));
        dRig.root.position.set(entry.curDriverX, dy, entry.curDriverZ);
        dRig.root.rotation.y = entry.curDriverYaw;
      } else {
        dRig.root.visible = false;
        entry.curDriverX = target.x + 3.0;
        entry.curDriverZ = target.z;
        entry.curDriverYaw = target.heading;
      }
      void remoteId;
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (): void => {
    if (this.disposed) return;
    if (this.renderSuspended || document.hidden) {
      this.lastFrameMs = performance.now();
      window.setTimeout(this.loop, 160);
      return;
    }
    const now = performance.now();
    // Pace mobile title screen to ~30fps so menu taps and startup never fight the GPU
    if (this.screenState === 'title' && this.isMobile && now - this.titleLastRenderMs < 33) {
      this.frameId = window.setTimeout(() => {
        if (!this.disposed) this.frameId = requestAnimationFrame(this.loop);
      }, 18);
      return;
    }
    this.titleLastRenderMs = now;

    const rawDt = (now - this.lastFrameMs) / 1000;
    this.lastFrameMs = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this.loopDt = dt;

    this.signalTimer += dt;
    this.waterTimeUniform.value = this.signalTimer;
    if (this.marineSystem && (this.screenState === 'playing' || !this.isMobile)) {
      const nearMarine =
        !this.isMobile ||
        Math.hypot(this.physics.x - this.marineStraitCenter.x, this.physics.z - this.marineStraitCenter.z) < 650 ||
        Math.hypot(this.physics.x - this.marineIzmirCenter.x, this.physics.z - this.marineIzmirCenter.z) < 550;
      if (nearMarine) {
        this.marineSystem.update(dt, this.signalTimer);
      }
    }
    if (now - this.lastPrayerPollMs > 1000) {
      this.lastPrayerPollMs = now;
      const pInfo = getNextPrayerInfo(this.prayerSchedule);
      this.nextPrayerLabel = pInfo.nextLabel;
      this.nextPrayerTime = pInfo.nextTime;
      const inWindow = pInfo.minutesSinceLastPrayer >= 0 && pInfo.minutesSinceLastPrayer <= 12;
      this.isInRealPrayerWindow = inWindow;
      if (inWindow) {
        const winKey = `${pInfo.dateKey}:${pInfo.lastPrayerKey}`;
        if (this.lastRealPrayerWaveKey !== winKey) {
          this.lastRealPrayerWaveKey = winKey;
          this.ezanWaveId++;
          this.ezanWaveStartSec = this.signalTimer;
        }
      }
      if (this.screenState === 'playing' && pInfo.matchingKey && pInfo.matchingLabel) {
        const triggerKey = `${pInfo.dateKey}:${pInfo.matchingKey}`;
        if (this.lastTriggeredPrayerKey !== triggerKey) {
          this.lastTriggeredPrayerKey = triggerKey;
          this.ezanPlayer.setMuted(this.muted);
          this.ezanPlayer.setVolume((this.wheelSettings.masterVolume ?? 0.7) * (this.wheelSettings.ambientVolume ?? 0.75));
          this.ezanPlayer.start(pInfo.matchingLabel);
          if (this.lastRealPrayerWaveKey !== triggerKey) {
            this.lastRealPrayerWaveKey = triggerKey;
            this.ezanWaveId++;
            this.ezanWaveStartSec = this.signalTimer;
          }
          this.callbacks.onNotice?.(`${pInfo.matchingLabel} Ezanı Okunuyor (${pInfo.nowHHMM})`);
        }
      }
      if (this.ezanPlayer.isPlaying()) {
        let minMosqueDist = Infinity;
        for (const m of this.mosquePlacements) {
          const d = Math.hypot(this.physics.x - m.x, this.physics.z - m.z);
          if (d < minMosqueDist) minMosqueDist = d;
        }
        const proximityGain = Number.isFinite(minMosqueDist)
          ? Math.max(0.38, 1.0 - Math.min(1, minMosqueDist / 420) * 0.62)
          : 0.58;
        this.ezanPlayer.setSpatialFactor(proximityGain);
      }
    }

    // Update GPU-skinned bazaar citizens, rotating barber poles & house-to-mosque prayer worshippers
    if (this.bazaarToolkit && (!this.isLowEndMobile || this.cullFrameCounter % 2 === 0)) {
      const prayerGatheringActive = this.ezanPlayer.isPlaying() || this.isInRealPrayerWindow;
      const bazaarDt = this.isLowEndMobile ? Math.min(0.1, dt * 2) : dt;
      this.bazaarToolkit.update(
        this.signalTimer,
        bazaarDt,
        this.physics.x,
        this.physics.z,
        prayerGatheringActive,
        this.ezanWaveId,
        Math.max(0, this.signalTimer - this.ezanWaveStartSec),
        (x, z) => this.getGroundYForPedestrian(x, z)
      );
    }
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);

    // Poll steering wheel & keyboard even in settings so live wheel visualizer works!
    const liveInput = this.pollInputs();
    const hornNow = this.screenState === 'playing' && !this.onFoot && !this.ridingDriverId && this.hornActive;
    if (hornNow && !this.wasHornBroadcast) {
      this.wasHornBroadcast = true;
      this.callbacks.onHornTriggered?.();
    } else if (!hornNow) {
      this.wasHornBroadcast = false;
    }
    if (now - this.lastLiveInputEmitMs > 60) {
      this.lastLiveInputEmitMs = now;
      this.callbacks.onLiveInput(liveInput);
    }

    if (this.screenState === 'playing' || !this.isMobile) {
      this.updateTraffic(dt);
    } else if (this.trafficFrameCounter++ % 2 === 0) {
      this.updateTraffic(Math.min(0.1, dt * 2));
    }
    this.updateMobileCulling(false);

    const prevGear = this.physics.gear;
    const roadInfo = getNearestRoadInfo(this.physics.x, this.physics.z, this._roadInfoOut);
    const onApron = isOnDepotApron(this.physics.x, this.physics.z);
    const offRoad = !onApron && roadInfo.distance > ROAD_HALF_WIDTH + 2.5;
    const shouldUpdateAudio = now - this.lastAudioUpdateMs >= 50;
    if (shouldUpdateAudio) this.lastAudioUpdateMs = now;

    if (this.screenState === 'playing' && this.boardingAnim?.active) {
      this.updateBoardingAnim(dt);
      if (shouldUpdateAudio) {
        this.audio.update(680, 0, 0, true, false, this.hazards);
        const rainInt =
          this.wheelSettings.weather === 'storm' ? 1.0 : this.wheelSettings.weather === 'rain' ? 0.65 : 0;
        this.audio.updateEnvironmentAudio(rainInt, 0, false, true);
      }
    } else if (this.screenState === 'playing' && this.ridingDriverId) {
      if (shouldUpdateAudio) {
        this.audio.update(720, 0.05, 0, true, false, false);
        const rainInt =
          this.wheelSettings.weather === 'storm' ? 1.0 : this.wheelSettings.weather === 'rain' ? 0.65 : 0;
        this.audio.updateEnvironmentAudio(rainInt, 0, this.passengerCamView === 'cabin', true);
      }
    } else if (this.screenState === 'playing' && this.onFoot) {
      this.updateOnFoot(dt);
      if (shouldUpdateAudio) {
        this.audio.update(680, 0, 0, true, false, this.hazards);
        const rainInt =
          this.wheelSettings.weather === 'storm' ? 1.0 : this.wheelSettings.weather === 'rain' ? 0.65 : 0;
        this.audio.updateEnvironmentAudio(rainInt, 0, false, true);
      }
    } else if (this.screenState === 'playing') {
      const hp = getEffectiveHorsepower(this.currentTruckSpec, this.currentEngineTier);
      const topSpeedBonusKmh =
        getEffectiveTopSpeedKmh(this.currentTruckSpec, this.currentEngineTier) - this.currentTruckSpec.topSpeedKmh;
      stepTruckPhysics(
        this.physics,
        {
          steerInput: liveInput.steer,
          throttle: liveInput.throttle,
          brake: liveInput.brake,
          handbrake: liveInput.handbrake,
          shiftUp: this.shiftUpPending,
          shiftDown: this.shiftDownPending,
          directGear: this.directGearPending,
          cargoWeightTons: this.activeJob?.job.weightTons ?? 16,
          topSpeedBonusKmh,
        },
        this.currentTruckSpec,
        hp,
        this.wheelSettings.transmission,
        dt,
        offRoad,
        this.physics
      );
      this.shiftUpPending = false;
      this.shiftDownPending = false;
      this.directGearPending = null;

      if (this.physics.gear !== prevGear && this.physics.gear !== 0) {
        this.audio.playGearShift();
        if (this.physics.gear > prevGear && this.physics.rpm > 1400) {
          this.audio.playTurboBlowOff(0.75);
        }
      }

      // Turbo wastegate blow-off flutter on sudden throttle lift at high RPM
      if (this.prevThrottle > 0.65 && liveInput.throttle < 0.12 && this.physics.rpm > 1600) {
        this.audio.playTurboBlowOff(0.6);
      }
      this.prevThrottle = liveInput.throttle;

      // Real spring-damper air suspension simulation (ECAS ride height + pitch/roll/heave)
      const accelMs2 = (this.physics.speedMs - this.prevSpeedMs) / Math.max(0.008, dt);
      this.prevSpeedMs = this.physics.speedMs;
      stepSuspensionPhysics(
        this.suspension,
        {
          accelMs2,
          steerAngle: liveInput.steer,
          speedMs: this.physics.speedMs,
          offRoad,
          roadTimeSec: this.signalTimer,
          heightMode: this.suspensionSettings.height,
          stiffnessMode: this.suspensionSettings.stiffness,
          gearShifted: this.physics.gear !== prevGear && this.physics.gear !== 0,
          isBus: this.currentTruckSpec.vehicleType === 'bus',
          dt,
        },
        this.suspension
      );
      this.cabPitch = this.suspension.pitch;
      this.cabRoll = this.suspension.roll;

      // Multi-spine building, roundabout, monument & fuel-island static collision resolution (zero pass-through!)
      const hSin = Math.sin(this.physics.heading);
      const hCos = Math.cos(this.physics.heading);
      if (
        Math.abs(this.physics.speedMs) > 0.015 ||
        liveInput.throttle > 0.02 ||
        liveInput.brake > 0.02 ||
        this.shakeTrauma > 0.05
      ) {
        const spineOffsets =
          this.currentTruckSpec.vehicleType === 'bus' ? [4.9, 1.8, -1.6, -4.8] : [2.4, 0, -2.2];
        let hitAnyStatic = false;
        for (let si = 0; si < spineOffsets.length; si++) {
          const sOff = spineOffsets[si];
          const sx = this.physics.x + hSin * sOff;
          const sz = this.physics.z + hCos * sOff;
          const res = this.resolveCircleStaticCollisions(sx, sz, 1.38);
          if (res.hit) {
            const dx = res.x - sx;
            const dz = res.z - sz;
            this.physics.x += dx;
            this.physics.z += dz;
            const vn = this.physics.speedMs * (hSin * res.nx + hCos * res.nz);
            if (vn < 0) {
              this.physics.speedMs *= 0.45;
            }
            hitAnyStatic = true;
          }
        }
        if (this.physics.hasTrailer) {
          const hitchX = this.physics.x + hSin * this.truckRig.hitchLocalZ;
          const hitchZ = this.physics.z + hCos * this.truckRig.hitchLocalZ;
          const tSin = Math.sin(this.physics.trailerHeading);
          const tCos = Math.cos(this.physics.trailerHeading);
          const trailerSpines = [-2.4, -6.4, -10.4];
          for (let ti = 0; ti < trailerSpines.length; ti++) {
            const tOff = trailerSpines[ti];
            const tx = hitchX + tSin * tOff;
            const tz = hitchZ + tCos * tOff;
            const res = this.resolveCircleStaticCollisions(tx, tz, 1.38);
            if (res.hit) {
              this.physics.x += res.x - tx;
              this.physics.z += res.z - tz;
              this.physics.speedMs *= 0.65;
              hitAnyStatic = true;
            }
          }
        }
        if (hitAnyStatic && this.hitCooldown <= 0 && Math.abs(this.physics.speedMs) > 3.2) {
          const impact = Math.min(1.6, Math.abs(this.physics.speedMs) / 14);
          const dmgMult = 1 - (this.currentTruckSpec.damageResistance ?? 0);
          this.physics.damage = Math.min(100, this.physics.damage + (1.6 + impact * 2.4) * dmgMult);
          this.suspension.pitch -= 0.03 * impact;
          this.shakeTrauma = Math.max(this.shakeTrauma, Math.min(0.85, 0.35 + impact * 0.3));
          this.hitCooldown = 0.55;
          this.audio.playImpact(impact);
          if (this.wheelSettings.ffbEnabled) this.triggerFfbTest();
        }
      }

      // Tight bridge parapet barrier on Bosphorus Bridge, soft guardrail outside plazas elsewhere
      const onBridgeDeck =
        roadInfo.segment.id === BOSPHORUS_SEGMENT_ID &&
        isOnBosphorusBridge(roadInfo.segment.id, roadInfo.sample.t, 0.004);
      const outerLimit = onBridgeDeck
        ? ROAD_HALF_WIDTH - 0.85
        : ROAD_HALF_WIDTH + (onApron || roadInfo.inPlaza ? 32 : 11);
      if (!onApron && !roadInfo.inPlaza && roadInfo.distance > outerLimit && (onBridgeDeck || Math.abs(this.physics.speedMs) > 1.0)) {
        const push = roadInfo.signedOffset >= 0 ? -1 : 1;
        this.physics.x += roadInfo.sample.nx * push * (roadInfo.distance - outerLimit);
        this.physics.z += roadInfo.sample.nz * push * (roadInfo.distance - outerLimit);
        if (this.hitCooldown <= 0 && Math.abs(this.physics.speedMs) > 5) {
          const dmgMult = 1 - (this.currentTruckSpec.damageResistance ?? 0);
          this.physics.damage = Math.min(100, this.physics.damage + 2.5 * dmgMult);
          this.physics.speedMs *= 0.62;
          this.shakeTrauma = 0.65;
          this.hitCooldown = 0.8;
          this.audio.playImpact(0.95);
          if (this.wheelSettings.ffbEnabled) this.triggerFfbTest();
        }
      }

      this.physics.x = Math.max(WORLD_BOUNDS.minX + 60, Math.min(WORLD_BOUNDS.maxX - 60, this.physics.x));
      this.physics.z = Math.max(WORLD_BOUNDS.minZ + 60, Math.min(WORLD_BOUNDS.maxZ - 60, this.physics.z));

      // Engine retarder braking assist (amplified by truck's unique retarderBoost trait!)
      if (this.retarderOn && liveInput.throttle < 0.05 && this.physics.speedMs > 2) {
        const rBoost = this.currentTruckSpec.retarderBoost ?? 1.0;
        this.physics.speedMs = Math.max(0, this.physics.speedMs - 3.6 * rBoost * dt);
      }

      // Dynamic dirt accumulation off-road & natural rain wash when driving in rain/storm!
      const isRainingNow =
        this.wheelSettings.weather === 'rain' || this.wheelSettings.weather === 'storm';
      if (Math.abs(this.physics.speedMs) > 1.5) {
        const dirtRate = isRainingNow && !offRoad ? -3.4 : offRoad ? 4.2 : 0.45;
        this.dirtPercent = Math.max(0, Math.min(100, this.dirtPercent + dirtRate * dt));
        const dirtInt = Math.floor(this.dirtPercent);
        if (dirtInt !== this.lastAppliedDirtInt) {
          this.lastAppliedDirtInt = dirtInt;
          this.truckRig.applyDirt(this.dirtPercent, this.currentPaintHex, this.currentLivery);
        }
      }

      // Persistent rubber asphalt skidmarks on hard braking / high-speed sliding
      const hardBrake =
        !offRoad &&
        liveInput.brake > 0.65 &&
        Math.abs(this.physics.speedMs) > 7.5 &&
        this.skidInst !== null;
      if (hardBrake) {
        this.skidSpawnAccum += dt;
        if (this.skidSpawnAccum >= 0.045) {
          this.skidSpawnAccum = 0;
          const rX = -hCos;
          const rZ = hSin;
          const dummySkid = this._skidDummy;
          [-1.02, 1.02].forEach((side) => {
            const skX = this.physics.x - hSin * 2.25 + rX * side;
            const skZ = this.physics.z - hCos * 2.25 + rZ * side;
            dummySkid.position.set(
              skX,
              this.getRoadSurfaceY(skX, skZ) + 0.025,
              skZ
            );
            dummySkid.rotation.set(0, this.physics.heading, 0);
            dummySkid.scale.set(1, 1, 1);
            dummySkid.updateMatrix();
            this.skidInst!.setMatrixAt(this.skidCursor, dummySkid.matrix);
            this.skidCursor = (this.skidCursor + 1) % this.skidMax;
          });
          this.skidInst!.instanceMatrix.needsUpdate = true;
        }
      }

      this.wheelSpinAngle += (this.physics.speedMs * dt) / 0.54;
      this.wheelSteerVisual += (liveInput.steer - this.wheelSteerVisual) * (1 - Math.exp(-12 * dt));

      // Active job tracking & delivery zone completion
      if (this.activeJob) {
        this.activeJob.elapsedSec += dt;
        const dest = getCityById(this.activeJob.job.destinationCityId);
        const dist = Math.hypot(this.physics.x - dest.bayPos.x, this.physics.z - dest.bayPos.z);
        this.deliveryMarkerRing.rotation.z = this.signalTimer * 0.8;

        if (dist < 16 && Math.abs(this.physics.speedMs) < 3.5) {
          this.deliveryHoldTimer += dt;
          if (this.deliveryHoldTimer > 0.7) {
            const elapsed = this.activeJob.elapsedSec;
            const dmgDelta = Math.max(0, this.physics.damage - this.activeJob.damageAtStart);
            const fuelUsed = Math.max(0, this.activeJob.fuelAtStart - this.physics.fuelL);
            this.audio.playDeliveryFanfare();
            this.cancelJob();
            this.deliveryHoldTimer = 0;
            this.callbacks.onJobDelivered(elapsed, dmgDelta, fuelUsed);
          }
        } else {
          this.deliveryHoldTimer = Math.max(0, this.deliveryHoldTimer - dt * 2);
        }
      }

      if (shouldUpdateAudio) {
        this.audio.update(
          this.physics.rpm,
          liveInput.throttle,
          Math.abs(this.physics.speedMs) * 3.6,
          true,
          this.hornActive,
          this.leftSignal || this.rightSignal || this.hazards,
          this.retarderOn && liveInput.throttle < 0.05 && this.physics.speedMs > 2
        );
        const rainInt =
          this.wheelSettings.weather === 'storm' ? 1.0 : this.wheelSettings.weather === 'rain' ? 0.65 : 0;
        this.audio.updateEnvironmentAudio(
          rainInt,
          Math.abs(this.physics.speedMs) * 3.6,
          this.cameraMode === 'cockpit',
          true
        );
      }
    } else if (shouldUpdateAudio) {
      this.audio.update(680, 0, 0, false, false, false);
      this.audio.updateEnvironmentAudio(0, 0, false, false);
    }

    if (shouldUpdateAudio) {
      let minCafeDist = Infinity;
      for (const kp of this.kahvehanePositions) {
        const d = Math.hypot(this.physics.x - kp.x, this.physics.z - kp.z);
        if (d < minCafeDist) minCafeDist = d;
      }
      const cafeProx = Math.max(0, 1 - minCafeDist / 90);
      this.audio.updateKahvehaneAmbience(this.screenState === 'playing' ? cafeProx : 0);

      let minSchoolDist = Infinity;
      for (const sp of this.schoolPositions) {
        const d = Math.hypot(this.physics.x - sp.x, this.physics.z - sp.z);
        if (d < minSchoolDist) minSchoolDist = d;
      }
      const schoolProx = Math.max(0, 1 - minSchoolDist / 120);
      this.audio.updateSchoolAmbience(this.screenState === 'playing' ? schoolProx : 0);
    }

    // Optional live day/night cycle progression (1 full day every ~12 minutes)
    if (this.wheelSettings.autoDayNight && this.screenState === 'playing') {
      this.simMinutes = (this.simMinutes + dt * 2.0) % 1440;
      const h = Math.floor(this.simMinutes / 60);
      const desiredTod: TimeOfDay =
        h >= 6 && h < 17 ? 'morning' : h >= 17 && h < 20 ? 'sunset' : 'night';
      if (desiredTod !== this.wheelSettings.timeOfDay) {
        this.wheelSettings.timeOfDay = desiredTod;
        this.applyAtmosphereAndFog();
      }
    }

    // Update highway atmosphere: rain, wet tire spray, hard-brake smoke, diesel smoke, clouds, birds, beams & storm lightning
    const isHardBrakingNow =
      this.screenState === 'playing' &&
      !this.onFoot &&
      !this.ridingDriverId &&
      !offRoad &&
      liveInput.brake > 0.65 &&
      Math.abs(this.physics.speedMs) > 7.5;
    this.atmosphere.update({
      dt,
      tSec: this.signalTimer,
      camera: this.camera,
      truckX: this.physics.x,
      truckY: this.getRoadSurfaceY(this.physics.x, this.physics.z),
      truckZ: this.physics.z,
      truckHeading: this.physics.heading,
      speedMs: this.physics.speedMs,
      throttle: liveInput.throttle,
      offRoad,
      weather: this.wheelSettings.weather ?? 'clear',
      timeOfDay: this.wheelSettings.timeOfDay,
      headlightsOn: this.headlights,
      particlesEnabled: this.wheelSettings.particlesEnabled !== false,
      volumetricBeams: this.wheelSettings.volumetricBeams !== false,
      hardBraking: isHardBrakingNow,
      onThunder: () => {
        if (this.screenState === 'playing') this.audio.playThunder();
      },
    });
    const flash = this.atmosphere.getLightningFlash();
    this.gi.applyLightningFlash(flash);
    if (this.skyDome) {
      const skyU = (this.skyDome.material as THREE.ShaderMaterial).uniforms;
      skyU.uTime.value = this.signalTimer;
      skyU.uFlash.value = flash;
    }
    if (flash > 0.01) {
      this.hemiLight.intensity = Math.max(this.hemiLight.intensity, 0.7 + flash * 2.2);
      this.renderer.toneMappingExposure = 1.1 + flash * 0.55;
    }

    this.windTimeUniform.value = this.signalTimer;
    // Auto-Exposure (Eye Adaptation) smoothly brightens dark mountain tunnels and eases back in sunlight
    const inTunnelNow = isNearAnyTunnel(this.physics.x, this.physics.z, 4);
    const targetGain = inTunnelNow ? 1.32 : 1.0;
    this.autoExposureGain += (targetGain - this.autoExposureGain) * (1 - Math.exp(-2.8 * dt));
    if (flash <= 0.01) {
      this.renderer.toneMappingExposure = this.baseExposure * this.autoExposureGain;
    }

    this.updateInteractiveSystems(dt);
    this.syncTransforms();
    this.updateCamera(dt);

    // Drive real-time post-processing uniforms: god rays, speed motion blur, impact chromatic aberration & film grain
    if (this.casPass) {
      this.casPass.uniforms.uTime.value = this.signalTimer;
      const spdKmh = Math.abs(this.physics.speedMs) * 3.6;
      const speedBlur =
        this.screenState === 'playing' ? Math.max(0, Math.min(1, (spdKmh - 52) / 68)) : 0;
      this.casPass.uniforms.uSpeedBlur.value = speedBlur;
      this.casPass.uniforms.uChromaAberration.value =
        this.shakeTrauma > 0.05 ? this.shakeTrauma * this.shakeTrauma * 0.014 : 0.0;

      // Project sun direction onto screen UV for volumetric god rays
      const curTod = this.wheelSettings.timeOfDay;
      const curWeather = this.wheelSettings.weather ?? 'clear';
      if (curTod !== 'night' && curWeather !== 'rain' && curWeather !== 'storm' && curWeather !== 'fog') {
        this._sunProjTmp.copy(this.giSunDir).multiplyScalar(2000).add(this.camera.position);
        this.camera.getWorldDirection(this._camFwdTmp);
        const facing = Math.max(0, this._camFwdTmp.dot(this.giSunDir));
        this._sunProjTmp.project(this.camera);
        (this.casPass.uniforms.uSunScreenPos.value as THREE.Vector2).set(
          this._sunProjTmp.x * 0.5 + 0.5,
          this._sunProjTmp.y * 0.5 + 0.5
        );
        const rayCol = this.casPass.uniforms.uSunRayColor.value as THREE.Color;
        if (curTod === 'sunset') rayCol.setRGB(1.0, 0.68, 0.34);
        else rayCol.setRGB(1.0, 0.9, 0.68);
        this.casPass.uniforms.uSunRayStrength.value =
          facing * facing * (curTod === 'sunset' ? 0.68 : 0.42);
      } else {
        this.casPass.uniforms.uSunRayStrength.value = 0.0;
      }
    }

    // Render live rear-facing side mirrors in cockpit view on desktop only (mobile skips offscreen double-scene re-renders to eliminate freezes!)
    if (this.cameraMode === 'cockpit' && !this.isMobile) {
      this.mirrorFrameCounter++;
      const updateAny = this.isSoftwareGl ? this.mirrorFrameCounter % 3 === 1 : true;
      if (updateAny) {
        const prevTarget = this.renderer.getRenderTarget();
        const prevShadowAuto = this.renderer.shadowMap.autoUpdate;
        this.renderer.shadowMap.autoUpdate = false;
        this.truckRig.leftMirrorGlassMesh.visible = false;
        this.truckRig.rightMirrorGlassMesh.visible = false;
        const hSin = Math.sin(this.physics.heading);
        const hCos = Math.cos(this.physics.heading);
        const sideRightX = -hCos;
        const sideRightZ = hSin;

        // Left mirror camera (side +X in truck local space)
        this.mirrorTmpPos.copy(this.truckRig.leftMirrorLocalPos);
        this.truckRig.root.localToWorld(this.mirrorTmpPos);
        this.leftMirrorCam.position.copy(this.mirrorTmpPos);
        this.mirrorTmpLook.set(
          this.mirrorTmpPos.x - hSin * 28 - sideRightX * 3.0,
          this.mirrorTmpPos.y - 0.65,
          this.mirrorTmpPos.z - hCos * 28 - sideRightZ * 3.0
        );
        this.leftMirrorCam.lookAt(this.mirrorTmpLook);
        this.renderer.setRenderTarget(this.leftMirrorRT);
        this.renderer.render(this.scene, this.leftMirrorCam);

        // Right mirror camera (side -X in truck local space)
        this.mirrorTmpPos.copy(this.truckRig.rightMirrorLocalPos);
        this.truckRig.root.localToWorld(this.mirrorTmpPos);
        this.rightMirrorCam.position.copy(this.mirrorTmpPos);
        this.mirrorTmpLook.set(
          this.mirrorTmpPos.x - hSin * 28 + sideRightX * 3.0,
          this.mirrorTmpPos.y - 0.65,
          this.mirrorTmpPos.z - hCos * 28 + sideRightZ * 3.0
        );
        this.rightMirrorCam.lookAt(this.mirrorTmpLook);
        this.renderer.setRenderTarget(this.rightMirrorRT);
        this.renderer.render(this.scene, this.rightMirrorCam);

        this.renderer.setRenderTarget(prevTarget);
        this.renderer.shadowMap.autoUpdate = prevShadowAuto;
        this.truckRig.leftMirrorGlassMesh.visible = true;
        this.truckRig.rightMirrorGlassMesh.visible = true;
      }
    }

    if (this.composer && ((this.wheelSettings.casSharpness ?? 0.44) > 0.01 || this.wheelSettings.cinematicGrade !== false)) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.updateWindshieldRainOverlay(dt);

    // Throttled HUD updates (~6Hz on mobile, ~8Hz on desktop during gameplay; 1Hz otherwise)
    const hudIntervalMs = this.screenState === 'playing' ? (this.isMobile ? 160 : 125) : 1000;
    if (now - this.lastHudEmitMs > hudIntervalMs) {
      this.lastHudEmitMs = now;
      const destCity = this.activeJob ? getCityById(this.activeJob.job.destinationCityId) : null;
      const distM = destCity ? Math.hypot(this.physics.x - destCity.bayPos.x, this.physics.z - destCity.bayPos.z) : 0;
      const nearestCity = getNearestCity(this.physics.x, this.physics.z);
      const trailerDiff = Math.abs(normalizeAngle(this.physics.heading - this.physics.trailerHeading));

      const nearBoard = this.getNearBoardableVehicle();
      const nearRemote = this.getNearRemoteToBoard();
      const ridingHost = this.ridingDriverId ? this.remoteTrucks.get(this.ridingDriverId) : undefined;
      const ridingSpec = ridingHost ? getTruckById(ridingHost.state.truckId) : undefined;

      let routeCityIds: string[] = [];
      if (this.activeJob && destCity) {
        const routeKey = `${nearestCity.id}:${destCity.id}`;
        if (this.lastRouteCacheKey !== routeKey) {
          this.lastRouteCacheKey = routeKey;
          this.lastRouteCityIds = findRouteBetweenCities(nearestCity.id, destCity.id).cityIds;
        }
        routeCityIds = this.lastRouteCityIds;
      }

      this.callbacks.onHudUpdate({
        speedKmh: Math.round(Math.abs(this.physics.speedMs) * 3.6),
        rpm: Math.round(this.physics.rpm),
        gear: this.physics.gear,
        gearLabel: formatGearLabel(this.physics.gear),
        fuelPercent: Math.round((this.physics.fuelL / this.currentTruckSpec.fuelCapacityL) * 100),
        damagePercent: Math.round(this.physics.damage),
        headlights: this.headlights,
        leftSignal: this.leftSignal,
        rightSignal: this.rightSignal,
        hazards: this.hazards,
        handbrake: liveInput.handbrake,
        cruiseControl: this.physics.cruiseControl,
        cruiseTargetKmh: this.physics.cruiseTargetKmh,
        cameraMode: this.cameraMode,
        nearestCityName: nearestCity.name,
        activeJob:
          this.activeJob && destCity
            ? {
                cargoName: this.activeJob.job.cargoName,
                originId: this.activeJob.job.originCityId,
                destinationId: destCity.id,
                destinationName: destCity.name,
                routeCityIds,
                distanceRemainingM: Math.round(distM),
                distanceRemainingKm: Math.round(distM * 0.36),
                elapsedSec: Math.round(this.activeJob.elapsedSec),
                timeBonusSec: this.activeJob.job.timeBonusSec,
                reward: this.activeJob.job.baseReward,
                inDeliveryZone: distM < 16,
                trailerType: this.activeJob.job.trailerType,
              }
            : null,
        truckX: this.physics.x,
        truckZ: this.physics.z,
        truckHeading: this.physics.heading,
        trailerAngleDiff: trailerDiff,
        steerAngle: this.wheelSteerVisual,
        throttle: liveInput.throttle,
        brake: liveInput.brake,
        wheelConnected: liveInput.rawGamepadConnected,
        wheelName: liveInput.rawGamepadName,
        activeSource: liveInput.activeSource,
        jackknifeWarning: this.physics.hasTrailer && trailerDiff > Math.PI * 0.34,
        speedLimitKmh: roadInfo.segment.speedLimitKmh,
        offRoadWarning: offRoad && Math.abs(this.physics.speedMs) > 3,
        hornActive: this.hornActive,
        dirtPercent: Math.round(this.dirtPercent),
        wipersOn: this.wipersOn,
        beaconsOn: this.beaconsOn,
        retarderOn: this.retarderOn,
        nearStation: this.getNearStationInfo(),
        weather: this.wheelSettings.weather ?? 'clear',
        timeOfDay: this.wheelSettings.timeOfDay,
        clockLabel: this.getClockLabel(),
        transmission: this.wheelSettings.transmission,
        rangeHigh: this.rangeHigh,
        onFoot: this.onFoot,
        nearTruckToBoard: Boolean(nearBoard),
        nearBoardableVehicle: nearBoard ? { id: nearBoard.id, name: nearBoard.name, isOwn: nearBoard.isOwn } : null,
        nearRemoteToBoard: nearRemote,
        ridingDriverId: this.ridingDriverId,
        ridingDriverName: ridingHost?.state.name ?? null,
        ridingVehicleName: ridingSpec ? `${ridingSpec.brand} ${ridingSpec.model}` : null,
        activeWorldVehicleName: this.activeWorldSlotId ? `${this.currentTruckSpec.brand} ${this.currentTruckSpec.model}` : null,
        suspensionHeight: this.suspensionSettings.height,
        suspensionStiffness: this.suspensionSettings.stiffness,
        suspensionTravelCm: Math.round((this.suspension.rideHeightOffset + this.suspension.heave) * 100),
        isBus: this.currentTruckSpec.vehicleType === 'bus',
        passengerCount: this.passengerCount,
        maxPassengers: this.maxPassengers,
        boardingAvailable: this.nearBusStop && this.passengerCount < this.maxPassengers && !this.onFoot,
        busDoorsOpen: this.busDoorsOpen,
        loadingProgress:
          this.loadingSeqTimer > 0 && this.loadingSeqTotal > 0
            ? Math.round((1 - this.loadingSeqTimer / this.loadingSeqTotal) * 100)
            : null,
        policeRadarAlert: this.hudPoliceRadarAlert,
        trafficLightAhead: this.hudTrafficLightAhead,
        tollPlazaAhead: this.hudTollPlazaAhead,
        nextPrayerLabel: this.nextPrayerLabel,
        nextPrayerTime: this.nextPrayerTime,
        ezanActive: this.ezanPlayer.isPlaying(),
        ezanPrayerName: this.ezanPlayer.getCurrentLabel(),
        trafficEnabled: this.wheelSettings.trafficEnabled !== false,
      });
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.loop);
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private updateInteractiveSystems(dt: number): void {
    const px = this.physics.x;
    const pz = this.physics.z;
    const speedKmh = Math.abs(this.physics.speedMs) * 3.6;
    const isPlaying = this.screenState === 'playing' && !this.onFoot && !this.ridingDriverId;
    const isBus = this.currentTruckSpec.vehicleType === 'bus';

    // 1. Check Bus Stop / Terminal / Mola / Kahvehane proximity
    let nearStop = false;
    if (isBus && !this.onFoot) {
      for (let i = 0; i < CITY_HUBS.length; i++) {
        const c = CITY_HUBS[i];
        const dBay = (px - c.bayPos.x) * (px - c.bayPos.x) + (pz - c.bayPos.z) * (pz - c.bayPos.z);
        const dDep = (px - c.depotPos.x) * (px - c.depotPos.x) + (pz - c.depotPos.z) * (pz - c.depotPos.z);
        if (dBay < 34 * 34 || dDep < 34 * 34) {
          nearStop = true;
          break;
        }
      }
      if (!nearStop) {
        for (let i = 0; i < this.restStopPositions.length; i++) {
          const rs = this.restStopPositions[i];
          if ((px - rs.x) * (px - rs.x) + (pz - rs.z) * (pz - rs.z) < 34 * 34) {
            nearStop = true;
            break;
          }
        }
      }
      if (!nearStop) {
        for (let i = 0; i < this.kahvehanePositions.length; i++) {
          const kp = this.kahvehanePositions[i];
          if ((px - kp.x) * (px - kp.x) + (pz - kp.z) * (pz - kp.z) < 32 * 32) {
            nearStop = true;
            break;
          }
        }
      }
    }
    this.nearBusStop = nearStop;

    // 2. Smoothly animate bus plug-doors & curbside walking passengers
    if (isBus) {
      const targetDoor = this.busDoorsOpen ? 1 : 0;
      if (Math.abs(this.busDoorAnim - targetDoor) > 0.002) {
        this.busDoorAnim += (targetDoor - this.busDoorAnim) * Math.min(1, dt * 6.5);
        this.truckRig.setBusDoorsOpen?.(this.busDoorAnim);
      }
      // Auto-close bus doors safely once rolling past 12 km/h
      if (this.busDoorsOpen && speedKmh > 12 && this.boardingWalkers.length === 0) {
        this.setBusDoorsOpen(false);
      }
      if (this.boardingWalkers.length > 0) {
        for (let wi = this.boardingWalkers.length - 1; wi >= 0; wi--) {
          const w = this.boardingWalkers[wi];
          if (w.delay > 0) {
            w.delay -= dt;
            animateDriverRig(w.rig, { phase: 0, speedRatio: 0, sitting: false, idleTime: this.signalTimer });
            continue;
          }
          w.progress += dt / 1.45;
          if (w.progress >= 1) {
            this.truckRig.root.remove(w.rig.root);
            w.rig.dispose();
            this.boardingWalkers.splice(wi, 1);
            this.seatBusPassengerNow(randomDriverAppearance());
            if (this.boardingWalkers.length === 0 && this.busDoorsOpen) {
              this.setBusDoorsOpen(false);
            }
          } else {
            const p = w.progress;
            const curX = w.startX + (w.targetX - w.startX) * p;
            const curZ = w.startZ + (w.targetZ - w.startZ) * p;
            const stepY = p > 0.72 ? ((p - 0.72) / 0.28) * 1.1 : 0.08;
            w.walkPhase += dt * 9.5;
            w.rig.root.position.set(curX, stepY, curZ);
            w.rig.root.rotation.y = Math.atan2(w.targetX - w.startX, w.targetZ - w.startZ);
            animateDriverRig(w.rig, { phase: w.walkPhase, speedRatio: 0.9, sitting: false, idleTime: this.signalTimer });
          }
        }
      }
    }

    // 3. Animate trailer landing gear retraction + dockside cargo forklift pallet loading
    if (this.loadingSeqTimer > 0) {
      if (speedKmh > 6.5) {
        // Player rolled away early -> complete landing gear retraction cleanly
        this.loadingSeqTimer = 0;
        this.trailerRig?.setLandingGear?.(1);
        if (this.cargoLoaderGroup) this.cargoLoaderGroup.visible = false;
      } else {
        this.loadingSeqTimer = Math.max(0, this.loadingSeqTimer - dt);
        const prog = 1 - this.loadingSeqTimer / Math.max(0.1, this.loadingSeqTotal);
        this.trailerRig?.setLandingGear?.(Math.min(1, prog * 1.35));
        if (this.cargoLoaderGroup && this.cargoLoaderFork) {
          this.cargoLoaderGroup.visible = true;
          const hSin = Math.sin(this.physics.heading);
          const hCos = Math.cos(this.physics.heading);
          // Dock forklift right beside the trailer cargo box facing toward the side door
          const sideDist = prog < 0.55 ? 5.6 - (prog / 0.55) * 2.2 : 3.4 + ((prog - 0.55) / 0.45) * 2.4;
          const trBackX = px - hSin * 6.5 - hCos * sideDist;
          const trBackZ = pz - hCos * 6.5 + hSin * sideDist;
          this.cargoLoaderGroup.position.set(trBackX, this.getRoadSurfaceY(trBackX, trBackZ), trBackZ);
          this.cargoLoaderGroup.rotation.y = this.physics.heading - Math.PI * 0.5;
          const forkRaise = prog < 0.35 ? (prog / 0.35) * 0.95 : prog < 0.72 ? 0.95 : 0.95 * (1 - (prog - 0.72) / 0.28);
          this.cargoLoaderFork.position.y = forkRaise;
        }
        if (this.loadingSeqTimer <= 0) {
          this.trailerRig?.setLandingGear?.(1);
          if (this.cargoLoaderGroup) this.cargoLoaderGroup.visible = false;
        }
      }
    } else if (this.cargoLoaderGroup?.visible) {
      this.cargoLoaderGroup.visible = false;
    }

    // 4. HGS / OGS Toll Plaza Boom Arms & Automated Fee / Violation Checks
    let nearestToll: HudSnapshot['tollPlazaAhead'] = null;
    let bestTollDist = 210;
    const hSin = Math.sin(this.physics.heading);
    const hCos = Math.cos(this.physics.heading);
    for (let ti = 0; ti < this.tollGates.length; ti++) {
      const gate = this.tollGates[ti];
      if (gate.passedCooldown > 0) gate.passedCooldown = Math.max(0, gate.passedCooldown - dt);
      if (gate.paidRecentlyTimer > 0) gate.paidRecentlyTimer = Math.max(0, gate.paidRecentlyTimer - dt);

      const dx = px - gate.x;
      const dz = pz - gate.z;
      const dist = Math.hypot(dx, dz);

      let wantLeft = false;
      let wantRight = false;
      if (dist < 42) {
        // Right vector of road = (gate.fwdZ, -gate.fwdX) -> determine lane
        const lat = dx * gate.fwdZ - dz * gate.fwdX;
        if (lat < 0) wantLeft = true;
        else wantRight = true;
      }
      // Also raise barriers cleanly when nearby AI traffic approaches
      if (this.wheelSettings.trafficEnabled !== false && (!wantLeft || !wantRight)) {
        const segList = this.trafficCarsBySegment.get(gate.segmentId);
        if (segList) {
          for (let ci = 0; ci < segList.length; ci++) {
            const c = segList[ci];
            if (Math.abs(c.t - gate.t) < 0.035) {
              if (c.laneOffset < 0) wantLeft = true;
              else wantRight = true;
            }
          }
        }
      }

      const targetL = wantLeft ? 1 : 0;
      const targetR = wantRight ? 1 : 0;
      gate.liftLeft += (targetL - gate.liftLeft) * Math.min(1, dt * 6.5);
      gate.liftRight += (targetR - gate.liftRight) * Math.min(1, dt * 6.5);
      // Left arm spans toward -X -> lift rotates around Z negatively; Right arm spans toward +X -> rotates around Z positively
      gate.leftArm.rotation.z = -gate.liftLeft * 1.18;
      gate.rightArm.rotation.z = gate.liftRight * 1.18;

      if (gate.paidRecentlyTimer > 0) {
        gate.lampMat.color.setHex(0x22c55e);
        gate.lampMat.emissive.setHex(0x22c55e);
        gate.lampMat.emissiveIntensity = 2.6;
      } else if (wantLeft || wantRight) {
        gate.lampMat.color.setHex(0x22c55e);
        gate.lampMat.emissive.setHex(0x22c55e);
        gate.lampMat.emissiveIntensity = 1.6;
      } else {
        gate.lampMat.color.setHex(0xf59e0b);
        gate.lampMat.emissive.setHex(0xf59e0b);
        gate.lampMat.emissiveIntensity = 1.1;
      }

      const feeTry = isBus ? 115 : 145;
      if (isPlaying && dist < 14.5 && gate.passedCooldown <= 0) {
        const along = Math.abs(dx * gate.fwdX + dz * gate.fwdZ);
        if (along < 4.2) {
          gate.passedCooldown = 14;
          gate.paidRecentlyTimer = 4.5;
          if (speedKmh > 72) {
            this.audio.playRadarCameraFlash();
            this.shakeTrauma = Math.max(this.shakeTrauma, 0.35);
            this.callbacks.onPenaltyOrFee?.('radar', 950, 'HGS Gişe Hız / Kaçak Geçiş İhlali');
          } else {
            this.audio.playTollPassBeep();
            this.callbacks.onPenaltyOrFee?.('toll', feeTry, 'HGS Otomatik Gişe Geçişi');
          }
        }
      }

      if (isPlaying && dist < bestTollDist) {
        // Show ahead banner if approaching OR just passed recently
        const dotForward = (gate.x - px) * hSin + (gate.z - pz) * hCos;
        if (dotForward > -8 || gate.paidRecentlyTimer > 0) {
          bestTollDist = dist;
          nearestToll = {
            distanceM: Math.round(dist),
            feeTry,
            paidRecently: gate.paidRecentlyTimer > 0,
          };
        }
      }
    }
    this.hudTollPlazaAhead = nearestToll;

    const trafficOn = this.wheelSettings.trafficEnabled !== false;

    // 5. Synchronized 3-Phase Traffic Signals & Red-Light Violation Detection
    let nearestSig: HudSnapshot['trafficLightAhead'] = null;
    let bestSigDist = 175;
    for (let si = 0; si < this.trafficSignals.length; si++) {
      const sig = this.trafficSignals[si];
      if (!trafficOn) {
        sig.state = 'green';
        for (let m = 0; m < sig.redMats.length; m++) sig.redMats[m].emissiveIntensity = 0.08;
        for (let m = 0; m < sig.yellowMats.length; m++) sig.yellowMats[m].emissiveIntensity = 0.08;
        for (let m = 0; m < sig.greenMats.length; m++) sig.greenMats[m].emissiveIntensity = 1.6;
        sig.prevAlong = (px - sig.x) * sig.fwdX + (pz - sig.z) * sig.fwdZ;
        continue;
      }
      if (sig.violationCooldown > 0) sig.violationCooldown = Math.max(0, sig.violationCooldown - dt);
      const cyc = (this.signalTimer + sig.phaseOffset) % 24;
      const nextState: 'green' | 'yellow' | 'red' = cyc < 11 ? 'green' : cyc < 13.5 ? 'yellow' : 'red';
      sig.state = nextState;

      const rI = nextState === 'red' ? 3.0 : 0.12;
      const yI = nextState === 'yellow' ? 3.0 : 0.12;
      const gI = nextState === 'green' ? 3.0 : 0.12;
      for (let m = 0; m < sig.redMats.length; m++) sig.redMats[m].emissiveIntensity = rI;
      for (let m = 0; m < sig.yellowMats.length; m++) sig.yellowMats[m].emissiveIntensity = yI;
      for (let m = 0; m < sig.greenMats.length; m++) sig.greenMats[m].emissiveIntensity = gI;

      const dx = px - sig.x;
      const dz = pz - sig.z;
      const dist = Math.hypot(dx, dz);
      const along = dx * sig.fwdX + dz * sig.fwdZ;
      if (isPlaying && dist < 14 && sig.violationCooldown <= 0) {
        if (Math.sign(along) !== Math.sign(sig.prevAlong) && Math.abs(along - sig.prevAlong) < 10) {
          if (sig.state === 'red' && speedKmh > 14) {
            sig.violationCooldown = 20;
            this.audio.playRadarCameraFlash();
            this.callbacks.onPenaltyOrFee?.('redlight', 2400, 'Kırmızı Işık İhlali Cezası');
          }
        }
      }
      sig.prevAlong = along;

      if (isPlaying && dist < bestSigDist) {
        const dotForward = (sig.x - px) * hSin + (sig.z - pz) * hCos;
        if (dotForward > 4) {
          bestSigDist = dist;
          nearestSig = { state: nextState, distanceM: Math.round(dist) };
        }
      }
    }
    this.hudTrafficLightAhead = trafficOn ? nearestSig : null;

    // 6. Highway Police Speed Radar Strobe Lights & Speed Trap Detection
    let nearestRadar: HudSnapshot['policeRadarAlert'] = null;
    let bestRadarDist = 230;
    const redPhase = Math.floor(this.signalTimer * 7.5) % 2 === 0;
    for (let ri = 0; ri < this.policeRadars.length; ri++) {
      const r = this.policeRadars[ri];
      if (!trafficOn) {
        r.redStrobeMat.emissiveIntensity = 0.05;
        r.blueStrobeMat.emissiveIntensity = 0.05;
        continue;
      }
      if (r.cooldown > 0) r.cooldown = Math.max(0, r.cooldown - dt);
      if (r.finedRecentlyTimer > 0) r.finedRecentlyTimer = Math.max(0, r.finedRecentlyTimer - dt);

      r.redStrobeMat.emissiveIntensity = redPhase ? 3.4 : 0.2;
      r.blueStrobeMat.emissiveIntensity = redPhase ? 0.2 : 3.4;

      const dist = Math.hypot(px - r.x, pz - r.z);
      if (isPlaying && dist < 38 && r.cooldown <= 0 && speedKmh > r.speedLimitKmh + 15) {
        r.cooldown = 28;
        r.finedRecentlyTimer = 5.0;
        this.audio.playRadarCameraFlash();
        this.audio.playPoliceSirenBurst();
        this.callbacks.onPenaltyOrFee?.(
          'radar',
          1850,
          `Polis Radar Hız Cezası (${Math.round(speedKmh)} / ${r.speedLimitKmh} km/s)`
        );
      }

      if (isPlaying && dist < bestRadarDist) {
        bestRadarDist = dist;
        nearestRadar = {
          active: true,
          speedLimitKmh: r.speedLimitKmh,
          distanceM: Math.round(dist),
          finedRecently: r.finedRecentlyTimer > 0,
        };
      }
    }
    this.hudPoliceRadarAlert = trafficOn ? nearestRadar : null;
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.clearRemotePlayers();
    this.clearBusPassengers();
    for (const wv of this.worldVehicles) {
      this.scene.remove(wv.rig.root);
      wv.rig.dispose();
      this.scene.remove(wv.shadowDisc);
      wv.shadowDisc.geometry.dispose();
      (wv.shadowDisc.material as THREE.Material).dispose();
      wv.labelTex.dispose();
      (wv.labelSprite.material as THREE.SpriteMaterial).dispose();
    }
    this.worldVehicles = [];
    this.truckRig.dispose();
    this.trailerRig?.dispose();
    this.trailerRig = null;
    if (this.driver) {
      this.scene.remove(this.driver.root);
      this.driver.dispose();
      this.driver = null;
    }
    if (this.driverLabelTex) {
      this.driverLabelTex.dispose();
      this.driverLabelTex = null;
    }
    this.audio.dispose();
    if (this.skyDome) {
      (this.skyDome.material as THREE.Material).dispose();
      this.skyDome.geometry.dispose();
    }
    this.atmosphere.dispose();
    this.marineSystem?.dispose();
    this.marineSystem = null;
    this.mosqueToolkit?.dispose();
    this.mosqueToolkit = null;
    this.bazaarToolkit?.dispose();
    this.bazaarToolkit = null;
    this.ezanPlayer.dispose();
    this.trafficToolkit?.dispose();
    this.trafficToolkit = null;
    this.waterNormalTex?.dispose();
    this.waterNormalTex = null;
    this.gi.dispose();
    this.composer?.dispose();
    this.leftMirrorRT.dispose();
    this.rightMirrorRT.dispose();
    this.contactShadowTex.dispose();
    if (this.personGeos) {
      Object.values(this.personGeos).forEach((g) => g.dispose());
      this.personGeos = null;
    }
    if (this.personSharedMats) {
      Object.values(this.personSharedMats).forEach((m) => m.dispose());
      this.personSharedMats = null;
    }
    this.personColorMats.forEach((m) => m.dispose());
    this.personColorMats.clear();
    this.renderer.dispose();
    if (this.rainOverlayCanvas && this.rainOverlayCanvas.parentNode === this.container) {
      this.container.removeChild(this.rainOverlayCanvas);
    }
    this.rainOverlayCanvas = null;
    this.rainOverlayCtx = null;
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private updateWindshieldRainOverlay(dt: number): void {
    const canvas = this.rainOverlayCanvas;
    const ctx = this.rainOverlayCtx;
    if (!canvas || !ctx) return;
    const weather = this.wheelSettings.weather ?? 'clear';
    const shouldShow =
      this.screenState === 'playing' &&
      !this.onFoot &&
      !this.ridingDriverId &&
      this.cameraMode === 'cockpit' &&
      (weather === 'rain' || weather === 'storm');

    if (!shouldShow) {
      if (this.rainOverlayVisible) {
        canvas.style.display = 'none';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        this.rainOverlayVisible = false;
      }
      return;
    }

    if (!this.rainOverlayVisible) {
      canvas.style.display = 'block';
      this.rainOverlayVisible = true;
    }

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle cool wet glass condensation vignette at top/edges
    const isStorm = weather === 'storm';
    const speedFactor = 1 + Math.min(2.4, Math.abs(this.physics.speedMs) * 0.08);
    const wiperSweep = this.wipersOn ? Math.sin(this.wiperPhase) * 0.5 + 0.5 : -1;
    const wiperAngle = wiperSweep >= 0 ? -0.95 + wiperSweep * 1.48 : -99;

    // Advance & draw glossy rain beads & streaks
    const activeDrops = isStorm ? this.rainOverlayDrops.length : Math.floor(this.rainOverlayDrops.length * 0.65);
    for (let i = 0; i < activeDrops; i++) {
      const d = this.rainOverlayDrops[i];
      d.y += d.vy * speedFactor * dt;
      d.x += (d.x - w * 0.5) * 0.0009 * speedFactor;
      if (d.y > h + 8 || d.x < -8 || d.x > w + 8) {
        d.x = Math.random() * w;
        d.y = Math.random() * h * 0.55 - 8;
        d.r = 1.2 + Math.random() * 2.2;
      }
      // Wipe droplets along the twin animated wiper arcs
      if (this.wipersOn) {
        for (const pivotX of [w * 0.28, w * 0.72]) {
          const dx = d.x - pivotX;
          const dy = h + 18 - d.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 228) {
            const ang = Math.atan2(dx, dy);
            if (Math.abs(ang - wiperAngle) < 0.16) {
              d.y = -12 - Math.random() * 40;
              d.x = Math.random() * w;
            }
          }
        }
      }
      const streak = Math.min(18, d.r * (1.8 + speedFactor * 1.6));
      ctx.beginPath();
      ctx.strokeStyle = `rgba(215, 236, 255, ${d.alpha * (isStorm ? 0.92 : 0.7)})`;
      ctx.lineWidth = d.r * 0.75;
      ctx.lineCap = 'round';
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x + (d.x - w * 0.5) * 0.015, d.y + streak);
      ctx.stroke();

      ctx.beginPath();
      ctx.fillStyle = `rgba(240, 249, 255, ${d.alpha * 0.85})`;
      ctx.arc(d.x, d.y + streak, d.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw subtle twin dark wiper sweep trails matching cockpit wiper blades
    if (this.wipersOn) {
      ctx.save();
      ctx.strokeStyle = 'rgba(20, 26, 34, 0.35)';
      ctx.lineWidth = 5;
      for (const pivotX of [w * 0.28, w * 0.72]) {
        ctx.beginPath();
        ctx.moveTo(pivotX, h + 18);
        ctx.lineTo(pivotX + Math.sin(wiperAngle) * 224, h + 18 - Math.cos(wiperAngle) * 224);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
