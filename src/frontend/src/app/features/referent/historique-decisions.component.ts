import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { MessageService } from 'primeng/api';
import { InscriptionApiService } from '../../core/inscription-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { DemandeInscription } from '../../core/models';

/** « Historique des décisions » (spécifications § 3.2.3.6) : demandes déjà traitées. */
@Component({
  selector: 'app-historique-decisions',
  standalone: true,
  imports: [DatePipe, TableModule, TagModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Historique des décisions</h1>
          <p class="lead">Demandes d'inscription déjà traitées pour vos formations.</p>
        </div>
      </div>
      <p-table [value]="lignes()" [loading]="chargement()"
               styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '720px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header>
          <tr>
            <th pSortableColumn="nom">Étudiant <p-sortIcon field="nom" /></th>
            <th>Demande</th>
            <th>Décision</th>
            <th pSortableColumn="dateTraitement">Date <p-sortIcon field="dateTraitement" /></th>
            <th>Par</th>
            <th>Motif du refus</th>
          </tr>
        </ng-template>
        <ng-template #body let-d>
          <tr>
            <td><b>{{ d.prenom }} {{ d.nom }}</b><div class="small">{{ d.email }}</div></td>
            <td>@if (d.typeDemande === 2) { <p-tag value="Changement de niveau" severity="info" /> <div class="small">{{ d.origine ?? '—' }} → {{ d.formation }} – {{ d.niveau }}</div> } @else { Inscription<div class="small">{{ d.formation }} – {{ d.niveau }}</div> }</td>
            <td><p-tag [value]="d.statut === 1 ? 'Validée' : 'Refusée'" [severity]="d.statut === 1 ? 'success' : 'danger'" /></td>
            <td>{{ d.dateTraitement | date: 'dd/MM/yyyy' }}</td>
            <td class="small">{{ d.valideur ?? '—' }}</td>
            <td class="small">{{ d.motifRefus ?? '–' }}</td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="6" class="help">Aucune demande traitée.</td></tr></ng-template>
      </p-table>
    </div>
  `,
})
export class HistoriqueDecisionsComponent implements OnInit {
  private readonly api = inject(InscriptionApiService);
  private readonly toast = inject(MessageService);
  readonly lignes = signal<DemandeInscription[]>([]);
  readonly chargement = signal(true);

  ngOnInit(): void {
    this.api.demandes('traitees').subscribe({
      next: (l) => { this.lignes.set(l); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }
}
