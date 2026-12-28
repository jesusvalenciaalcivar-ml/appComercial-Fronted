// Lo que cuenta como «el usuario sigue ahí»
const EVENTOS = ['mousemove', 'keydown', 'pointerdown', 'scroll', 'touchstart'];
// Se guardan en localStorage para que todas las pestañas compartan las mismas horas
const ULTIMA_ACTIVIDAD = 'panel-ultima-actividad';
const INICIO_SESION = 'panel-inicio-sesion';
// Igual que app.sesion.inactividad del backend
const INACTIVIDAD = 30 * 60_000;
// Igual que app.sesion.maxima del backend: si cambias uno, cambia el otro
const MAXIMO = 8 * 60 * 60_000;
// Con cuánta anticipación se avisa antes de cerrar
const AVISO = 5 * 60_000;

/** Por qué se cierra: decide el aviso en pantalla y el mensaje del login */
export type MotivoCierre = 'inactividad' | 'expirada';

// Solo la hora del login, no es un dato sensible: así todas las pestañas conocen el límite de 8 h
export function marcarInicioDeSesion(): void {
  localStorage.setItem(INICIO_SESION, String(Date.now()));
}

// Vigila los dos cierres: 30 min sin actividad en ninguna pestaña y 8 h desde el login.
// Devuelve la función que quita los listeners y el temporizador.
export function vigilarSesion(avisos: {
  alActividad: () => void;
  alAvisar: (motivo: MotivoCierre | null) => void;
  alExpirar: (motivo: MotivoCierre) => void;
}): () => void {
  // capture: el scroll de un elemento interno no sube hasta document; passive: no frena el scroll
  const opciones = { capture: true, passive: true };
  let ultima = Date.now();
  let temporizador: ReturnType<typeof setTimeout>;

  // Throttle: como mucho una vez cada 10 s, el resto de eventos sale en la primera línea
  const registrar = () => {
    const ahora = Date.now();
    if (ahora - ultima < 10_000) return;
    ultima = ahora;
    localStorage.setItem(ULTIMA_ACTIVIDAD, String(ahora));
    avisos.alActividad();
    // La actividad aleja el cierre por inactividad: se recalcula y su aviso desaparece
    clearTimeout(temporizador);
    revisar();
  };

  // Un solo temporizador: despierta cuando toca avisar o cerrar y vuelve a calcular
  const revisar = () => {
    const ultimaDeTodas = Math.max(ultima, Number(localStorage.getItem(ULTIMA_ACTIVIDAD)) || 0);
    const porInactividad = ultimaDeTodas + INACTIVIDAD;
    const inicio = Number(localStorage.getItem(INICIO_SESION));
    const porMaximo = inicio > 0 ? inicio + MAXIMO : Infinity;
    const motivo: MotivoCierre = porMaximo <= porInactividad ? 'expirada' : 'inactividad';
    const restante = Math.min(porInactividad, porMaximo) - Date.now();

    if (restante <= 0) {
      detener();
      avisos.alExpirar(motivo);
    } else {
      avisos.alAvisar(restante <= AVISO ? motivo : null);
      temporizador = setTimeout(revisar, restante <= AVISO ? restante : restante - AVISO);
    }
  };

  const detener = () => {
    clearTimeout(temporizador);
    EVENTOS.forEach((evento) => document.removeEventListener(evento, registrar, opciones));
  };

  EVENTOS.forEach((evento) => document.addEventListener(evento, registrar, opciones));
  // Primera revisión en el siguiente turno: si ya tocara cerrar, quien llamó alcanza a guardar detener
  temporizador = setTimeout(revisar);
  return detener;
}
