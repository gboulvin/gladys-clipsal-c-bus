import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { handleBusEvent } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const config = normalizeConfig({ groups: '1=Salon;2=Prise=switch' });
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

function fakeCGate() {
  const calls = [];
  return { calls, setLevel: async (group, level) => calls.push([group, level]) };
}

test('set_group dims the chosen group and returns only declared outputs', async () => {
  const gladys = createFakeGladys();
  const cgate = fakeCGate();
  const [light] = buildDiscoveredDevices(gladys, config);
  const outputs = await SCENE_ACTIONS.set_group(gladys, {
    cgate,
    config,
    fields: { device: light.external_id, level: 40 },
  });
  assert.deepEqual(outputs, { level: 40 });
  assert.deepEqual(cgate.calls, [[1, 102]]);
  const declared = keysOf(manifest.scene_actions.find((a) => a.key === 'set_group').outputs);
  assert.deepEqual(Object.keys(outputs), declared);
});

test('set_group fails on an unknown group', async () => {
  await assert.rejects(
    SCENE_ACTIONS.set_group(createFakeGladys(), {
      cgate: fakeCGate(),
      config,
      fields: { device: 'nope', level: 1 },
    }),
    /Unknown group/,
  );
});

test('all_off switches every configured group off', async () => {
  const gladys = createFakeGladys();
  const cgate = fakeCGate();
  const outputs = await SCENE_ACTIONS.all_off(gladys, { cgate, config });
  assert.deepEqual(outputs, { switched: 2 });
  assert.deepEqual(cgate.calls, [
    [1, 0],
    [2, 0],
  ]);
});

test('group_changed data only carries declared keys', async () => {
  const gladys = createFakeGladys();
  await handleBusEvent(gladys, config, new Map(), { group: 1, level: 255 });
  const trigger = manifest.scene_triggers.find((t) => t.key === 'group_changed');
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  const [{ data }] = gladys.fake.sceneEvents;
  for (const [key, value] of Object.entries(data)) {
    assert.ok(declared.includes(key), `data.${key} is not declared`);
    assert.notEqual(typeof value, 'object');
  }
  const states = trigger.fields.find((f) => f.key === 'state').options.map((o) => o.value);
  assert.ok(states.includes(data.state));
});
