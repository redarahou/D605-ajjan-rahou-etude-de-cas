import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { from, switchMap } from 'rxjs';
import { config } from './config';
import { AuthService } from './auth.service';

/** Ajoute le jeton Supabase aux appels vers l'API. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(config().apiUrl)) return next(req);
  const auth = inject(AuthService);
  return from(auth.jeton()).pipe(
    switchMap((jeton) => next(jeton ? req.clone({ setHeaders: { Authorization: `Bearer ${jeton}` } }) : req)),
  );
};
