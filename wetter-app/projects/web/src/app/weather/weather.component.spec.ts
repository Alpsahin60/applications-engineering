import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { WEATHER_API_CONFIG } from 'weather-core';
import { WeatherComponent } from './weather.component';

describe('WeatherComponent', () => {
  let fixture: ComponentFixture<WeatherComponent>;
  let element: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      imports: [WeatherComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: WEATHER_API_CONFIG,
          useValue: { baseUrl: '/api/weather', defaultQuery: 'Buchs,CH' },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(WeatherComponent);
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  });

  function requestFor(query: string): TestRequest {
    return http.expectOne((r) => r.params.get('q') === query);
  }

  function response(name: string) {
    return {
      name,
      dt: 1781691795,
      weather: [{ id: 804, main: 'Clouds', description: 'bedeckt', icon: '04d' }],
      main: { temp: 8.4, feels_like: 6.1, humidity: 72 },
      wind: { speed: 2.1, deg: 33 },
      sys: { country: 'CH' },
      cod: 200,
    };
  }

  function submit(location: string): Event {
    const input = element.querySelector('input') as HTMLInputElement;
    input.value = location;
    input.dispatchEvent(new Event('input'));
    const event = new Event('submit', { bubbles: true, cancelable: true });
    element.querySelector('form')?.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  }

  it('sucht beim Absenden, ohne die Seite neu zu laden', () => {
    requestFor('Buchs,CH').flush(response('Buchs SG'));

    const event = submit('Bern');

    expect(event.defaultPrevented).toBeTrue();
    requestFor('Bern').flush(response('Bern'));
    fixture.detectChanges();
    expect(element.querySelector('h2')?.textContent).toContain('Bern');
  });

  it('bricht die aeltere Anfrage ab, sobald eine neue startet', () => {
    const erste = requestFor('Buchs,CH');
    submit('Bern');
    expect(erste.cancelled).toBeTrue();
    requestFor('Bern').flush(response('Bern'));
  });

  it('meldet eine leere Eingabe am Feld und setzt den Fokus dorthin', () => {
    requestFor('Buchs,CH').flush(response('Buchs SG'));
    document.body.appendChild(element);

    submit('    ');

    const input = element.querySelector('input') as HTMLInputElement;
    expect(element.querySelector('[role=alert]')?.textContent).toContain('mindestens zwei Zeichen');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(input);
    http.verify();
  });
});
