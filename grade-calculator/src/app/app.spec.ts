import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let element: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(App);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  async function type(id: string, value: string): Promise<void> {
    const input = element.querySelector(`#${id}`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  function text(selector: string): string {
    return element.querySelector(selector)?.textContent?.trim() ?? '';
  }

  it('zeigt zur Beispieleingabe 69 von 100 die Note 4.5', () => {
    expect(text('.grade')).toBe('4.5');
    expect(text('.verdict')).toBe('genügend');
  });

  it('rechnet bei jeder Eingabe neu', async () => {
    await type('maximum', '24');
    await type('reached', '13,5');
    expect(text('.grade')).toBe('3.8');
    expect(text('.verdict')).toBe('ungenügend');
  });

  it('erklaert, warum mehr Punkte als das Maximum nicht gehen', async () => {
    await type('reached', '120');
    expect(text('#reached-error')).toBe('Höchstens 100 Punkte.');
    expect(element.querySelector('#reached')?.getAttribute('aria-invalid')).toBe('true');
    expect(element.querySelector('.grade')).toBeNull();
  });

  it('meldet ein Maximum von 0 nur beim Maximum', async () => {
    await type('maximum', '0');
    expect(text('#maximum-error')).toContain('grösser als 0');
    expect(text('#reached-error')).toBe('');
  });

  it('uebernimmt die Punkte vom verschobenen Laeufer', async () => {
    const slider = element.querySelector('.slider') as HTMLInputElement;
    slider.value = '80';
    slider.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect((element.querySelector('#reached') as HTMLInputElement).value).toBe('80');
    expect(text('.grade')).toBe('5.0');
  });

  it('markiert in der Tabelle die erreichte Stufe', () => {
    expect(text('tr.current th')).toBe('4.5');
    expect(text('tr.current td')).toBe('69');
  });
});
