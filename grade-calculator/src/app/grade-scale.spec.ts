import { TestBed } from '@angular/core/testing';
import { GradeCalculatorFixed } from './grade-calculator-fixed';
import { GRADE_TICKS, parsePoints, pointTicks, pointsForGrade } from './grade-scale';

describe('parsePoints', () => {
  it.each([
    ['69', 69],
    [' 12.5 ', 12.5],
    ['12,5', 12.5],
    ['0', 0],
  ])('liest "%s" als %s', (text, expected) => {
    expect(parsePoints(text)).toBe(expected);
  });

  it.each(['', '  ', '-5', 'abc', '1e3', '1.2.3', 'Infinity', '9'.repeat(400)])(
    'lehnt "%s" ab',
    (text) => {
      expect(parsePoints(text)).toBeNull();
    },
  );
});

describe('pointsForGrade', () => {
  it('nennt fuer 100 Punkte die bekannten Grenzen', () => {
    expect(pointsForGrade(6, 100)).toBe(99);
    expect(pointsForGrade(4.5, 100)).toBe(69);
    expect(pointsForGrade(4, 100)).toBe(59);
    expect(pointsForGrade(1, 100)).toBe(0);
  });

  it('bleibt bei gebrochenem Maximum innerhalb des Maximums', () => {
    expect(pointsForGrade(6, 22.5)).toBe(22.5);
  });

  it('passt zur Notenformel: ein Punkt weniger ergibt eine tiefere Note', () => {
    const gradeCalc = TestBed.inject(GradeCalculatorFixed);
    for (let max = 1; max <= 200; max++) {
      for (let grade = 1.5; grade <= 6; grade += 0.5) {
        const points = pointsForGrade(grade, max);
        expect(gradeCalc.calcGradeByPoints(points, max)).toBeGreaterThanOrEqual(grade);
        expect(gradeCalc.calcGradeByPoints(points - 1, max)).toBeLessThan(grade);
      }
    }
  });
});

describe('pointTicks', () => {
  it.each([1, 7, 10, 24, 57, 100, 120, 2.5, 1234])(
    'beginnt bei 0, endet bei %s und hat hoechstens elf Zahlen',
    (max) => {
      const ticks = pointTicks(max);
      expect(ticks[0]).toEqual({ value: 0, position: 0, major: true });
      expect(ticks[ticks.length - 1]).toEqual({ value: max, position: 100, major: true });
      expect(ticks.filter((t) => t.major).length).toBeLessThanOrEqual(11);
    },
  );
});

describe('GRADE_TICKS', () => {
  it('reicht von 1 bis 6 in Zehnteln', () => {
    expect(GRADE_TICKS[0].value).toBe(1);
    expect(GRADE_TICKS[50]).toEqual({ value: 6, position: 100, major: true });
    expect(GRADE_TICKS.filter((t) => t.major).map((t) => t.value)).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
