import { ahora } from '../fecha';
import { NombreIcono } from '../icono/icono';

// BACKEND: este archivo es el contrato de las ofertas (tablas oferta y oferta_producto)

export interface Oferta {
  id: string;
  nombre: string;
  /** tipo_descuento. BACKEND: revisar cómo se llama allá el de monto fijo */
  tipo: 'PORCENTAJE' | 'MONTO_FIJO';
  /** 15 es 15 % o $15, según el tipo */
  valor: number;
  /** fecha_inicio, con la hora de Ecuador: «2026-12-26T00:00» */
  desde: string;
  /** fecha_fin. Ese minuto todavía vale: «2027-01-01T23:59» */
  hasta: string;
  /** El interruptor: apagada no se aplica aunque sea su fecha */
  encendida: boolean;
  productoIds: string[];
  /** La imagen para la app; null si no tiene. BACKEND: revisar su columna */
  banner: string | null;
  /** mostrar_banner: si sale en el inicio de la app */
  enInicio: boolean;
  /** BACKEND: el color y el dibujo del cartel no tienen columna; las nuevas salen en azul */
  color: 'rojo' | 'azul' | 'cafe' | 'verde';
  icono: NombreIcono;
}

/** APAGADA es la que se detuvo a mano antes de su fecha final */
export type EstadoOferta = 'ACTIVA' | 'PROGRAMADA' | 'FINALIZADA' | 'APAGADA';

/** Sale de las fechas y del interruptor; no se guarda */
export function estadoDe({ desde, hasta, encendida }: Oferta): EstadoOferta {
  const momento = ahora();
  if (hasta < momento) return 'FINALIZADA';
  if (!encendida) return 'APAGADA';
  return desde > momento ? 'PROGRAMADA' : 'ACTIVA';
}

/**
 * Lo que se paga con la oferta: $2.50 con 15 % son $2.13.
 * BACKEND: solo para mostrarlo. Al vender lo calcula el backend, y debe redondear igual
 */
export function conDescuento(
  precio: number,
  { tipo, valor }: Pick<Oferta, 'tipo' | 'valor'>,
): number {
  const centavos = Math.round(precio * 100);
  const queda =
    tipo === 'PORCENTAJE' ? (centavos * (100 - valor)) / 100 : centavos - Math.round(valor * 100);
  return Math.max(0, Math.round(queda)) / 100;
}
