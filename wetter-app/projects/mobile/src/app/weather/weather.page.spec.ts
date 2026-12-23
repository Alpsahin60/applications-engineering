import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { WEATHER_API_CONFIG } from 'weather-core';
import { WeatherPage } from './weather.page';

describe('WeatherPage', () => {
  let fixture: ComponentFixture<WeatherPage>;
  let element: HTMLElement;
  let http: HttpTestingController;

  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({
      imports: [WeatherPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideIonicAngular(),
        {
          provide: WEATHER_API_CONFIG,
          useValue: { baseUrl: '/api/weather', defaultQuery: 'Buchs,CH' },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(WeatherPage);
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  });

  function submit(location: string): Event {
    const input = element.querySelector('ion-input') as HTMLIonInputElement;
    input.value = location;
    input.dispatchEvent(new CustomEvent('ionInput', { detail: { value: location } }));
    const event = new Event('submit', { bubbles: true, cancelable: true });
    element.querySelector('form')?.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  }

  it('sucht beim Absenden, ohne die Seite neu zu laden', () => {
    const erste = http.expectOne((r) => r.params.get('q') === 'Buchs,CH');

    const event = submit('Bern');

    expect(event.defaultPrevented).toBeTrue();
    expect(erste.cancelled).toBeTrue();
    http.expectOne((r) => r.params.get('q') === 'Bern');
  });

  it('meldet eine Eingabe nur aus Leerzeichen am Feld', () => {
    submit('    ');
    const input = element.querySelector('ion-input') as HTMLIonInputElement;
    expect(input.errorText).toContain('mindestens zwei Zeichen');
    expect(input.classList).toContain('ng-invalid');
    expect(input.classList).toContain('ng-touched');
  });

  it('beschriftet das Eingabefeld', () => {
    const input = element.querySelector('ion-input') as HTMLIonInputElement;
    expect(input.label).toBe('Ort');
    expect(input.name).toBe('location');
  });
});
