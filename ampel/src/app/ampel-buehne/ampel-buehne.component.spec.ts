import { WritableSignal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LampenAnsicht } from '../ampel-maschine/ampel-maschine';
import { AmpelBuehneComponent } from './ampel-buehne.component';
import { Anzeigegeraet, WebglStufe } from './anzeigegeraet';
import { AmpelSzene, SZENEN_LADER, SzenenFabrik } from './szenen-lader';

const LAMPEN: readonly LampenAnsicht[] = [
  { farbe: 'rot', an: true, defekt: false },
  { farbe: 'gelb', an: false, defekt: false },
  { farbe: 'gruen', an: false, defekt: false },
];

describe('AmpelBuehneComponent', () => {
  let fixture: ComponentFixture<AmpelBuehneComponent>;
  let szene: jasmine.SpyObj<AmpelSzene>;
  let lader: jasmine.Spy<() => Promise<SzenenFabrik>>;
  let bewegungReduziert: WritableSignal<boolean>;

  function erstelle(webgl: WebglStufe, reduziert = false): void {
    bewegungReduziert = signal(reduziert);
    szene = jasmine.createSpyObj<AmpelSzene>('AmpelSzene', [
      'setzeLampen',
      'setzeGroesse',
      'setzeBewegung',
      'starten',
      'anhalten',
      'entsorgen',
    ]);
    lader = jasmine.createSpy('lader').and.resolveTo(() => szene);
    TestBed.configureTestingModule({
      imports: [AmpelBuehneComponent],
      providers: [
        { provide: Anzeigegeraet, useValue: { webgl, bewegungReduziert } },
        { provide: SZENEN_LADER, useValue: lader },
      ],
    });
    fixture = TestBed.createComponent(AmpelBuehneComponent);
    fixture.componentRef.setInput('lampen', LAMPEN);
    fixture.componentRef.setInput('modus', 'manuell');
    fixture.componentRef.setInput('beschreibung', 'Phase: Rot.');
    fixture.detectChanges();
  }

  async function warten(): Promise<void> {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function zeigt2d(): boolean {
    return (fixture.nativeElement as HTMLElement).querySelector('.gehaeuse') !== null;
  }

  it('zeigt 2D, bis die Szene geladen ist, danach 3D', async () => {
    erstelle('hardware');
    expect(zeigt2d()).toBeTrue();
    await warten();
    expect(zeigt2d()).toBeFalse();
    expect(szene.setzeLampen).toHaveBeenCalledWith(LAMPEN);
    expect(szene.starten).toHaveBeenCalled();
  });

  it('bleibt ohne WebGL in 2D und laedt three.js nicht', async () => {
    erstelle('keine');
    await warten();
    expect(zeigt2d()).toBeTrue();
    expect(fixture.componentInstance.dreiDMoeglich()).toBeFalse();
    expect(lader).not.toHaveBeenCalled();
  });

  it('startet bei reduzierter Bewegung in 2D und auf Wunsch als ruhiges 3D-Bild', async () => {
    erstelle('hardware', true);
    await warten();
    expect(zeigt2d()).toBeTrue();
    expect(lader).not.toHaveBeenCalled();

    fixture.componentInstance.ansichtUmschalten();
    fixture.detectChanges();
    await warten();
    expect(zeigt2d()).toBeFalse();
    expect(szene.setzeBewegung).toHaveBeenCalledOnceWith(false);
  });

  it('startet bei reiner Software-Grafik in 2D', async () => {
    erstelle('software');
    await warten();
    expect(lader).not.toHaveBeenCalled();
    expect(fixture.componentInstance.dreiDMoeglich()).toBeTrue();
  });

  it('haelt die Szene beim Wechsel auf 2D an', async () => {
    erstelle('hardware');
    await warten();
    fixture.componentInstance.ansichtUmschalten();
    fixture.detectChanges();
    expect(zeigt2d()).toBeTrue();
    expect(szene.anhalten).toHaveBeenCalled();
  });

  it('raeumt die Szene beim Zerstoeren auf', async () => {
    erstelle('hardware');
    await warten();
    fixture.destroy();
    expect(szene.entsorgen).toHaveBeenCalledTimes(1);
  });

  it('baut keine Szene mehr, wenn die Komponente waehrend des Ladens verschwindet', async () => {
    erstelle('keine');
    const fabrik = jasmine.createSpy('fabrik');
    TestBed.resetTestingModule();

    let freigeben: (fabrik: SzenenFabrik) => void = () => undefined;
    TestBed.configureTestingModule({
      imports: [AmpelBuehneComponent],
      providers: [
        {
          provide: Anzeigegeraet,
          useValue: { webgl: 'hardware', bewegungReduziert: signal(false) },
        },
        {
          provide: SZENEN_LADER,
          useValue: () => new Promise<SzenenFabrik>((fertig) => (freigeben = fertig)),
        },
      ],
    });
    fixture = TestBed.createComponent(AmpelBuehneComponent);
    fixture.componentRef.setInput('lampen', LAMPEN);
    fixture.componentRef.setInput('modus', 'manuell');
    fixture.componentRef.setInput('beschreibung', '');
    fixture.detectChanges();

    fixture.destroy();
    freigeben(fabrik);
    await Promise.resolve();
    expect(fabrik).not.toHaveBeenCalled();
  });

  it('faellt zurueck auf 2D, wenn das Laden scheitert', async () => {
    erstelle('keine');
    TestBed.resetTestingModule();
    spyOn(console, 'warn');
    TestBed.configureTestingModule({
      imports: [AmpelBuehneComponent],
      providers: [
        {
          provide: Anzeigegeraet,
          useValue: { webgl: 'hardware', bewegungReduziert: signal(false) },
        },
        { provide: SZENEN_LADER, useValue: () => Promise.reject(new Error('offline')) },
      ],
    });
    fixture = TestBed.createComponent(AmpelBuehneComponent);
    fixture.componentRef.setInput('lampen', LAMPEN);
    fixture.componentRef.setInput('modus', 'manuell');
    fixture.componentRef.setInput('beschreibung', '');
    fixture.detectChanges();
    await warten();
    expect(zeigt2d()).toBeTrue();
    expect(fixture.componentInstance.dreiDMoeglich()).toBeFalse();
  });

  it('faellt bei verlorenem WebGL-Kontext auf 2D zurueck', async () => {
    erstelle('hardware');
    await warten();
    (fixture.nativeElement as HTMLElement)
      .querySelector('canvas')
      ?.dispatchEvent(new Event('webglcontextlost', { cancelable: true }));
    fixture.detectChanges();
    expect(zeigt2d()).toBeTrue();
    expect(szene.entsorgen).toHaveBeenCalled();
  });
});
