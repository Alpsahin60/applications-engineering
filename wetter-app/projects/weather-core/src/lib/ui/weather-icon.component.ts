import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { conditionOf, isNight } from '../models/weather-condition';

// Eigene Wettersymbole als Inline-SVG. Damit entfaellt der zweite externe Host
// (openweathermap.org/img), und die Symbole uebernehmen die Textfarbe.
// Rein dekorativ: die Wetterlage steht immer auch als Text daneben.

@Component({
  selector: 'wc-weather-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="3"
      stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
      @if (condition() === 'clear') {
        @if (night()) {
          <path d="M44 40a18 18 0 1 1-13-27 15 15 0 0 0 13 27Z" />
        } @else {
          <circle cx="32" cy="32" r="11" />
          <path d="M32 8v6M32 50v6M8 32h6M50 32h6M15 15l4.2 4.2M44.8 44.8 49 49M49 15l-4.2 4.2M19.2 44.8 15 49" />
        }
      } @else if (condition() === 'fog') {
        <path d="M10 22h34M20 32h34M10 42h30M48 42h6" />
      } @else {
        @if (condition() === 'few-clouds') {
          @if (night()) {
            <path d="M46 9a11 11 0 1 0 10 15 9 9 0 0 1-10-15Z" />
          } @else {
            <path d="M34 17.5a10 10 0 1 1 15 12M43 5v3M58 23h-3M54 10l-2.4 2.4" />
          }
        }
        <path d="M20 46a10 10 0 0 1-1.4-19.9A14 14 0 0 1 45.6 29 8.6 8.6 0 0 1 45 46Z" />
        @if (condition() === 'rain') {
          <path d="m23 52-2.5 6M33 52l-2.5 6M43 52l-2.5 6" />
        } @else if (condition() === 'thunder') {
          <path d="m34 37-6 9h8l-5 10" />
        } @else if (condition() === 'snow') {
          <path d="M22 54h.01M32 58h.01M42 54h.01" stroke-width="5" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
    }
  `,
})
export class WeatherIconComponent {
  readonly iconCode = input.required<string>();

  protected readonly condition = computed(() => conditionOf(this.iconCode()));
  protected readonly night = computed(() => isNight(this.iconCode()));
}
