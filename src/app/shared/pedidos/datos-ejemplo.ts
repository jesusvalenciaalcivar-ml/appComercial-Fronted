import { EstadoPedido } from '../estado-pedido/estado-pedido';
import { NombreIcono } from '../icono/icono';
import { Cliente, Comprobante, EstadoPago, MetodoPago, Pedido } from './pedido';

// BACKEND: todo este archivo es inventado, nada sale de la base de datos. Los reales llegan con la
// forma de pedido.ts. Las pruebas usan estos pedidos: al conectar, que solo lo importen los .spec.ts

// Precios en centavos: sumar 0.1 + 0.2 en dólares deja decimales de más
// [nombre, presentación, icono, precio, descuento, unidad]
const CATALOGO = {
  queso: ['Queso fresco', 'Por libra · lote L-1015', 'queso', 250, 37, 'lb'],
  arroz: ['Arroz blanco', 'Funda 5 lb', 'arroz', 375, 0, ''],
  leche: ['Leche entera', 'Funda 1 L', 'leche', 105, 0, ''],
  aceite: ['Aceite vegetal', 'Botella 1 L', 'aceite', 285, 29, ''],
  huevos: ['Huevos', 'Cubeta 30 u', 'productos', 425, 0, ''],
  yogur: ['Yogur de mora', 'Botella 1 L', 'leche', 200, 0, ''],
  mantequilla: ['Mantequilla', 'Barra 250 g', 'queso', 240, 0, ''],
  pan: ['Pan de molde', 'Funda 500 g', 'productos', 150, 0, ''],
  atun: ['Atún en agua', 'Lata 180 g', 'productos', 185, 0, ''],
  azucar: ['Azúcar', 'Funda 2 kg', 'arroz', 210, 0, ''],
} satisfies Record<string, [string, string, NombreIcono, number, number, string]>;

const cliente = (
  nombres: string,
  apellidos: string,
  correo: string,
  telefono: string,
  pedidos: number,
  desde: string,
): Cliente => ({
  nombres,
  apellidos,
  correo: `${correo}@example.com`,
  telefono,
  pedidos,
  desde,
});

const JORGE = cliente('Jorge', 'Alcívar', 'jorge.alcivar', '099 210 4478', 6, 'mayo');
const KARLA = cliente('Karla', 'Vélez', 'karla.velez', '098 334 7120', 9, 'abril');
const LUIS = cliente('Luis', 'Mendoza', 'luis.mendoza', '097 845 1093', 3, 'junio');
const ANDREA = cliente('Andrea', 'Cedeño', 'andrea.cedeno', '099 671 2284', 11, 'marzo');
const PEDRO = cliente('Pedro', 'Zambrano', 'pedro.zambrano', '096 502 8837', 2, 'julio');
const MARIA = cliente('María José', 'López Vera', 'maria.lopez', '098 765 4321', 14, 'marzo');
const ROSA = cliente('Rosa', 'Macías', 'rosa.macias', '099 118 6350', 21, 'enero');
const DIANA = cliente('Diana', 'Loor', 'diana.loor', '098 407 9912', 8, 'abril');
const RICARDO = cliente('Ricardo', 'Bravo', 'ricardo.bravo', '097 263 5041', 1, 'julio');
const GABRIELA = cliente('Gabriela', 'Intriago', 'gabriela.intriago', '096 938 1705', 5, 'mayo');
const TERESA = cliente('Teresa', 'Moreira', 'teresa.moreira', '099 554 3018', 17, 'febrero');
const FREDDY = cliente('Freddy', 'Párraga', 'freddy.parraga', '098 126 7749', 4, 'junio');
const MONICA = cliente('Mónica', 'Chávez', 'monica.chavez', '098 640 2257', 7, 'abril');

const JUAN = 'Juan Carlos Pinargote';
const BYRON = 'Byron Chila';
export const REPARTIDORES = [JUAN, BYRON];

const PICHINCHA = { banco: 'Banco Pichincha', tipo: 'Ahorros', numero: '2204556671' };
const PACIFICO = { banco: 'Banco del Pacífico', tipo: 'Ahorros', numero: '1047728305' };

const comprobante = (
  numero: string,
  monto: number,
  hora: string,
  desde: string,
  cuenta: Comprobante['cuenta'],
  enviado: string,
  haceMinutos: number,
): Comprobante => ({
  numero,
  monto,
  fecha: `19/10/2026 ${hora}`,
  desde,
  cuenta,
  enviado,
  haceMinutos,
});

// Uno correcto, uno con el monto distinto (1061) y uno que repite el número del 1041 (1049)
const COMPROBANTES: Record<number, Comprobante> = {
  1063: comprobante('004127730', 12.45, '12:07', '****8812', PICHINCHA, '12:09', 8),
  1061: comprobante('000835516', 6, '11:49', '****3047', PACIFICO, '11:52', 25),
  1049: comprobante('004120958', 18.9, '07:06', '****5590', PICHINCHA, '11:35', 42),
  1041: comprobante('004120958', 8.9, '07:06', '****5590', PICHINCHA, '07:08', 309),
};

// Sin entrega, el cliente lo retira en la sucursal. El envío va en centavos
type Entrega = [direccion: string, referencia: string, km: number, envio: number, quien?: string];

// Arma un pedido completo: calcula los montos, el estado del pago y el historial
function pedido(
  numero: number,
  hora: string,
  estado: EstadoPedido,
  metodoPago: MetodoPago,
  cliente: Cliente,
  lineas: [keyof typeof CATALOGO, number][],
  entrega?: Entrega,
  pagaCon = 0,
): Pedido {
  let subtotal = 0;
  let conDescuento = 0;
  const productos = lineas.map(([clave, cantidad]) => {
    const [nombre, detalle, icono, precio, descuento, unidad] = CATALOGO[clave];
    const linea = Math.round(cantidad * (precio - descuento));
    subtotal += Math.round(cantidad * precio);
    conDescuento += linea;
    return {
      nombre,
      detalle,
      icono,
      cantidad,
      unidad,
      precio: precio / 100,
      descuento: descuento / 100,
      subtotal: linea / 100,
    };
  });
  const [direccion, referencia, km, envio, repartidor] = entrega ?? ['', '', 0, 0];

  return {
    numero,
    hora,
    estado,
    cliente,
    productos,
    domicilio: entrega ? { direccion, referencia, km, repartidor: repartidor ?? null } : null,
    metodoPago,
    estadoPago: estadoDelPago(estado, metodoPago),
    comprobante: COMPROBANTES[numero] ?? null,
    motivoRechazo: null,
    pagaCon: pagaCon || null,
    subtotal: subtotal / 100,
    ahorro: (subtotal - conDescuento) / 100,
    envio: envio / 100,
    total: (conDescuento + envio) / 100,
    historial: historial(hora, estado, metodoPago, pagaCon, repartidor),
  };
}

// En qué queda el pago según el estado del pedido y cómo se paga
function estadoDelPago(estado: EstadoPedido, metodo: MetodoPago): EstadoPago {
  if (estado === 'CANCELADO') return metodo === 'TARJETA' ? 'REEMBOLSADO' : 'RECHAZADO';
  if (estado === 'ENTREGADO' || metodo === 'TARJETA') return 'APROBADO';
  if (metodo === 'EFECTIVO') return 'PENDIENTE';
  return estado === 'PENDIENTE' ? 'EN_REVISION' : 'APROBADO';
}

// Los pasos por los que ya pasó, cada uno unos minutos después de la hora del pedido
function historial(
  hora: string,
  estado: EstadoPedido,
  metodo: MetodoPago,
  pagaCon: number,
  repartidor?: string,
): Pedido['historial'] {
  const [horas, minutos] = hora.split(':').map(Number);
  const paso = (estado: EstadoPedido, despues: number, detalle: string) => {
    const total = horas * 60 + minutos + despues;
    const dos = (valor: number) => String(valor).padStart(2, '0');
    return { estado, hora: `${dos(Math.floor(total / 60))}:${dos(total % 60)}`, detalle };
  };

  const pendiente = paso('PENDIENTE', 0, 'Cliente · Hizo el pedido desde la app');
  if (estado === 'CANCELADO') {
    return [pendiente, paso(estado, 20, 'Ana Vera · El comprobante no coincide con el total')];
  }

  const confirmado = {
    EFECTIVO: paso('CONFIRMADO', 0, `Sistema · Pago contra entrega, cambio de $${pagaCon}`),
    TRANSFERENCIA: paso('CONFIRMADO', 5, 'Ana Vera · Comprobante verificado'),
    TARJETA: paso('CONFIRMADO', 0, 'Sistema · Pago con tarjeta aprobado'),
  }[metodo];
  const recorrido = [
    pendiente,
    confirmado,
    paso('EN_PREPARACION', 7, 'Ana Vera (empleada)'),
    paso('LISTO', 25, 'Ana Vera (empleada)'),
    ...(repartidor ? [paso('EN_CAMINO', 33, `Ana Vera · Repartidor: ${repartidor}`)] : []),
    paso('ENTREGADO', 58, repartidor ?? 'Ana Vera'),
  ];
  return recorrido.slice(0, recorrido.findIndex((paso) => paso.estado === estado) + 1);
}

// Del más nuevo al más antiguo
// prettier-ignore
export const PEDIDOS: Pedido[] = [
  pedido(1065, '12:18', 'PENDIENTE', 'TARJETA', JORGE,
    [['arroz', 3], ['huevos', 3], ['pan', 3], ['atun', 1]],
    ['Av. Chone y Salustio Giler', 'edificio azul, segundo piso', 2.4, 140]),
  pedido(1064, '12:10', 'EN_PREPARACION', 'EFECTIVO', KARLA,
    [['leche', 1], ['huevos', 1], ['pan', 1], ['azucar', 1]], undefined, 10),
  pedido(1063, '12:05', 'PENDIENTE', 'TRANSFERENCIA', LUIS,
    [['arroz', 1], ['leche', 2], ['mantequilla', 1], ['pan', 2]],
    ['Av. Chone y 4 de Diciembre', 'junto a la farmacia', 1.8, 120]),
  pedido(1062, '11:52', 'CONFIRMADO', 'TARJETA', ANDREA,
    [['arroz', 3], ['yogur', 2], ['atun', 3], ['azucar', 1]],
    ['Av. Chone y Carlos Alberto Aray', 'portón negro', 2.4, 140]),
  pedido(1061, '11:40', 'PENDIENTE', 'TRANSFERENCIA', PEDRO,
    [['arroz', 1], ['leche', 1], ['yogur', 1]]),
  pedido(1058, '10:15', 'EN_CAMINO', 'EFECTIVO', MARIA,
    [['queso', 1.5], ['arroz', 2], ['leche', 3], ['aceite', 1]],
    ['Av. Chone y Eloy Alfaro, Cdla. Los Ángeles',
      'casa verde de dos pisos · “Timbre dañado, llamar al llegar”', 1.8, 120, JUAN], 50),
  pedido(1057, '09:48', 'LISTO', 'TARJETA', ROSA,
    [['arroz', 2], ['leche', 1], ['huevos', 1], ['mantequilla', 1]]),
  pedido(1056, '09:30', 'ENTREGADO', 'EFECTIVO', DIANA,
    [['arroz', 3], ['leche', 3], ['huevos', 1], ['yogur', 1]],
    ['Av. Chone y Libertad', 'frente al parque', 2.4, 140, BYRON], 30),
  pedido(1055, '09:02', 'CANCELADO', 'TRANSFERENCIA', RICARDO,
    [['leche', 2], ['huevos', 1], ['atun', 1]],
    ['Av. Chone y Bolívar', 'local esquinero', 2.4, 140]),
  pedido(1054, '08:41', 'ENTREGADO', 'TARJETA', GABRIELA,
    [['arroz', 1], ['yogur', 2], ['pan', 1], ['azucar', 1]]),
  pedido(1053, '08:36', 'ENTREGADO', 'TARJETA', TERESA,
    [['queso', 2], ['pan', 2], ['mantequilla', 1]],
    ['Av. Chone y Sucre', 'casa de una planta', 1.2, 100, JUAN]),
  pedido(1052, '08:30', 'EN_PREPARACION', 'TRANSFERENCIA', FREDDY,
    [['arroz', 4], ['aceite', 2], ['azucar', 2]],
    ['Av. Chone y Rocafuerte', 'bodega con rejas blancas', 3.1, 160]),
  pedido(1051, '08:22', 'ENTREGADO', 'EFECTIVO', ROSA,
    [['leche', 4], ['huevos', 1]], undefined, 20),
  pedido(1050, '08:15', 'ENTREGADO', 'TARJETA', ANDREA,
    [['queso', 1], ['pan', 1], ['yogur', 1]],
    ['Av. Chone y Carlos Alberto Aray', 'portón negro', 2.4, 140, BYRON]),
  pedido(1049, '08:04', 'PENDIENTE', 'TRANSFERENCIA', MONICA,
    [['arroz', 2], ['yogur', 3], ['pan', 2], ['mantequilla', 1]]),
  pedido(1048, '07:58', 'ENTREGADO', 'EFECTIVO', DIANA,
    [['arroz', 1], ['queso', 2.5], ['leche', 2]],
    ['Av. Chone y Libertad', 'frente al parque', 2.4, 140, JUAN], 20),
  pedido(1047, '07:51', 'ENTREGADO', 'TARJETA', KARLA,
    [['huevos', 2], ['pan', 2]]),
  pedido(1046, '07:44', 'CANCELADO', 'TRANSFERENCIA', PEDRO,
    [['azucar', 1], ['mantequilla', 2]]),
  pedido(1045, '07:36', 'ENTREGADO', 'TRANSFERENCIA', MARIA,
    [['leche', 6], ['yogur', 2], ['pan', 1]],
    ['Av. Chone y Eloy Alfaro, Cdla. Los Ángeles', 'casa verde de dos pisos', 1.8, 120, BYRON]),
  pedido(1044, '07:29', 'ENTREGADO', 'EFECTIVO', TERESA,
    [['arroz', 2], ['aceite', 1], ['atun', 2]], undefined, 20),
  pedido(1043, '07:21', 'ENTREGADO', 'TARJETA', GABRIELA,
    [['queso', 1.5], ['huevos', 1]]),
  pedido(1042, '07:13', 'ENTREGADO', 'EFECTIVO', LUIS,
    [['arroz', 1], ['azucar', 1], ['leche', 2]],
    ['Av. Chone y 4 de Diciembre', 'junto a la farmacia', 1.8, 120, JUAN], 10),
  pedido(1041, '07:05', 'ENTREGADO', 'TRANSFERENCIA', FREDDY,
    [['mantequilla', 1], ['pan', 3], ['yogur', 1]]),
];
