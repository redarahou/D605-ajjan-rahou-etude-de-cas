import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { NotificationsService } from '../core/notifications.service';

/** Écran « Notifications » (onglet de la barre du bas sur téléphone) : marquées comme lues en quittant l'écran. */
@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [DatePipe, ButtonModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Notifications</h1>
          <p class="lead">{{ etat.nonLues() ? etat.nonLues() + ' non lue(s)' : 'Tout est lu.' }}</p>
        </div>
        @if (etat.nonLues()) {
          <div class="actions"><p-button label="Tout marquer comme lu" icon="pi pi-check" [outlined]="true" size="small" (onClick)="etat.toutLire()" /></div>
        }
      </div>
      <div class="liste-notifs">
        @for (n of etat.notifications(); track n.idNotification) {
          <div class="card notif" [class.non-lue]="!n.dateLecture">
            <span class="puce"><i class="pi pi-bell"></i></span>
            <div class="corps">
              <b>{{ n.titre }}</b>
              <div class="small">{{ n.message }}</div>
              <div class="small date">{{ n.dateCreation | date: 'dd/MM/yyyy HH:mm' }}</div>
            </div>
          </div>
        } @empty {
          <div class="card"><p class="help">Aucune notification.</p></div>
        }
      </div>
    </div>
  `,
  styles: [`
    .liste-notifs { display: flex; flex-direction: column; gap: .6rem; max-width: 46rem; }
    .notif { display: flex; gap: .75rem; align-items: flex-start; padding: .8rem 1rem; }
    .notif .puce { width: 2.2rem; height: 2.2rem; border-radius: 50%; flex: none; display: grid; place-items: center;
      background: color-mix(in srgb, var(--p-primary-color) 12%, transparent); color: var(--p-primary-color); }
    .non-lue { border-left: 4px solid var(--p-primary-color); background: var(--p-highlight-background); }
    .corps { min-width: 0; }
    .date { opacity: .7; margin-top: .2rem; }
  `],
})
export class NotificationsComponent implements OnInit, OnDestroy {
  readonly etat = inject(NotificationsService);
  ngOnInit(): void { this.etat.demarrer(); this.etat.charger(); }
  ngOnDestroy(): void { this.etat.toutLire(); }
}
