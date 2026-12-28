# Comercial Don Diego · Panel de administración

Frontend en Angular 22. Se conecta con el backend de Spring en `http://localhost:8081`.

**¿Vienes a unirlo con el backend?** Ve a [Conectar los pedidos con el backend](#conectar-los-pedidos-con-el-backend).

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
| Las demás secciones del menú          | «En construcción»                                                  |

Se ven pero todavía no hacen nada:

- **Pedidos:** «Exportar», el filtro «Hoy», las casillas de cada fila, «Cancelar pedido» e «Imprimir».
- **Transferencias:** «Ver imagen completa» y elegir sucursal.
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
    "nombres": "Luis",
    "apellidos": "Mendoza",
    "correo": "luis.mendoza@example.com",
    "telefono": "097 845 1093",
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

**6. Quita los textos fijos:** «Hoy», «mañana», «Matriz El Carmen», «vs. sábado pasado» y los
contadores 7 y 6 del menú. Todos tienen la marca `BACKEND:`.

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
    │   ├── transferencias/  Aprobar o rechazar los comprobantes
    │   └── proximamente/    «En construcción», para las secciones sin página
    │
    └── shared/              Piezas que usan varias secciones
        ├── estado-pedido/   Etiqueta de color del estado
        ├── icono/           Todos los iconos
        ├── pedidos/         Los datos de los pedidos, que usan varias secciones
        │   ├── pedido.ts            Qué datos tiene un pedido y qué estado sigue
        │   ├── pedidos.service.ts   Guarda los pedidos y sus cambios
        │   └── datos-ejemplo.ts
        └── pagina.css       Títulos, botones, tarjetas y tablas
```

## Dónde cambio…

| Quiero cambiar…                                       | Archivo                                                     |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| Los colores                                           | `src/styles.css`                                            |
| El menú lateral                                       | `MENU` en `core/layout/panel.ts`                            |
| El logo                                               | `core/layout/panel.html` y `features/auth/login/login.html` |
| Un icono, o agregar uno                               | `shared/icono/icono.ts`                                     |
| Los estados de un pedido y sus colores                | `shared/estado-pedido/estado-pedido.ts`                     |
| Los métodos y los estados del pago                    | `shared/pedidos/pedido.ts`                                  |
| El botón que pasa un pedido al siguiente estado       | `siguientePaso` en `shared/pedidos/pedido.ts`               |
| Lo que pasa al aprobar o rechazar una transferencia   | `shared/pedidos/pedidos.service.ts`                         |
| Los 30 minutos de inactividad y las 8 horas de sesión | `core/auth/vigilar-sesion.ts`, y también en el backend      |
| La dirección del backend al desarrollar               | `proxy.conf.json`                                           |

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

1. Crea su carpeta en `features/`, por ejemplo `features/clientes/`.
2. En su `styleUrls` pon primero `shared/pagina.css`, para que se vea como las demás.
3. Agrega su ruta en `app.routes.ts`, antes de `:seccion`.
4. Revisa que el enlace esté en `MENU` (`core/layout/panel.ts`).
5. Escribe su prueba `.spec.ts` y corre `npm test`.
