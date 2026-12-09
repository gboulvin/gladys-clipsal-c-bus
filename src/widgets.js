// -----------------------------------------------------------------------------
// Dashboard widget `cbus_status`: the live on/off state of the configured
// groups, how many there are, and an "all off" shortcut. The tiles follow the
// published states in real time; only the computed rows rely on the TTL.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { parseGroups } from './config.js';
import { allOff, buildDevice } from './devices/index.js';

const logger = createLogger({ name: 'widgets' });

export const CBUS_STATUS_WIDGET = 'cbus_status';
const ACTIONS = { ALL_OFF: 'all_off' };
// The content budget of a widget is limited: show the first groups only.
const MAX_TILES = 6;

export const WIDGETS = {
  [CBUS_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${CBUS_STATUS_WIDGET}`);
      const groups = parseGroups(config.groups);
      const tiles = groups.slice(0, MAX_TILES).map((entry) => ({
        type: 'value',
        label: entry.name,
        icon: 'lightbulb',
        device_feature: buildDevice(gladys, config, entry).features[0].external_id,
      }));
      return {
        ttl_seconds: 300,
        components: [
          ...tiles,
          {
            type: 'status',
            items: [
              {
                label: { en: 'Groups', fr: 'Groupes', de: 'Gruppen', es: 'Grupos' },
                icon: 'layers',
                value: String(groups.length),
                color: groups.length > 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.WARNING,
              },
              {
                label: { en: 'C-Gate', fr: 'C-Gate', de: 'C-Gate', es: 'C-Gate' },
                icon: 'server',
                value: `${config.host}:${config.command_port}`,
                color: WIDGET_COLORS.NEUTRAL,
              },
            ],
          },
          {
            type: 'button',
            label: { en: 'All off', fr: 'Tout éteindre', de: 'Alles aus', es: 'Apagar todo' },
            icon: 'power',
            style: 'secondary',
            action: { key: ACTIONS.ALL_OFF },
          },
        ],
      };
    },

    async action(gladys, { cgate, actionKey, config }) {
      logger.info(`onWidgetAction <- ${CBUS_STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.ALL_OFF) {
        await allOff(gladys, cgate, config);
        return {
          en: 'All groups switched off.',
          fr: 'Tous les groupes sont éteints.',
          de: 'Alle Gruppen sind ausgeschaltet.',
          es: 'Todos los grupos están apagados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
