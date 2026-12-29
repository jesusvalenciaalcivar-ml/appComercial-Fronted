import { Injectable, signal } from '@angular/core';
import { SUCURSALES } from './datos-ejemplo';
import { Sucursal } from './sucursal';

/**
 * Las sucursales. Las usan la sección Sucursales y, para elegir la de cada persona, Usuarios y roles.
 *
 * BACKEND: hoy son de ejemplo y los cambios se pierden al recargar. Empieza vacía y se llena con
 * GET /api/v1/panel/sucursales, primero la matriz y solo las que tienen activo = true.
 */
@Injectable({ providedIn: 'root' })
export class SucursalesService {
  private readonly lista = signal(SUCURSALES);
  readonly sucursales = this.lista.asReadonly();

  /**
   * Cambia la que tiene ese id o, si no existe, la agrega al final.
   *
   * BACKEND: PUT /sucursales/{id} si ya existía y POST /sucursales si es nueva; el id lo pone el
   * backend.
   */
  guardar(sucursal: Sucursal): void {
    this.lista.update((lista) =>
      lista.some(({ id }) => id === sucursal.id)
        ? lista.map((otra) => (otra.id === sucursal.id ? sucursal : otra))
        : [...lista, sucursal],
    );
  }
}
