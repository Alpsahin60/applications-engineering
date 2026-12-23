import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  EquirectangularReflectionMapping,
  ExtrudeGeometry,
  FogExp2,
  Group,
  HemisphereLight,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PMREMGenerator,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  SRGBColorSpace,
  Scene,
  Shape,
  SphereGeometry,
  SpotLight,
  Sprite,
  SpriteMaterial,
  Texture,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LampenAnsicht } from '../ampel-maschine/ampel-maschine';
import { LampenFarbe, lampeLeuchtet } from '../lampe/lampe.types';
import {
  asphaltTextur,
  hausTextur,
  himmelTextur,
  lichtpunktTextur,
  linsenTextur,
  rissTextur,
  scheinTextur,
  streifenTextur,
  umgebungTextur,
  unschaerfeTextur,
} from './szenen-texturen';
import { AmpelSzene, SzenenFabrik } from './szenen-lader';

// Eine Strasse kurz nach Sonnenuntergang. Die Szene kennt nur LampenAnsicht[]
// und zeichnet, was der Zustandsautomat vorgibt; sie entscheidet nichts selbst.
// Masse in Metern, die Ampel ist zugunsten der Lesbarkeit etwas zu gross.

const LICHTFARBE: Readonly<Record<LampenFarbe, number>> = {
  rot: 0xff2410,
  gelb: 0xffa200,
  gruen: 0x12e08a,
};

// Gruen wirkt bei gleicher Leistung heller und wuerde sonst ausfressen.
const LEISTUNG: Readonly<Record<LampenFarbe, number>> = { rot: 1, gelb: 0.85, gruen: 0.68 };

const LAMPEN_HOEHE: Readonly<Record<LampenFarbe, number>> = {
  rot: 3.26,
  gelb: 2.56,
  gruen: 1.86,
};

const LINSEN_RADIUS = 0.27;
const KAMERA_ORT = new Vector3(1.15, 0.95, 6.6);
const KAMERA_ZIEL = new Vector3(0, 1.95, 0);
// Zeitkonstanten in Sekunden: das Licht kommt schneller, als es verglimmt.
const AUFLEUCHTEN = 0.05;
const VERGLIMMEN = 0.11;

interface Leuchte {
  readonly linse: MeshStandardMaterial;
  readonly schein: SpriteMaterial;
  readonly streifen: MeshBasicMaterial;
  readonly nahlicht: PointLight;
  readonly kegel: SpotLight;
  readonly riss: Object3D;
  readonly leistung: number;
  ziel: number;
  helligkeit: number;
}

export const erstelleAmpelSzene: SzenenFabrik = (leinwand) => new DaemmerungsSzene(leinwand);

class DaemmerungsSzene implements AmpelSzene {
  private readonly renderer: WebGLRenderer;
  private readonly szene = new Scene();
  private readonly kamera = new PerspectiveCamera(40, 1, 0.1, 160);
  private readonly umgebung: WebGLRenderTarget;
  private readonly leuchten: Record<LampenFarbe, Leuchte>;

  private laeuft = false;
  private bewegung = true;
  private letzteZeit = 0;
  private fahrt = 0;

  constructor(leinwand: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas: leinwand, antialias: true });
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.szene.fog = new FogExp2(0x4a4a63, 0.022);

    this.umgebung = this.baueSpiegelung();
    this.baueUmgebung();
    this.baueMast();
    this.leuchten = {
      rot: this.baueLeuchte('rot'),
      gelb: this.baueLeuchte('gelb'),
      gruen: this.baueLeuchte('gruen'),
    };
    this.kameraStellen();
  }

  setzeLampen(lampen: readonly LampenAnsicht[]): void {
    for (const { farbe, an, defekt } of lampen) {
      const leuchte = this.leuchten[farbe];
      leuchte.ziel = lampeLeuchtet(an, defekt) ? 1 : 0;
      leuchte.riss.visible = defekt;
    }
    this.standbildZeichnen();
  }

  setzeGroesse(breite: number, hoehe: number, versatz: number): void {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.setSize(breite, hoehe, false);
    this.kamera.aspect = breite / hoehe;
    // Hochformat: weiter oeffnen, sonst schneidet der schmale Rand die Tafel an.
    this.kamera.fov = this.kamera.aspect < 0.8 ? 46 : 40;
    this.kamera.setViewOffset(breite, hoehe, breite * versatz, 0, breite, hoehe);
    this.kamera.updateProjectionMatrix();
    this.standbildZeichnen();
  }

  setzeBewegung(erlaubt: boolean): void {
    this.bewegung = erlaubt;
    if (this.laeuft) {
      this.schleifeSetzen();
    }
  }

  starten(): void {
    if (this.laeuft) {
      return;
    }
    this.laeuft = true;
    this.schleifeSetzen();
  }

  anhalten(): void {
    this.laeuft = false;
    this.renderer.setAnimationLoop(null);
  }

  entsorgen(): void {
    this.anhalten();
    this.szene.traverse((objekt) => {
      if (objekt instanceof Mesh || objekt instanceof Sprite) {
        objekt.geometry.dispose();
        materialEntsorgen(objekt.material);
      }
    });
    this.umgebung.dispose();
    this.renderer.dispose();
  }

  private schleifeSetzen(): void {
    if (!this.bewegung) {
      // Ruhiges Bild: keine Schleife, gezeichnet wird nur bei einer Aenderung.
      this.renderer.setAnimationLoop(null);
      this.standbildZeichnen();
      return;
    }
    this.letzteZeit = 0;
    this.renderer.setAnimationLoop((zeit) => this.bild(zeit));
  }

  private bild(zeit: number): void {
    const sekunden = zeit / 1000;
    const delta = this.letzteZeit === 0 ? 0 : Math.min(0.1, sekunden - this.letzteZeit);
    this.letzteZeit = sekunden;
    this.fahrt += delta;

    for (const leuchte of Object.values(this.leuchten)) {
      const traegheit = leuchte.ziel > leuchte.helligkeit ? AUFLEUCHTEN : VERGLIMMEN;
      leuchte.helligkeit += (leuchte.ziel - leuchte.helligkeit) * (1 - Math.exp(-delta / traegheit));
      helligkeitAnwenden(leuchte);
    }
    this.kameraStellen();
    this.renderer.render(this.szene, this.kamera);
  }

  private standbildZeichnen(): void {
    if (this.bewegung || !this.laeuft) {
      return;
    }
    for (const leuchte of Object.values(this.leuchten)) {
      leuchte.helligkeit = leuchte.ziel;
      helligkeitAnwenden(leuchte);
    }
    this.renderer.render(this.szene, this.kamera);
  }

  // Langsames Schweben auf engem Raum, eine Runde dauert rund eine Minute.
  private kameraStellen(): void {
    this.kamera.position.set(
      KAMERA_ORT.x + Math.sin(this.fahrt * 0.11) * 0.38,
      KAMERA_ORT.y + Math.sin(this.fahrt * 0.073) * 0.09,
      KAMERA_ORT.z + Math.cos(this.fahrt * 0.087) * 0.16,
    );
    this.kamera.lookAt(KAMERA_ZIEL);
  }

  // Himmel als Umgebungslicht: gibt Lack, Glas und feuchtem Belag etwas zu spiegeln.
  private baueSpiegelung(): WebGLRenderTarget {
    const himmel = farbig(umgebungTextur());
    himmel.mapping = EquirectangularReflectionMapping;
    const generator = new PMREMGenerator(this.renderer);
    const umgebung = generator.fromEquirectangular(himmel);
    generator.dispose();
    himmel.dispose();
    this.szene.environment = umgebung.texture;
    this.szene.environmentIntensity = 0.85;
    return umgebung;
  }

  private baueUmgebung(): void {
    // Blaues Himmelslicht von oben, das letzte Abendrot als Kante von hinten.
    this.szene.add(new HemisphereLight(0x7088c0, 0x1b1a1f, 0.6));
    const abendrot = new DirectionalLight(0xffa066, 2.4);
    abendrot.position.set(-7, 3.2, -9);
    this.szene.add(abendrot);
    const himmel = new DirectionalLight(0x9db4e8, 0.9);
    himmel.position.set(5, 6, 7);
    this.szene.add(himmel);

    const hintergrund = new Mesh(
      new PlaneGeometry(150, 75),
      new MeshBasicMaterial({ map: farbig(himmelTextur()), fog: false }),
    );
    hintergrund.position.set(0, 29, -75);
    this.szene.add(hintergrund);

    this.baueStrasse();
    this.baueHaeuser();
    this.baueLichterDerStadt();
  }

  private baueStrasse(): void {
    const koernung = kachelbar(new CanvasTexture(asphaltTextur()), 26);
    const asphalt = new Mesh(
      new PlaneGeometry(90, 90),
      new MeshStandardMaterial({
        color: 0x24272d,
        roughness: 0.62,
        roughnessMap: koernung,
        bumpMap: koernung,
        bumpScale: 1.1,
      }),
    );
    asphalt.rotation.x = -Math.PI / 2;
    asphalt.position.z = -30;
    this.szene.add(asphalt);

    // Trottoir links, darauf steht der Mast.
    const trottoir = new Mesh(
      new RoundedBoxGeometry(40, 0.24, 80, 2, 0.05),
      new MeshStandardMaterial({ color: 0x4b4e54, roughness: 0.9, bumpMap: koernung }),
    );
    trottoir.position.set(-19.55, 0, -32);
    this.szene.add(trottoir);

    const markierung = new MeshStandardMaterial({
      color: 0xb9bcc0,
      roughness: 0.7,
      bumpMap: koernung,
    });
    const haltebalken = new Mesh(new PlaneGeometry(4.2, 0.5), markierung);
    haltebalken.rotation.x = -Math.PI / 2;
    haltebalken.position.set(2.75, 0.006, 1.5);
    this.szene.add(haltebalken);
    for (let i = 0; i < 9; i++) {
      const strich = new Mesh(new PlaneGeometry(0.15, 3), markierung);
      strich.rotation.x = -Math.PI / 2;
      strich.position.set(5, 0.006, 1.5 - i * 6);
      this.szene.add(strich);
    }
  }

  private baueHaeuser(): void {
    // Zwei flache Haeuserzeilen in der Tiefe genuegen, die Unschaerfe der
    // Texturen laesst sie wie ausserhalb der Schaerfeebene wirken.
    for (const [seite, x] of [
      ['links', -17],
      ['rechts', 24],
    ] as const) {
      const zeile = new Mesh(
        new PlaneGeometry(30, 12),
        new MeshBasicMaterial({ map: farbig(hausTextur(seite)), transparent: true, fog: false }),
      );
      zeile.position.set(x, 5.4, -38);
      this.szene.add(zeile);
    }
  }

  private baueLichterDerStadt(): void {
    const punkt = farbig(lichtpunktTextur());
    const spiegelbild = farbig(streifenTextur());
    const pfostenLack = new MeshStandardMaterial({ color: 0x2a2c3a, roughness: 0.8 });
    const lichter: readonly (readonly [number, number, number, number, number, number])[] = [
      // x, y, z, Groesse, Farbe, Deckkraft
      // Strassenlampen, in die Tiefe kleiner werdend
      [9.4, 5.9, -17, 1.1, 0xffc27a, 0.95],
      [9.4, 5.8, -27, 1.15, 0xffc27a, 0.9],
      [9.4, 5.7, -39, 1.2, 0xffbf74, 0.85],
      [9.4, 5.6, -53, 1.25, 0xffbb70, 0.8],
      [-1.8, 5.6, -53, 1.25, 0xffbb70, 0.8],
      [-2.6, 5.8, -36, 1.15, 0xffbf74, 0.85],
      // Gegenverkehr und ein Wagen vor uns
      [6.4, 0.8, -40, 0.85, 0xfff1d6, 0.9],
      [7.9, 0.8, -40, 0.85, 0xfff1d6, 0.9],
      [2.4, 0.85, -31, 0.6, 0xff3a28, 0.85],
      [3.7, 0.85, -31, 0.6, 0xff3a28, 0.85],
    ];
    for (const [x, y, z, groesse, farbe, deckkraft] of lichter) {
      const licht = new Sprite(
        new SpriteMaterial({
          map: punkt,
          color: farbe,
          opacity: deckkraft,
          blending: AdditiveBlending,
          depthWrite: false,
          fog: false,
        }),
      );
      licht.position.set(x, y, z);
      licht.scale.setScalar(groesse);
      this.szene.add(licht);

      if (y > 2) {
        const pfosten = new Mesh(new CylinderGeometry(0.05, 0.08, y, 12), pfostenLack);
        pfosten.position.set(x, y / 2, z - 0.1);
        this.szene.add(pfosten);
      }
      // Nur Lichter ueber der Fahrbahn spiegeln sich im feuchten Belag.
      if (x > 1) {
        const spiegelung = new Mesh(
          new PlaneGeometry(groesse * 1.5, 17),
          new MeshBasicMaterial({
            map: spiegelbild,
            color: farbe,
            opacity: deckkraft * 0.3,
            transparent: true,
            blending: AdditiveBlending,
            depthWrite: false,
            fog: false,
          }),
        );
        spiegelung.rotation.x = -Math.PI / 2;
        spiegelung.position.set(x - (x - KAMERA_ORT.x) * 0.18, 0.012, z + 9);
        spiegelung.rotation.z = Math.atan2(x - KAMERA_ORT.x, KAMERA_ORT.z - z);
        this.szene.add(spiegelung);
      }
    }
  }

  private baueMast(): void {
    const lack = new MeshStandardMaterial({ color: 0x1a1d21, roughness: 0.42, metalness: 0.25 });

    const mast = new Mesh(
      new CylinderGeometry(0.075, 0.075, 3.4, 32),
      new MeshStandardMaterial({ color: 0x5c636c, roughness: 0.45, metalness: 0.7 }),
    );
    mast.position.set(0, 1.7, -0.3);
    const sockel = new Mesh(new CylinderGeometry(0.14, 0.17, 0.35, 32), lack);
    sockel.position.set(0, 0.29, -0.3);
    this.szene.add(mast, sockel);

    // Kontrastblende: schwarze Tafel mit weissem Rand.
    const rand = new Mesh(
      tafelGeometrie(1.16, 2.52, 0.2, 0.03),
      new MeshStandardMaterial({ color: 0xd9dcdf, roughness: 0.55 }),
    );
    rand.position.set(0, 2.56, -0.16);
    const blende = new Mesh(
      tafelGeometrie(1.05, 2.41, 0.155, 0.03),
      new MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.6 }),
    );
    blende.position.set(0, 2.56, -0.145);
    this.szene.add(rand, blende);

    for (const hoehe of Object.values(LAMPEN_HOEHE)) {
      const kammer = new Mesh(new RoundedBoxGeometry(0.72, 0.68, 0.3, 4, 0.06), lack);
      kammer.position.set(0, hoehe, 0);
      this.szene.add(kammer);
    }
    const schatten = new Mesh(
      new PlaneGeometry(1.1, 0.8),
      new MeshBasicMaterial({
        map: scheinTexturSchwarz(),
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    );
    schatten.rotation.x = -Math.PI / 2;
    schatten.position.set(0, 0.125, -0.3);
    this.szene.add(schatten);
  }

  private baueLeuchte(farbe: LampenFarbe): Leuchte {
    const lichtfarbe = new Color(LICHTFARBE[farbe]);
    const gruppe = new Group();
    gruppe.position.set(0, LAMPEN_HOEHE[farbe], 0.15);
    this.szene.add(gruppe);

    const linse = new MeshStandardMaterial({
      color: lichtfarbe.clone().multiplyScalar(0.09),
      emissive: lichtfarbe,
      emissiveIntensity: 0,
      emissiveMap: farbig(linsenTextur()),
      bumpMap: new CanvasTexture(linsenTextur()),
      bumpScale: 1.2,
      roughness: 0.22,
    });
    gruppe.add(new Mesh(linsenGeometrie(), linse));

    const ring = new Mesh(
      new CylinderGeometry(LINSEN_RADIUS + 0.03, LINSEN_RADIUS + 0.03, 0.05, 64, 1, true),
      new MeshStandardMaterial({ color: 0x0d0f11, roughness: 0.5, side: DoubleSide }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.z = 0.02;
    const schute = new Mesh(
      schutenGeometrie(),
      new MeshStandardMaterial({ color: 0x1c1f23, roughness: 0.55, side: DoubleSide }),
    );
    gruppe.add(ring, schute);

    const riss = new Mesh(
      new PlaneGeometry(LINSEN_RADIUS * 1.9, LINSEN_RADIUS * 1.9),
      new MeshBasicMaterial({
        map: farbig(rissTextur()),
        transparent: true,
        depthWrite: false,
      }),
    );
    riss.position.z = 0.1;
    riss.visible = false;
    gruppe.add(riss);

    const schein = new SpriteMaterial({
      map: farbig(scheinTextur()),
      color: lichtfarbe,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const scheinbild = new Sprite(schein);
    scheinbild.position.z = 0.35;
    scheinbild.scale.setScalar(2.3);
    gruppe.add(scheinbild);

    // Nahlicht faerbt Schute und Gehaeuse, der Kegel trifft Strasse und Trottoir.
    const nahlicht = new PointLight(lichtfarbe, 0, 3.2, 1.8);
    nahlicht.position.set(0, -0.04, 0.26);
    const kegel = new SpotLight(lichtfarbe, 0, 16, 0.72, 1, 1.5);
    kegel.position.set(0, 0, 0.3);
    kegel.target.position.set(0.7, -LAMPEN_HOEHE[farbe], 2.3);
    gruppe.add(nahlicht, kegel, kegel.target);

    return {
      linse,
      schein,
      streifen: this.baueStreifen(farbe, lichtfarbe),
      nahlicht,
      kegel,
      riss,
      leistung: LEISTUNG[farbe],
      ziel: 0,
      helligkeit: 0,
    };
  }

  /**
   * Spiegelung auf dem feuchten Belag. Bei flachem Blick zieht rauer Asphalt ein
   * Licht zu einem Streifen Richtung Betrachter; ein liegendes Rechteck mit
   * koernigem Verlauf bildet das ohne zweiten Renderdurchgang nach.
   */
  private baueStreifen(farbe: LampenFarbe, lichtfarbe: Color): MeshBasicMaterial {
    const material = new MeshBasicMaterial({
      map: farbig(streifenTextur()),
      color: lichtfarbe,
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const laenge = 4.4;
    const streifen = new Mesh(new PlaneGeometry(1.05, laenge), material);
    const richtung = Math.atan2(KAMERA_ORT.x, KAMERA_ORT.z);
    const drehpunkt = new Group();
    drehpunkt.rotation.y = richtung;
    // Rot haengt am hoechsten, seine Spiegelung liegt deshalb am naechsten.
    const beginn = { rot: 0.35, gelb: 0.15, gruen: 0 }[farbe];
    streifen.rotation.x = -Math.PI / 2;
    streifen.position.set(0, 0.135, beginn + laenge / 2);
    drehpunkt.add(streifen);
    this.szene.add(drehpunkt);
    return material;
  }
}

function helligkeitAnwenden(leuchte: Leuchte): void {
  const h = leuchte.helligkeit * leuchte.leistung;
  leuchte.linse.emissiveIntensity = 2.6 * h;
  leuchte.schein.opacity = 0.62 * h;
  leuchte.streifen.opacity = 0.6 * h;
  leuchte.nahlicht.intensity = 1.7 * h;
  leuchte.kegel.intensity = 46 * h;
}

function materialEntsorgen(material: Material | Material[]): void {
  for (const einzelnes of Array.isArray(material) ? material : [material]) {
    for (const wert of Object.values(einzelnes)) {
      if (wert instanceof Texture) {
        wert.dispose();
      }
    }
    einzelnes.dispose();
  }
}

function farbig(leinwand: HTMLCanvasElement): CanvasTexture {
  const textur = new CanvasTexture(leinwand);
  textur.colorSpace = SRGBColorSpace;
  return textur;
}

function scheinTexturSchwarz(): CanvasTexture {
  return farbig(unschaerfeTextur());
}

function kachelbar(textur: CanvasTexture, wiederholungen: number): CanvasTexture {
  textur.wrapS = RepeatWrapping;
  textur.wrapT = RepeatWrapping;
  textur.repeat.set(wiederholungen, wiederholungen);
  textur.anisotropy = 8;
  return textur;
}

function tafelGeometrie(breite: number, hoehe: number, radius: number, tiefe: number): BufferGeometry {
  const x = breite / 2;
  const y = hoehe / 2;
  const form = new Shape();
  form.moveTo(-x + radius, -y);
  form.lineTo(x - radius, -y);
  form.quadraticCurveTo(x, -y, x, -y + radius);
  form.lineTo(x, y - radius);
  form.quadraticCurveTo(x, y, x - radius, y);
  form.lineTo(-x + radius, y);
  form.quadraticCurveTo(-x, y, -x, y - radius);
  form.lineTo(-x, -y + radius);
  form.quadraticCurveTo(-x, -y, -x + radius, -y);
  return new ExtrudeGeometry(form, { depth: tiefe, bevelEnabled: false, curveSegments: 12 });
}

/** Flache Kugelkappe, deren UV von vorne projiziert sind statt um den Pol zu laufen. */
function linsenGeometrie(): BufferGeometry {
  const kugelRadius = 0.5;
  const oeffnung = Math.asin(LINSEN_RADIUS / kugelRadius);
  const geometrie = new SphereGeometry(kugelRadius, 64, 20, 0, Math.PI * 2, 0, oeffnung);
  geometrie.rotateX(Math.PI / 2);
  geometrie.translate(0, 0, -kugelRadius * Math.cos(oeffnung) + 0.005);
  const ort = geometrie.getAttribute('position');
  const uv = new Float32Array(ort.count * 2);
  for (let i = 0; i < ort.count; i++) {
    uv[i * 2] = ort.getX(i) / (2 * LINSEN_RADIUS) + 0.5;
    uv[i * 2 + 1] = ort.getY(i) / (2 * LINSEN_RADIUS) + 0.5;
  }
  geometrie.setAttribute('uv', new BufferAttribute(uv, 2));
  return geometrie;
}

/** Schute (Blendschutz): ein Rohrstueck, oben lang und nach unten schraeg gekuerzt. */
function schutenGeometrie(): BufferGeometry {
  const radius = LINSEN_RADIUS + 0.035;
  const laenge = 0.42;
  const bogen = Math.PI * 1.5;
  const geometrie = new CylinderGeometry(radius, radius, laenge, 64, 8, true, -bogen / 2, bogen);
  geometrie.rotateX(Math.PI / 2);
  const ort = geometrie.getAttribute('position');
  // Nach der Drehung liegt der Bogen um -y; gespiegelt oeffnet er sich nach unten.
  for (let i = 0; i < ort.count; i++) {
    const y = -ort.getY(i);
    const vorne = (ort.getZ(i) + laenge / 2) / laenge;
    const tiefe = laenge * (0.34 + 0.66 * ((y / radius + 1) / 2) ** 0.8);
    ort.setY(i, y);
    ort.setZ(i, vorne * tiefe);
  }
  geometrie.computeVertexNormals();
  return geometrie;
}
