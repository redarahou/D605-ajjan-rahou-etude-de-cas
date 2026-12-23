import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ProgressBarModule } from 'primeng/progressbar';
import { MessageModule } from 'primeng/message';
import { DrawerModule } from 'primeng/drawer';
import { ButtonModule } from 'primeng/button';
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
  imports: [DatePipe, TableModule, TagModule, ProgressBarModule, MessageModule, DrawerModule, ButtonModule, CampagneSelecteurComponent],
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
          <tr><th>Tuteur</th><th>Département</th><th>Capacité</th><th>Disponibilité</th><th>Critères traités</th><th>Positionnement</th><th>Charge</th><th></th></tr>
        </ng-template>
        <ng-template #body let-t>
          <tr style="cursor:pointer" (click)="voir(t)">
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
            <td style="text-align:right"><p-button icon="pi pi-eye" size="small" [text]="true" ariaLabel="Voir les préférences" title="Voir les préférences" (onClick)="$event.stopPropagation(); voir(t)" /></td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="8" class="help">Aucun tuteur positionné sur cette campagne.</td></tr></ng-template>
      </p-table>
    </div>

    <p-drawer [(visible)]="panneau" position="right" [style]="{ width: '40rem' }" [header]="'Préférences de ' + (detail()?.['tuteur'] ?? '')">
      @if (detail(); as d) {
        <p class="help" style="margin-top:0">Consultation seule. Capacité {{ d['capacite'] }} sujet(s) · disponibilité
          {{ d['debutDispo'] ? (d['debutDispo'] | date: 'dd/MM/yyyy') : '…' }} → {{ d['finDispo'] ? (d['finDispo'] | date: 'dd/MM/yyyy') : '…' }} ·
          @if (d['dateFigeage']) { figé le {{ d['dateFigeage'] | date: 'dd/MM/yyyy' }} } @else if (d['dateValidation']) { validé le {{ d['dateValidation'] | date: 'dd/MM/yyyy HH:mm' }} } @else { brouillon }</p>
        @for (c of d['criteres']; track c.idCritere) {
          <div class="crit">
            <div class="toolbar" style="justify-content:space-between"><b>{{ c.libelle }}</b><span class="small">Poids {{ c.poids }}</span></div>
            @if (c.indifferent) {
              <p-tag value="Indifférent" severity="secondary" />
            } @else if (!c.preferences.length) {
              <p-tag value="Non traité" severity="warn" />
            } @else {
              <div class="vals">
                @for (v of c.preferences; track $index) {
                  <p-tag [severity]="v.type === 'S' ? 'success' : v.type === 'I' ? 'info' : 'danger'"
                         [value]="(v.type === 'S' ? 'Souhaité' : v.type === 'I' ? 'Uniquement' : 'Exclu') + ' : ' + v.libelle + (v.rang ? ' (' + v.rang + (v.rang === 1 ? 'er' : 'e') + ' choix)' : '')" />
                }
              </div>
            }
          </div>
        }
      }
    </p-drawer>
  `,
  styles: [`
    .crit { padding: .6rem 0; border-bottom: 1px solid var(--p-content-border-color); display: flex; flex-direction: column; gap: .4rem; }
    .vals { display: flex; flex-wrap: wrap; gap: .35rem; }
  `],
})
export class TuteursPositionnesComponent {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly tuteurs = signal<Ligne[]>([]);
  readonly chargement = signal(false);
  readonly valides = signal(0);
  readonly capacite = signal(0);
  readonly etats = ETATS_POSITIONNEMENT;
  readonly detail = signal<Ligne | null>(null);
  panneau = false;
  private campagne: CampagneResume | null = null;

  voir(t: Ligne): void {
    if (!this.campagne) return;
    this.api.preferencesTuteur(this.campagne.idCampagne, t['idJeu']).subscribe({
      next: (d) => { this.detail.set(d); this.panneau = true; },
      error: (e) => this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }),
    });
  }

  choisir(c: CampagneResume | null): void {
    this.campagne = c;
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
