import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VIP_UNLIMITED_MONEY,
  buyOrSelectSoundSystem,
  calculateDeliverySummary,
  createDefaultSave,
  formatMoneyTRY,
  purchaseTruck,
  selectOrBuyLivery,
  toggleOrBuyAccessory,
  upgradeTruckEngine,
} from './economy';
import { SOUND_SYSTEM_CATALOG, getSoundSystemById } from './soundSystems';
import {
  ACCESSORY_ITEMS,
  DEFAULT_ACCESSORIES,
  ENGINE_TIERS,
  generateFreightJobs,
  getEffectiveTopSpeedKmh,
  getTruckById,
  TRUCK_CATALOG,
} from './catalog';
import {
  CITY_HUBS,
  findRouteBetweenCities,
  FUEL_STATIONS,
  getNearestServiceStation,
  ROAD_SEGMENTS,
  WASH_STATIONS,
} from './world';

test('VIP default save grants unlimited money and preserves it on purchases', () => {
  const vipSave = createDefaultSave();
  assert.equal(vipSave.money, VIP_UNLIMITED_MONEY);
  assert.equal(formatMoneyTRY(vipSave.money), 'VIP · ∞ ₺');

  const buyHeavy = purchaseTruck(vipSave, 'anatolia-heavy-750');
  assert.equal(buyHeavy.ok, true);
  assert.equal(buyHeavy.nextSave.money, VIP_UNLIMITED_MONEY);

  const upVip = upgradeTruckEngine(buyHeavy.nextSave, 'anatolia-heavy-750', 2);
  assert.equal(upVip.ok, true);
  assert.equal(upVip.nextSave.money, VIP_UNLIMITED_MONEY);
});

test('purchaseTruck enforces balance and ownership checks', () => {
  const save = { ...createDefaultSave(), money: 95000 };
  // Starter truck is already owned
  const dup = purchaseTruck(save, 'toros-420');
  assert.equal(dup.ok, false);
  assert.equal(dup.reason, 'already-owned');

  // Expensive truck fails with starter balance
  const tooExpensive = purchaseTruck(save, 'anatolia-heavy-750');
  assert.equal(tooExpensive.ok, false);
  assert.equal(tooExpensive.reason, 'insufficient-funds');

  // Nordic V8 costs 85000, starter has 95000
  const okBuy = purchaseTruck(save, 'nordic-v8-580');
  assert.equal(okBuy.ok, true);
  assert.equal(okBuy.nextSave.money, 10000);
  assert.ok(okBuy.nextSave.ownedTruckIds.includes('nordic-v8-580'));
  assert.equal(okBuy.nextSave.activeTruckId, 'nordic-v8-580');
});

test('upgradeTruckEngine deducts cost and advances tier', () => {
  const save = { ...createDefaultSave(), money: 95000 };
  const up1 = upgradeTruckEngine(save, 'toros-420', 1);
  assert.equal(up1.ok, true);
  assert.equal(up1.nextSave.truckEngineTiers['toros-420'], 1);
  assert.equal(up1.nextSave.money, save.money - 28000);
});

test('freight jobs generate valid routes and delivery summary computes bonuses/penalties', () => {
  const jobs = generateFreightJobs('istanbul');
  assert.ok(jobs.length >= 8, 'Should generate a healthy list of freight jobs');
  for (const j of jobs) {
    assert.notEqual(j.originCityId, j.destinationCityId);
    assert.ok(j.baseReward > 0);
    assert.ok(j.distanceKm > 0);
  }

  const sampleJob = jobs[0];
  const cleanSummary = calculateDeliverySummary(sampleJob, 50000, sampleJob.timeBonusSec * 0.5, 0, 42);
  assert.ok(cleanSummary.timeBonus > 0);
  assert.equal(cleanSummary.damagePenalty, 0);
  assert.equal(cleanSummary.newBalance, 50000 + cleanSummary.totalEarned);

  const damagedSummary = calculateDeliverySummary(sampleJob, 50000, sampleJob.timeBonusSec * 2, 25, 65);
  assert.equal(damagedSummary.timeBonus, 0);
  assert.ok(damagedSummary.damagePenalty > 0);
  assert.ok(damagedSummary.totalEarned < cleanSummary.totalEarned);
});

test('selectOrBuyLivery and toggleOrBuyAccessory purchase once and toggle cleanly', () => {
  const save = { ...createDefaultSave(), money: 95000 };
  const buyLiv = selectOrBuyLivery(save, 'toros-420', 'turkish');
  assert.equal(buyLiv.ok, true);
  assert.equal(buyLiv.nextSave.money, save.money - 9000);
  assert.equal(buyLiv.nextSave.truckLiveries['toros-420'], 'turkish');
  assert.ok(buyLiv.nextSave.ownedLiveries.includes('turkish'));

  // Re-selecting an owned livery is free
  const switchBack = selectOrBuyLivery(buyLiv.nextSave, 'toros-420', 'solid');
  assert.equal(switchBack.nextSave.money, buyLiv.nextSave.money);

  // Accessory buy -> enable -> free toggle off -> free toggle on
  const buyAcc = toggleOrBuyAccessory(buyLiv.nextSave, 'toros-420', 'bullBar');
  assert.equal(buyAcc.ok, true);
  assert.equal(buyAcc.enabled, true);
  assert.equal(buyAcc.nextSave.money, buyLiv.nextSave.money - 12000);
  assert.equal(buyAcc.nextSave.truckAccessories['toros-420']?.bullBar, true);

  const offAcc = toggleOrBuyAccessory(buyAcc.nextSave, 'toros-420', 'bullBar');
  assert.equal(offAcc.ok, true);
  assert.equal(offAcc.enabled, false);
  assert.equal(offAcc.nextSave.money, buyAcc.nextSave.money);
});

test('Istanbul fuel and wash stations are discoverable near their bays', () => {
  assert.ok(FUEL_STATIONS.length >= 3);
  assert.ok(WASH_STATIONS.length >= 2);
  const fuel = FUEL_STATIONS[0];
  const hitFuel = getNearestServiceStation(fuel.pos.x + 2, fuel.pos.z + 2, 15);
  assert.equal(hitFuel?.id, fuel.id);
  assert.equal(hitFuel?.kind, 'fuel');

  const wash = WASH_STATIONS[0];
  const hitWash = getNearestServiceStation(wash.pos.x, wash.pos.z, 15);
  assert.equal(hitWash?.id, wash.id);
  assert.equal(hitWash?.kind, 'wash');
});

test('Turkey open-world network has 7 provinces, 9 branching highways, and valid Dijkstra routing', () => {
  assert.equal(CITY_HUBS.length, 7);
  assert.equal(ROAD_SEGMENTS.length, 9);
  const route = findRouteBetweenCities('tekirdag', 'ankara');
  assert.equal(route.cityIds[0], 'tekirdag');
  assert.equal(route.cityIds[route.cityIds.length - 1], 'ankara');
  assert.ok(route.segmentIds.length >= 2, 'Cross-country route should traverse multiple highway segments');
  assert.ok(route.distanceM > 1500, 'Cross-country route should span a large distance');
});

test('all trucks and buses have distinct unique traits, 7 engine tiers, and 22 accessories', () => {
  const trucks = TRUCK_CATALOG.filter((t) => t.vehicleType !== 'bus');
  const buses = TRUCK_CATALOG.filter((t) => t.vehicleType === 'bus');
  assert.ok(trucks.length >= 11, 'Should include all 11 trucks');
  assert.ok(buses.length >= 8, 'Should include all 8 detailed buses');
  assert.equal(ENGINE_TIERS.length, 7, 'Should include Stage 0..6 engines');
  assert.equal(ACCESSORY_ITEMS.length, 22, 'Should include 22 customizable accessories');
  assert.equal(
    Object.keys(DEFAULT_ACCESSORIES).length,
    ACCESSORY_ITEMS.length,
    'Every accessory item must have a default toggle key'
  );

  const titles = new Set(TRUCK_CATALOG.map((t) => t.uniqueTitle));
  assert.equal(titles.size, TRUCK_CATALOG.length, 'Every vehicle must have a distinct unique trait title');
  for (const t of TRUCK_CATALOG) {
    assert.ok(t.uniqueStats.length >= 3);
    assert.ok(t.uniqueDescription.length > 10);
    assert.ok(t.hornPitchHz >= 85 && t.hornPitchHz <= 320);
  }

  const bus = getTruckById('travego-16-shd');
  assert.equal(bus.vehicleType, 'bus');
  assert.ok((bus.passengerCapacity ?? 0) >= 40);
  assert.ok(getEffectiveTopSpeedKmh(bus, 6) > bus.topSpeedKmh);

  const jobs = generateFreightJobs('istanbul');
  assert.ok(
    jobs.some((j) => j.category === 'passenger' && j.trailerType === 'passenger'),
    'Freight/route market should include VIP passenger bus routes'
  );

  const defSave = createDefaultSave();
  assert.deepEqual(defSave.truckSuspensions?.['toros-420'], {
    height: 'normal',
    stiffness: 'balanced',
  });
});

test('300 distinct sound system models exist and buy/equip/unequip works cleanly', () => {
  assert.equal(SOUND_SYSTEM_CATALOG.length, 300, 'Catalog must contain 300 sound systems');
  const uniqueIds = new Set(SOUND_SYSTEM_CATALOG.map((s) => s.id));
  const uniqueNames = new Set(SOUND_SYSTEM_CATALOG.map((s) => s.name));
  assert.equal(uniqueIds.size, 300, 'All 300 sound system IDs must be unique');
  assert.equal(uniqueNames.size, 300, 'All 300 sound system names must be unique');

  const first = SOUND_SYSTEM_CATALOG[0];
  assert.equal(getSoundSystemById(first.id)?.id, first.id);

  const nonVipSave = { ...createDefaultSave(), money: first.price + 5000 };
  const buyRes = buyOrSelectSoundSystem(nonVipSave, 'toros-420', first.id);
  assert.equal(buyRes.ok, true);
  assert.equal(buyRes.installedId, first.id);
  assert.equal(buyRes.nextSave.money, 5000);
  assert.ok(buyRes.nextSave.ownedSoundSystemIds?.includes(first.id));
  assert.equal(buyRes.nextSave.truckSoundSystems?.['toros-420'], first.id);

  // Unequip
  const removeRes = buyOrSelectSoundSystem(buyRes.nextSave, 'toros-420', null);
  assert.equal(removeRes.ok, true);
  assert.equal(removeRes.installedId, null);
  assert.equal(removeRes.nextSave.truckSoundSystems?.['toros-420'], null);
  assert.equal(removeRes.nextSave.money, 5000);

  // Re-equip owned system is free
  const reEquip = buyOrSelectSoundSystem(removeRes.nextSave, 'toros-420', first.id);
  assert.equal(reEquip.ok, true);
  assert.equal(reEquip.nextSave.money, 5000);
});


