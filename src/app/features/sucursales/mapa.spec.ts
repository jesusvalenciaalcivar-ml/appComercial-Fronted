import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Mapa } from './mapa';

describe('Mapa', () => {
  let fixture: ComponentFixture<Mapa>;
  let html: HTMLElement;
  let pin: HTMLButtonElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Mapa);
    fixture.componentRef.setInput('punto', { latitud: -0.27012, longitud: -79.45987 });
    await fixture.whenStable();
    html = fixture.nativeElement;
    pin = html.querySelector('.pin')!;
    // jsdom no mide ni sabe seguir al ratón
    pin.setPointerCapture = () => undefined;
    Object.defineProperties(html.querySelector('.mapa')!, {
      clientWidth: { value: 300 },
      clientHeight: { value: 140 },
    });
  });

  const urls = () => [...html.querySelectorAll('img')].map((img) => img.src);
  const mover = async (tipo: string, clientX: number, clientY: number) => {
    pin.dispatchEvent(new PointerEvent(tipo, { clientX, clientY, pointerId: 1 }));
    await fixture.whenStable();
  };

  it('pide las imágenes de ese lugar', () => {
    // En el ecuador la cuenta es casi directa: (180 − 79,45987) / 360 × 2¹⁶ = 18302,8
    expect(urls()).toContain('https://tile.openstreetmap.org/16/18302/32817.png');
    expect(html.querySelector('p')?.textContent).toContain('-0.270120, -79.459870');
  });

  it('arrastrar el pin cambia el punto al soltarlo', async () => {
    await mover('pointerdown', 100, 100);
    await mover('pointermove', 150, 60);
    expect(pin.style.left).toBe('calc(50% + 50px)');
    expect(fixture.componentInstance.punto().longitud).toBe(-79.45987);

    await mover('pointerup', 150, 60);
    // A la derecha es más al este y arriba, más al norte. Cada píxel son 360 / (256 × 2¹⁶) grados
    const pixel = 360 / (256 * 2 ** 16);
    const { latitud, longitud } = fixture.componentInstance.punto();
    expect(longitud).toBeCloseTo(-79.45987 + 50 * pixel, 5);
    expect(latitud).toBeCloseTo(-0.27012 + 40 * pixel, 5);
    expect(pin.style.left).toBe('calc(50% + 0px)');
  });

  it('el pin no se sale del mapa, y un clic no lo mueve', async () => {
    await mover('pointerdown', 100, 100);
    await mover('pointermove', 900, 100);
    expect(pin.style.left).toBe('calc(50% + 150px)');
    await mover('pointercancel', 900, 100);
    await mover('pointerdown', 100, 100);
    await mover('pointerup', 100, 100);
    expect(fixture.componentInstance.punto()).toEqual({ latitud: -0.27012, longitud: -79.45987 });
  });

  it('con las flechas también se mueve, y alejado da pasos más grandes', async () => {
    const flecha = async () => {
      const antes = fixture.componentInstance.punto().longitud;
      pin.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
      await fixture.whenStable();
      return fixture.componentInstance.punto().longitud - antes;
    };
    const cerca = await flecha();
    html.querySelector<HTMLButtonElement>('[aria-label="Alejar el mapa"]')!.click();
    await fixture.whenStable();
    expect(urls()[0]).toContain('/15/');
    expect((await flecha()) / cerca).toBeCloseTo(2, 1);
  });
});
