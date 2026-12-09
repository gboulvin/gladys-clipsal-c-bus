import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import {
  buildDiscoveredDevices,
  createPoller,
  groupIds,
  handleBusEvent,
  setFeature,
} from '../src/devices/index.js';
import { normalizeConfig } from '../src/config.js';

const config = normalizeConfig({ groups: '1=Salon;2=Prise=switch' });

// A recording stand-in for the C-Gate client.
function fakeCGate(level = 128) {
  const calls = [];
  return {
    calls,
    getLevel: async (group) => {
      calls.push(['get', group]);
      return level;
    },
    setLevel: async (group, value, options) => calls.push(['set', group, value, options]),
  };
}

test('each configured group becomes a device with complete features', () => {
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, config);
  assert.deepEqual(
    devices.map((d) => d.name),
    ['Salon', 'Prise'],
  );
  assert.equal(devices[0].features.length, 2, 'a dimmer has on/off and brightness');
  assert.equal(devices[1].features.length, 1, 'a switch has on/off only');
  for (const feature of devices.flatMap((d) => d.features)) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.external_id} lacks ${key}`);
    }
  }
});

test('the external id depends on the address, not on the label', () => {
  const gladys = createFakeGladys();
  const renamed = normalizeConfig({ groups: '1=Hall' });
  assert.equal(
    buildDiscoveredDevices(gladys, renamed)[0].external_id,
    groupIds(gladys, config, 1).device,
  );
});

test('the discovered devices are accepted by the fake Gladys', async () => {
  const gladys = createFakeGladys();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  assert.equal(gladys.fake.discoveredDevices.length, 2);
});

test('setting brightness ramps the group and publishes both states', async () => {
  const gladys = createFakeGladys();
  const cgate = fakeCGate();
  const [light] = buildDiscoveredDevices(gladys, config);
  const brightness = light.features[1];
  await setFeature(gladys, cgate, config, light, brightness, 50);
  assert.deepEqual(cgate.calls[0], ['set', 1, 128, { dimmable: true }]);
  const states = gladys.fake.states.map((s) => [s.feature_external_id ?? s.external_id, s.state]);
  assert.deepEqual(
    states.map(([, v]) => v),
    [1, 50],
  );
});

test('on/off commands and unknown features', async () => {
  const gladys = createFakeGladys();
  const cgate = fakeCGate();
  const [, plug] = buildDiscoveredDevices(gladys, config);
  await setFeature(gladys, cgate, config, plug, plug.features[0], 1);
  assert.deepEqual(cgate.calls[0], ['set', 2, 255, { dimmable: false }]);
  await assert.rejects(setFeature(gladys, cgate, config, plug, { external_id: 'nope' }, 1));
  await assert.rejects(setFeature(gladys, cgate, config, { external_id: 'nope' }, {}, 1));
});

test('the poller reads the level and honours poll_frequency', async () => {
  const gladys = createFakeGladys();
  const cgate = fakeCGate(255);
  const [light] = buildDiscoveredDevices(gladys, config);
  const poll = createPoller();
  assert.equal(await poll(gladys, cgate, config, light), true);
  assert.equal(await poll(gladys, cgate, config, light), false, 'not due yet');
  assert.equal(gladys.fake.states.at(-1).state, 100);
  assert.equal(await poll(gladys, cgate, config, { external_id: 'unknown' }), false);
});

test('bus events publish the state and fire group_changed on a real change only', async () => {
  const gladys = createFakeGladys();
  const previous = new Map();
  await handleBusEvent(gladys, config, previous, { group: 1, level: 255 });
  await handleBusEvent(gladys, config, previous, { group: 1, level: 100 }); // ramp step
  await handleBusEvent(gladys, config, previous, { group: 1, level: 0 });
  await handleBusEvent(gladys, config, previous, { group: 99, level: 255 }); // not configured
  assert.deepEqual(
    gladys.fake.sceneEvents.map((e) => e.data.state),
    ['on', 'off'],
  );
  assert.equal(gladys.fake.sceneEvents[0].key, 'group_changed');
  assert.equal(gladys.fake.sceneEvents[0].data.device, groupIds(gladys, config, 1).device);
});
