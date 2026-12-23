import { InjectionToken } from '@angular/core';
import { LampenAnsicht } from '../ampel-maschine/ampel-maschine';

export interface AmpelSzene {
  setzeLampen(lampen: readonly LampenAnsicht[]): void;
  /** versatz: Anteil der Breite, um den die Ampel aus der Mitte nach links rueckt. */
  setzeGroesse(breite: number, hoehe: number, versatz: number): void;
  setzeBewegung(erlaubt: boolean): void;
  starten(): void;
  anhalten(): void;
  entsorgen(): void;
}

export type SzenenFabrik = (leinwand: HTMLCanvasElement) => AmpelSzene;

// Der dynamische Import haelt three.js aus dem Start-Bundle heraus: geladen wird
// es erst, wenn die 3D-Ansicht wirklich gebraucht wird. Tests ersetzen den Lader.

export const SZENEN_LADER = new InjectionToken<() => Promise<SzenenFabrik>>('SZENEN_LADER', {
  providedIn: 'root',
  factory: () => async () => (await import('./ampel-szene')).erstelleAmpelSzene,
});
