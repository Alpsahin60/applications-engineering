// Kleiner Proxy vor OpenWeather. Er haelt den API-Schluessel auf dem Server:
// Der Browser kennt nur /api/weather, nie den Schluessel oder die Ziel-URL.
//
// Bewusst eng gehalten:
//   - fester Zielhost, nur der Parameter "q" wird uebernommen (kein offener Proxy)
//   - Cache und Obergrenze pro Minute schuetzen das Kontingent des Schluessels
//   - keine Abhaengigkeiten ausser Node

const ZIEL = 'https://api.openweathermap.org/data/2.5/weather';
const PFAD = '/api/weather';
const MAX_LAENGE = 100;
const CACHE_MS = 10 * 60 * 1000;
const MAX_CACHE = 500;
const TIMEOUT_MS = 8000;
const DURCHGEREICHT = new Set([200, 404, 429]);

export function erstelleProxy({
  apiKey,
  fetchImpl = fetch,
  jetzt = Date.now,
  maxProMinute = 50,
}) {
  if (!apiKey) {
    throw new Error('OPENWEATHER_API_KEY fehlt.');
  }

  const cache = new Map();
  let fensterStart = 0;
  let anfragen = 0;

  function kontingentFrei() {
    if (jetzt() - fensterStart >= 60_000) {
      fensterStart = jetzt();
      anfragen = 0;
    }
    anfragen += 1;
    return anfragen <= maxProMinute;
  }

  async function wetterFuer(ort) {
    const schluessel = ort.toLowerCase();
    const treffer = cache.get(schluessel);
    if (treffer && jetzt() - treffer.zeit < CACHE_MS) {
      return { status: 200, inhalt: treffer.inhalt };
    }
    if (!kontingentFrei()) {
      return fehler(429, 'Zu viele Anfragen.');
    }

    const url = new URL(ZIEL);
    url.search = new URLSearchParams({ q: ort, units: 'metric', lang: 'de', appid: apiKey });
    try {
      const antwort = await fetchImpl(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (!DURCHGEREICHT.has(antwort.status)) {
        // 401 u. ae. betreffen den Schluessel des Servers, nicht den Aufrufer.
        console.error(`OpenWeather antwortet mit Status ${antwort.status}`);
        return fehler(502, 'Wetterdienst nicht verfuegbar.');
      }
      if (antwort.status !== 200) {
        return fehler(antwort.status, 'Keine Wetterdaten.');
      }
      const inhalt = await antwort.json();
      cache.delete(schluessel);
      cache.set(schluessel, { zeit: jetzt(), inhalt });
      if (cache.size > MAX_CACHE) {
        cache.delete(cache.keys().next().value);
      }
      return { status: 200, inhalt };
    } catch (grund) {
      // Nur den Namen protokollieren: die URL in der Meldung enthielte den Schluessel.
      console.error(`OpenWeather nicht erreichbar (${grund?.name ?? 'Fehler'})`);
      return fehler(502, 'Wetterdienst nicht verfuegbar.');
    }
  }

  return async function bearbeite(anfrage, antwort) {
    // URL.parse statt new URL: ein kaputter Pfad wie "//" darf den Prozess
    // nicht mit einer unbehandelten Ausnahme beenden.
    const url = URL.parse(anfrage.url, 'http://localhost');
    if (url?.pathname !== PFAD) {
      return sende(antwort, fehler(404, 'Unbekannter Pfad.'));
    }
    if (anfrage.method !== 'GET') {
      antwort.setHeader('Allow', 'GET');
      return sende(antwort, fehler(405, 'Nur GET ist erlaubt.'));
    }
    const ort = url.searchParams.get('q')?.trim() ?? '';
    if (ort.length < 2 || ort.length > MAX_LAENGE) {
      return sende(antwort, fehler(400, 'Parameter q fehlt oder ist ungueltig.'));
    }
    return sende(antwort, await wetterFuer(ort));
  };
}

function fehler(status, meldung) {
  return { status, inhalt: { message: meldung } };
}

function sende(antwort, { status, inhalt }) {
  antwort.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': status === 200 ? 'private, max-age=300' : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  antwort.end(JSON.stringify(inhalt));
}
