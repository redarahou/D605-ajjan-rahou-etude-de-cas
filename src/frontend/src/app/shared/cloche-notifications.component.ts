import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { OverlayBadgeModule } from 'primeng/overlaybadge';
import { PopoverModule } from 'primeng/popover';
import { MetierApiService } from '../core/metier-api.service';
import { NotificationApp } from '../core/metier';

/** Cloche des notifications applicatives (spécifications § 3.1) : rafraîchie toutes les 60 s. */
@Component({
  selector: 'app-cloche-notifications',
  standalone: true,
  imports: [DatePipe, ButtonModule, OverlayBadgeModule, PopoverModule],
  template: `
    @if (nonLues() > 0) {
      <p-overlaybadge [value]="nonLues() > 9 ? '9+' : '' + nonLues()" severity="danger">
        <p-button icon="pi pi-bell" [text]="true" [rounded]="true" severity="secondary" ariaLabel="Notifications" (onClick)="pop.toggle($event)" />
      </p-overlaybadge>
    } @else {
      <p-button icon="pi pi-bell" [text]="true" [rounded]="true" severity="secondary" ariaLabel="Notifications" (onClick)="pop.toggle($event)" />
    }
    <p-popover #pop appendTo="body" (onHide)="toutLire()">
      <div class="notifs">
        <div class="tete"><b>Notifications</b></div>
        @for (n of notifications(); track n.idNotification) {
          <div class="notif" [class.non-lue]="!n.dateLecture">
            <div><b>{{ n.titre }}</b></div>
            <div class="small">{{ n.message }}</div>
            <div class="small date">{{ n.dateCreation | date: 'dd/MM/yyyy HH:mm' }}</div>
          </div>
        } @empty {
          <p class="help">Aucune notification.</p>
        }
      </div>
    </p-popover>
  `,
  styles: [`
    .notifs { width: min(22rem, 85vw); max-height: 60vh; overflow: auto; }
    .tete { padding-bottom: .5rem; border-bottom: 1px solid var(--p-content-border-color); }
    .notif { padding: .55rem .2rem; border-bottom: 1px solid var(--p-content-border-color); }
    .non-lue { background: var(--p-highlight-background); border-radius: 6px; padding-inline: .5rem; }
    .date { opacity: .7; margin-top: .15rem; }
  `],
})
export class ClocheNotificationsComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly destroy = inject(DestroyRef);
  readonly notifications = signal<NotificationApp[]>([]);
  readonly nonLues = signal(0);

  ngOnInit(): void {
    this.charger();
    const t = setInterval(() => this.charger(), 60000);
    this.destroy.onDestroy(() => clearInterval(t));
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
