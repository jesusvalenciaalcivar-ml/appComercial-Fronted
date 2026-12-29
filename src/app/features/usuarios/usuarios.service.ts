import { Injectable, inject, signal } from '@angular/core';
import { AuthService, Usuario } from '../../core/auth/auth.service';
import { SucursalesService } from '../../shared/sucursales/sucursales.service';

/** Una persona que puede entrar al panel (tabla usuario, con rol ADMIN o EMPLEADO) */
export interface UsuarioDelPanel extends Usuario {
  /** sucursal_id. null en un ADMIN, que las ve todas; un EMPLEADO siempre tiene una y solo ve esa */
  sucursalId: string | null;
  /** ultimo_acceso, como «2026-12-29T09:12:00-05:00»; null si nunca ha entrado */
  ultimoAcceso: string | null;
  /** Apagado, no puede entrar */
  activo: boolean;
}

/**
 * Quiénes pueden entrar al panel.
 *
 * BACKEND: hoy solo está quien inició sesión, y los que se agregan se pierden al recargar: todavía no
 * pueden entrar. Empieza vacía y se llena con GET /api/v1/panel/usuarios. Solo un ADMIN puede usar
 * estas rutas, y eso lo revisa el backend.
 */
@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly yo = inject(AuthService).usuario();
  private readonly matriz = inject(SucursalesService).sucursales()[0];
  private readonly lista = signal<UsuarioDelPanel[]>(
    this.yo
      ? [
          {
            ...this.yo,
            sucursalId: this.yo.rol === 'ADMIN' ? null : this.matriz.id,
            ultimoAcceso: null,
            activo: true,
          },
        ]
      : [],
  );
  readonly usuarios = this.lista.asReadonly();

  /**
   * Cambia el que tiene ese id o, si no existe, lo agrega al final.
   *
   * BACKEND: PUT /usuarios/{id} si ya existía y POST /usuarios si es nuevo; el id lo pone el backend.
   * Al crear uno, le envía un correo con un enlace para que ponga su contraseña; el enlace vence en 24
   * horas y sirve una sola vez. Al apagarlo o cambiarle el rol, cierra las sesiones que tenga abiertas.
   */
  guardar(usuario: UsuarioDelPanel): void {
    this.lista.update((lista) =>
      lista.some(({ id }) => id === usuario.id)
        ? lista.map((otro) => (otro.id === usuario.id ? usuario : otro))
        : [...lista, usuario],
    );
  }
}
