# Wetter

Aktuelles Wetter für Buchs SG und beliebige weitere Orte, auf Basis der
OpenWeather-API. Ein Angular-Workspace mit drei Projekten und einem Proxy:

- `weather-core`: gemeinsame Bibliothek mit Domain-Modell, Suche,
  Fehlerübersetzung und den Darstellungen für Temperatur und Wettersymbol
- `web`: Angular-Web-App
- `mobile`: Ionic-Variante auf derselben Bibliothek
- `server`: kleiner Node-Proxy, der den API-Schlüssel hält

## Voraussetzungen

- Node.js 22.15 oder neuer
- Chrome oder Chromium für die Unit-Tests
- ein kostenloser Schlüssel von [openweathermap.org](https://openweathermap.org)

## Einrichten

```bash
npm ci

# Schlüssel für den Proxy, danach in .env eintragen
cp .env.example .env

# Konfiguration der Apps
for app in web mobile; do
  dir=projects/$app/src/environments
  cp $dir/environment.example.ts $dir/environment.ts
  cp $dir/environment.example.ts $dir/environment.development.ts
done
```

`.env` und die kopierten `environment`-Dateien sind in `.gitignore` eingetragen.

## Starten

In zwei Terminals:

```bash
npm run start:api      # Proxy auf http://127.0.0.1:3000
npm start              # Web-App auf http://localhost:4200
```

`npm run start:mobile` startet statt der Web-App die Ionic-Variante. Der
Entwicklungsserver leitet `/api` an den Proxy weiter (`proxy.conf.json`).

## API-Schlüssel

> **Warnung:** Alles, was in `environment.ts` steht, landet im ausgelieferten
> JavaScript. Ein dort eingetragener API-Schlüssel ist für jede Besucherin und
> jeden Besucher lesbar, auch wenn die Datei nicht im Repository liegt.

Die Vorlage zeigt deshalb auf den Proxy in `server/`:

```
Browser  --/api/weather?q=Buchs-->  Proxy  --q, appid-->  api.openweathermap.org
```

Der Proxy übernimmt nur den Parameter `q`, kennt genau ein Ziel, speichert
Antworten zehn Minuten zwischen und begrenzt die Anfragen pro Minute. Er
kommt ohne zusätzliche Pakete aus. Es ist ein bewusst kleines Beispiel: Für den
öffentlichen Betrieb gehören TLS und eine Begrenzung pro Absender davor.

Im Produktivbetrieb muss `/api/weather` unter derselben Adresse erreichbar sein
wie die App. Sonst trägt man in `baseUrl` die volle Adresse des Proxys ein und
erlaubt dort den Ursprung per CORS.

Für einen schnellen lokalen Versuch geht es auch ohne Proxy: `baseUrl` auf die
OpenWeather-Adresse setzen und `apiKey` ergänzen. So gebaut nie veröffentlichen.

## Tests, Lint und Build

```bash
npm run test:ci        # Proxy, Bibliothek und beide Apps
npm run test:server    # nur der Proxy
npm run test:lib       # nur weather-core, ebenso test:web und test:mobile
npm run lint
npm run build          # Bibliothek, Web und Mobile
```

Findet Karma den Browser nicht, zeigt `CHROME_BIN` auf die Chrome-Datei.

## Architektur

```
projects/
  weather-core/   Modelle, WeatherService, WeatherSearch, Storage, UI-Bausteine
  web/            Web-App, konsumiert weather-core
  mobile/         Ionic-App, konsumiert weather-core
server/           Proxy vor OpenWeather
```

- `WeatherService` fragt `/data/2.5/weather` mit `units=metric` und `lang=de` ab
  und übersetzt die Antwort in das interne Modell `Weather`.
- HTTP-Fehler werden zu `WeatherError` mit deutscher Meldung. Die Oberfläche
  sieht nie einen `HttpErrorResponse`.
- `WeatherSearch` hält den Zustand der Suche für beide Apps. Eine neue Suche
  bricht die laufende per `switchMap` ab, damit eine verspätete Antwort nicht
  die neuere überschreibt.
- `LastLocationStore` merkt sich den letzten erfolgreich geladenen Ort im
  LocalStorage.
- Farben und Symbol folgen der Wetterlage (`skyOf`, `conditionOf`). Die Farben
  liegen einmal in `weather-core/styles/_sky.scss`.
- Voreingestellt ist `Buchs,CH`. OpenWeather liefert dafür Buchs SG.
