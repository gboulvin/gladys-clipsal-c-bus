// -----------------------------------------------------------------------------
// Scene actions, declared in the manifest `scene_actions` and registered by
// index.js. The scene TRIGGER (`group_changed`) is fired from the bus events,
// see handleBusEvent in src/devices/index.js.
//
// A scene action never fires a scene event itself: the bus event that results
// from the command does it, and a scene bound to it would otherwise loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { allOff, findGroupByExternalId, setGroupPercent } from './devices/index.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Set one group: 0 switches it off, 100 on, in between dims a dimmer.
  async set_group(gladys, { cgate, fields, config }) {
    logger.info(`Scene action set_group <- ${fields.device} = ${fields.level}`);
    const entry = findGroupByExternalId(gladys, config, fields.device);
    if (!entry) {
      throw new Error(`Unknown group: ${fields.device}`);
    }
    const level = Number(fields.level);
    await setGroupPercent(gladys, cgate, config, entry, level);
    return { level: Math.max(0, Math.min(100, level)) };
  },

  async all_off(gladys, { cgate, config }) {
    logger.info('Scene action all_off');
    return { switched: await allOff(gladys, cgate, config) };
  },
};
