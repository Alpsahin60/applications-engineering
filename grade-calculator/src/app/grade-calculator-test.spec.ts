/**
 * Test-Suite gegen die fehlerhafte Variante `GradeCalculatorFaulty`.
 *
 * Die Variante enthaelt absichtlich zwei Fehler. Diese Suite weist beide nach:
 * die beiden Tests in `describe('Aufgedeckte Fehler')` schlagen BEWUSST fehl
 * (RED). Genau dieser Fehlschlag ist der Beleg, dass die Tests die Maengel
 * finden. Die korrigierte Variante liegt in `grade-calculator-fixed.ts` und wird
 * in `grade-calculator-fixed.spec.ts` vollstaendig gruen getestet.
 *
 * Aufruf: `npm run test:demo`. `npm run test:ci` laesst diese Datei aus.
 *
 * Schweizer Notenskala 1-6 (6 = Bestnote), gerundet auf 1/10:
 *   Note = Math.round((50 * pointsReached) / pointsMaximum + 10) / 10
 *
 * Alle Tests folgen dem AAA-Pattern (Arrange / Act / Assert).
 */
import { TestBed } from '@angular/core/testing';
import { GradeCalculatorFaulty } from './grade-calculator-faulty';

describe('GradeCalculatorFaulty', () => {
  let gradeCalc: GradeCalculatorFaulty;

  beforeEach(() => {
    // Arrange (gemeinsam): Service ueber das DI-System beziehen
    TestBed.configureTestingModule({});
    gradeCalc = TestBed.inject(GradeCalculatorFaulty);
  });

  describe('Smoke', () => {
    it('should be created', () => {
      // Assert: Service ist vorhanden
      expect(gradeCalc).toBeTruthy();
    });
  });

  describe('Korrekte Berechnung', () => {
    it('should return 1.0 for 0 of 100 points', () => {
      // Act
      const note = gradeCalc.calcGradeByPoints(0, 100);
      // Assert
      expect(note).toBe(1.0);
    });

    it('should return 6.0 for 100 of 100 points', () => {
      // Act
      const note = gradeCalc.calcGradeByPoints(100, 100);
      // Assert
      expect(note).toBe(6.0);
    });

    it('should return 3.5 for 50 of 100 points', () => {
      // Act
      const note = gradeCalc.calcGradeByPoints(50, 100);
      // Assert
      expect(note).toBe(3.5);
    });

    it('should return 5.0 for 80 of 100 points', () => {
      // Act
      const note = gradeCalc.calcGradeByPoints(80, 100);
      // Assert
      expect(note).toBe(5.0);
    });

    it('should return 2.3 for 25 of 100 points (rounding 2.25 -> 2.3)', () => {
      // Act
      const note = gradeCalc.calcGradeByPoints(25, 100);
      // Assert
      expect(note).toBe(2.3);
    });

    it('should return 2.7 for 33 of 100 points (rounding 2.65 -> 2.7)', () => {
      // Act
      const note = gradeCalc.calcGradeByPoints(33, 100);
      // Assert
      expect(note).toBe(2.7);
    });
  });

  describe('Fehlerbehandlung (funktioniert)', () => {
    it('should throw for negative pointsReached', () => {
      // Act + Assert: negative erreichte Punkte -> Error
      expect(() => gradeCalc.calcGradeByPoints(-5, 100)).toThrow();
    });

    it('should throw for negative pointsMaximum', () => {
      // Act + Assert: negatives Maximum -> Error
      expect(() => gradeCalc.calcGradeByPoints(50, -100)).toThrow();
    });
  });

  describe('Aufgedeckte Fehler', () => {
    // ====== DIESE ZWEI TESTS SCHLAGEN ABSICHTLICH FEHL (RED) ======

    it('Fehler A: should throw when pointsMaximum is 0 (statt Division durch 0)', () => {
      // Arrange/Act/Assert
      // Soll: Error (Division durch 0 muss abgefangen werden)
      // Ist:  Service prueft `pointsMaximum < 0` statt `<= 0`
      //       -> 0/0 = NaN wird zurueckgegeben, KEIN Error -> Test wird ROT.
      expect(() => gradeCalc.calcGradeByPoints(0, 0)).toThrow();
    });

    it('Fehler B: should throw when pointsReached exceeds pointsMaximum (statt Note 7.0)', () => {
      // Arrange/Act/Assert
      // Soll: Error (mehr Punkte als Maximum ist unzulaessig)
      // Ist:  Die Pruefung `pointsReached > pointsMaximum` fehlt
      //       -> 120/100 liefert die ungueltige Note 7.0, KEIN Error -> Test wird ROT.
      expect(() => gradeCalc.calcGradeByPoints(120, 100)).toThrow();
    });
  });
});
