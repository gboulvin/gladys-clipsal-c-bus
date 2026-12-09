// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: it only wires the SDK to the
// C-Gate client (src/cgate.js) and to the device, scene and widget modules.
// Handlers are registered BEFORE connect().
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './src/actions.js';
import { CGateClient } from './src/cgate.js';
import { normalizeConfig, parseGroups } from './src/config.js';
import {
  buildDiscoveredDevices,
  createPoller,
  setFeature,
  startPush,
} from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

let config = normalizeConfig();
// The client follows the config (host, ports, project): rebuilt on every change.
let cgate = new CGateClient(config, { logger });
let stopPush = () => {};

const pollDevice = createPoller();

function applyConfig(raw) {
  stopPush();
  cgate.close();
  config = normalizeConfig(raw);
  cgate = new CGateClient(config, { logger });
  stopPush = startPush(gladys, cgate, config, logger);
}

async function publishDevices() {
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the configured groups');
  await publishDevices();
});

gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await setFeature(gladys, cgate, config, device, feature, value);
});

gladys.onPoll(async (device) => {
  if (!(await pollDevice(gladys, cgate, config, device))) {
    logger.debug(`onPoll skipped for ${device.external_id}`);
  }
});

for (const [actionKey, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(actionKey, () =>
    handler(gladys, { cgate, config, groups: parseGroups(config.groups) }),
  );
}

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { cgate, fields, config }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { cgate, actionKey, params, settings, config }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  applyConfig(newConfig);
  await publishDevices();
  refreshWidgets(gladys);
});

gladys.on('connected', async () => {
  try {
    applyConfig(await gladys.getConfig());
    await publishDevices();
    refreshWidgets(gladys);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Die Initialisierung ist fehlgeschlagen, siehe Protokolle der Integration.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.on('disconnected', () => stopPush());

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
  stopPush();
  cgate.close();
});

logger.info('Starting the Clipsal C-Bus integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
