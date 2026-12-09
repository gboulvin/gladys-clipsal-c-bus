# Clipsal C-Bus

Control your Clipsal C-Bus lights and switches from Gladys, locally, through **C-Gate** (the Clipsal server of your C-Bus network). No cloud, no account.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Clipsal C-Bus** and click **Install**.
3. Wait for the container to start.

## Configuration

Open the **Configuration** tab:

- **C-Gate address**, **command port** (20023) and **event port** (20025): where C-Gate runs. C-Gate must accept connections from the Gladys machine.
- **Project name**, **network** (254) and **application** (56 = lighting): as in C-Bus Toolkit.
- **Groups**: the groups to create, one per line or separated by `;`, written `GROUP=Name`. Add `=switch` for an on/off only load (relay): `1=Living room;2=Plug=switch`.

Save, then use **Test the C-Gate connection**.

## Usage

Each group becomes a device: a light (on/off and brightness) or a switch. Commands go to C-Gate, and changes made on the bus (wall switches, other apps) are received in real time. The levels are also re-read every few minutes. The external id of a device comes from its address, so renaming a group keeps its history.

## Scenes and dashboards

- **Trigger** _C-Bus group switched_: fired when a group is switched on or off (filter by group and state). Variables: `group`, `state`, `level`.
- **Action** _Set a C-Bus group_: on, off or dim a group (0-100 %).
- **Action** _Switch all C-Bus groups off_.
- **Widget** _C-Bus lights_: live state of the groups and an all-off button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-clipsal-c-bus/issues).
