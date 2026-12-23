import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import {
  AmpelMaschine,
  PHASEN_BEZEICHNUNG,
  PHASEN_ZYKLUS,
  sollLeuchten,
} from '../ampel-maschine/ampel-maschine';
import { AmpelModus, AmpelSteuerung } from '../ampel-maschine/ampel-steuerung';
import { TickPlaner } from '../ampel-maschine/tick-planer';
import { AmpelBuehneComponent } from '../ampel-buehne/ampel-buehne.component';
import { LAMPEN_BEZEICHNUNG, LAMPEN_FARBEN } from '../lampe/lampe.types';

const MODUS_TEXT: Readonly<Record<AmpelModus, string>> = {
  manuell: 'Manueller Betrieb',
  auto: 'Automodus',
  notfall: 'Notfallmodus',
};

@Component({
  selector: 'am-ampel',
  standalone: true,
  imports: [AmpelBuehneComponent],
  templateUrl: './ampel.component.html',
  styleUrl: './ampel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [AmpelMaschine],
})
export class AmpelComponent {
  private readonly maschine = inject(AmpelMaschine);
  private readonly tickPlaner = inject(TickPlaner);
  private readonly steuerung = new AmpelSteuerung(this.maschine, this.tickPlaner);

  protected readonly buehne = viewChild(AmpelBuehneComponent);

  protected readonly lampen = this.maschine.lampen;
  protected readonly phase = this.maschine.phase;
  protected readonly hatDefekt = this.maschine.hatDefekt;

  protected readonly automodus = this.steuerung.automodus;
  protected readonly notfallmodus = this.steuerung.notfallmodus;
  protected readonly aktiverModus = this.steuerung.aktiverModus;
  protected readonly zeigeManuelleSteuerung = this.steuerung.zeigeManuelleSteuerung;

  protected readonly zyklus = PHASEN_ZYKLUS.map((phase) => ({
    phase,
    name: PHASEN_BEZEICHNUNG[phase],
    lampen: LAMPEN_FARBEN.map((farbe) => ({ farbe, an: sollLeuchten(phase, farbe) })),
  }));

  // Der Automat blinkt intern zwischen "rot-kommt" und "aus". Fuer Menschen ist
  // das ein einziger Zustand, darum steht dort ein fester Text.
  protected readonly phaseText = computed(() =>
    this.notfallmodus() ? 'Gelb blinkt' : PHASEN_BEZEICHNUNG[this.phase()],
  );
  protected readonly modusText = computed(() => MODUS_TEXT[this.aktiverModus()]);

  protected readonly beschreibung = computed(() => {
    const defekt = this.hatDefekt() ? ` ${this.defektText()}` : '';
    return `Phase: ${this.phaseText()}.${defekt}`;
  });

  protected readonly defektText = computed(() => {
    const namen = this.lampen()
      .filter((lampe) => lampe.defekt)
      .map((lampe) => LAMPEN_BEZEICHNUNG[lampe.farbe]);
    const letzter = namen.at(-1) ?? '';
    return namen.length > 1
      ? `${namen.slice(0, -1).join(', ')} und ${letzter} leuchten nicht.`
      : `${letzter} leuchtet nicht.`;
  });

  // Ansage fuer Screenreader. Im Auto- und Notfallmodus wechselt die Phase im
  // Sekundentakt; wuerde jede angesagt, kaeme nichts anderes mehr zu Wort.
  // Dort nennt die Ansage deshalb nur den Modus und bleibt danach still.
  protected readonly ansage = computed(() => {
    switch (this.aktiverModus()) {
      case 'auto':
        return 'Automodus. Die Ampel schaltet jede Sekunde weiter.';
      case 'notfall':
        return 'Notfallmodus. Gelb blinkt.';
      default:
        return `Phase: ${this.phaseText()}`;
    }
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.steuerung.entsorgen());
  }

  protected onTick(): void {
    this.steuerung.tickManuell();
  }

  protected onReparieren(): void {
    this.steuerung.reparieren();
  }

  protected onAusschalten(): void {
    this.steuerung.ausschalten();
  }

  protected onDefektSimulieren(): void {
    this.steuerung.defektSimulieren();
  }

  protected onAutomodusToggle(): void {
    this.steuerung.automodusUmschalten();
  }

  protected onNotfallmodusToggle(): void {
    this.steuerung.notfallmodusUmschalten();
  }
}
