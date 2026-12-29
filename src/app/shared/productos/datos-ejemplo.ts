import { haceDias } from '../fecha';
import { NombreIcono } from '../icono/icono';
import { Linea, Movimiento, TipoMovimiento } from './movimiento';
import { Categoria, Lote, Marca, Presentacion, Producto, Unidad } from './producto';

// BACKEND: todo este archivo es inventado, nada sale de la base de datos. Los reales llegan con la
// forma de producto.ts. Las pruebas usan estos productos: al conectar, que solo lo importen los
// .spec.ts

const categoria = (
  id: string,
  nombre: string,
  padreId: string | null = null,
  icono?: NombreIcono,
): Categoria => ({ id, nombre, padreId, activa: true, icono });
const LACTEOS = categoria('c1', 'Lácteos y quesos', null, 'queso');
const QUESOS = categoria('c2', 'Quesos', LACTEOS.id);
const LECHES = categoria('c3', 'Leches', LACTEOS.id);
const YOGURES = categoria('c9', 'Yogures', LACTEOS.id);
const VIVERES = categoria('c4', 'Víveres', null, 'arroz');
const GRANOS = categoria('c5', 'Granos', VIVERES.id);
const ACEITES = categoria('c10', 'Aceites', VIVERES.id);
const BEBIDAS = categoria('c7', 'Bebidas', null, 'bebida');
const PANADERIA = categoria('c6', 'Panadería', null, 'pan');
const FRUTAS = categoria('c8', 'Frutas y verduras', null, 'fruta');
export const CATEGORIAS: Categoria[] = [
  LACTEOS,
  QUESOS,
  LECHES,
  YOGURES,
  VIVERES,
  GRANOS,
  ACEITES,
  BEBIDAS,
  PANADERIA,
  FRUTAS,
];

const marca = (id: string, nombre: string, activa = true): Marca => ({ id, nombre, activa });
const DON_DIEGO = marca('m1', 'Don Diego');
const DEL_VALLE = marca('m2', 'Lácteos del Valle');
const LITORAL = marca('m3', 'Granos del Litoral');
const CAMPINA = marca('m4', 'La Campiña');
const DONA_ROSA = marca('m5', 'Doña Rosa');
const PANIFICADORA = marca('m6', 'Panificadora Manabí');
const CAFETAL = marca('m7', 'Cafetal Manabita', false);
export const MARCAS: Marca[] = [
  DON_DIEGO,
  DEL_VALLE,
  LITORAL,
  CAMPINA,
  DONA_ROSA,
  PANIFICADORA,
  CAFETAL,
];

const LIBRA: Unidad = { id: 'u1', nombre: 'Libra', corta: 'lb', decimales: true };
const UNIDAD: Unidad = { id: 'u2', nombre: 'Unidad', corta: 'und', decimales: false };
// La primera es la que sale elegida en una presentación nueva
export const UNIDADES: Unidad[] = [
  UNIDAD,
  { id: 'u3', nombre: 'Kilogramo', corta: 'kg', decimales: true },
  LIBRA,
  { id: 'u4', nombre: 'Litro', corta: 'l', decimales: true },
  { id: 'u5', nombre: 'Paquete', corta: 'paq', decimales: false },
  { id: 'u6', nombre: 'Caja', corta: 'cja', decimales: false },
];

// Todas dicen «Hoy 09:12», como en el diseño
const HOY = new Date(new Date().setHours(9, 12, 0, 0)).toISOString();

let numero = 0;
const p = (
  sku: string,
  descripcion: string,
  precio: number,
  costo: number,
  stock: number,
  minimo = 10,
  unidad = UNIDAD,
  contenido = 1,
): Presentacion => ({
  id: `p${++numero}`,
  sku,
  descripcion,
  unidad,
  contenido,
  precio,
  costo,
  activa: true,
  stock,
  minimo,
  ultimoMovimiento: HOY,
});

const producto = (
  nombre: string,
  categoria: Categoria,
  marca: Marca | null,
  icono: NombreIcono,
  presentaciones: Presentacion[],
  otros: Partial<Producto> = {},
): Producto => ({
  id: String(++numero),
  nombre,
  descripcion: '',
  categoriaId: categoria.id,
  marcaId: marca?.id ?? null,
  controlaCaducidad: [categoria.id, categoria.padreId].includes(LACTEOS.id),
  destacado: false,
  activo: true,
  imagenes: [{ icono }],
  presentaciones,
  ...otros,
});

// Los 10 primeros son los del diseño. Hay 6 con poco stock, 2 de ellos en cero, como dice el Dashboard
// prettier-ignore
export const PRODUCTOS: Producto[] = [
  producto('Queso fresco', QUESOS, DON_DIEGO, 'queso', [
    p('QSO-LB', 'Por libra', 2.5, 1.8, 18.5, 10, LIBRA),
    p('QSO-B2', 'Bloque 2 lb', 4.6, 3.4, 14, 10, UNIDAD, 2),
  ], {
    descripcion: 'Queso fresco elaborado en Manabí con leche de vaca pasteurizada. Ideal para desayunos, bolones y tortillas de verde. Mantener refrigerado.',
    destacado: true, imagenes: [{ icono: 'queso' }, { icono: 'queso' }],
  }),
  producto('Queso mozzarella', QUESOS, DON_DIEGO, 'queso', [p('QMZ-500', 'Bloque 500 g', 3.8, 2.75, 24, 8)]),
  producto('Leche entera', LECHES, DEL_VALLE, 'leche', [p('LEC-1L', 'Funda 1 L', 1.05, 0.82, 96, 40)]),
  producto('Yogur de mora', YOGURES, DEL_VALLE, 'leche', [p('YOG-M1', 'Botella 1 L', 2.2, 1.55, 30, 8)]),
  producto('Arroz blanco', GRANOS, LITORAL, 'arroz', [
    p('ARR-5', 'Funda 5 lb', 3.75, 2.9, 60, 20),
    p('ARR-25', 'Saco 25 lb', 17.5, 14.2, 12, 5),
  ], { destacado: true }),
  producto('Aceite vegetal', ACEITES, CAMPINA, 'aceite', [p('ACE-1L', 'Botella 1 L', 2.85, 2.1, 42, 15)]),
  producto('Azúcar blanca', VIVERES, LITORAL, 'arroz', [p('AZU-2K', 'Funda 2 kg', 2.1, 1.65, 38, 15)]),
  producto('Huevos de granja', VIVERES, DONA_ROSA, 'huevo', [p('HUE-30', 'Cubeta 30 u', 4.5, 3.6, 12, 15)], { controlaCaducidad: true }),
  producto('Mantequilla', LACTEOS, DEL_VALLE, 'queso', [p('MAN-250', 'Barra 250 g', 2.35, 1.7, 4)]),
  producto('Pan de molde', PANADERIA, PANIFICADORA, 'pan', [p('PAN-500', 'Funda 500 g', 1.9, 1.3, 20)]),
  producto('Atún en agua', VIVERES, null, 'productos', [p('ATU-180', 'Lata 180 g', 1.85, 1.35, 54)]),
  producto('Avena en hojuelas', GRANOS, LITORAL, 'arroz', [p('AVE-500', 'Funda 500 g', 1.25, 0.9, 33)]),
  producto('Lenteja', GRANOS, LITORAL, 'arroz', [p('LEN-LB', 'Por libra', 1.1, 0.78, 46.5, 15, LIBRA)]),
  producto('Harina de trigo', GRANOS, LITORAL, 'arroz', [p('HAR-1K', 'Funda 1 kg', 1.4, 1.02, 6)]),
  producto('Café molido', VIVERES, CAFETAL, 'productos', [p('CAF-400', 'Funda 400 g', 5.2, 3.9, 0)]),
  producto('Fideo tallarín', VIVERES, null, 'productos', [p('FID-400', 'Funda 400 g', 0.95, 0.68, 71)]),
  producto('Galletas de sal', PANADERIA, PANIFICADORA, 'pan', [p('GAL-12', 'Paquete 12 u', 1.6, 1.1, 27)]),
  producto('Pan integral', PANADERIA, PANIFICADORA, 'pan', [p('PIN-500', 'Funda 500 g', 2.3, 1.6, 15)]),
  producto('Jugo de naranja', BEBIDAS, CAMPINA, 'leche', [p('JUG-1L', 'Cartón 1 L', 1.75, 1.2, 5)]),
  producto('Agua sin gas', BEBIDAS, null, 'leche', [
    p('AGU-6L', 'Botellón 6 L', 1.5, 0.95, 22),
    p('AGU-500', 'Botella 500 ml', 0.4, 0.22, 140, 40),
  ]),
  producto('Plátano verde', FRUTAS, null, 'fruta', [p('PLA-MA', 'Mano 5 u', 1, 0.65, 31)]),
  producto('Tomate riñón', FRUTAS, null, 'fruta', [p('TOM-LB', 'Por libra', 0.8, 0.5, 26, 10, LIBRA)]),
  producto('Limón sutil', FRUTAS, null, 'fruta', [p('LIM-20', 'Funda 20 u', 1.25, 0.8, 0)]),
  producto('Manjar de leche', LACTEOS, DEL_VALLE, 'productos', [p('MAJ-500', 'Tarrina 500 g', 2.6, 1.9, 11)], { activo: false }),
];

const porSku = (sku: string): Presentacion =>
  PRODUCTOS.flatMap(({ presentaciones }) => presentaciones).find((una) => una.sku === sku)!;

// dias: cuántos faltan para que venza
const lote = (codigo: string, sku: string, cantidad: number, dias: number): Lote => ({
  id: `l${++numero}`,
  codigo,
  presentacionId: porSku(sku).id,
  sucursal: 'Matriz El Carmen',
  cantidad,
  caducidad: haceDias(-dias),
});

// Los 7 primeros son los del diseño. Los de una misma presentación suman lo que dice su stock
export const LOTES: Lote[] = [
  lote('L-1009', 'QSO-LB', 2, -1),
  lote('L-1012', 'QSO-LB', 6, 1),
  lote('Y-221', 'YOG-M1', 12, 4),
  lote('M-088', 'MAN-250', 4, 6),
  lote('LE-3301', 'LEC-1L', 48, 10),
  lote('MZ-554', 'QMZ-500', 24, 17),
  lote('H-0219', 'HUE-30', 12, 26),
  lote('L-1015', 'QSO-B2', 14, 34),
  lote('L-1020', 'QSO-LB', 10.5, 38),
  lote('Y-230', 'YOG-M1', 18, 41),
  lote('LE-3340', 'LEC-1L', 48, 45),
  lote('MJ-102', 'MAJ-500', 11, 60),
];

// dias: hace cuántos fue. Cada producto: «SKU cantidad» o «SKU cantidad lote»
const movimiento = (
  numero: number,
  dias: number,
  hora: string,
  tipo: TipoMovimiento,
  documento: string,
  responsable: string,
  productos: string[],
  observacion = '',
): Movimiento => ({
  numero,
  fecha: new Date(`${haceDias(dias)}T${hora}`).toISOString(),
  tipo,
  documento,
  responsable,
  observacion,
  detalle: productos.map((texto): Linea => {
    const [sku, cantidad, lote] = texto.split(' ');
    const { id, costo } = porSku(sku);
    return {
      presentacionId: id,
      cantidad: Number(cantidad),
      lote: lote ?? null,
      costo: tipo === 'COMPRA' ? costo : null,
    };
  }),
});

// Del más nuevo al más viejo; los 8 primeros son los del diseño
// prettier-ignore
export const MOVIMIENTOS: Movimiento[] = [
  movimiento(482, 0, '12:05', 'VENTA', 'Pedido #1062', 'Sistema', ['ARR-5 3', 'YOG-M1 2 Y-221', 'ATU-180 3']),
  movimiento(481, 0, '10:48', 'VENTA', 'Pedido #1058', 'Sistema', ['QSO-LB 1.5 L-1012', 'ARR-5 2', 'LEC-1L 3 LE-3301', 'ACE-1L 1']),
  movimiento(480, 0, '08:30', 'COMPRA', 'Fact. 001-002-4518', 'Ana Vera', [
    'ARR-5 40', 'ARR-25 6', 'AZU-2K 24', 'AVE-500 20', 'LEN-LB 30', 'FID-400 48',
    'ATU-180 36', 'ACE-1L 24', 'GAL-12 20', 'AGU-6L 12', 'AGU-500 96', 'PAN-500 15',
  ], 'Entrega de víveres de la semana'),
  movimiento(479, 1, '19:40', 'MERMA', 'Lote Y-219', 'Ana Vera', ['YOG-M1 3 Y-219']),
  movimiento(478, 1, '18:02', 'CANCELACION', 'Pedido #1055', 'Sistema', ['LEC-1L 2 LE-3301', 'HUE-30 1 H-0219']),
  movimiento(477, 1, '17:15', 'AJUSTE_SALIDA', 'Conteo físico', 'Carlos Moreira', ['PAN-500 1', 'TOM-LB 2.5']),
  movimiento(476, 1, '15:20', 'TRASPASO', 'Hacia Sucursal Centro', 'Carlos Moreira', ['ARR-5 10', 'AZU-2K 6', 'FID-400 12', 'ATU-180 12', 'AGU-500 24']),
  movimiento(475, 1, '09:10', 'COMPRA', 'Fact. 001-001-9932', 'Ana Vera', [
    'QSO-LB 10.5 L-1020', 'QSO-B2 14 L-1015', 'QMZ-500 24 MZ-554', 'LEC-1L 48 LE-3340',
    'YOG-M1 18 Y-230', 'MAN-250 4 M-088', 'HUE-30 12 H-0219', 'MAJ-500 11 MJ-102',
  ]),
  movimiento(474, 5, '16:40', 'VENTA', 'Pedido #1031', 'Sistema', ['CAF-400 2', 'PAN-500 1']),
  movimiento(473, 12, '08:15', 'COMPRA', 'Fact. 001-002-4390', 'Ana Vera', ['PLA-MA 20', 'TOM-LB 30', 'LIM-20 10']),
  movimiento(472, 45, '18:30', 'AJUSTE_ENTRADA', 'Conteo físico', 'Carlos Moreira', ['HAR-1K 2']),
];
