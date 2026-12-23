import { conditionOf, isNight, skyOf } from './weather-condition';

describe('weather-condition', () => {
  it('ordnet die Icon-Codes den Wetterlagen zu', () => {
    expect(conditionOf('01d')).toBe('clear');
    expect(conditionOf('02n')).toBe('few-clouds');
    expect(conditionOf('04d')).toBe('clouds');
    expect(conditionOf('09d')).toBe('rain');
    expect(conditionOf('11n')).toBe('thunder');
    expect(conditionOf('13d')).toBe('snow');
    expect(conditionOf('50d')).toBe('fog');
  });

  it('faellt bei unbekannten Codes auf Wolken zurueck', () => {
    expect(conditionOf('99x')).toBe('clouds');
    expect(conditionOf('')).toBe('clouds');
  });

  it('erkennt Tag und Nacht', () => {
    expect(isNight('01n')).toBeTrue();
    expect(isNight('01d')).toBeFalse();
  });

  it('waehlt die Himmelsfarbe nach Wetterlage und Tageszeit', () => {
    expect(skyOf('01d')).toBe('clear-day');
    expect(skyOf('02n')).toBe('clear-night');
    expect(skyOf('04d')).toBe('cloudy-day');
    expect(skyOf('10n')).toBe('rain');
    expect(skyOf('13d')).toBe('snow');
    expect(skyOf('13n')).toBe('cloudy-night');
    expect(skyOf('50n')).toBe('cloudy-night');
  });
});
