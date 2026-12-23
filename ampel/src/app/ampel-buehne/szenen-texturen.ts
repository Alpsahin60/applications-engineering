// Alle Texturen der Szene entstehen zur Laufzeit auf einem Canvas. So braucht
// die 3D-Ansicht keine Bilddateien und keine externen Quellen.

/** Fester Startwert: Die Szene soll bei jedem Laden gleich aussehen. */
function zufallsfolge(startwert: number): () => number {
  let zustand = startwert;
  return () => {
    zustand = (zustand * 1664525 + 1013904223) >>> 0;
    return zustand / 4294967296;
  };
}

function zeichne(
  breite: number,
  hoehe: number,
  malen: (stift: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const leinwand = document.createElement('canvas');
  leinwand.width = breite;
  leinwand.height = hoehe;
  const stift = leinwand.getContext('2d');
  if (!stift) {
    throw new Error('Canvas 2D ist nicht verfuegbar.');
  }
  malen(stift);
  return leinwand;
}

function verlauf(
  stift: CanvasRenderingContext2D,
  strecke: readonly [number, number, number, number],
  stufen: readonly (readonly [number, string])[],
): CanvasGradient {
  const ergebnis = stift.createLinearGradient(...strecke);
  stufen.forEach(([stelle, farbe]) => ergebnis.addColorStop(stelle, farbe));
  return ergebnis;
}

function radial(
  groesse: number,
  stufen: readonly (readonly [number, string])[],
): HTMLCanvasElement {
  return zeichne(groesse, groesse, (stift) => {
    const mitte = groesse / 2;
    const licht = stift.createRadialGradient(mitte, mitte, 0, mitte, mitte, mitte);
    stufen.forEach(([stelle, farbe]) => licht.addColorStop(stelle, farbe));
    stift.fillStyle = licht;
    stift.fillRect(0, 0, groesse, groesse);
  });
}

/**
 * Unschaerfe wie bei offener Blende: pro Durchgang werden vier versetzte Kopien
 * gemittelt, jeder Durchgang ist gedreht und halb so weit. Nur vier auf einmal,
 * weil die 8 Bit pro Kanal bei kleineren Anteilen dunkle Farben verfaelschen.
 * ctx.filter waere kuerzer, fehlt aber in Safari.
 */
function unscharf(bild: HTMLCanvasElement, radius: number): HTMLCanvasElement {
  let ergebnis = bild;
  for (let durchgang = 0; durchgang < 3; durchgang++) {
    const quelle = ergebnis;
    const abstand = (radius * 0.6) / 2 ** durchgang;
    ergebnis = zeichne(bild.width, bild.height, (stift) => {
      stift.globalCompositeOperation = 'lighter';
      stift.globalAlpha = 0.25;
      for (let i = 0; i < 4; i++) {
        const winkel = (i / 4 + durchgang / 12) * Math.PI * 2;
        stift.drawImage(quelle, Math.cos(winkel) * abstand, Math.sin(winkel) * abstand);
      }
    });
  }
  return ergebnis;
}

const HIMMELSSTUFEN: readonly (readonly [number, string])[] = [
  [0, '#0b1430'],
  [0.38, '#20315a'],
  [0.62, '#50577e'],
  [0.79, '#a27880'],
  [0.91, '#e59f72'],
  [1, '#f3bd84'],
];

/** Himmel mit zwei Bergketten. */
export function himmelTextur(): HTMLCanvasElement {
  return zeichne(1024, 512, (stift) => {
    stift.fillStyle = verlauf(stift, [0, 0, 0, 448], HIMMELSSTUFEN);
    stift.fillRect(0, 0, 1024, 512);

    const kette = (basis: number, hub: number, startwert: number, farbe: string) => {
      const grat = gratlinie(startwert);
      const berge = zeichne(1024, 512, (berg) => {
        berg.fillStyle = farbe;
        berg.beginPath();
        berg.moveTo(0, 512);
        grat.forEach((hoehe, i) => berg.lineTo((i / (grat.length - 1)) * 1024, basis - hoehe * hub));
        berg.lineTo(1024, 512);
        berg.fill();
      });
      stift.drawImage(unscharf(berge, 2.5), 0, 0);
    };
    kette(430, 58, 3, '#7a657d');
    kette(440, 30, 11, '#4a4663');
  });
}

/** Berggrat durch wiederholtes Halbieren und Versetzen (Midpoint Displacement). */
function gratlinie(startwert: number): number[] {
  const zufall = zufallsfolge(startwert);
  let punkte = [0.5, 0.75, 0.35, 0.9, 0.45, 0.7, 0.4];
  let weite = 0.34;
  for (let stufe = 0; stufe < 5; stufe++) {
    punkte = punkte.flatMap((hoehe, i) =>
      i === punkte.length - 1
        ? [hoehe]
        : [hoehe, (hoehe + punkte[i + 1]) / 2 + (zufall() - 0.5) * weite],
    );
    weite *= 0.52;
  }
  return punkte;
}

/** Rundumbild fuer die Spiegelungen: derselbe Himmel, unten dunkler Boden. */
export function umgebungTextur(): HTMLCanvasElement {
  return zeichne(512, 256, (stift) => {
    stift.fillStyle = verlauf(stift, [0, 0, 0, 128], HIMMELSSTUFEN);
    stift.fillRect(0, 0, 512, 128);
    stift.fillStyle = verlauf(
      stift,
      [0, 128, 0, 256],
      [
        [0, '#3b3440'],
        [0.3, '#1b1c23'],
        [1, '#121318'],
      ],
    );
    stift.fillRect(0, 128, 512, 128);
    // Nur dort, wo die Sonne untergegangen ist, bleibt der Horizont warm.
    stift.fillStyle = verlauf(
      stift,
      [0, 0, 512, 0],
      [
        [0, 'rgba(24, 34, 66, 0)'],
        [0.12, 'rgba(24, 34, 66, 0.8)'],
        [0.5, 'rgba(24, 34, 66, 0.85)'],
        [0.62, 'rgba(24, 34, 66, 0)'],
        [1, 'rgba(24, 34, 66, 0)'],
      ],
    );
    stift.fillRect(0, 0, 512, 128);
  });
}

export function hausTextur(seite: 'links' | 'rechts'): HTMLCanvasElement {
  const zufall = zufallsfolge(seite === 'links' ? 7 : 23);
  const haeuser = zeichne(1000, 400, (stift) => {
    stift.scale(1000 / 300, 1000 / 300);
    let x = 0;
    while (x < 300) {
      const breite = 30 + zufall() * 34;
      const naehe = seite === 'links' ? 1 - x / 300 : x / 300;
      const hoehe = 28 + naehe * 44 + zufall() * 16;
      const oben = 116 - hoehe;
      stift.fillStyle = zufall() < 0.5 ? '#262840' : '#2e2f49';
      stift.beginPath();
      stift.moveTo(x, 120);
      stift.lineTo(x, oben + 9);
      stift.lineTo(x + breite / 2, oben);
      stift.lineTo(x + breite, oben + 9);
      stift.lineTo(x + breite, 120);
      stift.fill();
      for (let y = oben + 15; y < 106; y += 11) {
        for (let fx = x + 5; fx < x + breite - 6; fx += 8.5) {
          if (zufall() < 0.3) {
            stift.fillStyle = zufall() < 0.8 ? '#ffcf8f' : '#e3e6ff';
            stift.globalAlpha = 0.5 + zufall() * 0.5;
            stift.fillRect(fx, y, 3.6, 5.2);
            stift.globalAlpha = 1;
          }
        }
      }
      x += breite + (zufall() < 0.4 ? zufall() * 14 : 0);
    }
  });
  return unscharf(haeuser, 8);
}

export function asphaltTextur(): HTMLCanvasElement {
  const zufall = zufallsfolge(41);
  return zeichne(256, 256, (stift) => {
    stift.fillStyle = '#8a8a8a';
    stift.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9000; i++) {
      const ton = Math.round(70 + zufall() * 170);
      stift.fillStyle = `rgba(${ton}, ${ton}, ${ton}, 0.55)`;
      stift.fillRect(zufall() * 256, zufall() * 256, 1 + zufall() * 1.8, 1 + zufall() * 1.8);
    }
  });
}

/** Prismenraster der Streuscheibe, in der Mitte heller. */
export function linsenTextur(): HTMLCanvasElement {
  return zeichne(512, 512, (stift) => {
    stift.fillStyle = '#6f6f6f';
    stift.fillRect(0, 0, 512, 512);
    const abstand = 23;
    for (let reihe = 0; reihe * abstand * 0.866 < 540; reihe++) {
      for (let spalte = -1; spalte * abstand < 540; spalte++) {
        const x = spalte * abstand + (reihe % 2) * (abstand / 2);
        const y = reihe * abstand * 0.866;
        const zelle = stift.createRadialGradient(x, y, 0, x, y, abstand * 0.56);
        zelle.addColorStop(0, '#ffffff');
        zelle.addColorStop(0.55, '#d8d8d8');
        zelle.addColorStop(1, 'rgba(120, 120, 120, 0)');
        stift.fillStyle = zelle;
        stift.fillRect(x - abstand, y - abstand, abstand * 2, abstand * 2);
      }
    }
    const rand = stift.createRadialGradient(256, 256, 120, 256, 256, 256);
    rand.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rand.addColorStop(1, 'rgba(0, 0, 0, 0.55)');
    stift.fillStyle = rand;
    stift.fillRect(0, 0, 512, 512);
  });
}

export function rissTextur(): HTMLCanvasElement {
  const zufall = zufallsfolge(5);
  return zeichne(256, 256, (stift) => {
    stift.strokeStyle = 'rgba(214, 224, 236, 0.85)';
    stift.lineCap = 'round';
    for (let strahl = 0; strahl < 9; strahl++) {
      let winkel = (strahl / 9) * Math.PI * 2 + zufall() * 0.4;
      let x = 106;
      let y = 112;
      stift.lineWidth = 2.6;
      stift.beginPath();
      stift.moveTo(x, y);
      while (Math.hypot(x - 128, y - 128) < 116) {
        winkel += (zufall() - 0.5) * 0.7;
        x += Math.cos(winkel) * 17;
        y += Math.sin(winkel) * 17;
        stift.lineTo(x, y);
      }
      stift.stroke();
    }
  });
}

export function scheinTextur(): HTMLCanvasElement {
  return radial(256, [
    [0, 'rgba(255, 255, 255, 0.95)'],
    [0.16, 'rgba(255, 255, 255, 0.42)'],
    [0.38, 'rgba(255, 255, 255, 0.12)'],
    [0.7, 'rgba(255, 255, 255, 0.025)'],
    [1, 'rgba(255, 255, 255, 0)'],
  ]);
}

/** Unscharfer Lichtpunkt: gleichmaessige Scheibe mit leicht hellerem Rand. */
export function lichtpunktTextur(): HTMLCanvasElement {
  return radial(128, [
    [0, 'rgba(255, 255, 255, 0.55)'],
    [0.7, 'rgba(255, 255, 255, 0.62)'],
    [0.82, 'rgba(255, 255, 255, 0.8)'],
    [0.94, 'rgba(255, 255, 255, 0)'],
  ]);
}

export function unschaerfeTextur(): HTMLCanvasElement {
  return radial(128, [
    [0, 'rgba(0, 0, 0, 1)'],
    [1, 'rgba(0, 0, 0, 0)'],
  ]);
}

export function streifenTextur(): HTMLCanvasElement {
  const zufall = zufallsfolge(13);
  return zeichne(256, 1024, (stift) => {
    // Weicher Kern, zum Betrachter hin breiter.
    for (let y = 0; y < 1024; y++) {
      const laengs = Math.sin(Math.PI * (y / 1024) ** 0.8) ** 1.3;
      const breite = 52 + 60 * (y / 1024);
      stift.fillStyle = verlauf(
        stift,
        [128 - breite, 0, 128 + breite, 0],
        [
          [0, 'rgba(255, 255, 255, 0)'],
          [0.3, `rgba(255, 255, 255, ${(laengs * 0.3).toFixed(3)})`],
          [0.5, `rgba(255, 255, 255, ${(laengs * 0.8).toFixed(3)})`],
          [0.7, `rgba(255, 255, 255, ${(laengs * 0.3).toFixed(3)})`],
          [1, 'rgba(255, 255, 255, 0)'],
        ],
      );
      stift.fillRect(0, y, 256, 1);
    }
    // Koernung des Belags: trockene Stellen herausnehmen.
    stift.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 15000; i++) {
      stift.fillStyle = `rgba(0, 0, 0, ${(zufall() * 0.5).toFixed(3)})`;
      stift.fillRect(zufall() * 256, zufall() * 1024, 2 + zufall() * 3, 3 + zufall() * 8);
    }
  });
}
