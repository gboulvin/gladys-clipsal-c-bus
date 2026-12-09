import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTIONS } from '../src/actions.js';
import { normalizeConfig } from '../src/config.js';

const config = normalizeConfig();

test('test_connection reports success and failure in every language', async () => {
  const ok = await ACTIONS.test_connection(null, {
    cgate: { getLevel: async () => 0 },
    config,
    groups: [{ group: 1 }],
  });
  assert.ok(ok.en && ok.fr && ok.de && ok.es);
  const ko = await ACTIONS.test_connection(null, {
    cgate: {
      getLevel: async () => {
        throw new Error('down');
      },
    },
    config,
    groups: [{ group: 1 }],
  });
  assert.match(ko.fr, /down/);
});

test('without groups, test_connection only needs C-Gate to answer', async () => {
  const refused = await ACTIONS.test_connection(null, {
    cgate: {
      send: async () => {
        throw new Error('C-Gate refused "x"');
      },
    },
    config,
    groups: [],
  });
  assert.match(refused.en, /^Connected/);
});
