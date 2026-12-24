import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { STATUTS_DEMANDE, TYPES_DEMANDE, severiteDemande } from '../../core/metier';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Mes demandes » (spécifications § 3.2.3.4). */
@Component({
  selector: 'app-mes-demandes',
  standalone: true,
  imports: [DatePipe, TableModule, TagModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Mes demandes</h1>
          <p class="lead">Suivi de vos contestations et de la décision du responsable de stage.</p>
        </div>
      </div>
      <p-table [value]="demandes()" [loading]="chargement()" styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '700px' }">
        <ng-template #header><tr><th>Date</th><th>Campagne</th><th>Sujet</th><th>Demande</th><th>Statut</th><th>Réponse</th></tr></ng-template>
        <ng-template #body let-d>
          <tr>
            <td class="small">{{ d.dateDemande | date: 'dd/MM/yy HH:mm' }}</td>
            <td class="small">{{ d.campagne }}</td>
            <td><b>{{ d.titre }}</b><div class="small">{{ d.codeSujet }}</div></td>
            <td>{{ types[d.typeDemande] }} @if (d.titreSujetDemande && d.typeDemande !== 3) { <div class="small">→ {{ d.titreSujetDemande }}</div> }<div class="small">{{ d.motif }}</div></td>
            <td><p-tag [value]="statuts[d.statut]" [severity]="sev(d.statut)" /></td>
            <td class="small">{{ d.commentaire ?? '—' }}</td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="6" class="help">Aucune demande.</td></tr></ng-template>
      </p-table>
    </div>
  `,
})
export class MesDemandesComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly demandes = signal<Ligne[]>([]);
  readonly chargement = signal(true);
  readonly statuts = STATUTS_DEMANDE;
  readonly types = TYPES_DEMANDE;
  readonly sev = severiteDemande;

  ngOnInit(): void {
    this.api.mesDemandes().subscribe({
      next: (l) => { this.demandes.set(l); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }
}
