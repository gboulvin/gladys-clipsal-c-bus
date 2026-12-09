import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, normalizeConfig, parseGroups } from '../src/config.js';

test('normalizeConfig fills the defaults and converts form strings', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
  const config = normalizeConfig({ command_port: '20024', network: '3', host: ' c.local ' });
  assert.equal(config.command_port, 20024);
  assert.equal(config.network, 3);
  assert.equal(config.host, 'c.local');
  assert.equal(normalizeConfig({ network: 'abc' }).network, 254);
});

test('parseGroups reads names and the switch kind, and skips invalid or duplicate entries', () => {
  assert.deepEqual(parseGroups('1=Salon\n2=Prise=switch;3;x=bad;300=big;1=dup'), [
    { group: 1, name: 'Salon', dimmable: true },
    { group: 2, name: 'Prise', dimmable: false },
    { group: 3, name: 'Group 3', dimmable: true },
  ]);
  assert.deepEqual(parseGroups(undefined), []);
});
