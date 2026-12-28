import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from './auth.service';

//Solo es para mejrar la experiencia quien de verdad protege los datos es el Backend
export const authGuard: CanActivateFn = () => {
    const auth = inject(AuthService);
    const router = inject(Router);

    if(auth.autenticado()){
        return true;
    }

    //Al recargar la pagina con f5 el token en memoria se pierde la cooie HttpOnly lo recupera
    return auth.renovar().pipe(
        map(()=> true), 
        catchError(() => of(router.parseUrl('/login'))),
     
    );
};