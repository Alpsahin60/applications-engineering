import { erstelleAmpelSzene } from './ampel-szene';

describe('erstelleAmpelSzene', () => {
  it('gibt beim Entsorgen die GPU-Ressourcen wieder frei', () => {
    const leinwand = document.createElement('canvas');
    const gl = leinwand.getContext('webgl2');
    if (!gl) {
      pending('Dieser Browser stellt kein WebGL2 bereit.');
      return;
    }
    const texturen = spyOn(gl, 'createTexture').and.callThrough();
    const texturenFrei = spyOn(gl, 'deleteTexture').and.callThrough();
    const puffer = spyOn(gl, 'createBuffer').and.callThrough();
    const pufferFrei = spyOn(gl, 'deleteBuffer').and.callThrough();

    const szene = erstelleAmpelSzene(leinwand);
    szene.setzeBewegung(false);
    szene.setzeGroesse(64, 64, 0);
    szene.setzeLampen([
      { farbe: 'rot', an: true, defekt: false },
      { farbe: 'gelb', an: true, defekt: false },
      { farbe: 'gruen', an: true, defekt: true },
    ]);
    szene.starten();
    expect(texturen.calls.count()).toBeGreaterThan(10);

    szene.entsorgen();
    // three.js behaelt einige leere Platzhalter-Texturen bis zum Ende des Kontexts.
    expect(texturen.calls.count() - texturenFrei.calls.count()).toBeLessThanOrEqual(8);
    expect(puffer.calls.count() - pufferFrei.calls.count()).toBeLessThanOrEqual(4);
  });
});
