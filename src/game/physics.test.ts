import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPedalAxis,
  applySteeringAxis,
  createDefaultSuspensionState,
  getTargetRideHeightOffset,
  normalizeAngle,
  stepSuspensionPhysics,
  stepTruckPhysics,
  type TruckPhysicsState,
} from './physics';
import { getTruckById } from './catalog';

test('steering wheel axis applies deadzone, invert, and bounds', () => {
  const binding = { axisIndex: 0, invert: false };
  assert.equal(applySteeringAxis(0.03, binding, 0.05, 1, 1, 900), 0);
  assert.ok(applySteeringAxis(0.5, binding, 0.05, 1, 1, 900) > 0.3);
  assert.ok(applySteeringAxis(0.5, { axisIndex: 0, invert: true }, 0.05, 1, 1, 900) < -0.3);
  assert.equal(applySteeringAxis(1.0, binding, 0.05, 1.8, 1, 270), 1);
});

test('pedal axis supports split range and deadzone', () => {
  const split = { axisIndex: 1, invert: true, isPedalSplit: true };
  // Unpressed split pedal rests at +1; inverted becomes -1 -> mapped to 0
  assert.equal(applyPedalAxis(1.0, split, 0.04), 0);
  // Fully pressed split pedal hits -1; inverted becomes +1 -> mapped to 1
  assert.equal(applyPedalAxis(-1.0, split, 0.04), 1);
  // Half pressed hits 0 -> mapped to ~0.5
  const mid = applyPedalAxis(0, split, 0.04);
  assert.ok(mid > 0.4 && mid < 0.55);
});

test('truck accelerates forward and respects steering direction', () => {
  const truck = getTruckById('toros-420');
  let state: TruckPhysicsState = {
    x: 0,
    z: 0,
    heading: 0,
    speedMs: 0,
    steerAngle: 0,
    trailerHeading: 0,
    hasTrailer: true,
    rpm: 700,
    gear: 0,
    fuelL: 650,
    damage: 0,
    cruiseControl: false,
    cruiseTargetKmh: 80,
  };

  for (let i = 0; i < 60; i++) {
    state = stepTruckPhysics(
      state,
      { steerInput: 0, throttle: 1, brake: 0, handbrake: false },
      truck,
      420,
      'automatic',
      0.03,
      false
    );
  }
  assert.ok(state.speedMs > 2, 'Truck should accelerate under full throttle');
  assert.ok(state.z > 1, 'Truck facing heading=0 should advance along +Z');
  assert.ok(state.gear >= 1, 'Automatic transmission should shift into forward gear');

  const prevHeading = state.heading;
  for (let i = 0; i < 20; i++) {
    state = stepTruckPhysics(
      state,
      { steerInput: 1, throttle: 0.7, brake: 0, handbrake: false },
      truck,
      420,
      'automatic',
      0.03,
      false
    );
  }
  assert.ok(state.heading < prevHeading, 'Right steer turns heading clockwise');
  assert.ok(
    Math.abs(normalizeAngle(state.heading - state.trailerHeading)) < Math.PI * 0.45,
    'Trailer articulation stays clamped within physical bounds'
  );
});

test('handbrake stops moving truck cleanly', () => {
  const truck = getTruckById('nordic-v8-580');
  let state: TruckPhysicsState = {
    x: 0,
    z: 0,
    heading: 0,
    speedMs: 12,
    steerAngle: 0,
    trailerHeading: 0,
    hasTrailer: false,
    rpm: 1500,
    gear: 4,
    fuelL: 800,
    damage: 0,
    cruiseControl: true,
    cruiseTargetKmh: 70,
  };
  for (let i = 0; i < 80; i++) {
    state = stepTruckPhysics(
      state,
      { steerInput: 0, throttle: 0, brake: 0, handbrake: true },
      truck,
      580,
      'automatic',
      0.03,
      false
    );
  }
  assert.equal(state.speedMs, 0);
  assert.equal(state.cruiseControl, false);
});

test('directGear snaps gears in h-shifter and sequential modes and clamps to [-1, 12]', () => {
  const truck = getTruckById('toros-420');
  const base: TruckPhysicsState = {
    x: 0,
    z: 0,
    heading: 0,
    speedMs: 5,
    steerAngle: 0,
    trailerHeading: 0,
    hasTrailer: false,
    rpm: 1200,
    gear: 2,
    fuelL: 650,
    damage: 0,
    cruiseControl: false,
    cruiseTargetKmh: 80,
  };

  const rev = stepTruckPhysics(
    base,
    { steerInput: 0, throttle: 0, brake: 0, handbrake: false, directGear: -1 },
    truck,
    420,
    'h-shifter',
    0.03,
    false
  );
  assert.equal(rev.gear, -1);

  const neutral = stepTruckPhysics(
    base,
    { steerInput: 0, throttle: 0, brake: 0, handbrake: false, directGear: 0 },
    truck,
    420,
    'h-shifter',
    0.03,
    false
  );
  assert.equal(neutral.gear, 0);

  const g5 = stepTruckPhysics(
    base,
    { steerInput: 0, throttle: 0, brake: 0, handbrake: false, directGear: 5 },
    truck,
    420,
    'sequential',
    0.03,
    false
  );
  assert.equal(g5.gear, 5);

  const clampedHigh = stepTruckPhysics(
    base,
    { steerInput: 0, throttle: 0, brake: 0, handbrake: false, directGear: 25 },
    truck,
    420,
    'h-shifter',
    0.03,
    false
  );
  assert.equal(clampedHigh.gear, 12);

  const clampedLow = stepTruckPhysics(
    base,
    { steerInput: 0, throttle: 0, brake: 0, handbrake: false, directGear: -7 },
    truck,
    420,
    'h-shifter',
    0.03,
    false
  );
  assert.equal(clampedLow.gear, -1);
});

test('automatic transmission ignores directGear input', () => {
  const truck = getTruckById('toros-420');
  const base: TruckPhysicsState = {
    x: 0,
    z: 0,
    heading: 0,
    speedMs: 6,
    steerAngle: 0,
    trailerHeading: 0,
    hasTrailer: false,
    rpm: 1200,
    gear: 2,
    fuelL: 650,
    damage: 0,
    cruiseControl: false,
    cruiseTargetKmh: 80,
  };

  const next = stepTruckPhysics(
    base,
    { steerInput: 0, throttle: 0.5, brake: 0, handbrake: false, directGear: 11 },
    truck,
    420,
    'automatic',
    0.03,
    false
  );
  assert.notEqual(next.gear, 11);
  assert.ok(next.gear >= 1 && next.gear <= 4);
});

test('ECAS air suspension responds to braking dive, cornering roll, and ride height modes', () => {
  assert.ok(getTargetRideHeightOffset('low') < 0);
  assert.equal(getTargetRideHeightOffset('normal'), 0);
  assert.ok(getTargetRideHeightOffset('high') > 0);

  let s = createDefaultSuspensionState();
  for (let i = 0; i < 30; i++) {
    s = stepSuspensionPhysics(s, {
      accelMs2: -8,
      steerAngle: 0.85,
      speedMs: 22,
      offRoad: false,
      roadTimeSec: i * 0.03,
      heightMode: 'high',
      stiffnessMode: 'comfort',
      gearShifted: false,
      isBus: true,
      dt: 0.03,
    });
  }
  assert.ok(s.rideHeightOffset > 0.04, 'Ride height should raise toward high ECAS target');
  assert.ok(s.pitch > 0.01, 'Hard braking should pitch chassis nose down');
  assert.ok(Math.abs(s.roll) > 0.005, 'Cornering should lean body with lateral G');
});

test('buses drive cleanly without trailer articulation and obey topSpeedBonusKmh', () => {
  const bus = getTruckById('neoplan-starliner');
  let state: TruckPhysicsState = {
    x: 0,
    z: 0,
    heading: 0,
    speedMs: 0,
    steerAngle: 0,
    trailerHeading: 1.2,
    hasTrailer: true,
    rpm: 700,
    gear: 0,
    fuelL: bus.fuelCapacityL,
    damage: 0,
    cruiseControl: false,
    cruiseTargetKmh: 100,
  };
  for (let i = 0; i < 420; i++) {
    state = stepTruckPhysics(
      state,
      { steerInput: 0.15, throttle: 1, brake: 0, handbrake: false, topSpeedBonusKmh: 38 },
      bus,
      bus.horsepower + 490,
      'automatic',
      0.03,
      false
    );
  }
  assert.ok(state.speedMs * 3.6 > bus.topSpeedKmh, 'Upgraded bus should exceed stock top speed via topSpeedBonusKmh');
  assert.equal(state.trailerHeading, state.heading, 'Bus chassis should never articulate as a semi-trailer');
});


