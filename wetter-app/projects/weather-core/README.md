# weather-core

Gemeinsame Bibliothek der Apps `web` und `mobile`.

- `models/`: OpenWeather-Schema, internes Modell `Weather`, Fehler und Wetterlage
- `storage/`: SSR-sichere LocalStorage-Kapsel und `LastLocationStore`
- `weather/`: `WeatherService` (HTTP, Mapping, Fehler) und `WeatherSearch`
  (Zustand der Ortssuche, pro Komponente bereitgestellt)
- `ui/`: `wc-temperature-scale` und `wc-weather-icon`, reine Darstellung
- `weather-api.config.ts`: InjectionToken `WEATHER_API_CONFIG`
- `../styles/_sky.scss`: Farben nach Wetterlage als Sass-Mixin

Build und Test laufen aus dem Workspace-Root:

```bash
npm run build:lib
npm run test:lib
```
