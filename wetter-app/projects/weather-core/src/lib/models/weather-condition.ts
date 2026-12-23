// Uebersetzt den Icon-Code von OpenWeather (z. B. "10n") in Begriffe, mit denen
// die UI Symbol und Himmelsfarbe waehlt. Codes: https://openweathermap.org/weather-conditions

export type WeatherCondition =
  | 'clear'
  | 'few-clouds'
  | 'clouds'
  | 'rain'
  | 'thunder'
  | 'snow'
  | 'fog';

export type WeatherSky =
  | 'clear-day'
  | 'clear-night'
  | 'cloudy-day'
  | 'cloudy-night'
  | 'rain'
  | 'thunder'
  | 'snow'
  | 'fog';

const CONDITION_BY_CODE: Readonly<Record<string, WeatherCondition>> = {
  '01': 'clear',
  '02': 'few-clouds',
  '03': 'clouds',
  '04': 'clouds',
  '09': 'rain',
  '10': 'rain',
  '11': 'thunder',
  '13': 'snow',
  '50': 'fog',
};

export function conditionOf(iconCode: string): WeatherCondition {
  return CONDITION_BY_CODE[iconCode.slice(0, 2)] ?? 'clouds';
}

export function isNight(iconCode: string): boolean {
  return iconCode.endsWith('n');
}

export function skyOf(iconCode: string): WeatherSky {
  const condition = conditionOf(iconCode);
  const night = isNight(iconCode);
  switch (condition) {
    case 'clear':
    case 'few-clouds':
      return night ? 'clear-night' : 'clear-day';
    case 'rain':
    case 'thunder':
      return condition;
    default:
      // Bewoelkung, Schnee und Nebel sehen nachts alle gleich dunkel aus.
      if (night) {
        return 'cloudy-night';
      }
      return condition === 'clouds' ? 'cloudy-day' : condition;
  }
}
