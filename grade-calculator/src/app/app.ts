import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { GradeCalculatorFixed } from './grade-calculator-fixed';
import { GradeRule } from './grade-rule/grade-rule';
import { PASS_GRADE, parsePoints, pointsForGrade } from './grade-scale';

const TABLE_GRADES = [6, 5.5, 5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1] as const;

@Component({
  selector: 'app-root',
  imports: [GradeRule],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly calculator = inject(GradeCalculatorFixed);

  protected readonly passGrade = PASS_GRADE;

  protected readonly reachedText = signal('69');
  protected readonly maximumText = signal('100');

  protected readonly maximum = computed(() => {
    const value = parsePoints(this.maximumText());
    return value !== null && value > 0 ? value : null;
  });

  protected readonly maximumError = computed(() =>
    this.maximum() === null ? 'Bitte eine Zahl grösser als 0 eingeben.' : null,
  );

  protected readonly reachedError = computed(() => {
    const reached = parsePoints(this.reachedText());
    const maximum = this.maximum();
    if (reached === null) {
      return 'Bitte eine Zahl ab 0 eingeben.';
    }
    if (maximum !== null && reached > maximum) {
      return `Höchstens ${maximum} Punkte.`;
    }
    return null;
  });

  protected readonly reached = computed(() =>
    this.reachedError() === null ? parsePoints(this.reachedText()) : null,
  );

  protected readonly grade = computed(() => {
    const reached = this.reached();
    const maximum = this.maximum();
    return reached === null || maximum === null
      ? null
      : this.calculator.calcGradeByPoints(reached, maximum);
  });

  /** Zehntelnoten vor dem Runden, fuer den Rechenweg auf drei Stellen gekuerzt. */
  protected readonly tenths = computed(() => {
    const reached = this.reached();
    const maximum = this.maximum();
    if (reached === null || maximum === null) {
      return null;
    }
    const exact = (50 * reached) / maximum + 10;
    const shown = Math.round(exact * 1000) / 1000;
    return { shown, sign: Math.abs(shown - exact) < 1e-9 ? '=' : '≈' };
  });

  protected readonly table = computed(() => {
    const maximum = this.maximum();
    const grade = this.grade();
    if (maximum === null) {
      return [];
    }
    const current = TABLE_GRADES.find((entry) => grade !== null && grade >= entry);
    return TABLE_GRADES.map((entry) => ({
      grade: entry,
      points: pointsForGrade(entry, maximum),
      current: entry === current,
    }));
  });

  protected onReachedInput(event: Event): void {
    this.reachedText.set((event.target as HTMLInputElement).value);
  }

  protected onMaximumInput(event: Event): void {
    this.maximumText.set((event.target as HTMLInputElement).value);
  }

  protected onRuleMoved(points: number): void {
    this.reachedText.set(String(points));
  }
}
