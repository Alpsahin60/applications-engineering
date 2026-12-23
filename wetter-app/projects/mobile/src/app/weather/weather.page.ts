import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
} from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import {
  IonButton,
  IonContent,
  IonHeader,
  IonInput,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import {
  TemperatureScaleComponent,
  WeatherIconComponent,
  WeatherSearch,
  skyOf,
} from 'weather-core';

@Component({
  selector: 'wb-weather-page',
  standalone: true,
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    IonButton,
    IonContent,
    IonHeader,
    IonInput,
    IonTitle,
    IonToolbar,
    TemperatureScaleComponent,
    WeatherIconComponent,
  ],
  templateUrl: './weather.page.html',
  styleUrl: './weather.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [WeatherSearch],
})
export class WeatherPage implements OnInit {
  private readonly search = inject(WeatherSearch);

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
  protected readonly inputError = computed(() => {
    const error = this.error();
    return error?.kind === 'invalid-input' || error?.kind === 'not-found' ? error.message : null;
  });

  constructor() {
    // ion-input zeigt errorText und aria-invalid nur bei einem ungueltigen,
    // beruehrten Control. Deshalb den Suchfehler dorthin spiegeln.
    effect(() => {
      const invalid = this.error() !== null && this.inputError() !== null;
      const control = this.form.controls.location;
      control.setErrors(invalid ? { location: true } : null);
      if (invalid) {
        control.markAsTouched();
      }
    });
  }

  ngOnInit(): void {
    this.form.setValue({ location: this.search.start() });
  }

  protected submit(): void {
    this.search.search(this.form.getRawValue().location);
  }
}
