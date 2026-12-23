import { DOCUMENT, DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';

export type WebglStufe = 'hardware' | 'software' | 'keine';

// Kapselt alles, was die Buehne ueber das Geraet wissen muss. Als Service ist
// es im Test ersetzbar, ohne den Browser zu manipulieren.

@Injectable({ providedIn: 'root' })
export class Anzeigegeraet {
  private readonly dokument = inject(DOCUMENT);
  private readonly bewegungReduziertSig = signal<boolean>(false);

  readonly bewegungReduziert: Signal<boolean> = this.bewegungReduziertSig.asReadonly();
  readonly webgl: WebglStufe = this.ermittleWebgl();

  constructor() {
    const abfrage = this.dokument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)');
    if (!abfrage) {
      return;
    }
    this.bewegungReduziertSig.set(abfrage.matches);
    const beiAenderung = (ereignis: MediaQueryListEvent) =>
      this.bewegungReduziertSig.set(ereignis.matches);
    abfrage.addEventListener('change', beiAenderung);
    inject(DestroyRef).onDestroy(() => abfrage.removeEventListener('change', beiAenderung));
  }

  private ermittleWebgl(): WebglStufe {
    // Mit failIfMajorPerformanceCaveat scheitert der Kontext, wenn der Browser
    // nur in Software rechnen koennte. Dort startet die Buehne in 2D.
    if (this.kontextMoeglich(true)) {
      return 'hardware';
    }
    return this.kontextMoeglich(false) ? 'software' : 'keine';
  }

  private kontextMoeglich(failIfMajorPerformanceCaveat: boolean): boolean {
    try {
      const kontext = this.dokument
        .createElement('canvas')
        .getContext('webgl2', { failIfMajorPerformanceCaveat });
      // Browser erlauben nur wenige Kontexte gleichzeitig, daher sofort freigeben.
      kontext?.getExtension('WEBGL_lose_context')?.loseContext();
      return kontext !== null;
    } catch {
      return false;
    }
  }
}
