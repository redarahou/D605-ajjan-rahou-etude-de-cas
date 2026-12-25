import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { DialogModule } from 'primeng/dialog';
import { TextareaModule } from 'primeng/textarea';
import { MessageModule } from 'primeng/message';
import { SliderModule } from 'primeng/slider';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { CampagneResume, peut, ORIGINES_AFFECTATION, STATUTS_AFFECTATION } from '../../core/metier';
import { CampagneSelecteurComponent } from '../../shared/campagne-selecteur.component';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Affectation et calcul » (spécifications § 3.2.2.4). */
@Component({
  selector: 'app-affectation',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, TableModule, TagModule, ButtonModule, InputNumberModule, ToggleSwitchModule,
    DialogModule, TextareaModule, MessageModule, SliderModule, CampagneSelecteurComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Affectation et calcul</h1>
          <p class="lead">Poids des critères pour la campagne, lancement du calcul et ajustements manuels.</p>
        </div>
      </div>
      <app-campagne-selecteur (campagneChange)="choisir($event)" />

      @if (campagne(); as c) {
        <div class="row">
          <div class="col-side">
            <div class="card">
              <h2>Poids des critères</h2>
              <p class="help">Initialisés avec les poids par défaut du catalogue. 0 = simple filtre (« Uniquement » / « Exclu »).</p>
              @for (r of regles(); track r['idRegle']) {
                <div style="display:flex;flex-direction:column;gap:.3rem;padding:.35rem 0;border-bottom:1px solid var(--p-content-border-color)">
                  <div class="toolbar" style="justify-content:space-between">
                    <span [style.opacity]="r['estActif'] ? 1 : .5"><b>{{ r['libelle'] }}</b></span>
                    <p-toggleswitch [(ngModel)]="r['estActif']" [disabled]="!modifiable()" />
                  </div>
                  <div class="toolbar">
                    <p-slider [(ngModel)]="r['poids']" [min]="0" [max]="100" [style]="{ width: '9rem' }" [disabled]="!modifiable() || !r['estActif']" />
                    <p-inputnumber [(ngModel)]="r['poids']" [min]="0" [max]="100" [inputStyle]="{ width: '4rem' }" [disabled]="!modifiable() || !r['estActif']" />
                  </div>
                </div>
              } @empty { <p class="help">Aucun critère actif.</p> }
              @if (modifiable()) {
                <div class="actions"><p-button label="Enregistrer les poids" size="small" [outlined]="true" [loading]="enregistrement()" (onClick)="enregistrerPoids()" /></div>
              }
            </div>
            <details class="card legende-calcul" open>
              <summary><i class="pi pi-info-circle"></i> Méthode de calcul</summary>
              <ol>
                <li><b>Filtrage</b> : un couple sujet / tuteur est écarté si le sujet a une valeur <i>Exclue</i> par le tuteur, s'il n'a pas la valeur
                  <i>Uniquement</i> du tuteur, ou si le stage sort de sa disponibilité. Seuls les positionnements validés comptent.</li>
                <li><b>Score</b> = Σ (poids du critère × coefficient du meilleur choix satisfait) :
                  <div class="coefs">
                    <span>1er choix <b>100 %</b></span><span>2e choix <b>70 %</b></span><span>3e choix <b>40 %</b></span>
                    <span>Souhaité sans rang <b>30 %</b></span><span>Uniquement <b>100 %</b></span><span>Domaine parent <b>× 85 %</b></span>
                  </div>
                  Le rang ne compare que les valeurs d'un même critère ; l'importance entre critères vient des poids ci-dessus (0 = simple filtre).</li>
                <li><b>Affectation optimale</b> (flot à coût minimal) : d'abord le maximum de sujets affectés, puis le meilleur score total,
                  puis l'équilibre de charge entre tuteurs, sans dépasser la capacité déclarée (dépassement possible seulement en ajustement manuel, avec motif).</li>
              </ol>
            </details>
          </div>

          <div class="col-main">
            <div class="card">
              <div class="page-head">
                <h2>Calcul</h2>
                @if ((c.statut === 2 || c.statut === 3) && modifiable()) {
                  <p-button [label]="c.statut === 2 ? 'Lancer le calcul' : 'Relancer le calcul'" icon="pi pi-play" [loading]="calcul()" (onClick)="lancer(c)" />
                }
              </div>
              @if (c.statut < 2) {
                <p-message severity="info" text="Le calcul est possible une fois la soumission des sujets clôturée." />
              }
              @if (execution(); as x) {
                <div class="kpis">
                  <div class="kpi"><span>Sujets affectés</span><b>{{ x['nombreAffectes'] }} / {{ x['nombreSujets'] }}</b></div>
                  <div class="kpi"><span>1ers choix satisfaits</span><b>{{ x['nombrePremierChoix'] }}</b></div>
                  <div class="kpi"><span>Choix 1 à 3</span><b>{{ x['nombreChoix1a3'] }}</b></div>
                  <div class="kpi"><span>Dépassements de capacité</span><b>{{ derogations() }}</b></div>
                </div>
                <p class="small">Dernier calcul le {{ x['dateLancement'] | date: 'dd/MM/yyyy HH:mm' }} ({{ x['dureeMs'] }} ms).</p>
              }
            </div>

            @if (nonAffectes().length) {
              <p-message severity="warn" [text]="nonAffectes().length + ' sujet(s) sans tuteur : affectez-les manuellement.'" />
              <p-table [value]="nonAffectes()" styleClass="p-datatable-sm" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
                <ng-template #header><tr><th>Sujet sans tuteur</th><th></th></tr></ng-template>
                <ng-template #body let-s>
                  <tr>
                    <td><b>{{ s.titre }}</b><div class="small">{{ s.codeSujet }} · {{ s.nomEntreprise }}</div></td>
                    <td style="text-align:right">
                      @if (ajustable()) { <p-button label="Affecter" size="small" [outlined]="true" (onClick)="ajuster(s)" /> }
                    </td>
                  </tr>
                </ng-template>
              </p-table>
            }

            <p-table [value]="affectations()" [loading]="chargement()"
                     styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '760px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
              <ng-template #header>
                <tr>
                  <th pSortableColumn="titre">Sujet <p-sortIcon field="titre" /></th><th>Stagiaires</th>
                  <th pSortableColumn="tuteur">Tuteur <p-sortIcon field="tuteur" /></th>
                  <th pSortableColumn="rang">Rang <p-sortIcon field="rang" /></th><th pSortableColumn="score">Score <p-sortIcon field="score" /></th>
                  <th>Statut</th><th></th>
                </tr>
              </ng-template>
              <ng-template #body let-a>
                <tr>
                  <td><b>{{ a.titre }}</b><div class="small">{{ a.codeSujet }} · {{ a.nomEntreprise }}</div></td>
                  <td class="small">{{ a.stagiaires }}</td>
                  <td>{{ a.tuteur }} @if (a.derogation) { <p-tag value="Dérogation" severity="danger" [title]="a.motifDerogation" /> }
                    @if (a.origine === 4 || a.ajoutExceptionnel) { <p-tag value="Exceptionnel" severity="warn" [title]="a.motifExceptionnel ?? ''" /> }</td>
                  <td>{{ a.rang ? a.rang + (a.rang === 1 ? 'er' : 'e') + ' choix' : '—' }}</td>
                  <td>{{ a.score | number: '1.0-1' }}</td>
                  <td><p-tag [value]="statutsAff[a.statut]" [severity]="a.statut === 1 ? 'warn' : a.statut === 2 ? 'success' : 'info'" />
                      <div class="small">{{ origines[a.origine] }}</div></td>
                  <td style="text-align:right">@if (ajustable()) { <p-button [icon]="apresValidation() ? 'pi pi-user-edit' : 'pi pi-pencil'" size="small" [text]="true" [ariaLabel]="apresValidation() ? 'Changer de tuteur (force majeure)' : 'Ajuster'" [title]="apresValidation() ? 'Changer de tuteur (force majeure)' : 'Ajuster'" (onClick)="ajuster(a)" /> }</td>
                </tr>
              </ng-template>
              <ng-template #emptymessage><tr><td colspan="7" class="help">Aucune affectation : lancez le calcul.</td></tr></ng-template>
            </p-table>

            @if (tuteurs().length) {
              <div class="card">
                <h2>Charge des tuteurs</h2>
                <div class="toolbar">
                  @for (t of tuteurs(); track t['idEnseignant']) {
                    <p-tag [value]="t['nom'] + ' : ' + t['charge'] + '/' + t['capacite']" [severity]="t['charge'] > t['capacite'] ? 'danger' : t['charge'] === t['capacite'] ? 'warn' : 'secondary'" />
                  }
                </div>
              </div>
            }
          </div>
        </div>
      }
    </div>

    <p-dialog [visible]="!!sujetAjuste()" (visibleChange)="!$event && sujetAjuste.set(null)" [modal]="true" [style]="{ width: '44rem' }"
              [header]="'Tuteur de « ' + (sujetAjuste()?.['titre'] ?? '') + ' »'">
      <p-table [value]="candidats()" selectionMode="single" dataKey="idEnseignant" [selection]="choix()" (onRowSelect)="choix.set($any($event.data))" styleClass="p-datatable-sm" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header><tr><th>Tuteur</th><th>Éligible</th><th>Score</th><th>Charge</th></tr></ng-template>
        <ng-template #body let-t>
          <tr [pSelectableRow]="t" style="cursor:pointer">
            <td>{{ t.nom }}</td>
            <td>@if (t.eligible) { <p-tag value="Oui" severity="success" /> } @else { <span class="small">{{ t.motif }}</span> }</td>
            <td>{{ t.eligible ? (t.score | number: '1.0-1') : '—' }}</td>
            <td [style.color]="t.capacite != null && t.charge >= t.capacite ? 'var(--p-red-600)' : null">{{ t.charge }} / {{ t.capacite ?? '—' }}</td>
          </tr>
        </ng-template>
      </p-table>
      @if (apresValidation()) {
        <p-message severity="warn" styleClass="mt-2" text="Validation finale prononcée : le changement de tuteur est réservé aux cas de force majeure. La nouvelle affectation est définitive dès l'enregistrement ; l'étudiant et les deux tuteurs sont notifiés." />
        <div class="field" style="margin-top:.8rem">
          <label for="motif-exc">Motif de force majeure *</label>
          <textarea pTextarea id="motif-exc" rows="2" [(ngModel)]="motifExceptionnel" placeholder="Ex. : arrêt maladie du tuteur initial"></textarea>
        </div>
      }
      @if (depassement()) {
        <div class="field" style="margin-top:.8rem">
          <label for="motif">Motif de dérogation (capacité dépassée) *</label>
          <textarea pTextarea id="motif" rows="2" [(ngModel)]="motif"></textarea>
        </div>
      }
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="sujetAjuste.set(null)" />
        <p-button label="Affecter" [disabled]="!choix() || (depassement() && !motif.trim()) || (apresValidation() && motifExceptionnel.trim().length < 5)" [loading]="enregistrement()" (onClick)="confirmerAjustement()" />
      </ng-template>
    </p-dialog>
  `,
  styles: [`
    .legende-calcul summary { cursor: pointer; font-weight: 600; display: flex; gap: .4rem; align-items: center; }
    .legende-calcul ol { margin: .2rem 0 0; padding-left: 1.1rem; display: flex; flex-direction: column; gap: .45rem; font-size: .82rem; color: var(--p-text-muted-color); }
    .legende-calcul b { color: var(--p-text-color); }
    .coefs { display: flex; flex-wrap: wrap; gap: .3rem; margin: .35rem 0; }
    .coefs span { background: var(--p-content-hover-background); border-radius: 6px; padding: .1rem .45rem; font-size: .76rem; }
  `],
})
export class AffectationComponent {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly selecteur = viewChild.required(CampagneSelecteurComponent);

  readonly campagne = signal<CampagneResume | null>(null);
  readonly regles = signal<Ligne[]>([]);
  readonly affectations = signal<Ligne[]>([]);
  readonly nonAffectes = signal<Ligne[]>([]);
  readonly tuteurs = signal<Ligne[]>([]);
  readonly execution = signal<Ligne | null>(null);
  readonly chargement = signal(false);
  readonly calcul = signal(false);
  readonly enregistrement = signal(false);
  readonly sujetAjuste = signal<Ligne | null>(null);
  readonly candidats = signal<Ligne[]>([]);
  readonly choix = signal<Ligne | null>(null);
  motif = '';

  readonly modifiable = computed(() => (this.campagne()?.statut ?? 9) <= 3 && peut(this.campagne(), 'AFFECTATION'));
  readonly ajustable = computed(() => [3, 4, 5, 6].includes(this.campagne()?.statut ?? -1) && peut(this.campagne(), 'AFFECTATION'));
  readonly apresValidation = computed(() => this.campagne()?.statut === 6);
  motifExceptionnel = '';
  readonly derogations = computed(() => this.affectations().filter((a) => a['derogation']).length);
  readonly depassement = computed(() => {
    const c = this.choix();
    const s = this.sujetAjuste();
    if (!c || !s) return false;
    const dejaLui = s['idEnseignant'] === c['idEnseignant'];
    return !dejaLui && c['capacite'] != null && c['charge'] + 1 > c['capacite'];
  });
  readonly statutsAff = STATUTS_AFFECTATION;
  readonly origines = ORIGINES_AFFECTATION;

  choisir(c: CampagneResume | null): void {
    this.campagne.set(c);
    this.regles.set([]);
    this.affectations.set([]);
    this.nonAffectes.set([]);
    this.execution.set(null);
    if (!c) return;
    this.api.regles(c.idCampagne).subscribe({ next: (l) => this.regles.set(l), error: (e) => this.erreur(e) });
    this.chargerAffectations();
  }

  private chargerAffectations(): void {
    const c = this.campagne();
    if (!c) return;
    this.chargement.set(true);
    this.api.affectations(c.idCampagne).subscribe({
      next: (r) => {
        this.affectations.set(r.affectations);
        this.nonAffectes.set(r.nonAffectes);
        this.tuteurs.set(r.tuteurs);
        this.execution.set(r.execution);
        this.chargement.set(false);
      },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  enregistrerPoids(): void {
    const c = this.campagne();
    if (!c) return;
    this.enregistrement.set(true);
    this.api.enregistrerRegles(c.idCampagne, this.regles().map((r) => ({ idRegle: r['idRegle'], poids: Number(r['poids']), estActif: !!r['estActif'] }))).subscribe({
      next: () => { this.enregistrement.set(false); this.toast.add({ severity: 'success', summary: 'Poids enregistrés' }); },
      error: (e) => { this.enregistrement.set(false); this.erreur(e); },
    });
  }

  lancer(c: CampagneResume): void {
    this.confirmation.confirm({
      header: c.statut === 2 ? 'Lancer le calcul' : 'Relancer le calcul',
      message: (c.statut === 2
        ? 'Attention : une fois le calcul lancé, la phase de soumission ne pourra plus être rouverte, même en prolongeant sa date de clôture. '
        : '') + 'Les positionnements validés seront figés et une nouvelle proposition remplacera la précédente (historique conservé). Pensez à enregistrer les poids.',
      acceptLabel: 'Lancer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.calcul.set(true);
        this.api.lancerCalcul(c.idCampagne).subscribe({
          next: (r) => {
            this.calcul.set(false);
            this.toast.add({ severity: 'success', summary: 'Calcul terminé', detail: `${r.execution['nombreAffectes']} / ${r.execution['nombreSujets']} sujets affectés.` });
            this.selecteur().recharger();
          },
          error: (e) => { this.calcul.set(false); this.erreur(e); },
        });
      },
    });
  }

  ajuster(s: Ligne): void {
    const c = this.campagne();
    if (!c) return;
    this.sujetAjuste.set(s);
    this.choix.set(null);
    this.motif = '';
    this.motifExceptionnel = '';
    this.api.candidats(c.idCampagne, s['idSujet']).subscribe({ next: (l) => this.candidats.set(l), error: (e) => this.erreur(e) });
  }

  confirmerAjustement(): void {
    const c = this.campagne();
    const s = this.sujetAjuste();
    const t = this.choix();
    if (!c || !s || !t) return;
    this.enregistrement.set(true);
    this.api.affecterManuellement(c.idCampagne, { idSujet: s['idSujet'], idEnseignant: t['idEnseignant'], motifDerogation: this.motif.trim() || null,
      motifExceptionnel: this.apresValidation() ? this.motifExceptionnel.trim() : null }).subscribe({
      next: () => {
        this.enregistrement.set(false);
        this.sujetAjuste.set(null);
        this.toast.add({ severity: 'success', summary: 'Affectation modifiée' });
        this.chargerAffectations();
      },
      error: (e) => { this.enregistrement.set(false); this.erreur(e); },
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
