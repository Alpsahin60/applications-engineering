import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core';
import { GRADE_TICKS, PASS_GRADE, pointTicks } from '../grade-scale';

/**
 * Notenskala als Rechenschieber: oben die Punkte, unten die Noten, dazwischen
 * der verschiebbare Laeufer. Bedient wird er ueber ein unsichtbar darueber
 * liegendes `input[type=range]`, dadurch funktionieren Maus, Touch und Tastatur
 * ohne eigene Zeigerlogik.
 */
@Component({
  selector: 'app-grade-rule',
  templateUrl: './grade-rule.html',
  styleUrl: './grade-rule.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GradeRule {
  readonly reached = input.required<number | null>();
  readonly maximum = input.required<number | null>();
  readonly grade = input.required<number | null>();

  readonly moved = output<number>();

  protected readonly gradeTicks = GRADE_TICKS;

  protected readonly points = computed(() => {
    const maximum = this.maximum();
    return maximum === null ? [] : pointTicks(maximum);
  });

  protected readonly position = computed(() => {
    const reached = this.reached();
    const maximum = this.maximum();
    return reached === null || maximum === null ? null : (reached / maximum) * 100;
  });

  protected readonly verdict = computed(() =>
    (this.grade() ?? 0) >= PASS_GRADE ? 'genügend' : 'ungenügend',
  );

  protected onInput(event: Event): void {
    this.moved.emit((event.target as HTMLInputElement).valueAsNumber);
  }
}
