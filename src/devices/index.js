// -----------------------------------------------------------------------------
// Devices: one Gladys device per C-Bus group listed in the configuration.
//
// A dimmer group becomes a light (on/off + brightness), a `switch` group an
// on/off switch. The external id is built from the group address
// (`<project>-<network>-<application>-<group>`), never from the label: renaming
// a group in the configuration keeps its history and scenes.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { levelToPercent, percentToLevel } from '../cgate.js';
import { parseGroups } from '../config.js';

export const DEVICE_TYPE = 'group';
export const GROUP_CHANGED_TRIGGER = 'group_changed';
export const SCENE_TRIGGER_KEYS = [GROUP_CHANGED_TRIGGER];

const FEATURE = { ON_OFF: 'on-off', BRIGHTNESS: 'brightness' };

const platformId = (config, group) =>
  `${config.project}-${config.network}-${config.application}-${group}`.toLowerCase();

/** Gladys external ids of a group. */
export const groupIds = (gladys, config, group) =>
  gladys.externalIds(DEVICE_TYPE, platformId(config, group));

/** Build the discovery payload of one group. */
export function buildDevice(gladys, config, { group, name, dimmable }) {
  const ids = groupIds(gladys, config, group);
  const category = dimmable ? DEVICE_FEATURE_CATEGORIES.LIGHT : DEVICE_FEATURE_CATEGORIES.SWITCH;
  const features = [
    {
      name: 'On/Off',
      external_id: ids.feature(FEATURE.ON_OFF),
      category,
      type: dimmable ? DEVICE_FEATURE_TYPES.LIGHT.BINARY : DEVICE_FEATURE_TYPES.SWITCH.BINARY,
      min: 0,
      max: 1,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    },
  ];
  if (dimmable) {
    features.push({
      name: 'Brightness',
      external_id: ids.feature(FEATURE.BRIGHTNESS),
      category,
      type: DEVICE_FEATURE_TYPES.LIGHT.BRIGHTNESS,
      unit: DEVICE_FEATURE_UNITS.PERCENT,
      min: 0,
      max: 100,
      read_only: false,
      has_feedback: true,
      keep_history: true,
    });
  }
  return {
    name,
    external_id: ids.device,
    model: dimmable ? 'C-Bus dimmer group' : 'C-Bus switch group',
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features,
  };
}

/** Discovery payload of every configured group. */
export function buildDiscoveredDevices(gladys, config) {
  return parseGroups(config.groups).map((entry) => buildDevice(gladys, config, entry));
}

/** The configured group a device external_id belongs to, or `undefined`. */
export function findGroupByExternalId(gladys, config, externalId) {
  return parseGroups(config.groups).find(
    (entry) => groupIds(gladys, config, entry.group).device === externalId,
  );
}

/** Publish the state of a group (on/off, and brightness for a dimmer). */
export async function publishLevel(gladys, config, entry, level) {
  const ids = groupIds(gladys, config, entry.group);
  await gladys.publishState(ids.feature(FEATURE.ON_OFF), level > 0 ? 1 : 0);
  if (entry.dimmable) {
    await gladys.publishState(ids.feature(FEATURE.BRIGHTNESS), levelToPercent(level));
  }
}

/**
 * Set a group to a level in percent (0-100) and publish the resulting state.
 * Resolves the new C-Bus level (0-255).
 */
export async function setGroupPercent(gladys, cgate, config, entry, percent) {
  const level = percentToLevel(percent);
  await cgate.setLevel(entry.group, level, { dimmable: entry.dimmable });
  await publishLevel(gladys, config, entry, level);
  return level;
}

/** Run a command of the user on a feature of a device. */
export async function setFeature(gladys, cgate, config, device, feature, value) {
  const entry = findGroupByExternalId(gladys, config, device.external_id);
  if (!entry) {
    throw new Error(`Unknown group for ${device.external_id}`);
  }
  const ids = groupIds(gladys, config, entry.group);
  if (feature.external_id === ids.feature(FEATURE.ON_OFF)) {
    return setGroupPercent(gladys, cgate, config, entry, value === 1 ? 100 : 0);
  }
  if (feature.external_id === ids.feature(FEATURE.BRIGHTNESS)) {
    return setGroupPercent(gladys, cgate, config, entry, value);
  }
  throw new Error(`Unknown feature ${feature.external_id}`);
}

/** Switch every configured group off. Resolves how many were switched. */
export async function allOff(gladys, cgate, config) {
  const entries = parseGroups(config.groups);
  for (const entry of entries) {
    await setGroupPercent(gladys, cgate, config, entry, 0);
  }
  return entries.length;
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` handler, honouring the user's `poll_frequency` by
 * skipping the polls in between. Resolves `true` when the group was read.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, cgate, config, device) {
    const entry = findGroupByExternalId(gladys, config, device.external_id);
    if (!entry) {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await publishLevel(gladys, config, entry, await cgate.getLevel(entry.group));
    lastReads.set(device.external_id, now);
    return true;
  };
}

/**
 * Handle a bus event: publish the state, and fire the `group_changed` scene
 * trigger when the on/off state really changed (a ramp step does not repeat it).
 * `previous` is a Map group -> last known level, updated here.
 */
export async function handleBusEvent(gladys, config, previous, { group, level }) {
  const entry = parseGroups(config.groups).find((candidate) => candidate.group === group);
  if (!entry) {
    return;
  }
  const before = previous.get(group);
  previous.set(group, level);
  await publishLevel(gladys, config, entry, level);
  const isOn = level > 0;
  if (before === undefined || before > 0 !== isOn) {
    // Only keys declared in the manifest trigger survive.
    await gladys.publishSceneEvent(GROUP_CHANGED_TRIGGER, {
      device: groupIds(gladys, config, group).device,
      state: isOn ? 'on' : 'off',
      group: entry.name,
      level: levelToPercent(level),
    });
  }
}

/**
 * Subscribe to the bus events. Returns the cleanup function.
 */
export function startPush(gladys, cgate, config, logger) {
  const previous = new Map();
  return cgate.startEvents((event) => {
    handleBusEvent(gladys, config, previous, event).catch((err) =>
      logger?.error('Bus event handling failed', err),
    );
  });
}
