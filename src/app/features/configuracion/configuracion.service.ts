import { Injectable, signal } from '@angular/core';
import { Cuenta, Opcion } from './ajustes';
import { CUENTAS, METODOS_DE_PAGO, TIPOS_DE_ENTREGA } from './datos-ejemplo';

/**
 * Cómo se paga, cómo se entrega y a qué cuentas se transfiere, en todas las sucursales.
 *
 * BACKEND: hoy es de ejemplo y los cambios se pierden al recargar. Solo un ADMIN puede cambiar esto, y
 * eso lo revisa el backend: quien cambie una cuenta bancaria recibe el dinero de los clientes.
 */
@Injectable({ providedIn: 'root' })
export class ConfiguracionService {
  // BACKEND: GET /api/v1/panel/metodos-pago, /tipos-entrega y /cuentas-bancarias
  private readonly listas = {
    pago: signal(METODOS_DE_PAGO),
    entrega: signal(TIPOS_DE_ENTREGA),
  };
  private readonly listaCuentas = signal(CUENTAS);
  readonly metodosDePago = this.listas.pago.asReadonly();
  readonly tiposDeEntrega = this.listas.entrega.asReadonly();
  readonly cuentas = this.listaCuentas.asReadonly();

  /** BACKEND: PATCH /metodos-pago/{codigo}/activo o /tipos-entrega/{codigo}/activo */
  activar(lista: 'pago' | 'entrega', codigo: string, activa: boolean): void {
    this.listas[lista].update((opciones) =>
      opciones.map((opcion) => (opcion.codigo === codigo ? { ...opcion, activa } : opcion)),
    );
  }

  /**
   * Cambia la cuenta que tiene ese id o, si no existe, la agrega al final.
   *
   * BACKEND: PUT /cuentas-bancarias/{id} si ya existía y POST /cuentas-bancarias si es nueva; el id lo
   * pone el backend.
   */
  guardarCuenta(cuenta: Cuenta): void {
    this.listaCuentas.update((lista) =>
      lista.some(({ id }) => id === cuenta.id)
        ? lista.map((otra) => (otra.id === cuenta.id ? cuenta : otra))
        : [...lista, cuenta],
    );
  }
}
