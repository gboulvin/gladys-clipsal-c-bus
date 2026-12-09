// Manifest `actions`: buttons of the Configuration screen.

export const ACTIONS = {
  // Ask C-Gate for the level of the first configured group, or just open the
  // command connection when no group is configured yet.
  async test_connection(gladys, { cgate, config, groups }) {
    try {
      if (groups.length === 0) {
        await cgate.send(`project load ${config.project}`).catch((err) => {
          // A refused command still proves C-Gate answers.
          if (!/refused/.test(err.message)) {
            throw err;
          }
        });
      } else {
        await cgate.getLevel(groups[0].group);
      }
    } catch (err) {
      return {
        en: `C-Gate is unreachable or refused the request: ${err.message}`,
        fr: `C-Gate est injoignable ou a refusé la requête : ${err.message}`,
        de: `C-Gate ist nicht erreichbar oder hat die Anfrage abgelehnt: ${err.message}`,
        es: `C-Gate no responde o rechazó la solicitud: ${err.message}`,
      };
    }
    return {
      en: 'Connected to C-Gate.',
      fr: 'Connecté à C-Gate.',
      de: 'Mit C-Gate verbunden.',
      es: 'Conectado a C-Gate.',
    };
  },
};
