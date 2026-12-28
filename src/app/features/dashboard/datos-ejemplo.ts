import { EstadoPedido } from '../../shared/estado-pedido/estado-pedido';

// BACKEND: todo este archivo es inventado, nada sale de la base de datos. La propuesta es una sola
// ruta, GET /api/v1/panel/dashboard, que responda con esta misma forma

/** La sucursal elegida en la barra de arriba */
export const SUCURSAL = 'Matriz El Carmen';

/** Las tarjetas de arriba. variacion: % de ventas contra el mismo día de la semana pasada */
export const RESUMEN = {
  ventasHoy: 412.8,
  variacion: 18,
  pedidosHoy: 23,
  pedidosEnCurso: 5,
  stockBajo: 6,
  sinStock: 2,
};

/** El gráfico de barras, un elemento por día */
export const VENTAS_SEMANA = [
  { dia: 'Lun 13', total: 305.2 },
  { dia: 'Mar 14', total: 288.4 },
  { dia: 'Mié 15', total: 412.1 },
  { dia: 'Jue 16', total: 356.9 },
  { dia: 'Vie 17', total: 299.5 },
  { dia: 'Sáb 18', total: 487.3 },
];

/** Los números al lado del gráfico */
export const TOTALES_SEMANA = { total: 2557.8, ticketPromedio: 15.41, pedidos: 166 };

/** Cuántos pedidos hay en cada estado sin terminar */
export const EN_CURSO: { estado: EstadoPedido; cantidad: number }[] = [
  { estado: 'PENDIENTE', cantidad: 4 },
  { estado: 'CONFIRMADO', cantidad: 1 },
  { estado: 'EN_PREPARACION', cantidad: 2 },
  { estado: 'LISTO', cantidad: 1 },
  { estado: 'EN_CAMINO', cantidad: 1 },
];

/** Los más nuevos primero */
export const ULTIMOS_PEDIDOS: {
  numero: number;
  cliente: string;
  hora: string;
  entrega: string;
  total: number;
  estado: EstadoPedido;
}[] = [
  {
    numero: 1065,
    cliente: 'Jorge Alcívar',
    hora: '12:18',
    entrega: 'Domicilio',
    total: 31.75,
    estado: 'PENDIENTE',
  },
  {
    numero: 1064,
    cliente: 'Karla Vélez',
    hora: '12:10',
    entrega: 'Retiro',
    total: 8.9,
    estado: 'EN_PREPARACION',
  },
  {
    numero: 1063,
    cliente: 'Luis Mendoza',
    hora: '12:05',
    entrega: 'Domicilio',
    total: 12.45,
    estado: 'PENDIENTE',
  },
  {
    numero: 1062,
    cliente: 'Andrea Cedeño',
    hora: '11:52',
    entrega: 'Domicilio',
    total: 24.3,
    estado: 'CONFIRMADO',
  },
];

/** vence: por caducar (si no, poco stock); urgente: se pinta en rojo */
export const ALERTAS: { producto: string; detalle: string; vence: boolean; urgente: boolean }[] = [
  {
    producto: 'Queso fresco · lote L-1012',
    detalle: 'Vence mañana · 6 lb',
    vence: true,
    urgente: true,
  },
  {
    producto: 'Yogur de mora · lote Y-221',
    detalle: 'Vence en 4 días · 12 und',
    vence: true,
    urgente: false,
  },
  { producto: 'Mantequilla 250 g', detalle: 'Stock 4 · mínimo 10', vence: false, urgente: true },
  { producto: 'Huevos cubeta 30 u', detalle: 'Stock 12 · mínimo 15', vence: false, urgente: false },
];
