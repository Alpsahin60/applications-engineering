# Ampel

Verkehrsampel als Zustandsautomat, dargestellt als 3D-Szene in der Dämmerung
oder als 2D-Ansicht. Eigenständiger Angular-Workspace.

## Voraussetzungen

- Node.js 22.15 oder neuer
- Chrome oder Chromium für die Tests

## Starten

```bash
npm ci
npm start
```

Die Anwendung läuft danach unter <http://localhost:4200>.

## Tests, Lint und Build

```bash
npm run test:ci
npm run lint
npm run build
```

Karma führt die Suiten einmalig in Chrome Headless aus. Der eigene Launcher in
`karma.conf.js` schaltet WebGL per Software-Rendering ein, damit auch der Test
der 3D-Szene auf Rechnern ohne Grafikkarte läuft.

## Architektur

| Datei | Rolle |
|-------|-------|
| `ampel-maschine/ampel-maschine.ts` | Reiner Zustandsautomat (Signals, kein DOM) |
| `ampel-maschine/ampel-steuerung.ts` | Modi und Timer: manuell, auto, notfall |
| `ampel-maschine/tick-planer.ts` | Injizierbarer Wrapper um `setInterval` |
| `ampel/ampel.component.ts` | Bedientafel, delegiert an `AmpelSteuerung` |
| `ampel-buehne/ampel-buehne.component.ts` | Wählt 2D oder 3D, lädt und entsorgt die Szene |
| `ampel-buehne/ampel-szene.ts` | three.js-Szene: Geometrie, Licht, Kamera |
| `ampel-buehne/szenen-texturen.ts` | Zeichnet alle Texturen zur Laufzeit |
| `ampel-buehne/anzeigegeraet.ts` | WebGL-Erkennung und `prefers-reduced-motion` |
| `lampe/lampe.component.ts` | Einzelne Lampe der 2D-Ansicht |

Alle Pfade liegen unter `src/app/`. Automat und Steuerung wissen nichts von der
Darstellung. 2D und 3D erhalten dieselbe Liste `LampenAnsicht[]`.

## 3D-Szene

- Jede Lampe hat eine Streuscheibe mit Prismenraster, ein Nahlicht für Schute
  und Gehäuse und einen Lichtkegel, der Trottoir und Fahrbahn färbt.
- three.js wird per `import()` erst geladen, wenn die 3D-Ansicht gebraucht wird.
  Bis dahin steht die 2D-Ansicht.
- Die Schleife pausiert, wenn die Szene nicht sichtbar ist. Beim Zerstören der
  Komponente werden Geometrien, Materialien, Texturen und Renderer freigegeben.

| Situation | Ansicht beim Start | Umschaltbar |
|-----------|--------------------|-------------|
| WebGL mit Grafikkarte | 3D mit langsamer Kamerabewegung | ja |
| `prefers-reduced-motion` | 2D, auf Wunsch 3D als ruhiges Bild | ja |
| WebGL nur in Software | 2D | ja |
| Kein WebGL oder Kontext verloren | 2D | nein |

## Zustandsmaschine

```mermaid
stateDiagram-v2
    direction LR
    [*] --> rot
    rot --> gruen_kommt: tick()
    gruen_kommt --> gruen: tick()
    gruen --> rot_kommt: tick()
    rot_kommt --> rot: tick()
    aus --> rot: tick()
```

| Zustand | Rot | Gelb | Grün |
|---------|-----|------|------|
| `rot` | X | | |
| `gruen-kommt` | X | X | |
| `gruen` | | | X |
| `rot-kommt` | | X | |
| `aus` | | | |

Aus jedem Zustand führt `Ausschalten` nach `aus`.

## Betriebsmodi

| Modus | Verhalten | Vorrang |
|-------|-----------|---------|
| Notfall | Gelb blinkt (abwechselnd `rot-kommt` und `aus`) | 1 |
| Auto | `tick()` jede Sekunde, defekte Lampen werden repariert | 2 |
| Manuell | `tick()` per Schaltfläche | 3 |

Beim Verlassen eines Modus fällt die Ampel auf den nächstniedrigeren zurück.

## Defekte

Defekte entstehen nicht von selbst. Im manuellen Betrieb setzt
`Defekt simulieren` eine noch intakte Lampe ausser Betrieb; welche es trifft, ist
zufällig. Die Bedientafel nennt die betroffene Lampe und bietet die Reparatur
an. Im Automodus werden Defekte beim nächsten Takt behoben.

## Barrierefreiheit

- Phase und Modus stehen immer auch als Text auf der Bedientafel.
- Screenreader hören im manuellen Betrieb jede Phase. In Auto- und Notfallmodus
  wird nur der Modus angesagt, nicht jeder Takt.
- Alles ist mit der Tastatur bedienbar.
