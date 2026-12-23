// Geometrie der Temperaturskala, getrennt von der Darstellung und damit ohne
// DOM testbar. Die Skala zeigt immer denselben Ausschnitt rund um die
// gemessene Temperatur; diese steht deshalb fest auf halber Hoehe.

export const SCALE_HALF_RANGE = 12;

export interface ScaleTick {
  readonly degrees: number;
  /** Abstand vom oberen Rand in Prozent. */
  readonly offset: number;
  readonly labelled: boolean;
}

export function scaleOffset(degrees: number, center: number): number {
  const offset = ((center + SCALE_HALF_RANGE - degrees) / (2 * SCALE_HALF_RANGE)) * 100;
  return Math.min(100, Math.max(0, offset));
}

export function scaleTicks(center: number): readonly ScaleTick[] {
  const ticks: ScaleTick[] = [];
  const first = Math.ceil(center - SCALE_HALF_RANGE);
  const last = Math.floor(center + SCALE_HALF_RANGE);
  for (let degrees = first; degrees <= last; degrees++) {
    ticks.push({
      // Math.ceil liefert fuer Werte zwischen -1 und 0 ein negatives Null.
      degrees: degrees + 0,
      offset: scaleOffset(degrees, center),
      labelled: degrees % 5 === 0,
    });
  }
  return ticks;
}
