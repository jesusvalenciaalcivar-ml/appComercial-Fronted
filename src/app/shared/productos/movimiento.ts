// BACKEND: este archivo es el contrato de los movimientos. Al lado de cada dato está su columna en
// movimiento_inventario y movimiento_detalle; las que faltan están en el README

export type TipoMovimiento =
  | 'COMPRA'
  | 'VENTA'
  | 'MERMA'
  | 'AJUSTE_ENTRADA'
  | 'AJUSTE_SALIDA'
  // BACKEND: estos dos no existen todavía en tipo_movimiento
  | 'CANCELACION'
  | 'TRASPASO';

/** Cómo se escribe cada uno, y si suma al stock (E, entrada) o resta (S, salida) */
export const TIPOS: Record<TipoMovimiento, { nombre: string; naturaleza: 'E' | 'S' }> = {
  COMPRA: { nombre: 'Compra a proveedor', naturaleza: 'E' },
  VENTA: { nombre: 'Venta', naturaleza: 'S' },
  MERMA: { nombre: 'Baja por caducidad', naturaleza: 'S' },
  CANCELACION: { nombre: 'Pedido cancelado', naturaleza: 'E' },
  AJUSTE_ENTRADA: { nombre: 'Ajuste positivo', naturaleza: 'E' },
  AJUSTE_SALIDA: { nombre: 'Ajuste negativo', naturaleza: 'S' },
  TRASPASO: { nombre: 'Traspaso a otra sucursal', naturaleza: 'S' },
};

/** Cada presentación que entró o salió (tabla movimiento_detalle) */
export interface Linea {
  /** variante_id */
  presentacionId: string;
  /** Siempre positiva: si suma o resta lo dice el tipo */
  cantidad: number;
  /** El código del lote (lote_id); null si no controla caducidad */
  lote: string | null;
  /** costo_unitario, solo en las entradas de mercadería */
  costo: number | null;
}

/** Tabla movimiento_inventario */
export interface Movimiento {
  /** BACKEND: no tiene columna todavía. En pantalla sale como «MOV-000482» */
  numero: number;
  /** Con hora: «2026-12-29T12:05:00-05:00» */
  fecha: string;
  tipo: TipoMovimiento;
  /**
   * De dónde sale: «Pedido #1062», «Fact. 001-002-4518», «Lote Y-219» o el motivo de un ajuste.
   * BACKEND: el pedido tiene pedido_id; la factura no tiene columna todavía
   */
  documento: string;
  /** El nombre de quien lo hizo (usuario_id); «Sistema» si fue automático */
  responsable: string;
  observacion: string;
  detalle: Linea[];
}

/** Lo que se llena en «Ingreso de mercadería» */
export interface Ingreso {
  tipo: 'COMPRA' | 'AJUSTE_ENTRADA';
  documento: string;
  /** Solo el día: «2026-12-29» */
  fecha: string;
  sucursal: string;
  observacion: string;
  detalle: (Linea & { caducidad: string })[];
}

/** 482 → «MOV-000482» */
export function codigo(numero: number): string {
  return `MOV-${String(numero).padStart(6, '0')}`;
}
