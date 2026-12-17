import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ProgressBarModule } from 'primeng/progressbar';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { CampagneResume, ETATS_POSITIONNEMENT } from '../../core/metier';
import { CampagneSelecteurComponent } from '../../shared/campagne-selecteur.component';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Tuteurs positionnés » (spécifications § 3.2.2.3). */
@Component({
  selector: 'app-tuteurs-positionnes',
  standalone: true,
  imports: [DatePipe, TableModule, TagModule, ProgressBarModule, MessageModule, CampagneSelecteurComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Tuteurs positionnés</h1>
          <p class="lead">Seuls les positionnements validés sont pris en compte par l'algorithme d'affectation.</p>
        </div>
      </div>
      <app-campagne-selecteur (campagneChange)="choisir($event)" />
      <div class="kpis">
        <div class="kpi"><span>Positionnés</span><b>{{ tuteurs().length }}</b></div>
        <div class="kpi"><span>Validés ou figés</span><b>{{ valides() }}</b></div>
        <div class="kpi"><span>Capacité totale</span><b>{{ capacite() }}</b></div>
      </div>
      <p-table [value]="tuteurs()" [loading]="chargement()" styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '760px' }">
        <ng-template #header>
          <tr><th>Tuteur</th><th>Département</th><th>Capacité</th><th>Disponibilité</th><th>Critères traités</th><th>Positionnement</th><th>Charge</th></tr>
        </ng-template>
        <ng-template #body let-t>
          <tr>
            <td><b>{{ t.nom }}</b><div class="small">{{ t.email }}</div></td>
            <td>{{ t.departement ?? '—' }}</td>
            <td>{{ t.capacite }}</td>
            <td class="small">{{ t.debutDispo ? (t.debutDispo | date: 'dd/MM/yy') : '…' }} → {{ t.finDispo ? (t.finDispo | date: 'dd/MM/yy') : '…' }}</td>
            <td style="min-width:9rem">
              <p-progressbar [value]="t.criteresTotal ? (t.criteresTraites / t.criteresTotal * 100) : 0" [showValue]="false" [style]="{ height: '.5rem' }" />
              <span class="small">{{ t.criteresTraites }} / {{ t.criteresTotal }}</span>
            </td>
            <td><p-tag [value]="etats[t.etat]" [severity]="t.etat === 'BROUILLON' ? 'warn' : t.etat === 'FIGE' ? 'contrast' : 'success'" /></td>
            <td>{{ t.charge }} / {{ t.capacite }}</td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="7" class="help">Aucun tuteur positionné sur cette campagne.</td></tr></ng-template>
      </p-table>
    </div>
  `,
})
export class TuteursPositionnesComponent {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly tuteurs = signal<Ligne[]>([]);
  readonly chargement = signal(false);
  readonly valides = signal(0);
  readonly capacite = signal(0);
  readonly etats = ETATS_POSITIONNEMENT;

  choisir(c: CampagneResume | null): void {
    this.tuteurs.set([]);
    if (!c) return;
    this.chargement.set(true);
    this.api.tuteursCampagne(c.idCampagne).subscribe({
      next: (l) => {
        this.tuteurs.set(l);
        const v = l.filter((t) => t['etat'] !== 'BROUILLON');
        this.valides.set(v.length);
        this.capacite.set(v.reduce((s, t) => s + (t['capacite'] as number), 0));
        this.chargement.set(false);
      },
      error: (e) => { this.chargement.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }
}
