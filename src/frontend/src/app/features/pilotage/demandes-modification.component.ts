import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TextareaModule } from 'primeng/textarea';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { CampagneResume, peut, STATUTS_DEMANDE, Solution, TYPES_DEMANDE, severiteDemande } from '../../core/metier';
import { CampagneSelecteurComponent } from '../../shared/campagne-selecteur.component';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Demandes de modification » (spécifications § 3.2.2.5). */
@Component({
  selector: 'app-demandes-modification',
  standalone: true,
  imports: [DatePipe, DecimalPipe, NgTemplateOutlet, FormsModule, TableModule, TagModule, ButtonModule, DrawerModule, RadioButtonModule, TextareaModule, MessageModule, CampagneSelecteurComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Demandes de modification</h1>
          <p class="lead">Contestations et propositions des tuteurs : cliquez sur « Traiter », comparez les solutions simulées puis acceptez ou refusez.</p>
        </div>
      </div>
      <app-campagne-selecteur (campagneChange)="choisir($event)" />
      <p-table [value]="demandes()" [loading]="chargement()" selectionMode="single" (onRowSelect)="ouvrir($any($event.data))"
               styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '760px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header><tr><th>Date</th><th>Tuteur</th><th>Sujet</th><th>Demande</th><th>Motif</th><th>Statut</th><th style="width:8rem"></th></tr></ng-template>
        <ng-template #body let-d>
          <tr [pSelectableRow]="d" style="cursor:pointer">
            <td class="small">{{ d.dateDemande | date: 'dd/MM/yy HH:mm' }}</td>
            <td>{{ d.tuteur }}</td>
            <td><b>{{ d.titre }}</b><div class="small">{{ d.codeSujet }}</div></td>
            <td>{{ types[d.typeDemande] }} @if (d.titreSujetDemande && d.typeDemande !== 3) { <div class="small">→ {{ d.titreSujetDemande }}</div> }</td>
            <td class="small" style="max-width:18rem">{{ d.motif }}</td>
            <td><p-tag [value]="statuts[d.statut]" [severity]="sev(d.statut)" /></td>
            <td (click)="$event.stopPropagation()">
              @if (d.statut === 0) {
                <p-button label="Traiter" icon="pi pi-cog" size="small" (onClick)="ouvrir(d)" />
              } @else {
                <p-button label="Voir" icon="pi pi-eye" size="small" severity="secondary" [text]="true" (onClick)="ouvrir(d)" />
              }
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="7" class="help">Aucune demande pour cette campagne.</td></tr></ng-template>
      </p-table>
    </div>

    <p-drawer [(visible)]="panneau" position="right" [style]="{ width: '38rem' }" header="Traiter la demande">
      @if (courante(); as d) {
        <div style="display:flex;flex-direction:column;gap:.8rem">
          <div>
            <b>{{ d['tuteur'] }}</b> — {{ types[d['typeDemande']] }} sur « {{ d['titre'] }} »
            @if (d['titreSujetDemande'] && d['typeDemande'] !== 3) { <div class="small">Sujet demandé : {{ d['titreSujetDemande'] }}</div> }
            <p class="help" style="white-space:pre-wrap">{{ d['motif'] }}</p>
          </div>
          @if (d['statut'] === 0 && !peutTraiter()) {
            <p-message severity="info" text="Votre délégation ne comprend pas le traitement des demandes : consultation seule." />
          }
          @if (d['statut'] === 0 && peutTraiter()) {
            <h2 style="font-size:1rem;margin:0">Solutions recommandées</h2>
            <p class="help" style="margin:0">Meilleur score et moins de dépassements de capacité.</p>
            @if (chargementSolutions()) { <p class="help">Simulation en cours…</p> }
            @for (s of recommandees(); track s.id) {
              <ng-container *ngTemplateOutlet="carte; context: { $implicit: s }" />
            } @empty {
              @if (!chargementSolutions()) { <p-message severity="warn" text="Aucune solution recommandée : choisissez un autre tuteur ci-dessous, laissez le sujet sans tuteur ou refusez la demande." /> }
            }
            @if (autres().length) {
              <h2 style="font-size:1rem;margin:.6rem 0 0">Autres tuteurs positionnés ({{ autres().length }})</h2>
              <p class="help" style="margin:0">Le tuteur choisi reprend le sujet contesté ; hors préférences ou au-delà de sa capacité si besoin (dérogation tracée).</p>
              @for (s of autres(); track s.id) {
                <ng-container *ngTemplateOutlet="carte; context: { $implicit: s }" />
              }
            }
            @if (liberation(); as s) {
              <h2 style="font-size:1rem;margin:.6rem 0 0">Laisser le sujet sans tuteur</h2>
              <label class="card option" [class.choisie]="choix === s.id">
                <p-radiobutton name="solution" [value]="s.id" [(ngModel)]="choix" />
                <div style="flex:1">
                  <div><b>{{ s.description }}</b></div>
                  <div class="small">Les tuteurs positionnés sont prévenus ; vous arbitrez ensuite leurs propositions dans cet écran.</div>
                </div>
              </label>
            }
            <ng-template #carte let-s>
              <label class="card option" [class.choisie]="choix === s.id">
                <p-radiobutton name="solution" [value]="s.id" [(ngModel)]="choix" />
                <div style="flex:1">
                  <div><b>{{ s.description }}</b></div>
                  @for (c of s.changements; track c.idSujet) {
                    <div class="small">{{ c.titre }} → {{ c.tuteur }} (score {{ c.score | number: '1.0-1' }}) @if (c.derogation) { <p-tag value="Dérogation" severity="danger" /> }</div>
                  }
                  <div class="small">Impact sur le score : <b [style.color]="s.deltaScore < 0 ? 'var(--p-red-600)' : 'var(--p-green-600)'">{{ s.deltaScore > 0 ? '+' : '' }}{{ s.deltaScore | number: '1.0-1' }}</b>
                    @if (s.depassements) { · {{ s.depassements }} dépassement(s) de capacité }</div>
                </div>
              </label>
            </ng-template>
            <div class="field">
              <label for="commentaire">Commentaire (envoyé au tuteur)</label>
              <textarea pTextarea id="commentaire" rows="3" [(ngModel)]="commentaire"></textarea>
            </div>
            <div class="actions">
              <p-button label="Refuser" severity="danger" [outlined]="true" [loading]="enCours()" [disabled]="!commentaire.trim()" (onClick)="refuser(d)" />
              <p-button label="Accepter la solution" icon="pi pi-check" [loading]="enCours()" [disabled]="!choix" (onClick)="accepter(d)" />
            </div>
            <p class="help">Un refus doit être motivé dans le commentaire.</p>
          } @else {
            <p-message [severity]="d['statut'] === 1 ? 'success' : 'warn'" [text]="statuts[d['statut']] + ' le ' + (d['dateTraitement'] | date: 'dd/MM/yyyy')" />
            @if (d['commentaire']) { <p class="help">{{ d['commentaire'] }}</p> }
          }
        </div>
      }
    </p-drawer>
  `,
  styles: [`
    .option { display: flex; gap: .6rem; cursor: pointer; padding: .7rem; }
    .option.choisie { border-color: var(--p-primary-color); }
  `],
})
export class DemandesModificationComponent {
  readonly recommandees = computed(() => this.solutions().filter((x) => (x.groupe ?? 'RECOMMANDEE') === 'RECOMMANDEE'));
  readonly autres = computed(() => this.solutions().filter((x) => x.groupe === 'AUTRE'));
  readonly liberation = computed(() => this.solutions().find((x) => x.groupe === 'LIBERATION') ?? null);
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly campagne = signal<CampagneResume | null>(null);
  readonly demandes = signal<Ligne[]>([]);
  readonly courante = signal<Ligne | null>(null);
  readonly solutions = signal<Solution[]>([]);
  readonly chargement = signal(false);
  readonly chargementSolutions = signal(false);
  readonly enCours = signal(false);
  readonly statuts = STATUTS_DEMANDE;
  readonly types = TYPES_DEMANDE;
  readonly sev = severiteDemande;
  panneau = false;
  choix: string | null = null;
  peutTraiter(): boolean {
    return peut(this.campagne(), 'DEMANDES');
  }
  commentaire = '';

  choisir(c: CampagneResume | null): void {
    this.campagne.set(c);
    this.charger();
  }

  private charger(): void {
    const c = this.campagne();
    this.demandes.set([]);
    if (!c) return;
    this.chargement.set(true);
    this.api.demandesCampagne(c.idCampagne).subscribe({
      next: (l) => { this.demandes.set(l); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  ouvrir(d: Ligne): void {
    const c = this.campagne();
    if (!c) return;
    this.courante.set(d);
    this.choix = null;
    this.commentaire = '';
    this.solutions.set([]);
    this.panneau = true;
    if (d['statut'] !== 0) return;
    this.chargementSolutions.set(true);
    this.api.solutions(c.idCampagne, d['idDemande']).subscribe({
      next: (l) => { this.solutions.set(l); this.choix = (l.find((x) => (x.groupe ?? 'RECOMMANDEE') === 'RECOMMANDEE') ?? null)?.id ?? null; this.chargementSolutions.set(false); },
      error: (e) => { this.chargementSolutions.set(false); this.erreur(e); },
    });
  }

  accepter(d: Ligne): void {
    const c = this.campagne();
    if (!c || !this.choix) return;
    this.enCours.set(true);
    this.api.accepterDemande(c.idCampagne, d['idDemande'], this.choix, this.commentaire.trim()).subscribe({
      next: () => { this.fin('Demande acceptée'); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  refuser(d: Ligne): void {
    const c = this.campagne();
    if (!c) return;
    this.enCours.set(true);
    this.api.refuserDemande(c.idCampagne, d['idDemande'], this.commentaire.trim()).subscribe({
      next: () => { this.fin('Demande refusée'); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  private fin(msg: string): void {
    this.enCours.set(false);
    this.panneau = false;
    this.toast.add({ severity: 'success', summary: msg });
    this.charger();
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
