import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { AuthService, nombreCorto, nombreDelRol } from '../../core/auth/auth.service';
import { Campo } from '../../shared/campo/campo';
import { cuando } from '../../shared/fecha';
import { Icono } from '../../shared/icono/icono';
import { SucursalesService } from '../../shared/sucursales/sucursales.service';
import { UsuarioDelPanel, UsuariosService } from './usuarios.service';

const CAMPOS = ['nombres', 'apellidos', 'email'] as const;

/** Quiénes pueden entrar al panel, con qué rol y en qué sucursal */
@Component({
  selector: 'app-usuarios',
  imports: [Campo, Icono, ReactiveFormsModule],
  templateUrl: './usuarios.html',
  styleUrls: [
    '../../shared/pagina.css',
    '../../shared/lista/lista.css',
    '../../shared/formulario.css',
    '../../shared/rango.css',
    './usuarios.css',
  ],
})
export class Usuarios {
  private readonly servicio = inject(UsuariosService);
  private readonly auth = inject(AuthService);
  private readonly injector = inject(Injector);
  protected readonly sucursales = inject(SucursalesService).sucursales;

  // Lo último que se hizo, o por qué no se pudo
  protected readonly aviso = signal<{ texto: string; hecho: boolean } | null>(null);

  protected readonly filas = computed(() =>
    this.servicio.usuarios().map((usuario) => {
      const soyYo = usuario.id === this.auth.usuario()?.id;
      return {
        usuario,
        soyYo,
        nombre: nombreCorto(usuario),
        rol: nombreDelRol(usuario.rol),
        sucursal:
          usuario.sucursalId === null
            ? 'Todas'
            : (this.sucursales().find(({ id }) => id === usuario.sucursalId)?.nombre ?? '—'),
        acceso: soyYo ? 'Ahora' : usuario.ultimoAcceso ? cuando(usuario.ultimoAcceso) : 'Nunca',
      };
    }),
  );

  /** Nadie se apaga a sí mismo: así siempre queda al menos un administrador que puede entrar */
  protected activar(usuario: UsuarioDelPanel, casilla: HTMLInputElement, soyYo: boolean): void {
    if (soyYo) {
      casilla.checked = true;
      this.aviso.set({
        texto: 'No puedes desactivar tu propia cuenta: te quedarías sin acceso al panel.',
        hecho: false,
      });
      return;
    }
    this.servicio.guardar({ ...usuario, activo: casilla.checked });
    this.aviso.set({
      texto: `${nombreCorto(usuario)} ${casilla.checked ? 'ya puede' : 'ya no puede'} entrar al panel.`,
      hecho: true,
    });
  }

  // ---------- Ventana para invitar o editar ----------

  /** Los que pueden entrar al panel. Un REPARTIDOR o un CLIENTE no se crean aquí */
  protected readonly roles = ['ADMIN', 'EMPLEADO'];
  protected readonly nombreDelRol = nombreDelRol;

  private readonly ventana = viewChild.required<ElementRef<HTMLDialogElement>>('ventana');
  // No se borra al cerrar: el navegador avisa del cierre un poco tarde y vaciaría la siguiente
  protected readonly edicion = signal<{ original?: UsuarioDelPanel; soyYo: boolean } | null>(null);
  protected readonly intentado = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    nombres: '',
    apellidos: '',
    email: '',
    rol: '',
    sucursalId: '',
  });

  protected abrir(original?: UsuarioDelPanel, soyYo = false): void {
    this.form.setValue({
      nombres: original?.nombres ?? '',
      apellidos: original?.apellidos ?? '',
      email: original?.email ?? '',
      // Uno nuevo empieza con el que menos permisos tiene
      rol: original?.rol ?? 'EMPLEADO',
      sucursalId: original?.sucursalId ?? this.sucursales()[0].id,
    });
    this.intentado.set(false);
    this.aviso.set(null);
    this.edicion.set({ original, soyYo });
    // Cuando ya tiene el contenido. El navegador pondría el cursor en la «X», que va primero
    afterNextRender(
      () => {
        const ventana = this.ventana().nativeElement;
        ventana.showModal();
        ventana.querySelector('input')?.focus();
      },
      { injector: this.injector },
    );
  }

  protected cerrar(): void {
    this.ventana().nativeElement.close();
  }

  /** Qué está mal en un campo; vacío si sirve */
  protected problema(campo: (typeof CAMPOS)[number]): string {
    const texto = this.form.getRawValue()[campo].trim();
    if (campo === 'nombres') return texto ? '' : 'Escribe el nombre.';
    if (campo === 'apellidos') return texto ? '' : 'Escribe el apellido.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto))
      return 'Escribe un correo, como nombre@correo.com.';
    return this.servicio
      .usuarios()
      .some(({ id, email }) => id !== this.edicion()?.original?.id && email === texto.toLowerCase())
      ? 'Ese correo ya lo usa otra persona.'
      : '';
  }

  protected guardar(original?: UsuarioDelPanel): void {
    if (CAMPOS.some((campo) => this.problema(campo))) {
      this.intentado.set(true);
      afterNextRender(
        () =>
          this.ventana().nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),
        { injector: this.injector },
      );
      return;
    }
    const datos = this.form.getRawValue();
    const usuario: UsuarioDelPanel = {
      ultimoAcceso: null,
      activo: true,
      ...original,
      id: original?.id ?? crypto.randomUUID(),
      nombres: datos.nombres.trim(),
      apellidos: datos.apellidos.trim(),
      // La base de datos solo acepta correos en minúsculas
      email: datos.email.trim().toLowerCase(),
      rol: datos.rol,
      sucursalId: datos.rol === 'ADMIN' ? null : datos.sucursalId,
    };
    // BACKEND: esperar la respuesta; si falla, no cerrar la ventana. Al invitar, el aviso será «Se
    // envió la invitación a …»: hoy no lo dice porque el correo todavía no sale
    this.servicio.guardar(usuario);
    this.aviso.set({
      texto: `${nombreCorto(usuario)} se ${original ? 'guardó' : 'agregó'}.`,
      hecho: true,
    });
    this.cerrar();
  }
}
