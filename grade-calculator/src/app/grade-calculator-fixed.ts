import { Injectable } from '@angular/core';

/**
 * Korrigierte Variante von `GradeCalculatorFaulty`.
 *
 * Berechnet Noten nach der schweizerischen Notenskala (1-6, 6 = Bestnote),
 * gerundet auf 1/10. Gegenueber der fehlerhaften Variante sind die beiden
 * Pruefungen A und B korrigiert und nicht endliche Eingaben ausgeschlossen.
 */
@Injectable({ providedIn: 'root' })
export class GradeCalculatorFixed {
  /**
   * Berechnet eine Note nach der schweizerischen Notenskala.
   *
   * @param pointsReached Erreichte Anzahl Punkte (>= 0)
   * @param pointsMaximum Maximale Anzahl Punkte (> 0)
   * @returns Note gerundet auf 1/10 (1.0 - 6.0)
   * @throws Error bei ungueltigen Eingaben
   */
  calcGradeByPoints(pointsReached: number, pointsMaximum: number): number {
    // Vergleiche mit NaN sind immer false und wuerden alle folgenden Guards
    // passieren, deshalb steht diese Pruefung zuerst.
    if (!Number.isFinite(pointsReached) || !Number.isFinite(pointsMaximum)) {
      throw new Error('pointsReached und pointsMaximum muessen endliche Zahlen sein');
    }
    // Behebt Fehler A: Pruefung `<= 0` statt `< 0` verhindert die Division
    // durch 0 (pointsMaximum = 0 lieferte zuvor NaN statt eines Errors).
    if (pointsMaximum <= 0) {
      throw new Error('pointsMaximum muss > 0 sein');
    }
    // Unveraendert korrekt: negative erreichte Punkte sind unzulaessig.
    if (pointsReached < 0) {
      throw new Error('pointsReached darf nicht negativ sein');
    }
    // Behebt Fehler B: ohne diese Pruefung waren Noten groesser als 6 moeglich
    // (z. B. 120/100 -> 7.0).
    if (pointsReached > pointsMaximum) {
      throw new Error('pointsReached darf pointsMaximum nicht übersteigen');
    }

    // Erst multiplizieren, dann dividieren: (69 / 100) * 5 + 1 ergibt binaer
    // 4.449999... und wuerde auf 4.4 statt 4.5 gerundet. 50 * 69 / 100 + 10
    // trifft die Rundungsgrenze 44.5 dagegen exakt.
    return Math.round((50 * pointsReached) / pointsMaximum + 10) / 10;
  }
}
