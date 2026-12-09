# Clipsal C-Bus

Pilotez vos lumières et interrupteurs Clipsal C-Bus depuis Gladys, en local, via **C-Gate** (le serveur Clipsal de votre réseau C-Bus). Pas de cloud, pas de compte.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Clipsal C-Bus** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur.

## Configuration

Ouvrez l'onglet **Configuration** :

- **Adresse de C-Gate**, **port de commande** (20023) et **port d'événements** (20025) : l'emplacement de C-Gate. C-Gate doit accepter les connexions de la machine Gladys.
- **Nom du projet**, **réseau** (254) et **application** (56 = éclairage) : comme dans C-Bus Toolkit.
- **Groupes** : les groupes à créer, un par ligne ou séparés par `;`, écrits `GROUPE=Nom`. Ajoutez `=switch` pour une charge tout-ou-rien (relais) : `1=Salon;2=Prise=switch`.

Enregistrez, puis utilisez **Tester la connexion à C-Gate**.

## Utilisation

Chaque groupe devient un appareil : une lumière (marche/arrêt et luminosité) ou un interrupteur. Les commandes partent vers C-Gate, et les changements faits sur le bus (interrupteurs muraux, autres applications) sont reçus en temps réel. Les niveaux sont aussi relus toutes les quelques minutes. L'identifiant externe d'un appareil vient de son adresse : renommer un groupe conserve son historique.

## Scènes et tableaux de bord

- **Déclencheur** _Groupe C-Bus commuté_ : émis quand un groupe est allumé ou éteint (filtre par groupe et état). Variables : `group`, `state`, `level`.
- **Action** _Régler un groupe C-Bus_ : allumer, éteindre ou varier un groupe (0-100 %).
- **Action** _Éteindre tous les groupes C-Bus_.
- **Widget** _Lumières C-Bus_ : état en direct des groupes et bouton tout éteindre.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-clipsal-c-bus/issues).
