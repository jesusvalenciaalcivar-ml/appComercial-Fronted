import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../core/auth/auth.service';

// Pantalla de inicio de sesión. Ya funciona con el backend; faltan «Mantener sesión iniciada» y
// «¿Olvidaste tu contraseña?», que se ven pero no hacen nada
@Component({
    imports: [ReactiveFormsModule],
    selector: 'app-login',
    styleUrl: './login.css',
    templateUrl: './login.html',
})

export class Login {
    private readonly auth = inject(AuthService);
    private readonly router = inject(Router);
    //Mismos limite que el LoginRequest del backen y se vuelve a validarr todo
    protected readonly form = inject(NonNullableFormBuilder).group({
        email: ['', [Validators.required, Validators.email, Validators.maxLength(150)]],
        password: ['',[Validators.required, Validators.maxLength(72)]],
    });

    protected readonly verPassword = signal(false);
    protected readonly enviando = signal(false);
    protected readonly error = signal<string | null>(
        mensajeDeCierre(inject(ActivatedRoute).snapshot.queryParamMap.get('motivo')),
    );

    protected ingresar(): void{
        if(this.form.invalid || this.enviando()){
            this.form.markAllAsTouched();
            return;
        }
    

        this.enviando.set(true);
        this.error.set(null);
        const { email, password } = this.form.getRawValue();

        this.auth.login(email, password).subscribe({
            next: () => this.router.navigateByUrl('/'),
            error: (e: HttpErrorResponse) => {
                this.error.set(mensajeDeError(e));
                this.form.controls.password.reset();
                this.enviando.set(false);
            },
        });
    }
}

//Mesnaje propios para no mostrar los detalles tecnicos del servidor
function mensajeDeError(e:HttpErrorResponse): string {
    switch (e.status) {
        case 401:
            return 'Correo o contraseña incorrectos.';
    
        case 429:{
            const minutos = Math.ceil(Number(e.headers.get('Retry-After') ?? 60)/60);
            return `Demasiados intentos. Vuelve a intentarlo en ${minutos} min.`;
        }
        case 0:
            return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.';
        default:
            return 'No se pudo iniciar sesión. Inténtalo de nuevo en unos minutos.';
            
    }
}

// Solo valores fijos: el texto de la URL nunca llega a la pantalla
function mensajeDeCierre(motivo: string | null): string | null {
    switch (motivo) {
        case 'inactividad':
            return 'Tu sesión se cerró por inactividad.';
        case 'expirada':
            return 'Tu sesión expiró. Vuelve a iniciar sesión.';
        default:
            return null;
    }
}
