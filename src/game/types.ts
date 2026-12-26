export type GameScreenState = 'title' | 'playing' | 'paused' | 'delivery';

export type ModalType = 'none' | 'garage' | 'jobs' | 'settings' | 'multiplayer' | 'map' | 'music' | 'phone' | 'character';

export type CameraMode = 'chase' | 'cockpit' | 'hood' | 'orbit';

export type TimeOfDay = 'morning' | 'sunset' | 'night';

export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog';

export type ShadowQuality = 'off' | 'medium' | 'high' | 'ultra';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type UpscaleMode = 'performance' | 'balanced' | 'quality' | 'ultra';

export type TransmissionMode = 'automatic' | 'sequential' | 'h-shifter';

export type CabStyle =
  | 'euro-cabover'
  | 'american-longnose'
  | 'scandinavian-v8'
  | 'aero-cruiser'
  | 'heavy-construction'
  | 'expedition-offroad';

export type TrailerType =
  | 'box'
  | 'reefer'
  | 'tanker'
  | 'timber'
  | 'container'
  | 'lowbed';

export type CargoCategory = 'all' | 'standard' | 'cold' | 'heavy' | 'hazmat' | 'timber';

export type LiveryId = 'solid' | 'stripes' | 'turkish' | 'bosphorus' | 'carbon';

export interface TruckAccessories {
  bullBar: boolean;
  roofBeacons: boolean;
  sunVisorLed: boolean;
  ledGrille: boolean;
  sideSkirtLights: boolean;
  cabFlag: boolean;
  nazarDecor: boolean;
  masallahBanner: boolean;
  roofLightBar: boolean;
  wheelNeon: boolean;
}

export interface NearStationInfo {
  id: string;
  kind: 'fuel' | 'wash';
  name: string;
  cost: number;
  neededAmount: number;
}

export interface TruckSpec {
  id: string;
  brand: string;
  model: string;
  categoryLabel: string;
  cabStyle: CabStyle;
  chassis: '4x2' | '6x2' | '6x4' | '8x4';
  horsepower: number;
  torqueNm: number;
  topSpeedKmh: number;
  fuelCapacityL: number;
  fuelConsumptionRate: number;
  handling: number; // 0.7 - 1.25
  braking: number; // 0.75 - 1.25
  price: number;
  defaultColor: string;
  accentColor: string;
  description: string;
  lengthFactor: number;
  cabHeight: number;
  cabWidth: number;
  uniqueTitle: string;
  uniqueDescription: string;
  uniqueStats: string[];
  offroadPenaltyScale: number; // lower = better offroad (0.35..1.0)
  damageResistance: number; // 0..0.45 reduction factor
  retarderBoost: number; // 1.0..1.5
  torqueBoost: number; // 1.0..1.25
  hornPitchHz: number; // distinct horn signature per truck
  defaultBeacon?: boolean;
}

export interface CityHub {
  id: string;
  name: string;
  district: string;
  accentColor: string;
  lat: number;
  lon: number;
  x: number;
  z: number;
  plazaRadius: number;
  /** Road spline parameter t in [0, 1) (retained for compatibility) */
  splineT: number;
  /** Lateral offset from plaza center */
  side: 1 | -1;
  depotPos: { x: number; z: number; heading: number };
  bayPos: { x: number; z: number; heading: number };
  plateCode: string;
}

export interface FreightJob {
  id: string;
  cargoName: string;
  category: Exclude<CargoCategory, 'all'>;
  trailerType: TrailerType;
  originCityId: string;
  destinationCityId: string;
  distanceKm: number; // Display km scaled for ETS2 feel
  worldDistanceM: number;
  weightTons: number;
  baseReward: number;
  timeBonusSec: number;
  trailerColor: string;
  fragile: boolean;
}

export interface WheelAxisBinding {
  axisIndex: number;
  invert: boolean;
  isPedalSplit?: boolean; // true for 1..-1 single-direction pedals
}

export interface WheelSettings {
  wheelEnabled: boolean;
  preferredGamepadId: string;
  steeringRotationDeg: number; // 180 .. 900
  steeringDeadzone: number; // 0 .. 0.25
  steeringSensitivity: number; // 0.5 .. 2.0
  steeringNonLinearity: number; // 0.6 .. 2.2
  pedalDeadzone: number; // 0 .. 0.2
  ffbEnabled: boolean;
  ffbStrength: number; // 0 .. 1
  centeringSpring: number; // 0 .. 1
  transmission: TransmissionMode;
  autoRetarder: boolean;
  steeringAxis: WheelAxisBinding;
  throttleAxis: WheelAxisBinding;
  brakeAxis: WheelAxisBinding;
  clutchAxis: WheelAxisBinding;
  gearButtonNext: number;
  gearButtonPrev: number;
  hornButton: number;
  lightsButton: number;
  cameraButton: number;
  handbrakeButton: number;
  hShifterButtons?: Record<string, number>; // keys: 'R','N','1'..'6','range'
  masterVolume: number; // 0 .. 1
  engineVolume: number; // 0 .. 1
  timeOfDay: TimeOfDay;
  upscaleMode: UpscaleMode;
  casSharpness: number; // 0 .. 1
  graphicsPreset: GraphicsPreset;
  shadowQuality: ShadowQuality;
  weather: WeatherType;
  autoDayNight: boolean;
  cinematicGrade: boolean;
  volumetricBeams: boolean;
  particlesEnabled: boolean;
  ambientVolume: number; // 0 .. 1
}

export interface ActiveJobState {
  job: FreightJob;
  startedAtMs: number;
  elapsedSec: number;
  damageAtStart: number;
  fuelAtStart: number;
}

export interface DeliverySummary {
  job: FreightJob;
  baseReward: number;
  timeBonus: number;
  damagePenalty: number;
  totalEarned: number;
  elapsedSec: number;
  damagePercent: number;
  fuelUsedL: number;
  newBalance: number;
}

export interface SaveData {
  version: number;
  money: number;
  xp: number;
  completedJobs: number;
  totalDistanceKm: number;
  ownedTruckIds: string[];
  activeTruckId: string;
  truckPaints: Record<string, string>;
  truckEngineTiers: Record<string, number>; // 0, 1, 2
  truckLiveries: Record<string, LiveryId>;
  truckAccessories: Record<string, TruckAccessories>;
  ownedLiveries: LiveryId[];
  ownedAccessories: Record<string, Array<keyof TruckAccessories>>;
  wheelSettings: WheelSettings;
  driverAppearance?: DriverAppearance;
}

export type DriverHeadStyle = 'cap' | 'beanie' | 'hair';
export type DriverOutfitStyle = 'casual' | 'jacket' | 'hoodie' | 'vest';
export type DriverFacialHair = 'none' | 'mustache' | 'beard';

export interface DriverAppearance {
  skinColor: string;
  shirtColor: string;
  accentColor: string;
  pantsColor: string;
  shoeColor: string;
  headStyle: DriverHeadStyle;
  headColor: string;
  hairColor: string;
  outfitStyle: DriverOutfitStyle;
  facialHair: DriverFacialHair;
  sunglasses: boolean;
}

export interface LiveInputState {
  steer: number; // -1..1 (right positive)
  throttle: number; // 0..1
  brake: number; // 0..1
  clutch: number; // 0..1
  handbrake: boolean;
  rawGamepadConnected: boolean;
  rawGamepadName: string;
  rawAxes: number[];
  rawButtons: boolean[];
  activeSource: 'keyboard' | 'wheel';
}

export interface HudSnapshot {
  speedKmh: number;
  rpm: number;
  gear: number; // -1 = R, 0 = N, 1..12
  gearLabel: string;
  fuelPercent: number;
  damagePercent: number;
  headlights: boolean;
  leftSignal: boolean;
  rightSignal: boolean;
  hazards: boolean;
  handbrake: boolean;
  cruiseControl: boolean;
  cruiseTargetKmh: number;
  cameraMode: CameraMode;
  nearestCityName: string;
  activeJob: {
    cargoName: string;
    destinationId: string;
    destinationName: string;
    originId: string;
    routeCityIds: string[];
    distanceRemainingM: number;
    distanceRemainingKm: number;
    elapsedSec: number;
    timeBonusSec: number;
    reward: number;
    inDeliveryZone: boolean;
    trailerType: TrailerType;
  } | null;
  truckX: number;
  truckZ: number;
  truckHeading: number;
  trailerAngleDiff: number; // radians
  steerAngle: number; // -1..1
  throttle: number;
  brake: number;
  wheelConnected: boolean;
  wheelName: string;
  activeSource: 'keyboard' | 'wheel';
  jackknifeWarning: boolean;
  speedLimitKmh: number;
  offRoadWarning: boolean;
  hornActive: boolean;
  dirtPercent: number;
  wipersOn: boolean;
  beaconsOn: boolean;
  retarderOn: boolean;
  nearStation: NearStationInfo | null;
  weather: WeatherType;
  timeOfDay: TimeOfDay;
  clockLabel: string;
  transmission?: TransmissionMode;
  rangeHigh?: boolean;
  onFoot?: boolean;
  nearTruckToBoard?: boolean;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  room: string;
  truckId: string;
  paintHex: string;
  x: number;
  z: number;
  heading: number;
  speedKmh: number;
  headlights: boolean;
  brake: boolean;
  leftSignal: boolean;
  rightSignal: boolean;
  updatedAt: number;
}

export interface TouchInputState {
  left: boolean;
  right: boolean;
  throttle: boolean;
  brake: boolean;
  handbrake: boolean;
}
