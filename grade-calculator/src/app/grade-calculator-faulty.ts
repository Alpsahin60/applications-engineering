import { Injectable } from '@angular/core';

/**
 * Fehlerhafte Variante des Notenrechners, gegen die `grade-calculator-test.spec.ts`
 * laeuft. Sie dient als Pruefling: Formel und Rundung sind identisch zu
 * `GradeCalculatorFixed`, zwei Pruefungen der Eingaben sind jedoch falsch.
 *
 * Nicht in der Anwendung verwenden.
 */
@Injectable({ providedIn: 'root' })
export class GradeCalculatorFaulty {
  calcGradeByPoints(pointsReached: number, pointsMaximum: number): number {
    // Fehler A: `< 0` statt `<= 0` laesst ein Maximum von 0 durch.
    if (pointsMaximum < 0) {
      throw new Error('pointsMaximum muss > 0 sein');
    }
    if (pointsReached < 0) {
      throw new Error('pointsReached darf nicht negativ sein');
    }
    // Fehler B: Die Pruefung `pointsReached > pointsMaximum` fehlt.

    return Math.round((50 * pointsReached) / pointsMaximum + 10) / 10;
  }
}
