import { Component, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { CampagneResume, exporterCsv } from '../../core/metier';
import { CampagneSelecteurComponent } from '../../shared/campagne-selecteur.component';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Bilans et indicateurs » (spécifications § 3.2.2.8). */
@Component({
  selector: 'app-bilans',
  standalone: true,
  imports: [DecimalPipe, TableModule, ButtonModule, CampagneSelecteurComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Bilans et indicateurs</h1>
          <p class="lead">Qualité de l'affectation et charge des tuteurs.</p>
        </div>
        <p-button label="Export CSV" icon="pi pi-download" [outlined]="true" [disabled]="!charges().length" (onClick)="exporter()" />
      </div>
      <app-campagne-selecteur (campagneChange)="choisir($event)" />
      @if (ind(); as i) {
        <div class="kpis">
          <div class="kpi"><span>Taux d'affectation</span><b>{{ i['sujets'] ? (i['affectes'] / i['sujets'] * 100 | number: '1.0-0') : 0 }} %</b></div>
          <div class="kpi"><span>1ers choix</span><b>{{ i['affectes'] ? (i['premiersChoix'] / ((i['affectes'] - (i['affectationsExceptionnelles'] ?? 0)) || 1) * 100 | number: '1.0-0') : 0 }} %</b></div>
          <div class="kpi"><span>Choix 1 à 3</span><b>{{ i['affectes'] ? (i['choix1a3'] / ((i['affectes'] - (i['affectationsExceptionnelles'] ?? 0)) || 1) * 100 | number: '1.0-0') : 0 }} %</b></div>
          <div class="kpi"><span>Score moyen</span><b>{{ i['scoreMoyen'] | number: '1.0-1' }}</b></div>
          <div class="kpi"><span>Tuteurs validés</span><b>{{ i['tuteursValides'] }} / {{ i['tuteursPositionnes'] }}</b></div>
          <div class="kpi"><span>Demandes · dérogations</span><b>{{ i['demandes'] }} · {{ i['derogations'] }}</b></div>
          <div class="kpi" title="Sujets ajoutés et affectations décidées par le responsable pour force majeure, hors indicateurs de satisfaction"><span>Ajouts · affectations exceptionnels</span><b>{{ i['ajoutsExceptionnels'] ?? 0 }} · {{ i['affectationsExceptionnelles'] ?? 0 }}</b></div>
        </div>
      }
      <p-table [value]="charges()" styleClass="p-datatable-sm" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header><tr><th>Tuteur</th><th>Positionnement</th><th>Charge</th><th>Capacité</th><th>Dérogations</th></tr></ng-template>
        <ng-template #body let-t>
          <tr><td>{{ t.tuteur }}<div class="small">{{ t.email }}</div></td><td>{{ t.positionnement }}</td>
              <td [style.color]="t.charge > t.capacite ? 'var(--p-red-600)' : null"><b>{{ t.charge }}</b></td><td>{{ t.capacite }}</td><td>{{ t.derogations }}</td></tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="5" class="help">Aucun tuteur positionné.</td></tr></ng-template>
      </p-table>
    </div>
  `,
})
export class BilansComponent {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly ind = signal<Ligne | null>(null);
  readonly charges = signal<Ligne[]>([]);

  choisir(c: CampagneResume | null): void {
    this.ind.set(null);
    this.charges.set([]);
    if (!c) return;
    this.api.bilan(c.idCampagne).subscribe({
      next: (r) => { this.ind.set(r.indicateurs); this.charges.set(r.charges); },
      error: (e) => this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }),
    });
  }

  exporter(): void {
    exporterCsv('charge-tuteurs.csv', this.charges());
  }
}
