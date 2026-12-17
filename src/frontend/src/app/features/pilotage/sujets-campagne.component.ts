import { Component, inject, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { CampagneResume, STATUTS_SUJET, exporterCsv, severiteSujet } from '../../core/metier';
import { CampagneSelecteurComponent } from '../../shared/campagne-selecteur.component';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Sujets de la campagne » (spécifications § 3.2.2.2). */
@Component({
  selector: 'app-sujets-campagne',
  standalone: true,
  imports: [DatePipe, FormsModule, TableModule, TagModule, ButtonModule, DrawerModule, InputTextModule, IconFieldModule, InputIconModule, CampagneSelecteurComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Sujets de la campagne</h1>
          <p class="lead">Sujets déposés par les étudiants. Pendant la soumission, ils ne sont pas visibles des tuteurs.</p>
        </div>
        <div class="toolbar">
          <p-button label="Export CSV" icon="pi pi-download" [outlined]="true" [disabled]="!sujets().length" (onClick)="exporter()" />
          @if (campagne()?.statut === 1) {
            <p-button label="Clôturer la soumission" icon="pi pi-lock" [loading]="enCours()" (onClick)="cloturer()" />
          }
        </div>
      </div>
      <app-campagne-selecteur (campagneChange)="choisir($event)" />

      <p-iconfield>
        <p-inputicon styleClass="pi pi-search" />
        <input pInputText type="search" placeholder="Rechercher" (input)="table.filterGlobal($any($event.target).value, 'contains')" />
      </p-iconfield>
      <p-table #table [value]="sujets()" [loading]="chargement()" [paginator]="sujets().length > 20" [rows]="20" selectionMode="single"
               (onRowSelect)="ouvrir($any($event.data))" [globalFilterFields]="['codeSujet','titre','stagiaires','nomEntreprise','lieu']"
               styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '900px' }">
        <ng-template #header>
          <tr>
            <th>N°</th><th pSortableColumn="titre">Titre <p-sortIcon field="titre" /></th><th>Stagiaires</th><th>Type · domaine</th>
            <th>Lieu</th><th pSortableColumn="statut">Statut <p-sortIcon field="statut" /></th><th>Tuteur</th>
          </tr>
        </ng-template>
        <ng-template #body let-s>
          <tr [pSelectableRow]="s" style="cursor:pointer">
            <td class="small">{{ s.codeSujet }}</td>
            <td><b>{{ s.titre }}</b><div class="small">{{ s.nomEntreprise }}</div></td>
            <td class="small">{{ s.stagiaires ?? '—' }}</td>
            <td class="small">{{ s.typeStage }}<br />{{ s.domaine }}</td>
            <td class="small">{{ s.lieu }}</td>
            <td><p-tag [value]="statutsSujet[s.statut]" [severity]="sevSujet(s.statut)" /></td>
            <td class="small">{{ s.tuteur ?? '—' }}</td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="7" class="help">Aucun sujet déposé.</td></tr></ng-template>
      </p-table>
    </div>

    <p-drawer [(visible)]="panneau" position="right" [style]="{ width: '34rem' }" [header]="detail()?.['titre'] ?? 'Sujet'">
      @if (detail(); as d) {
        <div style="display:flex;flex-direction:column;gap:.6rem">
          <p class="small">N° {{ d['codeSujet'] }} · {{ statutsSujet[d['statut']] }}</p>
          <p style="white-space:pre-wrap;margin:0">{{ d['description'] }}</p>
          <h2 style="font-size:.95rem;margin:.5rem 0 0">Entreprise</h2>
          <p class="help">{{ d['nomEntreprise'] }} · {{ d['emailEntreprise'] }} · {{ d['telephoneEntreprise'] }}</p>
          @if (d['adresseEntreprise']) { <p class="help">{{ d['adresseEntreprise'] }} {{ d['codePostalEntreprise'] }} {{ d['villeEntreprise'] }}</p> }
          @if (d['nomReferentEntreprise']) { <p class="help">Référent : {{ d['nomReferentEntreprise'] }} {{ d['emailReferentEntreprise'] ?? '' }}</p> }
          <h2 style="font-size:.95rem;margin:.5rem 0 0">Lieu et dates</h2>
          <p class="help">{{ d['lieuAdresse'] }}, {{ d['lieuCodePostal'] }} {{ d['lieuVille'] }} ({{ d['lieuCodePays'] }})</p>
          <p class="help">Du {{ d['dateDebutStage'] | date: 'dd/MM/yyyy' }} au {{ d['dateFinStage'] | date: 'dd/MM/yyyy' }} · {{ d['nombreStagiaires'] === 2 ? 'Binôme' : 'Stagiaire seul' }}</p>
        </div>
      }
    </p-drawer>
  `,
})
export class SujetsCampagneComponent {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly selecteur = viewChild.required(CampagneSelecteurComponent);

  readonly campagne = signal<CampagneResume | null>(null);
  readonly sujets = signal<Ligne[]>([]);
  readonly detail = signal<Ligne | null>(null);
  readonly chargement = signal(false);
  readonly enCours = signal(false);
  readonly statutsSujet = STATUTS_SUJET;
  readonly sevSujet = severiteSujet;
  panneau = false;

  choisir(c: CampagneResume | null): void {
    this.campagne.set(c);
    this.sujets.set([]);
    if (!c) return;
    this.chargement.set(true);
    this.api.sujetsCampagne(c.idCampagne).subscribe({
      next: (l) => { this.sujets.set(l); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  ouvrir(s: Ligne): void {
    const c = this.campagne();
    if (!c) return;
    this.api.sujetCampagne(c.idCampagne, s['idSujet']).subscribe({
      next: (d) => { this.detail.set(d); this.panneau = true; },
      error: (e) => this.erreur(e),
    });
  }

  cloturer(): void {
    const c = this.campagne();
    if (!c) return;
    const brouillons = this.sujets().filter((s) => s['statut'] === 0).length;
    this.confirmation.confirm({
      header: 'Clôturer la soumission',
      message: `Les sujets soumis seront figés.${brouillons ? ` ${brouillons} sujet(s) en brouillon seront exclus du calcul.` : ''}`,
      acceptLabel: 'Clôturer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.enCours.set(true);
        this.api.phaseSuivante(c.idCampagne).subscribe({
          next: () => { this.enCours.set(false); this.toast.add({ severity: 'success', summary: 'Soumission clôturée' }); this.selecteur().recharger(); },
          error: (e) => { this.enCours.set(false); this.erreur(e); },
        });
      },
    });
  }

  exporter(): void {
    exporterCsv('sujets-campagne.csv', this.sujets().map((s) => ({
      numero: s['codeSujet'], titre: s['titre'], entreprise: s['nomEntreprise'], stagiaires: s['stagiaires'],
      type: s['typeStage'], domaine: s['domaine'], lieu: s['lieu'], statut: STATUTS_SUJET[s['statut']], tuteur: s['tuteur'],
    })));
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
