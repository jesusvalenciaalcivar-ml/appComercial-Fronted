import { Injectable, computed, signal } from '@angular/core';
import { OFERTAS } from './datos-ejemplo';
import { Oferta, estadoDe } from './oferta';

/**
 * Las ofertas. Las usan la sección Ofertas, con su formulario, y la etiqueta «Oferta» de la lista de productos.
 *
 * BACKEND: hoy son de ejemplo y los cambios se pierden al recargar. Empieza vacía y se llena con
 * GET /api/v1/panel/ofertas.
 */
@Injectable({ providedIn: 'root' })
export class OfertasService {
  private readonly lista = signal(OFERTAS);
  readonly ofertas = this.lista.asReadonly();

  /** Los id de los productos que hoy tienen descuento */
  readonly enOferta = computed(
    () =>
      new Set(
        this.ofertas()
          .filter((oferta) => estadoDe(oferta) === 'ACTIVA')
          .flatMap(({ productoIds }) => productoIds),
      ),
  );

  /**
   * Cambia la oferta que tiene ese id o, si no existe, la agrega al principio.
   *
   * BACKEND: PUT /ofertas/{id} si ya existía y POST /ofertas si es nueva; el id lo pone el backend.
   */
  guardar(oferta: Oferta): void {
    this.lista.update((lista) =>
      lista.some(({ id }) => id === oferta.id)
        ? lista.map((otra) => (otra.id === oferta.id ? oferta : otra))
        : [oferta, ...lista],
    );
  }

  /** BACKEND: PATCH /ofertas/{id}/activo */
  encender(id: string, encendida: boolean): void {
    this.lista.update((lista) =>
      lista.map((oferta) => (oferta.id === id ? { ...oferta, encendida } : oferta)),
    );
  }
}
