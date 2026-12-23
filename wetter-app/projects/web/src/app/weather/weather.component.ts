import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnInit,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  TemperatureScaleComponent,
  WeatherIconComponent,
  WeatherSearch,
  skyOf,
} from 'weather-core';

@Component({
  selector: 'wb-weather',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    TemperatureScaleComponent,
    WeatherIconComponent,
  ],
  templateUrl: './weather.component.html',
  styleUrl: './weather.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [WeatherSearch],
})
export class WeatherComponent implements OnInit {
  private readonly search = inject(WeatherSearch);
  private readonly locationInput =
    viewChild.required<ElementRef<HTMLInputElement>>('locationInput');

  protected readonly form = new FormGroup({
    location: new FormControl('', { nonNullable: true }),
  });

  protected readonly status = this.search.status;
  protected readonly pendingQuery = this.search.pendingQuery;
  protected readonly weather = this.search.weather;
  protected readonly error = this.search.error;

  protected readonly sky = computed(() => {
    const weather = this.weather();
    return weather ? skyOf(weather.iconCode) : 'cloudy-day';
  });

  // Der Fehler gehoert nur dann zum Eingabefeld, wenn die Eingabe schuld ist.
  protected readonly inputInvalid = computed(() => {
    const kind = this.error()?.kind;
    return kind === 'invalid-input' || kind === 'not-found';
  });

  ngOnInit(): void {
    this.form.setValue({ location: this.search.start() });
  }

  protected submit(): void {
    this.search.search(this.form.getRawValue().location);
    if (this.error()) {
      this.locationInput().nativeElement.focus();
    }
  }
}
