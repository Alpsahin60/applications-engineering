// Vorlage. Zum Bauen der App diese Datei nach environment.ts und
// environment.development.ts kopieren.
//
// Regelfall: baseUrl zeigt auf den Proxy in server/. Der OpenWeather-Schluessel
// bleibt dann auf dem Server und kommt im Bundle nicht vor.
//
// Ohne Proxy (nur lokal ausprobieren, nie veroeffentlichen):
//   baseUrl: 'https://api.openweathermap.org/data/2.5/weather',
//   apiKey: '<eigener Schluessel>',

import type { WeatherApiConfig } from 'weather-core';

export const environment: { production: boolean; weather: WeatherApiConfig } = {
  production: true,
  weather: {
    baseUrl: '/api/weather',
    defaultQuery: 'Buchs,CH',
  },
};
