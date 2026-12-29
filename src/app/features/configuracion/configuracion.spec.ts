import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ProductosService } from '../../shared/productos/productos.service';
import { Configuracion } from './configuracion';
import { ConfiguracionService } from './configuracion.service';

describe('Configuración', () => {
  let fixture: ComponentFixture<Configuracion>;
  let html: HTMLElement;
  let servicio: ConfiguracionService;

  beforeEach(async () => {
    // jsdom todavía no sabe abrir ventanas <dialog>
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    fixture = TestBed.createComponent(Configuracion);
    servicio = TestBed.inject(ConfiguracionService);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    html = fixture.nativeElement;
  });

  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const ventana = () => html.querySelector('dialog')!;
  const filas = (tabla: string) =>
    [...html.querySelectorAll(`[aria-labelledby=${tabla}] tbody tr`)].map((fila) =>
      [...fila.querySelectorAll('td')].map(texto).join(' | '),
    );
  const interruptor = (nombre: string) =>
    html.querySelector<HTMLInputElement>(`input[aria-label="${nombre}"]`)!;
  const cambiar = async (...nombres: string[]) => {
    for (const nombre of nombres) interruptor(nombre).click();
    await fixture.whenStable();
  };
  const avisos = () => [...html.querySelectorAll('[role=status]')].map(texto);
  const pulsar = async (nombre: string) => {
    [...html.querySelectorAll('button')]
      .find((boton) => (boton.getAttribute('aria-label') ?? texto(boton)) === nombre)!
      .click();
    await fixture.whenStable();
  };
  const llenar = async (datos: Record<string, string>) => {
    for (const [id, valor] of Object.entries(datos)) {
      const campo = ventana().querySelector<HTMLInputElement>(`#${id}`)!;
      campo.value = valor;
      campo.dispatchEvent(new Event(campo.tagName === 'SELECT' ? 'change' : 'input'));
    }
    await fixture.whenStable();
  };
  const errores = () => [...ventana().querySelectorAll('.error')].map(texto);

  it('muestra las cuentas y las unidades', () => {
    expect(filas('titulo-cuentas')).toEqual([
      'Banco Pichincha | Ahorros | 2204556671 |  | ',
      'Banco del Pacífico | Corriente | 0761234590 |  | ',
      'Banco Guayaquil | Ahorros | 0033218876 |  | ',
    ]);
    expect(filas('titulo-unidades')).toEqual([
      'UND | Unidad | No',
      'KG | Kilogramo | Sí',
      'LB | Libra | Sí',
      'L | Litro | Sí',
      'PAQ | Paquete | No',
      'CJA | Caja | No',
    ]);
  });

  it('no deja apagar el último método de pago', async () => {
    await cambiar('Tarjeta (pasarela de pago)', 'Transferencia bancaria');
    expect(servicio.metodosDePago().map(({ activa }) => activa)).toEqual([false, false, true]);
    await cambiar('Pago contra entrega');
    expect(interruptor('Pago contra entrega').checked).toBe(true);
    expect(servicio.metodosDePago()[2].activa).toBe(true);
    expect(avisos()[0]).toContain('Debe quedar al menos un método de pago');
  });

  it('avisa si se paga por transferencia y no hay ninguna cuenta visible', async () => {
    expect(avisos()[1]).toBe('');
    await cambiar('Banco Pichincha 2204556671 visible', 'Banco del Pacífico 0761234590 visible');
    expect(avisos()[1]).toContain('Los clientes no verán a qué cuenta transferir');
    await cambiar('Transferencia bancaria');
    expect(avisos()[1]).toBe('');
  });

  it('agrega una cuenta y la revisa antes', async () => {
    await pulsar('Agregar cuenta');
    await pulsar('Guardar');
    expect(errores()).toHaveLength(4);
    expect(document.activeElement?.id).toBe('banco');

    await llenar({
      banco: 'banco pichincha',
      numero: '2204556671',
      titular: 'Comercial Don Diego',
      identificacion: '130000000',
    });
    expect(errores()).toEqual([
      'Esa cuenta ya está en la lista.',
      'La cédula tiene 10 números y el RUC, 13.',
    ]);
    await llenar({ banco: 'Produbanco', identificacion: '1300000000', tipo: 'Corriente' });
    await pulsar('Guardar');
    expect(ventana().open).toBe(false);
    expect(servicio.cuentas()[3]).toMatchObject({ banco: 'Produbanco', tipo: 'Corriente' });
    expect(servicio.cuentas()[3].visible).toBe(true);
  });

  it('al editar una cuenta conserva si está visible', async () => {
    await pulsar('Editar Banco Guayaquil 0033218876');
    expect(ventana().querySelector<HTMLInputElement>('#numero')!.value).toBe('0033218876');
    await llenar({ titular: 'Diego Moreira' });
    await pulsar('Guardar');
    expect(servicio.cuentas()[2]).toMatchObject({ titular: 'Diego Moreira', visible: false });
  });

  it('una unidad nueva se puede elegir en los productos', async () => {
    await pulsar('Agregar unidad');
    await llenar({ codigo: 'Kg', nombre: 'Gramo' });
    await pulsar('Guardar');
    expect(errores()).toEqual(['Ya existe una unidad así.']);
    await llenar({ codigo: 'GR' });
    ventana().querySelector<HTMLInputElement>('.interruptor')!.click();
    await pulsar('Guardar');
    expect(TestBed.inject(ProductosService).unidades().at(-1)).toMatchObject({
      corta: 'gr',
      nombre: 'Gramo',
      decimales: true,
    });
    expect(filas('titulo-unidades').at(-1)).toBe('GR | Gramo | Sí');
  });
});
