import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';
import { AvisoSesion } from './aviso-sesion';
import { MotivoCierre } from './vigilar-sesion';

describe('AvisoSesion', () => {
  const aviso = signal<MotivoCierre | null>(null);

  beforeEach(() => {
    aviso.set(null);
    TestBed.configureTestingModule({
      imports: [AvisoSesion],
      // Solo hace falta lo que el componente lee del servicio
      providers: [{ provide: AuthService, useValue: { aviso } }],
    });
  });

  async function mostrar(): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(AvisoSesion);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('sin aviso no muestra nada', async () => {
    expect((await mostrar()).querySelector('[role=alert]')).toBeNull();
  });

  it('avisa del cierre por inactividad y cómo evitarlo', async () => {
    aviso.set('inactividad');

    expect((await mostrar()).querySelector('[role=alert]')?.textContent).toContain(
      'Mueve el ratón o pulsa una tecla para seguir conectado.',
    );
  });

  it('avisa del máximo de 8 horas', async () => {
    aviso.set('expirada');

    expect((await mostrar()).querySelector('[role=alert]')?.textContent).toContain(
      'llegó al máximo de 8 horas',
    );
  });
});
