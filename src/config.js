// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the manifest
// `config_schema`. This module gives defaults and normalizes the received
// object, so the rest of the code never deals with `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  host: '127.0.0.1', // the machine running C-Gate
  command_port: 20023,
  event_port: 20025,
  project: 'HOME',
  network: 254,
  application: 56, // 56 = lighting
  groups: '',
  // Seconds between two reads of the group levels (events are real time, the
  // poll only catches what was missed). Gladys polls at most once a minute.
  poll_frequency: 300,
};

const toInt = (value, fallback) => {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) && value !== '' && value !== null ? number : fallback;
};

/**
 * Parse the `groups` text: one entry per line (or separated by `;`), written
 * `GROUP`, `GROUP=Name` or `GROUP=Name=switch`. `switch` marks an on/off only
 * load (a relay); anything else is a dimmer.
 * @returns {{ group: number, name: string, dimmable: boolean }[]}
 */
export function parseGroups(text) {
  const seen = new Set();
  const groups = [];
  for (const entry of String(text ?? '').split(/[\n;]/)) {
    const [rawGroup, rawName, rawKind] = entry.split('=').map((part) => part.trim());
    const group = Number(rawGroup);
    if (!/^\d+$/.test(rawGroup ?? '') || group > 255 || seen.has(group)) {
      continue;
    }
    seen.add(group);
    groups.push({
      group,
      name: rawName || `Group ${group}`,
      dimmable: (rawKind ?? '').toLowerCase() !== 'switch',
    });
  }
  return groups;
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    // Config may arrive as strings from a form.
    host: String(raw.host || DEFAULT_CONFIG.host).trim(),
    command_port: toInt(raw.command_port, DEFAULT_CONFIG.command_port),
    event_port: toInt(raw.event_port, DEFAULT_CONFIG.event_port),
    project: String(raw.project || DEFAULT_CONFIG.project).trim(),
    network: toInt(raw.network, DEFAULT_CONFIG.network),
    application: toInt(raw.application, DEFAULT_CONFIG.application),
    groups: String(raw.groups ?? DEFAULT_CONFIG.groups),
    poll_frequency: toInt(raw.poll_frequency, DEFAULT_CONFIG.poll_frequency),
  };
}
