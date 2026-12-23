import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { scaleOffset, scaleTicks } from './temperature-scale';

// Temperatur als Skala statt nur als Zahl: rechts die gemessene, links die
// gefuehlte Temperatur, jeweils auf ihrer Hoehe am selben Massstab.

@Component({
  selector: 'wc-temperature-scale',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './temperature-scale.component.html',
  styleUrl: './temperature-scale.component.scss',
})
export class TemperatureScaleComponent {
  readonly temperature = input.required<number>();
  readonly feelsLike = input.required<number>();

  protected readonly ticks = computed(() => scaleTicks(this.temperature()));
  protected readonly feelsLikeOffset = computed(() =>
    scaleOffset(this.feelsLike(), this.temperature()),
  );

  protected degrees(value: number): string {
    // Echtes Minuszeichen, damit die Zahl nicht wie ein Bindestrich-Wort wirkt.
    return String(value).replace('-', '\u2212');
  }
}
