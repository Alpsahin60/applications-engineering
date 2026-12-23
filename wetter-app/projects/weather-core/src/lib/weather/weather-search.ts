import { Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subject, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import { WEATHER_API_CONFIG } from '../weather-api.config';
import { Weather } from '../models/weather';
import { WeatherError } from '../models/weather-error';
import { LastLocationStore } from '../storage/last-location.store';
import { WeatherService } from './weather.service';

// Zustand einer Ortssuche. Web und Mobile hatten diese Logik je einmal kopiert;
// hier liegt sie einmal und wird pro Komponente bereitgestellt (kein
// providedIn), damit ihr Lebenszyklus an der Komponente haengt.

export type WeatherSearchStatus = 'idle' | 'loading' | 'success' | 'error';

export const MIN_QUERY_LENGTH = 2;

type Outcome =
  | { readonly weather: Weather; readonly query: string }
  | { readonly error: WeatherError };

@Injectable()
export class WeatherSearch {
  private readonly weatherService = inject(WeatherService);
  private readonly lastLocation = inject(LastLocationStore);
  private readonly config = inject(WEATHER_API_CONFIG);

  private readonly statusSig = signal<WeatherSearchStatus>('idle');
  private readonly pendingQuerySig = signal<string>('');
  private readonly weatherSig = signal<Weather | null>(null);
  private readonly errorSig = signal<WeatherError | null>(null);

  readonly status = this.statusSig.asReadonly();
  readonly pendingQuery = this.pendingQuerySig.asReadonly();
  readonly weather = this.weatherSig.asReadonly();
  readonly error = this.errorSig.asReadonly();

  // null bricht eine laufende Anfrage ab, ohne eine neue zu starten.
  private readonly requests = new Subject<string | null>();

  constructor() {
    // switchMap verwirft die aeltere Anfrage: Antwortet sie erst nach der
    // neueren, darf sie deren Ergebnis nicht mehr ueberschreiben.
    this.requests
      .pipe(
        switchMap((query) => (query === null ? EMPTY : this.request(query))),
        takeUntilDestroyed(),
      )
      .subscribe((outcome) => this.apply(outcome));
  }

  /** Startet mit dem zuletzt gewaehlten Ort und gibt ihn fuer das Eingabefeld zurueck. */
  start(): string {
    const initial = this.lastLocation.load() ?? this.config.defaultQuery;
    this.search(initial);
    return initial;
  }

  search(input: string): void {
    const query = input.trim();
    if (query.length < MIN_QUERY_LENGTH) {
      this.requests.next(null);
      this.fail({
        kind: 'invalid-input',
        message: 'Bitte einen Ort mit mindestens zwei Zeichen eingeben.',
      });
      return;
    }
    this.pendingQuerySig.set(query);
    this.errorSig.set(null);
    this.statusSig.set('loading');
    this.requests.next(query);
  }

  private request(query: string): Observable<Outcome> {
    return this.weatherService.getWeatherByQuery(query).pipe(
      map((weather): Outcome => ({ weather, query })),
      catchError((error: WeatherError) => of<Outcome>({ error })),
    );
  }

  private apply(outcome: Outcome): void {
    if ('error' in outcome) {
      this.fail(outcome.error);
      return;
    }
    this.lastLocation.save(outcome.query);
    this.weatherSig.set(outcome.weather);
    this.statusSig.set('success');
  }

  private fail(error: WeatherError): void {
    this.errorSig.set(error);
    this.statusSig.set('error');
  }
}
