/**
 * Hilfsfunktionen rund um die Notenskala: Eingaben lesen, Teilstriche fuer den
 * Massstab und die Umkehrung der Notenformel. Reine Funktionen ohne DOM.
 */

/** Tiefste genuegende Note der schweizerischen Skala. */
export const PASS_GRADE = 4;

export interface Tick {
  readonly value: number;
  /** Position auf dem Massstab in Prozent. */
  readonly position: number;
  readonly major: boolean;
}

/** Liest eine Punktezahl; Komma und Punkt sind als Dezimaltrennzeichen erlaubt. */
export function parsePoints(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) {
    return null;
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/**
 * Kleinste ganze Punktezahl, die mindestens die angegebene Note ergibt.
 *
 * Umkehrung der Notenformel: gerundet wird ab `Note - 0.05`, daraus folgt
 * `Punkte >= Maximum * (20 * Note - 21) / 100`.
 */
export function pointsForGrade(grade: number, pointsMaximum: number): number {
  const exact = (pointsMaximum * Math.round(20 * grade - 21)) / 100;
  // Bei gebrochenem Maximum kann die naechste ganze Zahl darueber liegen.
  return Math.min(pointsMaximum, Math.max(0, Math.ceil(exact - 1e-9)));
}

/** Teilstriche von 0 bis `max` mit runden Abstaenden und hoechstens zehn Zahlen. */
export function pointTicks(max: number): readonly Tick[] {
  const { major, minor } = tickSteps(max);
  const ticks: Tick[] = [];
  const count = Math.floor(max / minor + 1e-9);
  const minorsPerMajor = Math.round(major / minor);
  for (let i = 0; i <= count; i++) {
    const value = Number((i * minor).toPrecision(12));
    // Zahlen direkt vor dem Maximum weglassen, sonst ueberlappen die Beschriftungen.
    const collides = value !== max && max - value < major * 0.6;
    ticks.push({
      value,
      position: (value / max) * 100,
      major: value === max || (i % minorsPerMajor === 0 && !collides),
    });
  }
  if (ticks[ticks.length - 1].value !== max) {
    ticks.push({ value: max, position: 100, major: true });
  }
  return ticks;
}

function tickSteps(max: number): { major: number; minor: number } {
  const magnitude = 10 ** Math.floor(Math.log10(max / 10));
  for (const [factor, division] of [
    [1, 5],
    [2, 4],
    [5, 5],
    [10, 5],
  ]) {
    const major = factor * magnitude;
    if (max / major <= 10 + 1e-9) {
      return { major, minor: major / division };
    }
  }
  return { major: 10 * magnitude, minor: 2 * magnitude };
}

/** Teilstriche der Notenskala: jede Zehntelnote, ganze Noten beschriftet. */
export const GRADE_TICKS: readonly Tick[] = Array.from({ length: 51 }, (_, i) => ({
  value: (10 + i) / 10,
  position: i * 2,
  major: i % 10 === 0,
}));
