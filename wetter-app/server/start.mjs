import { createServer } from 'node:http';
import { erstelleProxy } from './wetter-proxy.mjs';

const port = Number(process.env.PORT ?? 3000);
// Standardmaessig nur lokal erreichbar; im Container HOST=0.0.0.0 setzen.
const host = process.env.HOST ?? '127.0.0.1';

let bearbeite;
try {
  bearbeite = erstelleProxy({ apiKey: process.env.OPENWEATHER_API_KEY });
} catch (grund) {
  console.error(`${grund.message} Vorlage: .env.example nach .env kopieren.`);
  process.exit(1);
}

createServer(bearbeite).listen(port, host, () => {
  console.log(`Wetter-Proxy auf http://${host}:${port}/api/weather`);
});
