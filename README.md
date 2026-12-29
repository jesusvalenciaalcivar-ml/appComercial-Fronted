# Comercial Don Diego · Panel de administración

Frontend en Angular 22. Se conecta con el backend de Spring en `http://localhost:8081`.

**¿Vienes a unirlo con el backend?** Empieza por
[Conectar los pedidos con el backend](#conectar-los-pedidos-con-el-backend), sigue con
[Conectar el catálogo con el backend](#conectar-el-catálogo-con-el-backend),
[Conectar las ofertas con el backend](#conectar-las-ofertas-con-el-backend),
[Conectar los clientes y los reportes](#conectar-los-clientes-y-los-reportes-con-el-backend), y termina
con [Conectar la administración](#conectar-la-administración-con-el-backend).

## Comandos

| Para…                               | Comando         |
| ----------------------------------- | --------------- |
| Arrancar en `http://localhost:4200` | `npm start`     |
| Correr las pruebas                  | `npm test`      |
| Generar la versión final en `dist/` | `npm run build` |

El backend solo acepta el puerto 4200. Si `npm start` ofrece otro, es que el 4200 ya está en uso.

## Qué funciona y qué falta

| Pantalla                              | Estado                                                             |
| ------------------------------------- | ------------------------------------------------------------------ |
| Inicio de sesión, renovación y cierre | **Conectado** con el backend                                       |
| Dashboard                             | Se ve completo, con datos de ejemplo                               |
| Pedidos: lista y detalle              | Funcionan con datos de ejemplo; los cambios se pierden al recargar |
| Transferencias                        | Igual que Pedidos                                                  |
| Productos: lista, agregar y editar    | Igual que Pedidos                                                  |
| Categorías y marcas                   | Igual que Pedidos                                                  |
| Stock                                 | Igual que Pedidos                                                  |
| Lotes y vencimientos                  | Igual que Pedidos                                                  |
| Movimientos e Ingreso de mercadería   | Igual que Pedidos                                                  |
| Ofertas: lista, crear y editar        | Igual que Pedidos                                                  |
| Clientes                              | Se ve, se busca y se ordena, con datos de ejemplo                  |
| Reportes                              | Se ve completo, con datos de ejemplo                               |
| Sucursales                            | Igual que Pedidos. El mapa sí es real                              |
| Usuarios y roles                      | Igual que Pedidos                                                  |
| Configuración                         | Igual que Pedidos                                                  |

Se ven pero todavía no hacen nada:

- **Pedidos:** «Exportar», el filtro «Hoy», las casillas de cada fila, «Cancelar pedido» e «Imprimir».
- **Transferencias:** «Ver imagen completa» y elegir sucursal.
- **Productos:** «Importar Excel» y las casillas de cada fila.
- **Stock:** elegir sucursal.
- **Lotes y vencimientos:** elegir sucursal. La revisión automática de las 06:00 es solo un texto.
- **Movimientos:** los pedidos que se entregan o se cancelan en el panel todavía no dejan su movimiento
  ni cambian el stock. Los que se ven de «Venta» y «Pedido cancelado» son de ejemplo.
- **Ofertas:** el descuento no cambia todavía los precios que muestran Productos y Pedidos.
- **Clientes:** «Exportar». La ventana del ojito solo muestra los pedidos de hoy.
- **Reportes:** «Exportar Excel» y elegir sucursal.
- **Usuarios y roles:** «Enviar invitación» agrega a la persona a la lista, pero el correo todavía no
  sale y no puede entrar.
- **Configuración:** lo que se apaga no cambia todavía en la app de los clientes.
- **Dashboard:** «7 días / 30 días».
- **Barra de arriba:** elegir sucursal, el buscador y la campana.
- **Login:** «Mantener sesión iniciada» y «¿Olvidaste tu contraseña?».

## Conectar los pedidos con el backend

Esta parte es para quien una el panel con Spring. **En el código, busca `BACKEND:`**: cada sitio que
hay que cambiar tiene esa marca y dice qué hacer.

### Lo que ya está resuelto

- **El token se pone solo.** Toda petición a `/api/v1/panel/…` sale con él, y si responde 401 se
  renueva la sesión y se repite una vez (`core/auth/auth.interceptor.ts`). Usa siempre esa ruta: a
  cualquier otra no se le manda el token.
- **Al desarrollar**, `npm start` pasa todo lo que empieza con `/api` al puerto 8081
  (`proxy.conf.json`), así que en el código se escribe solo `/api/v1/panel/pedidos`.
- **En producción ese puente no existe.** El panel y la API deben responder en el mismo dominio.

### Las rutas que hacen falta

Son una propuesta: todavía no existen. Si se elige otro nombre, se cambia en
`shared/pedidos/pedidos.service.ts`. Todas empiezan con `/api/v1/panel`.

| Ruta                                            | Recibe                    | Para qué                                         |
| ----------------------------------------------- | ------------------------- | ------------------------------------------------ |
| `GET /pedidos`                                  |                           | La lista, cada uno completo                      |
| `PATCH /pedidos/{numero}/estado`                | `{ "estado": "LISTO" }`   | El botón verde del pedido                        |
| `GET /repartidores`                             |                           | Quiénes pueden llevarlo: `id` y nombre           |
| `PATCH /pedidos/{numero}/repartidor`            | `{ "repartidorId": "…" }` | Elegir quién lo lleva                            |
| `POST /pedidos/{numero}/transferencia/aprobar`  |                           | Aprueba el pago y confirma el pedido             |
| `POST /pedidos/{numero}/transferencia/rechazar` | `{ "motivo": "…" }`       | Rechaza el pago; el pedido sigue pendiente       |
| `GET /pedidos/{numero}/comprobante`             |                           | La foto que subió el cliente                     |
| `POST /pedidos/{numero}/cancelar`               | `{ "motivo": "…" }`       | El botón «Cancelar», que aún no tiene función    |
| `GET /dashboard`                                |                           | Todo lo de `features/dashboard/datos-ejemplo.ts` |

Las que cambian un pedido deben **responder con el pedido ya cambiado**, completo. Así la pantalla
muestra lo que de verdad quedó guardado.

### Cómo debe llegar un pedido

La forma exacta está en `shared/pedidos/pedido.ts`, con la tabla y la columna de cada dato. Ejemplo:

```jsonc
{
  "numero": 1063,
  "hora": "12:05",
  "estado": "PENDIENTE",
  "cliente": {
    "id": "10",
    "nombres": "Luis",
    "apellidos": "Mendoza",
    "correo": "luis.mendoza@example.com",
    "telefono": "097 845 1093",
    // Sin contar los cancelados
    "pedidos": 3,
    "desde": "junio",
  },
  "productos": [
    // «icono» no viene del backend: se elige en el panel
    {
      "nombre": "Arroz blanco",
      "detalle": "Funda 5 lb",
      "cantidad": 1,
      "unidad": "",
      "precio": 3.75,
      "descuento": 0,
      "subtotal": 3.75,
    },
  ],
  // null si lo retira en la sucursal
  "domicilio": {
    "direccion": "Av. Chone y 4 de Diciembre",
    "referencia": "junto a la farmacia",
    "km": 1.8,
    "repartidor": null,
  },
  "metodoPago": "TRANSFERENCIA",
  "estadoPago": "EN_REVISION",
  // null si no paga por transferencia
  "comprobante": {
    "numero": "004127730",
    "monto": 12.45,
    "fecha": "19/10/2026 12:07",
    "desde": "****8812",
    "cuenta": { "banco": "Banco Pichincha", "tipo": "Ahorros", "numero": "2204556671" },
    "enviado": "12:09",
    "haceMinutos": 8,
  },
  "motivoRechazo": null,
  "pagaCon": null,
  "subtotal": 11.25,
  "ahorro": 0,
  "envio": 1.2,
  "total": 12.45,
  "historial": [
    { "estado": "PENDIENTE", "hora": "12:05", "detalle": "Cliente · Hizo el pedido desde la app" },
  ],
}
```

Las horas (`hora`, `enviado`) son texto porque los datos son inventados. Lo mejor es que el backend
mande la fecha completa (`2026-10-19T12:05:00-05:00`) y el panel saque de ahí la hora, «hoy» y
«hace 8 min».

### Reglas que debe revisar el backend

El panel esconde los botones que no tocan, pero eso no protege nada: una petición se puede enviar sin
pasar por la pantalla. El backend debe revisar todo otra vez.

1. **El pedido solo pasa al estado que sigue.** Si no toca, responde 409.
   - A domicilio: `PENDIENTE` → `CONFIRMADO` → `EN_PREPARACION` → `LISTO` → `EN_CAMINO` → `ENTREGADO`
   - Retiro en sucursal: igual, pero de `LISTO` pasa directo a `ENTREGADO`
2. **Sin repartidor no sale:** hace falta para pasar a `EN_CAMINO`, y desde ahí ya no se cambia.
3. **Una transferencia pendiente solo se confirma aprobándola**, nunca por la ruta de estado.
4. **Aprobar o rechazar** solo si el pago está `EN_REVISION`. Aprobar deja el pago `APROBADO` y el
   pedido `CONFIRMADO`. Rechazar exige un motivo de hasta 250 letras, deja el pago `RECHAZADO` y el
   pedido sigue `PENDIENTE`.
5. **Un comprobante no se usa dos veces.** El panel avisa, pero solo mira los pedidos que tiene
   cargados y deja aprobar igual. Falta decidir si se debe impedir.
6. **Al entregar**, un pago contra entrega queda `APROBADO`.
7. **Cancelar** exige un motivo y devuelve el stock si ya había salido.
8. **Quién hizo el cambio** se saca del token, nunca de lo que envía el navegador.
9. Pedido, pago e historial **se guardan juntos o no se guarda ninguno**.

### Lo que falta en la base de datos

La pantalla de Transferencias muestra datos que la tabla `pago` no guarda en una columna propia.
Hay que decidir dónde van, o quitarlos de la pantalla:

- El número del comprobante, el monto que dice, la fecha en que se hizo y la cuenta de origen.
- El plazo para pagar. El panel muestra 24 horas desde el pedido, tomado del diseño.

### Paso a paso en el panel

**1. `pedidos.service.ts` llama al backend.** Las pantallas ya leen de `pedidos()`, así que se
actualizan solas:

```ts
private readonly http = inject(HttpClient);
private readonly api = '/api/v1/panel/pedidos';
private readonly lista = signal<Pedido[]>([]);

cargar(): Observable<Pedido[]> {
  return this.http.get<Pedido[]>(this.api).pipe(tap((pedidos) => this.lista.set(pedidos)));
}

avanzar(pedido: Pedido): Observable<Pedido> {
  return this.http
    .patch<Pedido>(`${this.api}/${pedido.numero}/estado`, {
      estado: siguientePaso(pedido)?.estado,
    })
    .pipe(tap((actualizado) => this.guardar(actualizado)));
}
```

`rechazarTransferencia` y `asignarRepartidor` siguen el mismo molde. Aprobar necesita un método
nuevo: hoy Transferencias usa `avanzar`.

**2. Llama a `cargar()` desde `core/layout/panel.ts`**, no desde el constructor del servicio. El
servicio sigue vivo al cerrar sesión, y quien entre después vería los pedidos del anterior.

**3. Cada pantalla espera la respuesta.** Hoy todo es inmediato y no hay avisos de «cargando» ni de
error. Apaga el botón mientras se envía, para que un doble clic no mande dos veces:

```ts
protected readonly enviando = signal(false);
protected readonly error = signal('');

protected avanzar(pedido: Pedido): void {
  this.enviando.set(true);
  this.error.set('');
  this.servicio
    .avanzar(pedido)
    .pipe(finalize(() => this.enviando.set(false)))
    .subscribe({
      error: () => this.error.set('No se pudo guardar el cambio. Inténtalo de nuevo.'),
    });
}
```

El mensaje se escribe en el panel; el texto que manda el servidor no se le muestra al usuario. Si
responde 409, otra persona cambió el pedido antes: vuelve a llamar a `cargar()`.

**4. La foto del comprobante se pide con `HttpClient`** (`responseType: 'blob'`). Un `<img src>`
directo no lleva el token y respondería 401. No la dejes pública: tiene datos bancarios.

**5. El repartidor se elige por su `id`.** Hoy el selector usa el nombre.

**6. Quita los textos fijos:** «Hoy», «mañana», «Matriz El Carmen», «vs. sábado pasado» y el
contador 7 del menú. Todos tienen la marca `BACKEND:`.

**7. Las pruebas usan `datos-ejemplo.ts`.** No lo borres: deja de importarlo en el servicio y, en
los `.spec.ts`, responde con esos pedidos usando `provideHttpClientTesting()`.

### Cómo saber que quedó bien

- [ ] Al recargar la página, el pedido sigue en el estado al que lo pasaste.
- [ ] Aprobar una transferencia la quita de la cola y deja el pedido en «Confirmado».
- [ ] Rechazar guarda el motivo y se ve en el detalle del pedido.
- [ ] Con el backend apagado sale un aviso, y el pedido no cambia en pantalla.
- [ ] Al cerrar sesión y entrar con otra cuenta no aparecen los pedidos de la anterior.
- [ ] Al buscar `BACKEND:` en el código ya no queda nada pendiente de Pedidos ni de Transferencias.
- [ ] `npm test` y `npm run build` pasan.

## Conectar el catálogo con el backend

Son las secciones Productos, Categorías y marcas, Stock, Lotes y vencimientos, y Movimientos. Se hace
igual que los pedidos: lee primero esa parte. Aquí está solo lo que cambia. El archivo principal es
`shared/productos/productos.service.ts`.

### Rutas

También son una propuesta y empiezan con `/api/v1/panel`.

| Ruta                                       | Recibe                       | Para qué                                         |
| ------------------------------------------ | ---------------------------- | ------------------------------------------------ |
| `GET /productos`                           |                              | La lista, cada uno con todas sus presentaciones  |
| `POST /productos`                          | El producto                  | Agregar uno nuevo                                |
| `PUT /productos/{id}`                      | El producto                  | Guardar los cambios de uno que ya existe         |
| `PATCH /productos/{id}/activo`             | `{ "activo": false }`        | El interruptor de la lista                       |
| `POST /productos/{id}/imagenes`            | Los archivos                 | Subir fotos, después de guardar el producto      |
| `GET /categorias`                          |                              | Todas, en el orden en que salen en la app        |
| `POST /categorias`, `PUT /categorias/{id}` | La categoría y su `posicion` | Agregar, cambiar, ordenar o activar              |
| `DELETE /categorias/{id}`                  |                              | Eliminar una vacía                               |
| `GET /marcas`, `GET /unidades`             |                              | Las opciones del formulario y de los filtros     |
| `POST /marcas`, `PUT /marcas/{id}`         | La marca                     | Agregar, cambiar o activar                       |
| `DELETE /marcas/{id}`                      |                              | Eliminar una sin productos                       |
| `POST /stock/ajustes`                      | Ver abajo                    | «Ajustar», en la sección Stock                   |
| `GET /lotes`                               |                              | Los que tienen fecha de caducidad y algo todavía |
| `POST /lotes/{id}/baja`                    |                              | «Dar de baja», en la sección Lotes               |
| `GET /movimientos`                         | Los filtros y la página      | La lista, del más nuevo al más viejo             |
| `POST /movimientos/ingresos`               | Ver abajo                    | «Guardar ingreso»                                |
| `POST /productos/importar`                 | El archivo de Excel          | «Importar Excel», que aún no tiene función       |

Las que guardan deben **responder con lo que quedó guardado**, con los `id` que le puso el backend.

### Cómo deben llegar los datos

La forma exacta está en `shared/productos/producto.ts` y, para los movimientos, en `movimiento.ts`, con
la tabla y la columna de cada dato. Un producto:

```jsonc
{
  "id": "12",
  "nombre": "Queso fresco",
  "descripcion": "Queso fresco elaborado en Manabí…",
  // Solo los id: los nombres salen de las listas de categorías y marcas
  "categoriaId": "2",
  // null si no tiene marca
  "marcaId": "1",
  "controlaCaducidad": true,
  "destacado": true,
  "activo": true,
  // La primera es la principal
  "imagenes": [{ "url": "…" }],
  "presentaciones": [
    {
      "id": "31",
      "sku": "QSO-LB",
      "descripcion": "Por libra",
      // «decimales» es la columna permite_decimales
      "unidad": { "id": "1", "nombre": "Libra", "corta": "lb", "decimales": true },
      "contenido": 1,
      "precio": 2.5,
      // null si no se sabe
      "costo": 1.8,
      "activa": true,
      // De la sucursal elegida
      "stock": 18.5,
      "minimo": 10,
      // stock.fecha_actualizacion; null si nunca ha tenido
      "ultimoMovimiento": "2026-12-29T09:12:00-05:00",
    },
  ],
}
```

Una categoría y una marca:

```jsonc
// «padreId» es la categoría que la contiene; null si es de las principales
{ "id": "2", "nombre": "Quesos", "padreId": "1", "activa": true }

{ "id": "1", "nombre": "Don Diego", "activa": true }
```

Un lote:

```jsonc
{
  "id": "7",
  "codigo": "L-1012",
  // La presentación a la que pertenece
  "presentacionId": "31",
  "sucursal": "Matriz El Carmen",
  // Lo que queda sin vender
  "cantidad": 6,
  // Solo el día, sin hora: con hora podría salir el día anterior
  "caducidad": "2026-12-30",
}
```

Lo que se envía al ajustar el stock:

```jsonc
{
  "varianteId": "31",
  "sucursalId": "1",
  // Lo que se contó de verdad, no la diferencia
  "stock": 16.5,
  // Lo que se veía en pantalla: sirve para la regla 13
  "stockAnterior": 18.5,
  "motivo": "Conteo del lunes",
}
```

Un movimiento:

```jsonc
{
  "numero": 483,
  "fecha": "2026-12-29T08:30:00-05:00",
  "tipo": "COMPRA",
  // «Pedido #1062», «Lote Y-219» o el motivo, según el tipo
  "documento": "Fact. 001-002-4521",
  // «Sistema» si nadie lo hizo a mano, como en una venta
  "responsable": "Ana Vera",
  "observacion": "Llegó a las 08:15",
  "detalle": [
    // La cantidad siempre es positiva: si suma o resta lo dice el tipo
    { "presentacionId": "31", "cantidad": 20, "lote": "L-1016", "costo": 1.8 },
  ],
}
```

Lo que se envía al guardar un ingreso:

```jsonc
{
  // O «AJUSTE_ENTRADA», que en vez de factura lleva el motivo
  "tipo": "COMPRA",
  "documento": "001-002-4521",
  "fecha": "2026-12-29",
  "sucursalId": "1",
  "observacion": "Llegó a las 08:15",
  "detalle": [
    // Sin «lote» ni «caducidad» si el producto no controla caducidad
    {
      "varianteId": "31",
      "lote": "L-1016",
      "caducidad": "2027-01-15",
      "cantidad": 20,
      "costo": 1.8,
    },
  ],
}
```

### Reglas que debe revisar el backend

1. **Un SKU no se repite** en todo el catálogo, sin importar mayúsculas. Si ya existe, responde 409.
2. **Nombre, categoría y al menos una presentación** son obligatorios. El precio es mayor que cero, y
   el costo puede faltar pero no ser negativo.
3. **El stock no se cambia al guardar un producto**, aunque venga en la petición. Una presentación nueva empieza en
   cero.
4. **Una presentación que ya se vendió no se borra:** se desactiva. Si no, se dañan los pedidos viejos.
5. **Las fotos se revisan otra vez:** que sean JPG o PNG de verdad, de 800 × 800 px o más, y con un
   peso máximo. El nombre del archivo lo pone el backend, nunca el que llega.
6. **El costo es solo para el panel.** No debe salir en lo que consulta la app de los clientes.
7. **Una categoría o una marca con productos no se elimina.** Tampoco una categoría que tiene otras
   dentro. Responde 409.
8. **Los nombres no se repiten:** entre las marcas, ni entre las categorías que están en el mismo
   lugar. No cuentan las mayúsculas ni las tildes.
9. **Solo hay dos niveles de categorías**, como en el diseño. La base de datos permite más: una que
   tiene otras dentro no puede ir dentro de otra.
10. **`posicion` empieza en 0** y cuenta entre las que están en el mismo lugar. Al mover una se
    corren las demás; todas se guardan juntas en la columna `orden`.
11. **Una categoría inactiva no sale en la app**, y apaga también a las que tiene dentro sin cambiar
    su `activo`. Falta decidir si sus productos se esconden del todo o siguen saliendo al buscar.
12. **Cada ajuste deja su movimiento**, en la misma transacción que cambia `stock`: `AJUSTE_ENTRADA` si
    sube y `AJUSTE_SALIDA` si baja, con la diferencia en positivo, el motivo en `observacion` y el
    stock que quedó. El usuario sale de la sesión, nunca de la petición.
13. **Si el stock ya no es `stockAnterior`, responde 409** y no guardes nada: hubo una venta mientras se
    contaba, y el ajuste la borraría.
14. **El stock no puede ser negativo**, y solo lleva decimales si la unidad los permite. El motivo es
    obligatorio y tiene hasta 250 letras.
15. **Revisa que esa persona pueda ajustar esa sucursal**, y también dar de baja sus lotes. Que el botón
    se vea no es un permiso.
16. **Dar de baja un lote** lo deja en cero y resta esa cantidad de `stock`, todo en la misma
    transacción, con un movimiento `MERMA` que lleva su `lote_id`. La cantidad la lee el backend de la
    base de datos, no llega en la petición.
17. **Un lote se da de baja una sola vez**, aunque lleguen dos peticiones. Si ya está en cero o todavía
    no vence, responde 409. La fecha que vale es la del backend, no la del computador.
18. **Al vender sale primero el lote que vence primero**, y uno vencido no se vende.
19. **Un ingreso se guarda completo o no se guarda:** el movimiento, su detalle, el stock, los lotes y el
    costo van en una sola transacción.
20. **Un lote que ya existe** en esa sucursal y presentación suma a su cantidad, sin importar mayúsculas.
    Si llega con otra fecha de caducidad, responde 409.
21. **Si el producto controla caducidad**, el lote y la fecha son obligatorios, y no se acepta uno ya
    vencido. La cantidad y el costo son mayores que cero.
22. **La fecha del ingreso** no puede ser después de hoy. Si es de una compra, la factura es obligatoria;
    si es un ajuste, el motivo.
23. **El costo de cada presentación** pasa a ser el de este ingreso.
24. **Un movimiento no se edita ni se borra.** Si hubo un error, se corrige con otro.
25. **Vender y cancelar también dejan su movimiento**, con su `pedido_id`. Falta decidir en qué estado
    del pedido sale el stock.
26. **La misma factura dos veces:** el panel no lo revisa. Falta decidir si se impide o solo se avisa;
    para hacerlo bien hay que saber también de qué proveedor es.

### Lo que falta en la base de datos

Estos datos no tienen columna. Hay que crearlas, o quitarlos de la pantalla:

- **Contenido**, en `producto_variante`: cuánto trae cada presentación.
- **Controla caducidad**, en `producto`: si pide lote y fecha al ingresar mercadería.
- **El número** del movimiento, el que se ve como «MOV-000483», en `movimiento_inventario`.
- **La factura del proveedor**, en `movimiento_inventario`. Tampoco hay una tabla de proveedores.
- **Dos tipos** en `tipo_movimiento`: «Pedido cancelado» (entrada) y «Traspaso a otra sucursal»
  (salida). En el panel se llaman `CANCELACION` y `TRASPASO`.

### En el panel

- **Las fotos nuevas** hoy solo se ven en el navegador. En `subir`, de
  `formulario/producto-formulario.ts`, guarda también el archivo para enviarlo al guardar.
- **Al guardar**, espera la respuesta antes de volver a la lista. Si falla, quédate en el formulario
  para no perder lo escrito.
- **Al abrir la dirección de un producto**, espera a que carguen. Hoy el formulario los busca de
  inmediato y diría «No encontramos ese producto».
- **Quita `icono`** de `Imagen` y de `Categoria`: solo sirve para los datos de ejemplo. Las
  categorías ya tienen la columna `imagen_url`; falta agregar en su ventana cómo elegir la imagen.
- **Al ajustar**, no cierres la ventana hasta que responda, y con un 409 vuelve a cargar y di que el
  stock cambió.
- **`registrar`**, en el servicio, calcula hoy el stock y crea el movimiento. Al conectar desaparece: lo
  hace el backend, y el panel vuelve a cargar productos, lotes y movimientos.
- **Al guardar un ingreso**, espera la respuesta antes de volver a la lista. Si falla, quédate en el
  formulario.
- **Las sucursales** del ingreso son una sola, escrita en la pantalla: tienen que salir de
  `SucursalesService`.
- **Los traspasos** no tienen pantalla en los diseños.
- **Los productos con lotes:** falta decidir de qué lote sale o entra lo que se ajusta. Si no, la suma
  de `lote.cantidad` deja de coincidir con `stock.cantidad`.
- **La revisión de las 06:00** hay que hacerla en el backend. Falta decidir qué hace: por ejemplo,
  avisar en la campana lo que vence.
- **Las alertas del Dashboard** son textos fijos: no cambian al dar de baja un lote.
- **El stock mínimo** no se puede cambiar en ninguna pantalla, porque no está en los diseños.
- **Las tarjetas de Stock**, su número del menú y el del Dashboard se cuentan en el navegador. Si el
  catálogo se carga por páginas, tienen que venir del backend.
- **Los números de productos** de cada categoría y marca se cuentan en el navegador. Si el catálogo se
  carga por páginas, tienen que venir del backend.

### Cómo saber que quedó bien

- [ ] Un producto nuevo sigue en la lista al recargar, con su foto.
- [ ] Con un SKU repetido sale un aviso y no se pierde lo escrito.
- [ ] Al desactivar uno, deja de verse en la app de los clientes.
- [ ] Editar los precios no cambia el stock ni los pedidos que ya se hicieron.
- [ ] Abrir directo la dirección de un producto muestra ese producto.
- [ ] Al arrastrar una categoría y recargar, conserva su lugar, y la app sale en ese orden.
- [ ] Eliminar una marca con productos sale con un aviso y no la borra.
- [ ] Un ajuste sigue ahí al recargar y sale en `movimiento_inventario` con su motivo.
- [ ] Si se vende algo mientras la ventana está abierta, el ajuste no se guarda y sale un aviso.
- [ ] Un lote dado de baja no vuelve al recargar, y el stock baja una sola vez.
- [ ] Un ingreso suma al stock una sola vez, aunque se haga doble clic, y sus lotes salen en Lotes.
- [ ] Si un ingreso falla a la mitad, no queda guardada ninguna parte.

## Conectar las ofertas con el backend

El archivo principal es `shared/ofertas/ofertas.service.ts` y la forma de cada oferta está en
`shared/ofertas/oferta.ts` (tablas `oferta` y `oferta_producto`).

| Ruta                         | Recibe                | Para qué                                      |
| ---------------------------- | --------------------- | --------------------------------------------- |
| `GET /ofertas`               |                       | Todas, cada una con los `id` de sus productos |
| `POST /ofertas`              | La oferta             | «Publicar oferta»                             |
| `PUT /ofertas/{id}`          | La oferta             | «Guardar cambios», al editar con el lápiz     |
| `POST /ofertas/{id}/banner`  | El archivo            | Subir la imagen, después de guardar           |
| `PATCH /ofertas/{id}/activo` | `{ "activo": false }` | El interruptor de cada tarjeta                |

```jsonc
{
  "id": "1",
  "nombre": "Feria del queso",
  // O «MONTO_FIJO»: revisar cómo se llama en la base de datos
  "tipo": "PORCENTAJE",
  "valor": 15,
  // Con la hora de Ecuador. El último minuto todavía vale
  "desde": "2026-12-26T00:00",
  "hasta": "2027-01-01T23:59",
  "encendida": true,
  "productoIds": ["12", "15"],
  // La dirección de la imagen; null si no tiene
  "banner": null,
  // La columna mostrar_banner
  "enInicio": true,
}
```

- **El estado no se guarda.** «Activa», «Programada», «Finalizada» y «Apagada» salen de las fechas y del
  interruptor. Al vender, la fecha que vale es la del backend.
- **El descuento lo calcula el backend**, nunca el navegador ni la app. Si un producto está en dos
  ofertas, gana la que más rebaja, y el precio no puede quedar en menos de cero.
- **Cómo se redondea:** el panel redondea el precio final, así que $2.50 con 15 % queda en $2.13, como
  en el diseño. Los datos de prueba de la base de datos redondean lo que se descuenta, y les da $2.12.
  Hay que usar una sola forma; la del panel está en `conDescuento`, en `oferta.ts`.
- **Al guardar se revisa otra vez:** nombre, al menos un producto, que termine después de empezar, que
  el porcentaje sea mayor que 0 y menor que 100, y que ningún producto quede gratis.
- **La oferta es del producto completo**, con todas sus presentaciones. En el formulario se ve la más
  barata, y con ella se revisa el monto fijo.
- **El banner se revisa otra vez:** JPG o PNG de verdad, de 1200 × 500 px o más, y con un peso máximo.
  Hoy solo se ve en el navegador: en `subir`, del formulario, guarda también el archivo para enviarlo.
- **Una oferta terminada no se enciende:** responde 409.
- **La etiqueta «Oferta»** de la lista de productos sale de las ofertas activas.
- **Revisar en la base de datos:** si `oferta` tiene una columna para encenderla y apagarla, y otra para
  la imagen. El color y el dibujo de cada cartel no la tienen: las nuevas salen en azul.

## Conectar los clientes y los reportes con el backend

Los clientes están en `shared/clientes/`, y los reportes, en `features/reportes/`. Los dos leen hoy de
su `datos-ejemplo.ts`.

| Ruta                                         | Recibe                        | Para qué                                   |
| -------------------------------------------- | ----------------------------- | ------------------------------------------ |
| `GET /clientes`                              | Búsqueda, orden y página      | La lista, cuántos hay y cuántos son nuevos |
| `GET /clientes/{id}/pedidos`                 |                               | Sus pedidos, en la ventana del ojito       |
| `GET /reportes`                              | `desde`, `hasta` y `sucursal` | Todo lo de la pantalla Reportes            |
| `GET /clientes/excel`, `GET /reportes/excel` | Los mismos filtros            | «Exportar», que aún no tiene función       |

Un cliente:

```jsonc
{
  "id": "5",
  "nombres": "Diana",
  "apellidos": "Loor",
  "correo": "diana.loor@example.com",
  "telefono": "098 330 9921",
  // Solo el día
  "registrado": "2026-04-08",
  "pedidos": 17,
  "total": 301.15,
  // null si no ha hecho ninguno
  "ultimoPedido": "2026-12-29",
  "activo": true,
}
```

Un reporte. El panel saca de ahí la ganancia, el ticket promedio, los porcentajes y los grupos por
semana y por mes. Para comparar, lo pide otra vez con las fechas de antes:

```jsonc
{
  // Un elemento por cada día, también los que no tuvieron ventas
  "dias": [{ "fecha": "2026-12-29", "total": 412.8, "pedidos": 23 }],
  // Lo que costó lo vendido
  "costo": 303.41,
  // De mayor a menor venta
  "productos": [{ "nombre": "Queso fresco", "cantidad": 312, "unidad": "lb", "total": 742.4 }],
  "metodos": { "EFECTIVO": 192, "TRANSFERENCIA": 129, "TARJETA": 96 },
  "entregas": { "domicilio": 267, "retiro": 150 },
}
```

- **Los pedidos cancelados no cuentan**, ni en los clientes ni en los reportes. Falta decidir desde qué
  estado un pedido cuenta como venta: el panel supone que cuentan todos los demás.
- **El costo es el del momento de la venta.** `pedido_detalle` no lo guarda: si se usa el costo de hoy,
  la ganancia de los meses pasados cambia cada vez que llega mercadería. Hace falta una columna.
- **El día empieza a las 00:00 de Ecuador.** Si la base de datos agrupa con otra hora, las ventas de la
  noche salen en el día siguiente.
- **Clientes trae solo usuarios con rol `CLIENTE`**, y nunca su contraseña ni otros datos que la
  pantalla no usa.
- **Son datos personales.** El correo y el teléfono no van en la dirección de la página, solo el `id`.
  Conviene que «Exportar» sea solo para el rol `ADMIN`.
- **Falta decidir** si un `EMPLEADO` puede ver la ganancia y los reportes. Si no puede, lo impide el
  backend; esconderlo en el menú no basta.
- **Con miles de clientes**, la búsqueda, el orden y las páginas los hace el backend. Hoy los hace el
  navegador con los que tiene cargados.

### Cómo saber que quedó bien

- [ ] Las ventas de hoy en Reportes son las mismas que las del Dashboard.
- [ ] El total de un cliente es la suma de sus pedidos, sin los cancelados.
- [ ] Un reporte de un mes pasado no cambia después de ingresar mercadería con otro costo.
- [ ] Una venta de las 23:00 sale en su día, no en el siguiente.
- [ ] Una oferta nueva sigue ahí al recargar, con su imagen, y sus precios son los mismos en la app.

## Conectar la administración con el backend

Son Sucursales, Usuarios y roles, y Configuración. Las formas exactas están en
`shared/sucursales/sucursal.ts`, `features/usuarios/usuarios.service.ts` y
`features/configuracion/ajustes.ts`, con la columna de cada dato.

| Ruta                                                     | Recibe                | Para qué                                |
| -------------------------------------------------------- | --------------------- | --------------------------------------- |
| `GET /sucursales`                                        |                       | Las activas, primero la matriz          |
| `POST /sucursales`, `PUT /sucursales/{id}`               | La sucursal           | «Crear sucursal» y «Guardar cambios»    |
| `GET /usuarios`                                          |                       | Los que tienen rol `ADMIN` o `EMPLEADO` |
| `POST /usuarios`, `PUT /usuarios/{id}`                   | El usuario            | Invitar, editar, activar o desactivar   |
| `GET /metodos-pago`, `GET /tipos-entrega`                |                       | Todos, también los apagados             |
| `PATCH /metodos-pago/{codigo}/activo`                    | `{ "activo": false }` | El interruptor de cada método           |
| `PATCH /tipos-entrega/{codigo}/activo`                   | `{ "activo": false }` | El interruptor de cada tipo             |
| `GET /cuentas-bancarias`                                 |                       | Todas, también las que no se ven        |
| `POST /cuentas-bancarias`, `PUT /cuentas-bancarias/{id}` | La cuenta             | Agregar, editar, mostrar u ocultar      |
| `POST /unidades`                                         | La unidad             | «Agregar», en Unidades de medida        |

```jsonc
// Una sucursal
{
  "id": "1",
  "nombre": "Matriz El Carmen",
  "matriz": true,
  "direccion": "Av. Chone y Eloy Alfaro",
  "ciudad": "El Carmen",
  "telefono": "05 266 1234",
  "whatsapp": "098 111 2233",
  "horario": "Lun – Sáb 07:00 – 20:00",
  "ubicacion": { "latitud": -0.27012, "longitud": -79.45987 },
  "recibePedidos": true,
  "costoBase": 0.3,
  "costoPorKm": 0.5,
  // null si no hay límite
  "radioKm": 5,
  // null si nunca es gratis
  "gratisDesde": 20,
  "pedidoMinimo": 5,
}

// Un usuario del panel
{
  "id": "1",
  "nombres": "Ana",
  "apellidos": "Vera",
  "email": "ana.vera@example.com",
  "rol": "EMPLEADO",
  // null si es ADMIN: las ve todas
  "sucursalId": "1",
  // null si nunca ha entrado
  "ultimoAcceso": "2026-12-29T09:12:00-05:00",
  "activo": true,
}

// Una cuenta bancaria
{
  "id": "1",
  "banco": "Banco Pichincha",
  // O «Corriente»: revisar cómo se escribe en la base de datos
  "tipo": "Ahorros",
  "numero": "2204556671",
  "titular": "Comercial Don Diego",
  "identificacion": "1300000000001",
  "visible": true,
}
```

### Reglas que debe revisar el backend

1. **Todas estas rutas son solo para el rol `ADMIN`.** Hoy el menú también se las muestra a un
   `EMPLEADO`: falta decidir si se esconden, pero lo que protege es que el backend responda 403.
2. **Un empleado solo ve su sucursal**, y siempre tiene una. Hay que cumplirlo en los pedidos, el stock,
   los lotes y los movimientos. Un administrador las ve todas: su `sucursal_id` es `null`.
3. **El envío lo calcula el backend** con las reglas de la sucursal, igual que `costoDeEnvio`, en
   `sucursal.ts`. No acepta pedidos por debajo del mínimo, más lejos del radio, ni en una sucursal que
   no recibe pedidos.
4. **Solo hay una matriz**, y no se cambia desde el panel. Los montos no son negativos, y el radio y
   «Envío gratis desde» son mayores que cero o `null`.
5. **La contraseña nunca pasa por el panel.** «Enviar invitación» hace `POST /usuarios` y el backend le
   envía a esa persona un correo con un enlace para que la ponga. El enlace sirve una sola vez y vence
   en 24 horas, como promete la ventana. Hasta entonces no puede entrar. La tabla
   `token_verificacion` ya existe: revisar si sirve para esto.
6. **Nadie se desactiva ni se cambia el rol a sí mismo**, y siempre queda al menos un `ADMIN` activo.
7. **Al desactivar a alguien o cambiarle el rol**, se cierran las sesiones que tenga abiertas.
8. **El correo no se repite** (409) y se guarda en minúsculas. El rol solo puede ser `ADMIN` o
   `EMPLEADO`: por esta ruta no se crean clientes ni repartidores.
9. **Las cuentas bancarias son lo más delicado:** quien cambie una recibe el dinero de los clientes.
   Guarda quién la cambió y cuándo; conviene pedir otra vez la contraseña. El mismo número no se repite
   en el mismo banco (409).
10. **Debe quedar al menos un método de pago y un tipo de entrega activos** (409).
11. **El código de una unidad no se repite.** Una que ya se usa no debe cambiar «Permite decimales»: por
    eso la pantalla solo deja agregar.

### Lo que falta en la base de datos

- **Quién cambió** una cuenta bancaria, y cuándo.

### En el panel

- **Usuarios** muestra hoy solo a quien inició sesión. Los que se invitan no pueden entrar todavía.
- **Falta la pantalla donde el invitado crea su contraseña**, la que abre el enlace del correo. No está
  en los diseños. Va fuera del panel, junto al login, porque todavía no tiene cuenta para entrar.
- **Falta volver a enviar la invitación** cuando el enlace vence. Tampoco está en los diseños.
- **El aviso al invitar** dice «se agregó». Cuando el correo salga de verdad, debe decir que se envió la
  invitación: está marcado en `guardar`, en `usuarios.ts`.
- **Los repartidores no tienen pantalla** en los diseños: no entran al panel, y falta decidir dónde se
  agregan.
- **El icono y la descripción** de cada método de pago y tipo de entrega se quedan en el panel, según su
  `codigo`.
- **Apagar un método o un tipo de entrega** no cambia todavía nada en la app de los clientes.
- **La sucursal de la barra de arriba**, y las de Ingreso, Stock, Lotes, Transferencias y Reportes,
  siguen escritas en cada pantalla. Ya se pueden leer de `SucursalesService`.
- **El mapa** (`features/sucursales/mapa.ts`) pide sus imágenes a `tile.openstreetmap.org`, gratis y sin
  clave, pero solo para poco uso. Si el servidor envía una cabecera CSP con `img-src`, tiene que
  permitir esa dirección, y `Referrer-Policy` no puede ser `no-referrer`. Para que el mapa del detalle
  de un pedido, que hoy es un dibujo, también sea real, pasa `mapa.ts` a `shared/`.

### Cómo saber que quedó bien

- [ ] Una sucursal nueva sigue ahí al recargar, con su pin en el mismo lugar.
- [ ] Al cambiar el costo por km, el siguiente pedido a domicilio cobra el nuevo.
- [ ] Un usuario nuevo recibe el correo, pone su contraseña y entra.
- [ ] Ese enlace no funciona una segunda vez, ni después de 24 horas.
- [ ] Al desactivar a alguien que está dentro del panel, se le cierra la sesión.
- [ ] Con la cuenta de un `EMPLEADO`, todas estas rutas responden 403.
- [ ] Una cuenta que no está visible no sale en la app.

## Cómo están ordenadas las carpetas

```text
src/
├── styles.css               Colores de la marca y estilos de toda la app
└── app/
    ├── app.routes.ts        Qué página abre cada dirección
    ├── app.config.ts        Configuración general
    │
    ├── core/                Lo que existe una sola vez en toda la app
    │   ├── auth/            Sesión: login, renovación, cierre y avisos
    │   └── layout/          El marco: menú lateral y barra de arriba
    │
    ├── features/            Una carpeta por sección del menú
    │   ├── auth/login/      Pantalla de inicio de sesión
    │   ├── dashboard/
    │   ├── pedidos/
    │   │   ├── lista/       La tabla con filtros y páginas
    │   │   └── detalle/     Lo que se abre con el ojito
    │   ├── productos/
    │   │   ├── lista/       La tabla con filtros y páginas
    │   │   └── formulario/  Agregar uno nuevo o editar con el lápiz
    │   ├── categorias/      Categorías y marcas, con su ventana para agregar y editar
    │   ├── lotes/           Los que están por vencer, y la ventana para dar de baja
    │   ├── movimientos/
    │   │   ├── lista/       Todo lo que entró y salió, y la ventana con sus productos
    │   │   └── ingreso/     Registrar la mercadería que llega
    │   ├── ofertas/
    │   │   ├── lista/       Las tarjetas, y el interruptor de cada una
    │   │   └── formulario/  Crear una nueva o editar con el lápiz
    │   ├── clientes/        Quiénes compran, y la ventana con sus datos
    │   ├── reportes/        Ventas, ganancia y lo más vendido entre dos fechas
    │   │   ├── reporte.ts       Las fechas, los totales y los grupos del gráfico
    │   │   └── datos-ejemplo.ts
    │   ├── stock/           Cuánto hay de cada presentación, y la ventana para ajustarlo
    │   ├── transferencias/  Aprobar o rechazar los comprobantes
    │   ├── sucursales/      Sus datos y lo que cobra cada una por el envío
    │   │   └── mapa.ts          El mapa con el pin que se arrastra
    │   ├── usuarios/        Quiénes entran al panel, y la ventana para invitar y editar
    │   └── configuracion/   Pagos, entregas, cuentas bancarias y unidades de medida
    │       ├── ajustes.ts       Qué datos tiene cada uno
    │       ├── configuracion.service.ts   Los guarda, con sus cambios
    │       └── datos-ejemplo.ts
    │
    └── shared/              Piezas que usan varias secciones
        ├── campo/           Un campo de texto con su nombre y su error
        ├── clientes/        Los clientes, que también usan los pedidos
        ├── estado-pedido/   Etiqueta de color del estado
        ├── icono/           Todos los iconos
        ├── lista/           Lo común de las tablas con filtros
        │   ├── lista.css        Buscador, filtros y casillas
        │   ├── paginador.ts     «Mostrando 1–10 de 23» y los botones de página
        │   ├── casillas.ts      Marcar una fila o toda la página
        │   └── normalizar.ts    Buscar sin fijarse en tildes ni mayúsculas
        ├── ofertas/         Las ofertas: también las usa la lista de productos
        │   ├── oferta.ts            Qué datos tiene, su estado y el precio con descuento
        │   ├── ofertas.service.ts   Las guarda, con sus cambios
        │   └── datos-ejemplo.ts
        ├── pedidos/         Los datos de los pedidos, que usan varias secciones
        │   ├── pedido.ts            Qué datos tiene un pedido y qué estado sigue
        │   ├── pedidos.service.ts   Guarda los pedidos y sus cambios
        │   └── datos-ejemplo.ts
        ├── productos/       El catálogo y su inventario: stock, lotes, movimientos, categorías y marcas
        │   ├── producto.ts            Qué datos tiene cada uno
        │   ├── movimiento.ts          Los movimientos y sus tipos
        │   ├── productos.service.ts   Los guarda, con sus cambios
        │   └── datos-ejemplo.ts
        ├── sucursales/      Las sucursales: también las usa Usuarios y roles
        │   ├── sucursal.ts            Qué datos tiene y cuánto cuesta el envío
        │   ├── sucursales.service.ts  Las guarda, con sus cambios
        │   └── datos-ejemplo.ts
        ├── fecha.ts         «Hoy 09:12», «Ayer 19:40»
        ├── formulario.css   Los campos de los formularios y las ventanas que se abren encima
        ├── imagen.ts        Revisar una foto antes de aceptarla
        ├── numero.ts        Leer y mostrar números con coma: «18,5»
        ├── pagina.css       Títulos, botones, tarjetas, tablas e interruptores
        ├── pestanas.css     Las pestañas con su cantidad: Pedidos y Ofertas
        ├── rango.css        Botones juntos para elegir uno: «Día | Semana | Mes»
        └── resumen.css      Las tarjetas con un número grande
```

## Dónde cambio…

| Quiero cambiar…                                       | Archivo                                                                                             |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Los colores                                           | `src/styles.css`                                                                                    |
| El menú lateral                                       | `MENU` en `core/layout/panel.ts`                                                                    |
| El logo                                               | `core/layout/panel.html` y `features/auth/login/login.html`                                         |
| Un icono, o agregar uno                               | `shared/icono/icono.ts`                                                                             |
| Los estados de un pedido y sus colores                | `shared/estado-pedido/estado-pedido.ts`                                                             |
| Los métodos y los estados del pago                    | `shared/pedidos/pedido.ts`                                                                          |
| El botón que pasa un pedido al siguiente estado       | `siguientePaso` en `shared/pedidos/pedido.ts`                                                       |
| Lo que pasa al aprobar o rechazar una transferencia   | `shared/pedidos/pedidos.service.ts`                                                                 |
| Cuántas filas trae cada página de una lista           | `POR_PAGINA` en `shared/lista/paginador.ts`                                                         |
| Qué se considera stock bajo                           | `stockBajo` en `shared/productos/producto.ts`                                                       |
| Lo que se exige al guardar un producto                | `problema` y `guardar` en `features/productos/formulario/producto-formulario.ts`                    |
| El tamaño mínimo de las fotos de un producto          | El inicio de ese mismo archivo                                                                      |
| El formato de las fotos que se aceptan                | `shared/imagen.ts`                                                                                  |
| Lo que se exige a una categoría o a una marca         | `problema` e `impedimento` en `features/categorias/categorias.ts`                                   |
| Lo que se exige al ajustar el stock                   | `problemaContado` y `guardar` en `features/stock/stock.ts`                                          |
| Lo que se exige al ingresar mercadería                | `problema` y `guardar` en `features/movimientos/ingreso/ingreso.ts`                                 |
| El nombre de un tipo de movimiento, y si suma o resta | `TIPOS` en `shared/productos/movimiento.ts`                                                         |
| Cuándo una oferta está activa                         | `estadoDe` en `shared/ofertas/oferta.ts`                                                            |
| Lo que se exige al guardar una oferta                 | `problemaValor`, `problemaFechas` y `guardar` en `features/ofertas/formulario/oferta-formulario.ts` |
| Cómo se redondea un descuento                         | `conDescuento` en `shared/ofertas/oferta.ts`                                                        |
| El tamaño mínimo del banner                           | `BANNER` en `features/ofertas/formulario/oferta-formulario.ts`                                      |
| Las formas de ordenar a los clientes                  | `ORDENES` en `features/clientes/clientes.ts`, y su texto en el `.html`                              |
| Las fechas que se pueden elegir en Reportes           | `PERIODOS` en `features/reportes/reportes.ts` y `fechasDe` en `reporte.ts`                          |
| Los días en que un lote cambia de color               | `color` en `features/lotes/lotes.ts`                                                                |
| Los días que cuenta cada tarjeta de Lotes             | `tarjetas` en ese mismo archivo                                                                     |
| Cómo se calcula el envío                              | `costoDeEnvio` en `shared/sucursales/sucursal.ts`                                                   |
| Lo que se exige a una sucursal                        | `problema` y `problemaUbicacion` en `features/sucursales/sucursales.ts`                             |
| De dónde salen las imágenes del mapa                  | `piezas` en `features/sucursales/mapa.ts`                                                           |
| Los roles que se pueden elegir                        | `roles` en `features/usuarios/usuarios.ts`                                                          |
| Lo que se exige a un usuario del panel                | `problema` en ese mismo archivo                                                                     |
| El aviso de las 24 horas de la invitación             | `features/usuarios/usuarios.html`, y también en el backend                                          |
| Cómo se escribe cada rol                              | `nombreDelRol` en `core/auth/auth.service.ts`                                                       |
| La descripción de un método de pago o de entrega      | `features/configuracion/datos-ejemplo.ts`                                                           |
| Lo que se exige a una cuenta o a una unidad           | `problemaCuenta` y `problemaUnidad` en `features/configuracion/configuracion.ts`                    |
| Los 30 minutos de inactividad y las 8 horas de sesión | `core/auth/vigilar-sesion.ts`, y también en el backend                                              |
| La dirección del backend al desarrollar               | `proxy.conf.json`                                                                                   |

## Reglas para mantener el orden

1. **Cada sección en su carpeta** dentro de `features/`. Si tiene varias pantallas, una subcarpeta
   para cada una, como `pedidos/lista` y `pedidos/detalle`.
2. **Una sección no importa archivos de otra.** Lo que usan dos o más va en `shared/`.
3. **Cada pantalla junta sus archivos:** `.ts` (lógica), `.html` (contenido), `.css` (estilos) y
   `.spec.ts` (pruebas).
4. **Los datos inventados solo van en `datos-ejemplo.ts`.** Al llegar los reales, ese archivo queda
   solo para las pruebas.
5. **Lo pendiente se marca en el código.** `BACKEND:` es algo que hay que conectar y `shortcut:`, otro
   límite conocido. Búscalos en todo el proyecto para ver qué falta.
6. **Los comentarios dicen el porqué**, no lo que ya se lee en el código.

## Agregar una sección nueva

1. Crea su carpeta en `features/`, por ejemplo `features/proveedores/`.
2. En su `styleUrls` pon primero `shared/pagina.css`, para que se vea como las demás. Si es una tabla
   con filtros, agrega también `shared/lista/lista.css` y fíjate en `features/productos/lista/`.
3. Agrega su ruta en `app.routes.ts`, junto a las demás del panel. Si tiene un formulario, ponle
   `canDeactivate: avisarAlSalir`.
4. Agrega su enlace en `MENU` (`core/layout/panel.ts`).
5. Escribe su prueba `.spec.ts` y corre `npm test`.
