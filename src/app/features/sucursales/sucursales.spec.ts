import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/auth/auth.service';
import { costoDeEnvio } from '../../shared/sucursales/sucursal';
import { SucursalesService } from '../../shared/sucursales/sucursales.service';
import { Sucursales } from './sucursales';

describe('Sucursales', () => {
  let fixture: ComponentFixture<Sucursales>;
  let html: HTMLElement;
  let servicio: SucursalesService;
  const autenticado = signal(true);

  beforeEach(async () => {
    autenticado.set(true);
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { autenticado } }],
    });
    fixture = TestBed.createComponent(Sucursales);
    servicio = TestBed.inject(SucursalesService);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    html = fixture.nativeElement;
  });
  afterEach(() => vi.restoreAllMocks());

  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const campo = (id: string) => html.querySelector<HTMLInputElement>(`#${id}`)!;
  const escribir = async (datos: Record<string, string>) => {
    for (const [id, valor] of Object.entries(datos)) {
      campo(id).value = valor;
      campo(id).dispatchEvent(new Event('input'));
    }
    await fixture.whenStable();
  };
  const pulsar = async (nombre: string) => {
    [...html.querySelectorAll('button')].find((b) => texto(b)?.startsWith(nombre))!.click();
    await fixture.whenStable();
  };
  const ejemplo = () => texto(html.querySelector('.cuenta'));

  it('empieza con la matriz elegida y sus datos', () => {
    expect([...html.querySelectorAll('.sucursal')].map(texto)).toEqual([
      'Matriz El CarmenMatrizAv. Chone y Eloy AlfaroActiva',
      'Sucursal CentroAv. 3 de Julio, junto al mercadoActiva',
    ]);
    expect(texto(html.querySelector('[aria-current] strong'))).toBe('Matriz El Carmen');
    expect(campo('whatsapp').value).toBe('098 111 2233');
    expect(campo('costoBase').value).toBe('0.30');
    expect(campo('radioKm').value).toBe('5');
  });

  it('el ejemplo hace la cuenta con lo que está escrito', async () => {
    expect(ejemplo()).toBe(
      'Ejemplo: un pedido de $16.41 a 1,8 km paga $0.30 + 1,8 × $0.50 = $1.20 de envío. ' +
        'Si llega a $20.00, el envío es gratis.',
    );
    await escribir({ costoPorKm: '1', radioKm: '1,5', gratisDesde: '' });
    expect(ejemplo()).toBe(
      'Ejemplo: un pedido de $16.41 a 1,5 km paga $0.30 + 1,5 × $1.00 = $1.80 de envío.',
    );
    await escribir({ gratisDesde: '15' });
    expect(ejemplo()).toBe(
      'Ejemplo: un pedido de $16.41 a 1,5 km no paga envío, porque llega a $15.00.',
    );
    await escribir({ costoBase: 'x' });
    expect(ejemplo()).toBeUndefined();
  });

  it('el envío es gratis justo desde el monto, no antes', () => {
    const reglas = {
      costoBase: 0.1,
      costoPorKm: 0.2,
      radioKm: 5,
      gratisDesde: 20,
      pedidoMinimo: 0,
    };
    expect(costoDeEnvio(reglas, 19.99, 1)).toBe(0.3);
    expect(costoDeEnvio(reglas, 20, 1)).toBe(0);
    expect(costoDeEnvio({ ...reglas, gratisDesde: null }, 500, 1)).toBe(0.3);
  });

  it('guarda los cambios de la elegida', async () => {
    await escribir({ nombre: 'Matriz Norte', radioKm: '', pedidoMinimo: '0' });
    html.querySelector<HTMLInputElement>('.interruptor')!.click();
    await pulsar('Guardar cambios');
    expect(texto(html.querySelector('[role=status]'))).toBe('«Matriz Norte» se guardó.');
    expect(texto(html.querySelector('.sucursal'))).toContain('Pausada');
    expect(servicio.sucursales()[0]).toMatchObject({
      id: 's1',
      matriz: true,
      radioKm: null,
      pedidoMinimo: 0,
      recibePedidos: false,
    });
    expect(fixture.componentInstance.puedeSalir()).toBe(true);
  });

  it('una nueva no se guarda si falta algo o si nadie movió el pin', async () => {
    await pulsar('Nueva sucursal');
    expect(document.activeElement).toBe(campo('nombre'));
    await pulsar('Crear sucursal');
    expect(document.activeElement).toBe(campo('nombre'));
    expect(html.querySelectorAll('[aria-invalid=true]')).toHaveLength(6);

    await escribir({
      nombre: 'matriz el cármen',
      direccion: 'Av. Amazonas',
      ciudad: 'El Carmen',
      costoBase: '0',
      costoPorKm: '0,25',
      pedidoMinimo: '0',
    });
    expect(texto(html.querySelector('#error-nombre'))).toBe('Ya hay una sucursal con ese nombre.');
    await escribir({ nombre: 'Sucursal Norte' });
    await pulsar('Crear sucursal');
    expect(servicio.sucursales()).toHaveLength(2);
    expect(texto(html.querySelector('[role=alert]'))).toContain('Ahí ya hay otra sucursal');
    const pin = html.querySelector<HTMLElement>('.pin')!;
    expect(document.activeElement).toBe(pin);

    pin.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp' }));
    await pulsar('Crear sucursal');
    expect(servicio.sucursales()[2]).toMatchObject({ nombre: 'Sucursal Norte', costoPorKm: 0.25 });
    expect(texto(html.querySelector('[aria-current] strong'))).toBe('Sucursal Norte');
  });

  it('pregunta antes de perder los cambios', async () => {
    const confirmar = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await pulsar('Sucursal Centro');
    expect(confirmar).not.toHaveBeenCalled();
    await escribir({ telefono: '05 000 0000' });
    await pulsar('Matriz El Carmen');
    expect(campo('nombre').value).toBe('Sucursal Centro');
    confirmar.mockReturnValue(true);
    await pulsar('Matriz El Carmen');
    expect(campo('telefono').value).toBe('05 266 1234');

    // Si la sesión se cerró sola, no estorba el paso al login
    await escribir({ telefono: '1' });
    autenticado.set(false);
    expect(fixture.componentInstance.puedeSalir()).toBe(true);
    expect(confirmar).toHaveBeenCalledTimes(2);
  });
});
