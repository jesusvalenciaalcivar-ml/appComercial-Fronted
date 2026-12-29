// BACKEND: este archivo es el contrato de las sucursales (tabla sucursal). Todo tiene su columna

/** Un lugar en el mapa */
export interface Punto {
  latitud: number;
  longitud: number;
}

/** Lo que cuesta llevar un pedido a domicilio. Los montos van en dólares */
export interface ReglasDeEnvio {
  /** costo_envio_base */
  costoBase: number;
  /** costo_envio_por_km */
  costoPorKm: number;
  /** radio_entrega_km; null si no hay límite */
  radioKm: number | null;
  /** envio_gratis_desde; null si nunca es gratis */
  gratisDesde: number | null;
  /** pedido_minimo; 0 si no hay */
  pedidoMinimo: number;
}

/** Un local que vende. Los datos sin comentario se llaman igual que su columna */
export interface Sucursal extends ReglasDeEnvio {
  id: string;
  nombre: string;
  /** es_matriz: la principal, solo una */
  matriz: boolean;
  direccion: string;
  ciudad: string;
  telefono: string;
  whatsapp: string;
  /** horario_atencion, tal como lo lee el cliente: «Lun – Sáb 07:00 – 20:00» */
  horario: string;
  /** latitud y longitud, con 6 decimales */
  ubicacion: Punto;
  /** acepta_pedidos: apagada, la app no deja comprar en ella */
  recibePedidos: boolean;
}

/**
 * Lo que paga el cliente por el envío, según lo que compra y la distancia.
 *
 * BACKEND: solo para el ejemplo de la pantalla. Al vender lo calcula el backend, con esta misma cuenta
 */
export function costoDeEnvio(
  { costoBase, costoPorKm, gratisDesde }: ReglasDeEnvio,
  compra: number,
  km: number,
): number {
  if (gratisDesde !== null && compra >= gratisDesde) return 0;
  return Math.round((costoBase + km * costoPorKm) * 100) / 100;
}
