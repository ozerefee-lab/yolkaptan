import type { TransmissionMode, TruckSpec, WheelAxisBinding } from './types';

export interface TruckPhysicsState {
  x: number;
  z: number;
  heading: number; // radians, 0 faces +Z
  speedMs: number; // + forward, - reverse
  steerAngle: number; // current visual/physical wheel angle -1..1
  trailerHeading: number; // world heading of coupled trailer
  hasTrailer: boolean;
  rpm: number; // 600..2400
  gear: number; // -1 = R, 0 = N, 1..12
  fuelL: number;
  damage: number; // 0..100
  cruiseControl: boolean;
  cruiseTargetKmh: number;
}

export interface PhysicsInputs {
  steerInput: number; // -1..1 (right positive)
  throttle: number; // 0..1
  brake: number; // 0..1
  handbrake: boolean;
  shiftUp?: boolean;
  shiftDown?: boolean;
  directGear?: number | null; // -1 = R, 0 = N, 1..12
  cargoWeightTons?: number;
}

/**
 * Applies steering wheel calibration: invert, deadzone removal,
 * non-linearity exponent, rotation ratio scaling, and sensitivity.
 */
export function applySteeringAxis(
  rawAxis: number,
  binding: WheelAxisBinding,
  deadzone: number,
  sensitivity: number,
  nonLinearity: number,
  rotationDeg: number
): number {
  let v = binding.invert ? -rawAxis : rawAxis;
  v = Math.max(-1, Math.min(1, v));

  const abs = Math.abs(v);
  if (abs <= deadzone) return 0;

  const sign = v >= 0 ? 1 : -1;
  const remapped = (abs - deadzone) / Math.max(0.01, 1 - deadzone);
  // Lower rotation angles (e.g. 270°) feel sharper than 900°
  const rotationFactor = 900 / Math.max(180, Math.min(1080, rotationDeg));
  const curved = Math.pow(remapped, Math.max(0.5, nonLinearity));
  const scaled = curved * sensitivity * Math.min(1.6, 0.75 + 0.25 * rotationFactor);
  return Math.max(-1, Math.min(1, sign * scaled));
}

/**
 * Applies pedal calibration (throttle/brake/clutch) with optional split axis (-1..1 -> 0..1)
 * and deadzone compensation.
 */
export function applyPedalAxis(
  rawAxis: number,
  binding: WheelAxisBinding,
  deadzone: number
): number {
  let v = binding.invert ? -rawAxis : rawAxis;
  if (binding.isPedalSplit) {
    v = (v + 1) * 0.5;
  }
  v = Math.max(0, Math.min(1, v));
  if (v <= deadzone) return 0;
  return Math.max(0, Math.min(1, (v - deadzone) / Math.max(0.01, 1 - deadzone)));
}

/** Wrap angle difference into [-PI, PI] */
export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/** Gear speed ceilings in km/h for 12-speed heavy truck transmission */
const GEAR_MAX_KMH = [0, 12, 20, 29, 39, 50, 62, 74, 86, 98, 108, 118, 128];

export function formatGearLabel(gear: number): string {
  if (gear === -1) return 'R';
  if (gear === 0) return 'N';
  return `G${gear}`;
}

export function stepTruckPhysics(
  state: TruckPhysicsState,
  input: PhysicsInputs,
  truck: TruckSpec,
  effectiveHp: number,
  transmission: TransmissionMode,
  dtRaw: number,
  offRoad: boolean
): TruckPhysicsState {
  const dt = Math.min(0.05, Math.max(0.001, dtRaw));
  const next = { ...state };

  const cargoTons = state.hasTrailer ? input.cargoWeightTons ?? 16 : 0;
  const totalMassTons = 9.5 + cargoTons;
  const maxSpeedMs = truck.topSpeedKmh / 3.6;
  const speedKmhAbs = Math.abs(next.speedMs) * 3.6;

  // Smooth wheel steering angle; faster speed narrows max steering rate
  const speedFactor = 1 / (1 + speedKmhAbs * 0.02);
  const targetSteer = input.steerInput * truck.handling;
  const steerResp = 1 - Math.exp(-7.2 * dt);
  next.steerAngle += (targetSteer - next.steerAngle) * steerResp;

  // Fuel check (keep minimal limp power at 0% so player never gets hard-stuck)
  const fuelPowerScale = next.fuelL > 0 ? 1 : 0.35;

  // Cruise control auto-cancel on brake or handbrake
  if (input.brake > 0.1 || input.handbrake) {
    next.cruiseControl = false;
  }

  let effectiveThrottle = input.throttle;
  if (next.cruiseControl && next.gear > 0) {
    const targetMs = next.cruiseTargetKmh / 3.6;
    const err = targetMs - next.speedMs;
    effectiveThrottle = Math.max(0, Math.min(1, err * 0.45));
  }

  // Handle manual/sequential/H-shifter shifting
  if (transmission !== 'automatic') {
    if (typeof input.directGear === 'number' && Number.isFinite(input.directGear)) {
      next.gear = Math.max(-1, Math.min(12, Math.round(input.directGear)));
    } else {
      if (input.shiftUp && next.gear < 12) next.gear += 1;
      if (input.shiftDown && next.gear > -1) next.gear -= 1;
    }
  }

  // Automatic shifting logic
  if (transmission === 'automatic') {
    if (next.speedMs <= 0.4 && input.brake > 0.15 && input.throttle < 0.05) {
      next.gear = -1;
    } else if (next.speedMs >= -0.4 && input.throttle > 0.05 && next.gear <= 0) {
      next.gear = 1;
    } else if (next.gear > 0) {
      const targetMax = GEAR_MAX_KMH[next.gear] ?? 120;
      if (speedKmhAbs > targetMax * 0.88 && next.gear < 12) {
        next.gear += 1;
      } else if (next.gear > 1 && speedKmhAbs < (GEAR_MAX_KMH[next.gear - 1] ?? 12) * 0.62) {
        next.gear -= 1;
      }
    } else if (Math.abs(next.speedMs) < 0.08 && input.throttle < 0.05 && input.brake < 0.05) {
      next.gear = 0;
    }
  }

  // Longitudinal propulsion & braking (incorporating each truck's unique traits)
  const hpScale = ((effectiveHp * (truck.torqueBoost ?? 1.0)) / 420) * (10 / Math.max(9.5, totalMassTons));
  const accelBase = 4.8 * hpScale * fuelPowerScale;
  const brakeForce = 11.5 * truck.braking;
  const offScale = truck.offroadPenaltyScale ?? 1.0;
  const dragCoeff = offRoad ? 0.0085 + 0.0235 * offScale : 0.0085;
  const rollingResist = offRoad ? 0.65 + 2.15 * offScale : 0.65;

  let accel = 0;
  if (input.handbrake) {
    // Strong holding brake
    const hbSign = next.speedMs > 0 ? -1 : next.speedMs < 0 ? 1 : 0;
    accel = hbSign * Math.min(Math.abs(next.speedMs) / dt, 14.5);
  } else if (next.gear === -1) {
    // In reverse: brake key acts as reverse throttle in automatic mode, or throttle key in manual
    const revInput = transmission === 'automatic' ? input.brake : input.throttle;
    const fwdBrake = transmission === 'automatic' ? input.throttle : input.brake;
    if (next.speedMs > 0.25) {
      accel = -brakeForce * Math.max(0.4, revInput);
    } else {
      accel = -revInput * 3.8 * hpScale + fwdBrake * brakeForce;
    }
  } else if (next.gear > 0) {
    if (next.speedMs < -0.25) {
      accel = brakeForce * Math.max(0.4, effectiveThrottle);
    } else {
      const gearCeilMs = (GEAR_MAX_KMH[next.gear] ?? truck.topSpeedKmh) / 3.6;
      const limiter = next.speedMs > Math.min(maxSpeedMs, gearCeilMs) ? 0.1 : 1.0;
      accel = effectiveThrottle * accelBase * limiter - input.brake * brakeForce;
    }
  } else {
    // Neutral coasting / braking
    const bSign = next.speedMs > 0 ? -1 : next.speedMs < 0 ? 1 : 0;
    accel = bSign * input.brake * brakeForce;
  }

  // Rolling & aerodynamic drag
  if (Math.abs(next.speedMs) > 0.01) {
    const sign = next.speedMs >= 0 ? 1 : -1;
    const drag = rollingResist + dragCoeff * next.speedMs * next.speedMs;
    accel -= sign * drag;
  }

  next.speedMs += accel * dt;

  // Prevent sign overshoot when braking to a stop without reverse intent
  if (input.handbrake && Math.abs(next.speedMs) < 0.25) next.speedMs = 0;
  if (next.gear >= 0 && next.speedMs < 0 && input.brake > 0 && Math.abs(next.speedMs) < 0.6) {
    next.speedMs = 0;
  }

  // Clamp speed caps
  const maxRevMs = 24 / 3.6;
  const offSpeedCeil = 1.0 - 0.32 * offScale;
  next.speedMs = Math.max(-maxRevMs, Math.min(maxSpeedMs * (offRoad ? offSpeedCeil : 1.0), next.speedMs));

  // Snap tiny creep to zero when idle
  if (Math.abs(next.speedMs) < 0.04 && effectiveThrottle < 0.02 && input.brake < 0.02) {
    next.speedMs = 0;
  }

  // Heading update (gentler, heavier real-truck turn rate)
  const turnRate = -next.steerAngle * (0.62 * speedFactor + 0.24) * (next.speedMs >= 0 ? 1 : -1);
  const moveTurnScale = Math.min(1, Math.abs(next.speedMs) / 2.4);
  next.heading = normalizeAngle(next.heading + turnRate * moveTurnScale * dt);

  // Move truck along heading vector (+Z forward when heading=0)
  next.x += Math.sin(next.heading) * next.speedMs * dt;
  next.z += Math.cos(next.heading) * next.speedMs * dt;

  // Articulated trailer 5th-wheel kinematics
  if (next.hasTrailer) {
    const trailerWheelbase = 9.2;
    const angleDiff = normalizeAngle(next.heading - next.trailerHeading);
    const angularVel = (next.speedMs / trailerWheelbase) * Math.sin(angleDiff);
    next.trailerHeading = normalizeAngle(next.trailerHeading + angularVel * dt);

    // Prevent impossible 180-degree self-folding jackknife
    const maxArticulation = Math.PI * 0.44;
    const clampedDiff = normalizeAngle(next.heading - next.trailerHeading);
    if (Math.abs(clampedDiff) > maxArticulation) {
      const sign = clampedDiff >= 0 ? 1 : -1;
      next.trailerHeading = normalizeAngle(next.heading - sign * maxArticulation);
    }
  } else {
    next.trailerHeading = next.heading;
  }

  // Engine RPM estimate
  const gearMax = next.gear > 0 ? GEAR_MAX_KMH[next.gear] ?? 95 : 22;
  const speedRatio = next.gear === 0 ? 0 : Math.min(1.05, speedKmhAbs / Math.max(10, gearMax));
  const targetRpm = Math.max(
    650,
    Math.min(2350, 680 + speedRatio * 1450 + effectiveThrottle * 240)
  );
  next.rpm += (targetRpm - next.rpm) * (1 - Math.exp(-8 * dt));

  // Fuel consumption
  const burnRate = (0.008 + effectiveThrottle * 0.09) * truck.fuelConsumptionRate * (next.hasTrailer ? 1.25 : 0.85);
  next.fuelL = Math.max(0, next.fuelL - burnRate * dt);

  return next;
}
