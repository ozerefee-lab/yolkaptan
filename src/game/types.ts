export type GameScreenState = 'title' | 'playing' | 'paused' | 'delivery';

export type ModalType = 'none' | 'garage' | 'jobs' | 'settings' | 'multiplayer' | 'map' | 'music' | 'phone' | 'character';

export type CameraMode = 'chase' | 'cockpit' | 'hood' | 'orbit';

export type TimeOfDay = 'morning' | 'sunset' | 'night';

export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'storm' | 'fog';

export type ShadowQuality = 'off' | 'medium' | 'high' | 'ultra';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type UpscaleMode = 'performance' | 'balanced' | 'quality' | 'ultra';

export type TransmissionMode = 'automatic' | 'sequential' | 'h-shifter';

export type VehicleCategory = 'truck' | 'bus';

export type BusStyle =
  | 'vip-coach'
  | 'double-decker'
  | 'intercity-liner'
  | 'midi-tour'
  | 'luxury-tourer';

export type EngineSoundProfile =
  | 'diesel-euro'
  | 'v8-heavy'
  | 'coach-bus'
  | 'offroad-heavy';

export type SuspensionHeightMode = 'low' | 'normal' | 'high';
export type SuspensionStiffnessMode = 'comfort' | 'balanced' | 'sport';

export interface SuspensionSettings {
  height: SuspensionHeightMode;
  stiffness: SuspensionStiffnessMode;
}

export interface SuspensionState {
  heave: number;
  heaveVel: number;
  pitch: number;
  pitchVel: number;
  roll: number;
  rollVel: number;
  rideHeightOffset: number;
}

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
  | 'lowbed'
  | 'passenger';

export type CargoCategory = 'all' | 'standard' | 'cold' | 'heavy' | 'hazmat' | 'timber' | 'passenger';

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
  roofSpoiler: boolean;
  dualExhaustStacks: boolean;
  chromeAirHorns: boolean;
  sideChromeSkirts: boolean;
  fogSpotlights: boolean;
  rearWorkLights: boolean;
  chromeWheelCaps: boolean;
  mudflaps: boolean;
  interiorMoodLed: boolean;
  ataturkCrest: boolean;
  busRoofPod: boolean;
  rearLadder: boolean;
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
  vehicleType?: VehicleCategory;
  busStyle?: BusStyle;
  passengerCapacity?: number;
  engineSoundProfile?: EngineSoundProfile;
  bodyLength?: number;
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
  trafficEnabled?: boolean;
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
  truckEngineTiers: Record<string, number>; // 0..6
  truckSuspensions?: Record<string, SuspensionSettings>;
  truckLiveries: Record<string, LiveryId>;
  truckAccessories: Record<string, TruckAccessories>;
  ownedLiveries: LiveryId[];
  ownedAccessories: Record<string, Array<keyof TruckAccessories>>;
  wheelSettings: WheelSettings;
  driverName?: string;
  driverAppearance?: DriverAppearance;
  ownedSoundSystemIds?: string[];
  truckSoundSystems?: Record<string, string | null>;
  soundSystemSettings?: SoundSystemSettings;
  mobilePerfV2?: boolean;
  mobilePerfV3?: boolean;
  mobilePerfV4?: boolean;
}

export type SoundSystemCategory =
  | 'cabin_sub'
  | 'spl_wall'
  | 'line_array'
  | 'hi_fi'
  | 'exterior_show';

export type SoundSystemChassisStyle =
  | 'twin_sub_box'
  | 'quad_spl_wall'
  | 'octa_concert_wall'
  | 'trunk_amp_rack'
  | 'overhead_line_array'
  | 'corner_bass_cannon';

export type SoundSystemLedMode = 'bass_pulse' | 'rainbow' | 'solid' | 'off';

export interface SoundSystemSpec {
  id: string;
  brand: string;
  model: string;
  name: string;
  category: SoundSystemCategory;
  chassisStyle: SoundSystemChassisStyle;
  rmsWatts: number;
  peakWatts: number;
  subCount: number;
  subInch: number;
  tweeterCount: number;
  ampCount: number;
  price: number;
  cabinetColor: string;
  coneColor: string;
  accentHex: string;
  ledHex: string;
  finish: 'carbon' | 'piano_black' | 'brushed_alu' | 'matte_kevlar' | 'custom_acrylic';
  slot: 'sleeper_wall' | 'overhead_bar' | 'rear_lounge';
  description: string;
}

export interface SoundSystemSettings {
  enabled: boolean;
  bassGainDb: number; // -6 .. +15
  subFreqHz: number; // 35 .. 120
  midGainDb: number; // -8 .. +8
  trebleGainDb: number; // -8 .. +10
  loudness: boolean;
  cabReverb: number; // 0 .. 1
  ledMode: SoundSystemLedMode;
  exteriorAudible: boolean;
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
  nearBoardableVehicle?: {
    id: string;
    name: string;
    isOwn: boolean;
  } | null;
  nearRemoteToBoard?: {
    id: string;
    name: string;
    truckName: string;
  } | null;
  ridingDriverId?: string | null;
  ridingDriverName?: string | null;
  ridingVehicleName?: string | null;
  activeWorldVehicleName?: string | null;
  suspensionHeight?: SuspensionHeightMode;
  suspensionStiffness?: SuspensionStiffnessMode;
  suspensionTravelCm?: number;
  isBus?: boolean;
  passengerCount: number;
  maxPassengers: number;
  boardingAvailable: boolean;
  busDoorsOpen?: boolean;
  loadingProgress?: number | null;
  policeRadarAlert?: {
    active: boolean;
    speedLimitKmh: number;
    distanceM: number;
    finedRecently: boolean;
  } | null;
  trafficLightAhead?: {
    state: 'red' | 'yellow' | 'green';
    distanceM: number;
  } | null;
  tollPlazaAhead?: {
    distanceM: number;
    feeTry: number;
    paidRecently: boolean;
  } | null;
  nextPrayerLabel?: string;
  nextPrayerTime?: string;
  ezanActive?: boolean;
  ezanPrayerName?: string;
  trafficEnabled?: boolean;
}

export interface ConvoyJobShare {
  job: FreightJob;
  sharedById: string;
  sharedByName: string;
  sharedAt: number;
}

export interface RemotePlayerState {
  id: string;
  name: string;
  room: string;
  truckId: string;
  paintHex: string;
  cityName?: string;
  x: number;
  z: number;
  heading: number;
  speedKmh: number;
  headlights: boolean;
  brake: boolean;
  leftSignal: boolean;
  rightSignal: boolean;
  hornActive?: boolean;
  onFoot?: boolean;
  driverX?: number;
  driverZ?: number;
  driverYaw?: number;
  ridingDriverId?: string | null;
  driverAppearance?: DriverAppearance;
  updatedAt: number;
}

export interface RoomInfo {
  code: string;
  title: string;
  hostId: string;
  hostName: string;
  isPublic: boolean;
  hasPassword: boolean;
  cityId: string;
  cityName: string;
  maxPlayers: number;
  playerCount: number;
  createdAt: number;
  activeConvoyJob?: ConvoyJobShare | null;
}

export interface PublicRoomSummary {
  code: string;
  title: string;
  hostName: string;
  cityId: string;
  cityName: string;
  playerCount: number;
  maxPlayers: number;
  hasPassword: boolean;
  createdAt: number;
}

export interface RoomChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: number;
  system?: boolean;
  channel?: 'chat' | 'radio';
}

export interface TouchInputState {
  left: boolean;
  right: boolean;
  throttle: boolean;
  brake: boolean;
  handbrake: boolean;
}

export interface SocialProfile {
  userId: string;
  friendCode: string;
  name: string;
  paintHex: string;
  online: boolean;
  roomCode?: string | null;
  cityName?: string | null;
  lastSeenAt?: number;
}

export interface FriendRequestEntry {
  id: string;
  fromUserId: string;
  toUserId: string;
  fromProfile: SocialProfile;
  toProfile: SocialProfile;
  createdAt: number;
}

export interface DirectMessageRecord {
  id: string;
  fromUserId: string;
  toUserId: string;
  text: string;
  createdAt: number;
  roomInviteCode?: string | null;
}

export interface FriendSummary extends SocialProfile {
  unreadCount: number;
  lastMessage?: DirectMessageRecord | null;
}

export interface SocialSnapshot {
  status: 'disconnected' | 'connecting' | 'ready';
  self: SocialProfile | null;
  friends: FriendSummary[];
  incomingRequests: FriendRequestEntry[];
  outgoingRequests: FriendRequestEntry[];
}

