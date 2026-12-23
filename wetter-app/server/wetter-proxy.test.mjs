import assert from 'node:assert/strict';
import { createServer, request } from 'node:http';
import { after, beforeEach, mock, test } from 'node:test';
import { erstelleProxy } from './wetter-proxy.mjs';

const KEY = 'geheimer-testschluessel';
const offen = [];
let aufrufe;

beforeEach(() => {
  aufrufe = [];
  mock.method(console, 'error', () => undefined);
});

after(() => offen.forEach((server) => server.close()));

async function starte(optionen = {}) {
  const server = createServer(
    erstelleProxy({
      apiKey: KEY,
      fetchImpl: async (url) => {
        aufrufe.push(url);
        return Response.json({ name: 'Buchs SG' });
      },
      ...optionen,
    }),
  );
  await new Promise((bereit) => server.listen(0, '127.0.0.1', bereit));
  offen.push(server);
  return `http://127.0.0.1:${server.address().port}`;
}

test('ergaenzt den Schluessel serverseitig und gibt ihn nie zurueck', async () => {
  const basis = await starte();
  const antwort = await fetch(`${basis}/api/weather?q=Buchs,CH&appid=fremd&units=imperial`);
  const text = await antwort.text();

  assert.equal(antwort.status, 200);
  assert.equal(aufrufe[0].host, 'api.openweathermap.org');
  assert.equal(aufrufe[0].searchParams.get('appid'), KEY);
  assert.equal(aufrufe[0].searchParams.get('units'), 'metric');
  assert.ok(!text.includes(KEY));
});

test('beantwortet denselben Ort aus dem Cache, bis er veraltet', async () => {
  let zeit = 1_000_000;
  const basis = await starte({ jetzt: () => zeit });
  await fetch(`${basis}/api/weather?q=Buchs`);
  await fetch(`${basis}/api/weather?q=BUCHS`);
  assert.equal(aufrufe.length, 1);
  zeit += 11 * 60 * 1000;
  await fetch(`${basis}/api/weather?q=Buchs`);
  assert.equal(aufrufe.length, 2);
});

test('begrenzt die Anfragen pro Minute', async () => {
  const basis = await starte({ maxProMinute: 1 });
  assert.equal((await fetch(`${basis}/api/weather?q=Bern`)).status, 200);
  assert.equal((await fetch(`${basis}/api/weather?q=Chur`)).status, 429);
});

test('lehnt fremde Pfade, Methoden und ungueltige Orte ab', async () => {
  const basis = await starte();
  assert.equal((await fetch(`${basis}/anderes`)).status, 404);
  assert.equal((await fetch(`${basis}/api/weather?q=Bern`, { method: 'POST' })).status, 405);
  assert.equal((await fetch(`${basis}/api/weather?q=%20%20`)).status, 400);
  assert.equal((await fetch(`${basis}/api/weather?q=${'x'.repeat(101)}`)).status, 400);
  assert.equal(aufrufe.length, 0);
});

test('uebersteht einen ungueltigen Pfad', async () => {
  const { port } = new URL(await starte());
  const status = await new Promise((fertig, abbruch) => {
    request({ host: '127.0.0.1', port, path: '//' }, (antwort) => {
      antwort.resume();
      fertig(antwort.statusCode);
    })
      .on('error', abbruch)
      .end();
  });
  assert.equal(status, 404);
});

test('reicht 404 durch, verbirgt aber Probleme mit dem Schluessel', async () => {
  const nichtGefunden = await starte({ fetchImpl: async () => new Response('{}', { status: 404 }) });
  const gesperrt = await starte({ fetchImpl: async () => new Response('{}', { status: 401 }) });
  assert.equal((await fetch(`${nichtGefunden}/api/weather?q=Atlantis`)).status, 404);
  assert.equal((await fetch(`${gesperrt}/api/weather?q=Bern`)).status, 502);
});

test('meldet Netzwerkfehler als 502, ohne den Schluessel zu protokollieren', async () => {
  const basis = await starte({
    fetchImpl: async (url) => {
      throw new TypeError(`fetch failed: ${url}`);
    },
  });
  assert.equal((await fetch(`${basis}/api/weather?q=Bern`)).status, 502);
  const protokoll = console.error.mock.calls.map((aufruf) => aufruf.arguments.join(' ')).join();
  assert.ok(!protokoll.includes(KEY));
});

test('startet nicht ohne Schluessel', () => {
  assert.throws(() => erstelleProxy({ apiKey: '' }), /OPENWEATHER_API_KEY/);
});
