import { TestBed } from '@angular/core/testing';
import { scaleOffset, scaleTicks } from './temperature-scale';
import { TemperatureScaleComponent } from './temperature-scale.component';

describe('temperature-scale', () => {
  it('setzt die gemessene Temperatur auf halbe Hoehe', () => {
    expect(scaleOffset(7.4, 7.4)).toBeCloseTo(50, 10);
  });

  it('ordnet waermere Werte weiter oben an', () => {
    expect(scaleOffset(10, 7)).toBeLessThan(50);
    expect(scaleOffset(4, 7)).toBeGreaterThan(50);
  });

  it('haelt Werte ausserhalb des Ausschnitts am Rand', () => {
    expect(scaleOffset(60, 7)).toBe(0);
    expect(scaleOffset(-60, 7)).toBe(100);
  });

  it('zeichnet ganze Grade und beschriftet jedes fuenfte', () => {
    const ticks = scaleTicks(-0.5);
    expect(ticks[0].degrees).toBe(-12);
    expect(ticks[ticks.length - 1].degrees).toBe(11);
    expect(ticks.filter((t) => t.labelled).map((t) => t.degrees)).toEqual([-10, -5, 0, 5, 10]);
  });

  it('zeigt gemessene und gefuehlte Temperatur', () => {
    const fixture = TestBed.createComponent(TemperatureScaleComponent);
    fixture.componentRef.setInput('temperature', -3.2);
    fixture.componentRef.setInput('feelsLike', -8);
    fixture.detectChanges();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('−3.2');
    expect(text).toContain('−8');
  });
});
