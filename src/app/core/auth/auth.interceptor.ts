import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from './auth.service';

/**
 * Pone el token en las peticiones a /api/v1/panel/ y, si el backend responde 401, renueva la sesión
 * y repite la petición una vez. Una llamada nueva a esa ruta ya funciona: no hay que hacer nada más.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // login, renovar y salir pasan tal cual: sin token y sin reintento, así nunca hay bucles
  if (!esDelPanel(req.url)) {
    return next(req);
  }
  const auth = inject(AuthService);

  return next(conToken(req, auth.token())).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) {
        return throwError(() => error);
      }
      return auth.renovar().pipe(
        catchError(() => {
          auth.terminar('expirada');
          return throwError(() => error);
        }),
        // Un solo reintento: si vuelve a fallar, el error llega a quien hizo la petición
        switchMap((sesion) => next(conToken(req, sesion.tokenAcceso))),
      );
    }),
  );
};

// Se compara la ruta ya resuelta para que "..", "%2e%2e" o una URL a otro sitio no engañen al filtro
function esDelPanel(url: string): boolean {
  const destino = new URL(url, location.origin);
  return destino.origin === location.origin && destino.pathname.startsWith('/api/v1/panel/');
}

// Una petición no se puede modificar: se envía una copia con la cabecera puesta
function conToken(req: HttpRequest<unknown>, token: string | null): HttpRequest<unknown> {
  return token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
}
