# Applications Engineering

Drei kleine Angular-Anwendungen, jede mit einem eigenen Schwerpunkt: ein
Zustandsautomat mit 3D-Darstellung, ein Notenrechner mit nachweisbar guter
Test-Suite und eine Wetter-App, die ihre Logik zwischen Web und Mobile teilt.

[![CI](https://github.com/Alpsahin60/applications-engineering/actions/workflows/ci.yml/badge.svg)](https://github.com/Alpsahin60/applications-engineering/actions/workflows/ci.yml)

## Ampel

![Ampel als 3D-Szene in der Dämmerung, daneben die Bedientafel im Stil eines Wegweisers](docs/ampel.webp)

Verkehrsampel mit manuellem Betrieb, Automodus, Notfallmodus und simulierten
Lampendefekten. Der Zustandsautomat ist reine Logik ohne DOM; die 3D-Szene mit
three.js zeichnet nur, was er vorgibt. Ohne WebGL oder bei reduzierter Bewegung
erscheint eine 2D-Ansicht. Details in [`ampel/`](./ampel/README.md).

## Notenrechner

![Notenrechner mit Rechenschieber: 69 von 100 Punkten ergeben die Note 4.5](docs/notenrechner.webp)

Rechnet Punkte in eine Schweizer Note um und zeigt den Rechenweg. Dazu gehört
eine Test-Suite, die zwei Fehler in einer absichtlich fehlerhaften Variante
aufdeckt, mit Property-Based-Tests und exakter Gegenrechnung. Details in
[`grade-calculator/`](./grade-calculator/README.md).

## Wetter

![Wetter-App im Browser mit Temperaturskala, Anzeige mit Beispieldaten](docs/wetter.webp)

Aktuelles Wetter von OpenWeather, als Web-App und als Ionic-App auf derselben
Bibliothek. Ein kleiner Proxy hält den API-Schlüssel auf dem Server. Die
Werte im Bild sind Beispieldaten. Details in [`wetter-app/`](./wetter-app/README.md).

## Starten

Voraussetzung ist Node.js ab 22.15. Jedes Projekt ist ein eigener Workspace mit
eigenen Abhängigkeiten:

```bash
cd ampel            # oder grade-calculator
npm ci
npm start           # http://localhost:4200
```

Die Wetter-App braucht zusätzlich einen API-Schlüssel, siehe
[`wetter-app/README.md`](./wetter-app/README.md#einrichten).

## Aufbau

| Ordner | Inhalt | Technik |
|--------|--------|---------|
| `ampel/` | Zustandsautomat, 2D- und 3D-Ansicht | Angular 20, three.js, Karma |
| `grade-calculator/` | Notenrechner und Test-Suite | Angular 21, Vitest, fast-check |
| `wetter-app/` | Bibliothek `weather-core`, Apps `web` und `mobile`, Proxy | Angular 20, Ionic 8, Node.js |
| `docs/` | Bilder für diese Übersicht | |

## Tests

In jedem Projekt gelten dieselben Befehle:

```bash
npm run lint
npm run test:ci
npm run build
```

Ampel und Wetter-App testen in Chrome Headless. Findet Karma den Browser nicht,
hilft die Umgebungsvariable `CHROME_BIN`. Die
[CI](.github/workflows/ci.yml) führt für alle drei Projekte Lint, Tests und
Build aus.

## Architekturentscheide

- **Logik ohne DOM.** Zustandsautomat, Notenformel, Skalengeometrie und
  Wettersuche sind eigene Klassen oder reine Funktionen. Komponenten binden sie
  nur an die Oberfläche. Deshalb laufen die meisten Tests ohne Rendering.
- **Zeit und Gerät sind injizierbar.** Taktgeber, WebGL-Erkennung und der Lader
  der 3D-Szene kommen per Dependency Injection. Tests steuern sie direkt, statt
  zu warten oder den Browser zu verbiegen.
- **three.js nur bei Bedarf.** Die 3D-Szene wird dynamisch importiert. Das
  Start-Bundle der Ampel bleibt klein, und wer 2D sieht, lädt sie nie.
- **Geheimnisse gehören nicht ins Bundle.** Was im Frontend konfiguriert ist,
  ist öffentlich. Der Wetter-Proxy ist darum der Regelfall, nicht der direkte
  Aufruf.
- **Keine externen Quellen zur Laufzeit.** Schriften liegen im Bundle, Symbole
  sind SVG, die Texturen der 3D-Szene entstehen auf dem Canvas. Einzige
  Netzanfrage ist die Wetterabfrage.
- **Getrennte Workspaces statt Monorepo-Werkzeug.** Die Projekte teilen keinen
  Code. Eigene Lockfiles erlauben verschiedene Angular-Versionen und halten
  Updates überschaubar.

## Lizenz

[MIT](LICENSE)
