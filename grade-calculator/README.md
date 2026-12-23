# Notenrechner

Rechnet Punkte in eine Note der **schweizerischen Skala** um (1 bis 6, 6 ist die
Bestnote, genügend ab 4) und zeigt, wie sie entsteht. Die Skala ist ein
Rechenschieber: oben die Punkte, unten die Noten, dazwischen ein Läufer.

Das Projekt zeigt zugleich, wie sich die Qualität einer Test-Suite belegen lässt:
Sie läuft gegen eine korrekte und gegen eine absichtlich fehlerhafte Variante.

## Befehle

```bash
npm ci
npm start               # http://localhost:4200

npm run test:ci         # grüne Suite, läuft auch in der CI
npm run test:demo       # zusätzlich die Suite gegen die fehlerhafte Variante
npm run test:coverage   # Abdeckung der grünen Suite
npm run lint
npm run build
```

Die Tests laufen mit Vitest in jsdom, ein Browser ist nicht nötig.

## Formel

```
Note = Math.round((50 * pointsReached) / pointsMaximum + 10) / 10
```

Mathematisch ist das `Punkte / Maximum * 5 + 1`, gerundet auf Zehntel. Die
Reihenfolge ist trotzdem wichtig: `69 / 100` ist binär nicht exakt darstellbar,
`(69 / 100) * 5 + 1` ergibt 4.449999… und damit 4.4 statt 4.5. Wird zuerst
multipliziert, trifft `50 * 69 / 100 + 10` die Rundungsgrenze 44.5 genau.

`calcGradeByPoints` wirft einen `Error` bei negativen Punkten, einem Maximum von 0
oder weniger, mehr Punkten als dem Maximum sowie bei `NaN` und `Infinity`.

## Zwei absichtlich rote Tests

`GradeCalculatorFaulty` enthält zwei Fehler. `grade-calculator-test.spec.ts`
läuft gegen diese Variante, und genau zwei Tests schlagen dort **bewusst fehl**.
Der Fehlschlag belegt, dass die Suite die Fehler findet.

| Fehler | Test | Soll | Ist |
|--------|------|------|-----|
| **A**: `pointsMaximum < 0` statt `<= 0` | *should throw when pointsMaximum is 0* | `(0, 0)` wirft `Error` | liefert `NaN` |
| **B**: Prüfung `pointsReached > pointsMaximum` fehlt | *should throw when pointsReached exceeds pointsMaximum* | `(120, 100)` wirft `Error` | liefert `7` |

`npm run test:demo` endet deshalb mit Exit-Code 1. `npm run test:ci` lässt diese
eine Datei aus und muss vollständig grün sein. Die Anwendung selbst verwendet
nur `GradeCalculatorFixed`.

## Vertiefende Tests

- **Exakte Gegenrechnung**: Für alle ganzen Punktezahlen bis zu einem Maximum
  von 300 stimmt die Note mit reiner Ganzzahlrechnung überein.
- **Property-Based-Tests** mit [fast-check](https://github.com/dubzzz/fast-check):
  Die Note liegt immer zwischen 1 und 6, mehr Punkte ergeben nie eine tiefere
  Note, und das Ergebnis ist stets auf Zehntel gerundet.
- **Umkehrprobe**: Jede Grenze in der Tabelle «Punkte pro Note» erreicht ihre
  Note, ein Punkt weniger nicht mehr.
- **Randwerte und Tabellen-Tests** (`it.each`) für die Berechnung.

Die Tests folgen dem Muster Arrange, Act, Assert.

## Struktur

| Datei unter `src/app/` | Zweck |
|------------------------|-------|
| `grade-calculator-fixed.ts` | Notenberechnung der Anwendung |
| `grade-calculator-faulty.ts` | Fehlerhafte Variante als Prüfling |
| `grade-calculator-test.spec.ts` | Suite gegen die fehlerhafte Variante, 2 rote Tests |
| `grade-calculator-fixed.spec.ts` | Grüne Suite gegen die korrekte Variante |
| `grade-scale.ts` | Eingaben lesen, Teilstriche, Punkte pro Note |
| `grade-rule/` | Rechenschieber, bedient über `input[type=range]` |
| `app.ts` | Formular, Rechenweg und Tabelle |
