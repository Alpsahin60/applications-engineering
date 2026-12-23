import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { LampenAnsicht } from '../ampel-maschine/ampel-maschine';
import { AmpelModus } from '../ampel-maschine/ampel-steuerung';
import { LampeComponent } from '../lampe/lampe.component';
import { Anzeigegeraet } from './anzeigegeraet';
import { AmpelSzene, SZENEN_LADER } from './szenen-lader';

export type Ansicht = '2d' | '3d';

// Ab dieser Breite liegt die Bedientafel rechts ueber der Szene.
const BREITE_MIT_TAFEL = 960;

@Component({
  selector: 'am-ampel-buehne',
  standalone: true,
  imports: [LampeComponent],
  templateUrl: './ampel-buehne.component.html',
  styleUrl: './ampel-buehne.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AmpelBuehneComponent {
  readonly lampen = input.required<readonly LampenAnsicht[]>();
  readonly modus = input.required<AmpelModus>();
  readonly beschreibung = input.required<string>();

  private readonly geraet = inject(Anzeigegeraet);
  private readonly szenenLader = inject(SZENEN_LADER);
  private readonly zone = inject(NgZone);
  private readonly wirt = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly leinwand = viewChild.required<ElementRef<HTMLCanvasElement>>('leinwand');

  // null = noch keine Wahl getroffen, dann entscheidet das Geraet.
  private readonly wahlSig = signal<Ansicht | null>(null);
  private readonly szeneSig = signal<AmpelSzene | null>(null);
  private readonly ausgefallenSig = signal<boolean>(false);
  private readonly sichtbarSig = signal<boolean>(true);
  private laedt = false;
  private zerstoert = false;

  readonly dreiDMoeglich = computed(
    () => this.geraet.webgl !== 'keine' && !this.ausgefallenSig(),
  );

  readonly gewuenschteAnsicht = computed<Ansicht>(() => {
    if (!this.dreiDMoeglich()) {
      return '2d';
    }
    const vorgabe =
      this.geraet.webgl === 'hardware' && !this.geraet.bewegungReduziert() ? '3d' : '2d';
    return this.wahlSig() ?? vorgabe;
  });

  // Bis three.js geladen ist, bleibt die 2D-Ansicht stehen.
  protected readonly ansicht = computed<Ansicht>(() =>
    this.gewuenschteAnsicht() === '3d' && this.szeneSig() ? '3d' : '2d',
  );

  constructor() {
    const aufraeumen: (() => void)[] = [];

    afterNextRender(() => {
      const groesse = new ResizeObserver(() => this.groesseAnpassen());
      groesse.observe(this.wirt.nativeElement);
      const sichtbarkeit = new IntersectionObserver(([eintrag]) =>
        this.sichtbarSig.set(eintrag.isIntersecting),
      );
      sichtbarkeit.observe(this.wirt.nativeElement);
      aufraeumen.push(
        () => groesse.disconnect(),
        () => sichtbarkeit.disconnect(),
      );
    });

    effect(() => {
      if (this.gewuenschteAnsicht() === '3d' && !this.szeneSig()) {
        void this.szeneLaden();
      }
    });

    effect(() => this.szeneSig()?.setzeLampen(this.lampen()));
    effect(() => this.szeneSig()?.setzeBewegung(!this.geraet.bewegungReduziert()));

    effect(() => {
      const szene = this.szeneSig();
      if (!szene) {
        return;
      }
      if (this.ansicht() === '3d' && this.sichtbarSig()) {
        this.zone.runOutsideAngular(() => szene.starten());
      } else {
        szene.anhalten();
      }
    });

    inject(DestroyRef).onDestroy(() => {
      this.zerstoert = true;
      aufraeumen.forEach((schritt) => schritt());
      this.szeneSig()?.entsorgen();
    });
  }

  ansichtUmschalten(): void {
    this.wahlSig.set(this.gewuenschteAnsicht() === '3d' ? '2d' : '3d');
  }

  protected onKontextVerloren(ereignis: Event): void {
    ereignis.preventDefault();
    this.szeneSig()?.entsorgen();
    this.szeneSig.set(null);
    this.ausgefallenSig.set(true);
  }

  private async szeneLaden(): Promise<void> {
    if (this.laedt) {
      return;
    }
    this.laedt = true;
    try {
      const fabrik = await this.szenenLader();
      // Die Komponente kann waehrend des Ladens verschwunden sein.
      if (this.zerstoert) {
        return;
      }
      const szene = this.zone.runOutsideAngular(() => fabrik(this.leinwand().nativeElement));
      this.szeneSig.set(szene);
      this.groesseAnpassen();
    } catch (fehler) {
      console.warn('3D-Ansicht nicht verfuegbar, 2D bleibt aktiv.', fehler);
      this.ausgefallenSig.set(true);
    } finally {
      this.laedt = false;
    }
  }

  private groesseAnpassen(): void {
    const { clientWidth, clientHeight } = this.wirt.nativeElement;
    if (clientWidth === 0 || clientHeight === 0) {
      return;
    }
    const versatz = clientWidth >= BREITE_MIT_TAFEL ? 0.15 : 0;
    this.szeneSig()?.setzeGroesse(clientWidth, clientHeight, versatz);
  }
}
