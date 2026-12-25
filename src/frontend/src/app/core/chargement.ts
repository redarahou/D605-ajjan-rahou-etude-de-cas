import { HttpContext, HttpContextToken, HttpInterceptorFn } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { finalize } from 'rxjs';

/** Requête de fond (rafraîchissement automatique, notifications) : pas d'indicateur de chargement. */
export const SILENCIEUX = new HttpContextToken<boolean>(() => false);
export const silencieux = (oui = true) => new HttpContext().set(SILENCIEUX, oui);

/** Nombre de requêtes en cours ; l'indicateur n'apparaît qu'après un court délai pour éviter le clignotement. */
@Injectable({ providedIn: 'root' })
export class ChargementService {
  private readonly enCours = signal(0);
  private readonly visibleApresDelai = signal(false);
  private minuteur: ReturnType<typeof setTimeout> | null = null;
  readonly visible = computed(() => this.enCours() > 0 && this.visibleApresDelai());

  debut(): void {
    this.enCours.update((n) => n + 1);
    if (this.enCours() === 1) {
      this.minuteur = setTimeout(() => this.visibleApresDelai.set(true), 250);
    }
  }

  fin(): void {
    this.enCours.update((n) => Math.max(0, n - 1));
    if (this.enCours() === 0) {
      if (this.minuteur) clearTimeout(this.minuteur);
      this.minuteur = null;
      this.visibleApresDelai.set(false);
    }
  }
}

export const chargementInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.context.get(SILENCIEUX)) return next(req);
  const c = inject(ChargementService);
  c.debut();
  return next(req).pipe(finalize(() => c.fin()));
};
