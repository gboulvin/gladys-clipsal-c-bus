# Clipsal C-Bus

Steuern Sie Ihre Clipsal C-Bus Lichter und Schalter aus Gladys, lokal über **C-Gate** (den Clipsal-Server Ihres C-Bus-Netzwerks). Keine Cloud, kein Konto.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Clipsal C-Bus** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist.

## Konfiguration

Öffnen Sie den Tab **Konfiguration**:

- **C-Gate-Adresse**, **Befehlsport** (20023) und **Ereignisport** (20025): wo C-Gate läuft. C-Gate muss Verbindungen vom Gladys-Rechner annehmen.
- **Projektname**, **Netzwerk** (254) und **Anwendung** (56 = Beleuchtung): wie im C-Bus Toolkit.
- **Gruppen**: die anzulegenden Gruppen, eine pro Zeile oder mit `;` getrennt, als `GRUPPE=Name`. Mit `=switch` für reine Ein/Aus-Lasten (Relais): `1=Wohnzimmer;2=Steckdose=switch`.

Speichern, dann **C-Gate-Verbindung testen** verwenden.

## Verwendung

Jede Gruppe wird ein Gerät: ein Licht (Ein/Aus und Helligkeit) oder ein Schalter. Befehle gehen an C-Gate, Änderungen am Bus (Wandschalter, andere Apps) kommen in Echtzeit an. Die Werte werden zusätzlich alle paar Minuten neu gelesen. Die externe ID stammt aus der Adresse: Eine Gruppe umzubenennen behält ihren Verlauf.

## Szenen und Dashboards

- **Auslöser** _C-Bus-Gruppe geschaltet_: wird bei Ein- oder Ausschalten einer Gruppe ausgelöst (Filter nach Gruppe und Zustand). Variablen: `group`, `state`, `level`.
- **Aktion** _C-Bus-Gruppe einstellen_: ein, aus oder dimmen (0-100 %).
- **Aktion** _Alle C-Bus-Gruppen ausschalten_.
- **Widget** _C-Bus-Lichter_: Live-Zustand der Gruppen und eine Alles-aus-Taste.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-clipsal-c-bus/issues).
