import { Injectable, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AmpelComponent } from './ampel.component';
import { Anzeigegeraet } from '../ampel-buehne/anzeigegeraet';
import { TickPlaner, TickStopp } from '../ampel-maschine/tick-planer';

@Injectable()
class HandTickPlaner extends TickPlaner {
  takt: () => void = () => undefined;

  override starteIntervall(callback: () => void): TickStopp {
    this.takt = callback;
    return () => undefined;
  }
}

describe('AmpelComponent', () => {
  let fixture: ComponentFixture<AmpelComponent>;
  let element: HTMLElement;
  let planer: HandTickPlaner;

  beforeEach(() => {
    planer = new HandTickPlaner();
    TestBed.configureTestingModule({
      imports: [AmpelComponent],
      providers: [
        { provide: TickPlaner, useValue: planer },
        {
          provide: Anzeigegeraet,
          useValue: { webgl: 'keine', bewegungReduziert: signal(false) },
        },
      ],
    });
    fixture = TestBed.createComponent(AmpelComponent);
    fixture.detectChanges();
    element = fixture.nativeElement as HTMLElement;
  });

  function klicke(beschriftung: string): void {
    const taste = Array.from(element.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === beschriftung,
    );
    expect(taste).withContext(beschriftung).toBeDefined();
    taste?.click();
    fixture.detectChanges();
  }

  function text(auswahl: string): string {
    return element.querySelector(auswahl)?.textContent?.trim() ?? '';
  }

  it('rendert die initiale Phase "Rot" im manuellen Betrieb', () => {
    expect(text('.status__phase')).toBe('Rot');
    expect(text('.status__modus')).toBe('Manueller Betrieb');
    expect(text('[aria-current=step]')).toBe('Rot');
  });

  it('sagt im manuellen Betrieb jede Phase an', () => {
    klicke('Nächste Phase');
    expect(text('[role=status]')).toBe('Phase: Grün kommt');
  });

  it('sagt im Automodus nur den Modus an, nicht jeden Takt', () => {
    klicke('Automodus');
    const ansage = text('[role=status]');
    expect(ansage).toContain('Automodus');

    planer.takt();
    fixture.detectChanges();

    expect(text('.status__phase')).toBe('Grün kommt');
    expect(text('[role=status]')).toBe(ansage);
    expect(element.querySelectorAll('[aria-live]').length).toBe(0);
  });

  it('bleibt auch beim Blinken im Notfallmodus still', () => {
    klicke('Notfallmodus');
    const ansage = text('[role=status]');
    expect(text('.status__phase')).toBe('Gelb blinkt');
    planer.takt();
    fixture.detectChanges();
    expect(text('[role=status]')).toBe(ansage);
    expect(text('.status__phase')).toBe('Gelb blinkt');
  });

  it('nennt defekte Lampen beim Namen', () => {
    spyOn(Math, 'random').and.returnValue(0);
    klicke('Defekt simulieren');
    expect(text('[role=alert]')).toContain('Rot leuchtet nicht.');
    klicke('Defekt simulieren');
    expect(text('[role=alert]')).toContain('Rot und Gelb leuchten nicht.');
    klicke('Lampen reparieren');
    expect(text('[role=alert]')).toBe('');
  });

  it('erzeugt beim Weiterschalten von selbst keine Defekte', () => {
    spyOn(Math, 'random').and.returnValue(0);
    for (let i = 0; i < 8; i++) {
      klicke('Nächste Phase');
    }
    expect(text('[role=alert]')).toBe('');
  });
});
