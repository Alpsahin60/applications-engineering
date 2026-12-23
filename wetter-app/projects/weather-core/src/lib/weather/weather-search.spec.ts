import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { LastLocationStore } from '../storage/last-location.store';
import { WEATHER_API_CONFIG } from '../weather-api.config';
import { Weather } from '../models/weather';
import { WeatherError } from '../models/weather-error';
import { WeatherSearch } from './weather-search';
import { WeatherService } from './weather.service';

describe('WeatherSearch', () => {
  let search: WeatherSearch;
  let requests: Map<string, Subject<Weather>>;
  let lastLocation: jasmine.SpyObj<LastLocationStore>;

  beforeEach(() => {
    requests = new Map();
    lastLocation = jasmine.createSpyObj<LastLocationStore>('LastLocationStore', ['load', 'save']);
    lastLocation.load.and.returnValue(null);
    TestBed.configureTestingModule({
      providers: [
        WeatherSearch,
        { provide: LastLocationStore, useValue: lastLocation },
        {
          provide: WeatherService,
          useValue: {
            getWeatherByQuery: (query: string) => {
              const antwort = new Subject<Weather>();
              requests.set(query, antwort);
              return antwort;
            },
          },
        },
        {
          provide: WEATHER_API_CONFIG,
          useValue: { baseUrl: '/api/weather', defaultQuery: 'Buchs,CH' },
        },
      ],
    });
    search = TestBed.inject(WeatherSearch);
  });

  function weatherIn(location: string): Weather {
    return {
      location,
      country: 'CH',
      temperatureCelsius: 12,
      feelsLikeCelsius: 11,
      description: 'Bedeckt',
      iconCode: '04d',
      humidityPercent: 60,
      windSpeedMps: 1,
      observedAt: new Date(0),
    };
  }

  function answer(query: string, location: string): void {
    const request = requests.get(query);
    request?.next(weatherIn(location));
    request?.complete();
  }

  it('laedt beim Start den Default-Ort', () => {
    expect(search.start()).toBe('Buchs,CH');
    expect(search.status()).toBe('loading');
    answer('Buchs,CH', 'Buchs SG');
    expect(search.status()).toBe('success');
    expect(search.weather()?.location).toBe('Buchs SG');
  });

  it('bevorzugt beim Start den zuletzt gewaehlten Ort', () => {
    lastLocation.load.and.returnValue('Chur');
    expect(search.start()).toBe('Chur');
    expect(requests.has('Chur')).toBeTrue();
  });

  it('laesst eine aeltere Antwort die neuere nicht ueberschreiben', () => {
    search.search('Zürich');
    search.search('Bern');
    answer('Bern', 'Bern');
    answer('Zürich', 'Zürich');
    expect(search.weather()?.location).toBe('Bern');
    expect(lastLocation.save).toHaveBeenCalledOnceWith('Bern');
  });

  it('ignoriert auch einen spaeten Fehler der aelteren Anfrage', () => {
    search.search('Atlantis');
    search.search('Bern');
    answer('Bern', 'Bern');
    requests.get('Atlantis')?.error({ kind: 'not-found', message: 'weg' });
    expect(search.status()).toBe('success');
    expect(search.error()).toBeNull();
  });

  it('lehnt Eingaben nur aus Leerzeichen sichtbar ab', () => {
    search.search('     ');
    expect(search.status()).toBe('error');
    expect(search.error()?.kind).toBe('invalid-input');
    expect(requests.size).toBe(0);
  });

  it('bricht bei ungueltiger Eingabe die laufende Anfrage ab', () => {
    search.search('Bern');
    search.search(' ');
    answer('Bern', 'Bern');
    expect(search.status()).toBe('error');
    expect(search.weather()).toBeNull();
  });

  it('sucht mit getrimmter Eingabe', () => {
    search.search('  Bern  ');
    expect(requests.has('Bern')).toBeTrue();
  });

  it('bleibt nach einem Fehler benutzbar', () => {
    const fehler: WeatherError = { kind: 'network', message: 'offline' };
    search.search('Bern');
    requests.get('Bern')?.error(fehler);
    expect(search.error()).toEqual(fehler);

    search.search('Chur');
    answer('Chur', 'Chur');
    expect(search.status()).toBe('success');
    expect(search.error()).toBeNull();
  });
});
