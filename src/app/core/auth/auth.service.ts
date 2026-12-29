import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, defer, firstValueFrom, tap } from 'rxjs';
import { MotivoCierre, marcarInicioDeSesion, vigilarSesion } from './vigilar-sesion';

/** La persona que inició sesión, tal como la manda el backend */
export interface Usuario {
  id: string;
  nombres: string;
  apellidos: string;
  email: string;
  rol: string;
}

/** «Carlos Andrés» «Moreira Vera» → «Carlos Moreira» */
export function nombreCorto({ nombres, apellidos }: Usuario): string {
  return [nombres, apellidos].map((texto) => texto.trim().split(' ')[0]).join(' ');
}

// Un switch y no un objeto: un rol como "constructor" no puede colarse por las propiedades de Object
export function nombreDelRol(rol: string | undefined): string {
  switch (rol) {
    case 'ADMIN':
      return 'Administrador';
    case 'EMPLEADO':
      return 'Empleado';
    case 'REPARTIDOR':
      return 'Repartidor';
    default:
      return '';
  }
}

/** Lo que responden /login y /renovar. La cookie de la sesión viaja aparte y JavaScript no la ve */
export interface LoginResponse {
  tokenAcceso: string;
  expiraEnSegundos: number;
  usuario: Usuario;
}

/**
 * La sesión del panel. Ya está conectada con el backend: /login, /renovar y /salir.
 *
 * - El token de acceso dura poco y vive solo en memoria.
 * - La cookie HttpOnly permite pedir otro con renovar(), por ejemplo al recargar la página.
 * - vigilarSesion() avisa y cierra por inactividad o al llegar al máximo de horas.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly api = '/api/v1/auth/panel';
  // Las pestañas comparten la cookie y por eso la sesión: si una sale, salen todas
  private readonly canal = new BroadcastChannel('sesion-panel');

  // Solo en memoria, nunca en localStorage: un script inyectado no puede robar lo que no está guardado
  private readonly sesion = signal<LoginResponse | null>(null);
  private readonly avisoDeCierre = signal<MotivoCierre | null>(null);
  private renovacionEnCurso: Promise<LoginResponse> | null = null;
  private detenerVigilancia: (() => void) | null = null;
  private renovadaEn = 0;

  // Lo que lee el resto de la app; solo esta clase puede cambiar la sesión
  readonly usuario = computed(() => this.sesion()?.usuario ?? null);
  readonly autenticado = computed(() => this.sesion() !== null);
  readonly token = computed(() => this.sesion()?.tokenAcceso ?? null);
  readonly aviso = this.avisoDeCierre.asReadonly();

  constructor() {
    // Otra pestaña ya cerró la sesión en el servidor: aquí solo falta limpiar
    this.canal.onmessage = ({ data }: MessageEvent<unknown>) => {
      if (!this.autenticado()) return;
      if (data === 'salir') this.terminar();
      if (data === 'inactividad' || data === 'expirada') this.terminar(data);
    };
    // Si la app se destruye (pruebas, recarga en caliente) no quedan listeners ni canales abiertos
    inject(DestroyRef).onDestroy(() => {
      this.limpiar();
      this.canal.close();
    });
  }

  /** Si falla, el error llega a la pantalla de login, que decide qué mensaje mostrar */
  login(email: string, password: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.api}/login`, { email, password }).pipe(
      tap((respuesta) => {
        marcarInicioDeSesion();
        this.iniciar(respuesta);
      }),
    );
  }

  // Quien llame mientras ya hay una renovación en camino recibe esa misma: la cookie solo se gasta una vez
  renovar(): Observable<LoginResponse> {
    return defer(() => {
      this.renovacionEnCurso ??= conCandado(() =>
        firstValueFrom(this.http.post<LoginResponse>(`${this.api}/renovar`, null)),
      )
        .then(
          (respuesta) => {
            this.iniciar(respuesta);
            return respuesta;
          },
          (error: unknown) => {
            this.limpiar();
            throw error;
          },
        )
        .finally(() => (this.renovacionEnCurso = null));
      return this.renovacionEnCurso;
    });
  }

  // Cierra la sesión en el servidor y en todas las pestañas; termina en /login pase lo que pase
  salir(motivo?: MotivoCierre): void {
    this.limpiar();
    conCandado(() => firstValueFrom(this.http.post(`${this.api}/salir`, null)))
      .catch(() => undefined)
      .then(() => {
        this.canal.postMessage(motivo ?? 'salir');
        // terminar limpia otra vez: una renovación que ya estaba en camino pudo guardar una sesión
        this.terminar(motivo);
      });
  }

  // Solo limpia esta pestaña y lleva al login: para cuando el servidor ya no tiene la sesión
  terminar(motivo?: MotivoCierre): void {
    this.limpiar();
    void this.router.navigateByUrl(motivo ? `/login?motivo=${motivo}` : '/login');
  }

  // Guarda la sesión nueva o renovada; la vigilancia se arranca una sola vez
  private iniciar(respuesta: LoginResponse): void {
    this.sesion.set(respuesta);
    this.renovadaEn = Date.now();
    this.detenerVigilancia ??= vigilarSesion({
      alActividad: () => this.mantenerViva(),
      alAvisar: (motivo) => this.avisoDeCierre.set(motivo),
      alExpirar: (motivo) => this.salir(motivo),
    });
  }

  // El servidor cierra la sesión 30 min después de la última renovación, aunque el usuario esté
  // trabajando. Renovar con actividad cada 5 min deja como mucho 5 min de diferencia entre ambos relojes.
  private mantenerViva(): void {
    if (Date.now() - this.renovadaEn < 5 * 60_000) return;
    this.renovar().subscribe({ error: () => this.terminar('expirada') });
  }

  // Borra la sesión de esta pestaña, sin avisar al servidor
  private limpiar(): void {
    this.sesion.set(null);
    this.avisoDeCierre.set(null);
    this.detenerVigilancia?.();
    this.detenerVigilancia = null;
  }
}

// Las pestañas comparten la cookie: el candado evita que dos la envíen a la vez y el backend
// lo tome como robo. Se suelta cuando llega la respuesta, con la cookie nueva ya guardada.
function conCandado<T>(tarea: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('renovar-sesion', tarea) : tarea();
}
