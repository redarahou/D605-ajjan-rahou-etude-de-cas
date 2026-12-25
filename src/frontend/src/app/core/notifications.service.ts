import { Injectable, inject, signal } from '@angular/core';
import { MetierApiService } from './metier-api.service';
import { NotificationApp } from './metier';

/** État partagé des notifications in-app (cloche, barre du bas sur téléphone, écran Notifications). */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly api = inject(MetierApiService);
  readonly notifications = signal<NotificationApp[]>([]);
  readonly nonLues = signal(0);
  private minuterie: ReturnType<typeof setInterval> | null = null;

  /** Démarre le rafraîchissement (toutes les 60 s) ; sans effet si déjà démarré. */
  demarrer(): void {
    if (this.minuterie) return;
    this.charger();
    this.minuterie = setInterval(() => this.charger(), 60000);
  }

  arreter(): void {
    if (this.minuterie) clearInterval(this.minuterie);
    this.minuterie = null;
  }

  charger(): void {
    this.api.notifications().subscribe({
      next: (r) => { this.notifications.set(r.notifications); this.nonLues.set(r.nonLues); },
      error: () => undefined,
    });
  }

  toutLire(): void {
    if (!this.nonLues()) return;
    this.api.marquerLues().subscribe({ next: () => this.charger() });
  }
}
