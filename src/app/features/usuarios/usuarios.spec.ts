import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/auth/auth.service';
import { Usuarios } from './usuarios';
import { UsuariosService } from './usuarios.service';

describe('Usuarios y roles', () => {
  let fixture: ComponentFixture<Usuarios>;
  let html: HTMLElement;
  let servicio: UsuariosService;

  beforeEach(async () => {
    // jsdom todavía no sabe abrir ventanas <dialog>
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    const yo = {
      id: 'yo',
      nombres: 'Carlos Andrés',
      apellidos: 'Moreira Vera',
      email: 'carlos@example.com',
      rol: 'ADMIN',
    };
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { usuario: signal(yo) } }],
    });
    fixture = TestBed.createComponent(Usuarios);
    servicio = TestBed.inject(UsuariosService);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    html = fixture.nativeElement;
  });

  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim();
  const ventana = () => html.querySelector('dialog')!;
  const filas = () =>
    [...html.querySelectorAll('tbody tr')].map((fila) =>
      [...fila.querySelectorAll('td')].slice(0, 4).map(texto).join(' | '),
    );
  const aviso = () => texto(html.querySelector('[role=status]'));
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
  const roles = () =>
    [...ventana().querySelectorAll('.rango button')].map(
      (boton) => texto(boton) + (boton.getAttribute('aria-pressed') === 'true' ? ' (elegido)' : ''),
    );
  const sucursal = () => {
    const lista = ventana().querySelector<HTMLSelectElement>('#sucursal')!;
    return texto(lista.selectedOptions[0]) + (lista.disabled ? ' (fija)' : '');
  };
  const interruptor = (nombre: string) =>
    html.querySelector<HTMLInputElement>(`[aria-label="${nombre} activo"]`)!;

  it('muestra a quien inició sesión', () => {
    expect(filas()).toEqual(['CMCarlos Moreiracarlos@example.com | Administrador | Todas | Ahora']);
  });

  it('nadie puede apagarse ni quitarse el rol a sí mismo', async () => {
    interruptor('Carlos Moreira').click();
    await fixture.whenStable();
    expect(interruptor('Carlos Moreira').checked).toBe(true);
    expect(servicio.usuarios()[0].activo).toBe(true);
    expect(aviso()).toContain('No puedes desactivar tu propia cuenta');

    await pulsar('Editar a Carlos Moreira');
    expect(texto(ventana().querySelector('h2'))).toBe('Editar usuario');
    expect(roles()).toEqual(['Administrador (elegido)', 'Empleado']);
    await pulsar('Empleado');
    expect(texto(ventana().querySelector('.explicacion'))).toContain('No puedes cambiar tu propio');
    await llenar({ nombres: 'Carlos' });
    await pulsar('Guardar cambios');
    expect(servicio.usuarios()[0]).toMatchObject({
      nombres: 'Carlos',
      rol: 'ADMIN',
      sucursalId: null,
    });
  });

  it('invita a otra persona, que sí se puede apagar', async () => {
    await pulsar('Nuevo usuario');
    expect(texto(ventana().querySelector('.explicacion'))).toBe(
      'Le enviaremos un correo para que cree su contraseña. El enlace vence en 24 horas.',
    );
    expect(document.activeElement?.id).toBe('nombres');
    // Empieza con el que menos permisos tiene
    expect(roles()).toEqual(['Administrador', 'Empleado (elegido)']);
    await pulsar('Enviar invitación');
    expect(ventana().open).toBe(true);
    expect(document.activeElement?.id).toBe('nombres');
    expect(ventana().querySelectorAll('.error')).toHaveLength(3);

    await llenar({
      nombres: 'Ana',
      apellidos: 'Vera',
      email: ' CARLOS@example.com',
      sucursal: 's2',
    });
    expect(texto(ventana().querySelector('.error'))).toBe('Ese correo ya lo usa otra persona.');
    await llenar({ email: 'Ana.Vera@example.com ' });
    await pulsar('Enviar invitación');
    expect(ventana().open).toBe(false);
    expect(filas()[1]).toBe('AVAna Veraana.vera@example.com | Empleado | Sucursal Centro | Nunca');
    expect(aviso()).toBe('Ana Vera se agregó.');

    interruptor('Ana Vera').click();
    await fixture.whenStable();
    expect(servicio.usuarios()[1].activo).toBe(false);
    expect(aviso()).toBe('Ana Vera ya no puede entrar al panel.');

    // Y también se le puede cambiar el rol: un administrador ve todas las sucursales
    await pulsar('Editar a Ana Vera');
    expect(sucursal()).toBe('Sucursal Centro');
    await pulsar('Administrador');
    expect(sucursal()).toBe('Todas (fija)');
    // Si fue un error, vuelve la que tenía
    await pulsar('Empleado');
    expect(sucursal()).toBe('Sucursal Centro');
    await pulsar('Administrador');
    await pulsar('Guardar cambios');
    expect(servicio.usuarios()[1]).toMatchObject({ rol: 'ADMIN', sucursalId: null, activo: false });
    expect(filas()[1]).toContain('| Administrador | Todas |');
  });
});
