import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { FiltreListe, PeriodeFiltreService, campagneParDefaut } from '../../core/periodes';
import { FiltreCampagnesComponent } from '../../shared/filtre-campagnes.component';
import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { StepsModule } from 'primeng/steps';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { DatePickerModule } from 'primeng/datepicker';
import { MessageModule } from 'primeng/message';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { CampagneActiveService } from '../../core/campagne-active.service';
import { messageErreur } from '../../core/admin-api.service';
import { CampagneResume, ETAPES_CAMPAGNE, STATUTS_CAMPAGNE, etapeCampagne, etapesCampagne, peut, severiteCampagne } from '../../core/metier';
import { AuthService } from '../../core/auth.service';
import { DialogModule } from 'primeng/dialog';
import { TextareaModule } from 'primeng/textarea';

interface Formulaire {
  titre: string;
  idsNiveauxFormation: number[];
  idPeriodeAcademique: number | null;
  dateDebut: Date | null;
  dateFin: Date | null;
  dateOuvertureSoumission: Date | null;
  dateClotureSoumission: Date | null;
  dateOuvertureValidationTuteurs: Date | null;
  dateClotureValidationTuteurs: Date | null;
}

/** Libellé du bouton de passage à la phase suivante selon le statut. */
const ACTIONS: Record<number, { libelle: string; message: string; lien?: string }> = {
  0: { libelle: 'Ouvrir la soumission des sujets', message: 'Les étudiants de la formation pourront déposer leur sujet.' },
  1: { libelle: 'Clôturer la soumission maintenant', message: 'La date de clôture sera remplacée par la date du jour. Les sujets soumis seront figés ; les brouillons (binôme non confirmé…) seront exclus du calcul. Vous pourrez rouvrir la soumission en prolongeant sa date de clôture tant que l’affectation n’est pas calculée.' },
  2: { libelle: 'Lancer le calcul', message: '', lien: '/pilotage/affectation' },
  3: { libelle: 'Ouvrir la validation des tuteurs', message: 'Les tuteurs verront leurs sujets et pourront contester pendant cette phase.' },
  4: { libelle: 'Clôturer la validation maintenant', message: 'La date de clôture sera remplacée par la date du jour. Plus aucune contestation ne sera acceptée ; sans retour, la proposition fait foi. Vous pourrez rouvrir la validation en prolongeant sa date de clôture.' },
  5: { libelle: 'Validation finale', message: '', lien: '/pilotage/validation-finale' },
};

/** « Campagnes de stage » (spécifications § 3.2.2.1). */
@Component({
  selector: 'app-campagnes',
  standalone: true,
  imports: [FiltreCampagnesComponent, NgTemplateOutlet, DatePipe, DecimalPipe, FormsModule, RouterLink, TableModule, ButtonModule, TagModule, StepsModule, DrawerModule,
    InputTextModule, SelectModule, DatePickerModule, MessageModule, DialogModule, TextareaModule, MultiSelectModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>{{ estResponsable ? 'Campagnes de stage' : 'Campagnes déléguées' }}</h1>
          <p class="lead">Vos campagnes, leur statut et leur cycle de vie. Vous n'accédez jamais aux campagnes d'un autre responsable.</p>
        </div>
        @if (estResponsable) { <p-button label="Nouvelle campagne" icon="pi pi-plus" (onClick)="nouvelle()" /> }
      </div>

      <p class="help seul-mobile" style="margin:0 0 .5rem"><i class="pi pi-hand-pointer"></i> Touchez une campagne pour ouvrir son détail et ses actions.</p>
      <app-filtre-campagnes [campagnes]="filtre.toutes()" [(periode)]="filtre.periode" [(etat)]="filtre.etat" [(recherche)]="filtre.recherche" [avecRecherche]="true" />
      <p-table [value]="campagnes()" [loading]="chargement()" selectionMode="single" dataKey="idCampagne"
               [selection]="selection()" (onRowSelect)="selectionner($any($event.data))" styleClass="p-datatable-sm"
               [tableStyle]="{ 'min-width': '760px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header>
          <tr><th>Campagne</th><th>Niveau · période</th><th>Statut</th><th>Sujets</th><th>Tuteurs validés</th><th>Taux d'affectation</th></tr>
        </ng-template>
        <ng-template #body let-c>
          <tr [pSelectableRow]="c" style="cursor:pointer">
            <td><b>{{ c.titre }}</b>
              @if (c.deleguee) { <div><p-tag icon="pi pi-share-alt" [value]="'Délégation de ' + c.responsable" severity="info" /></div> }</td>
            <td class="small">{{ c.niveau }} · {{ c.periode }}</td>
            <td><p-tag [value]="statuts[c.statut]" [severity]="severite(c.statut)" /></td>
            <td>{{ c.nbSujets }} @if (c.nbBrouillons) { <span class="small">(+{{ c.nbBrouillons }} brouillon{{ c.nbBrouillons > 1 ? 's' : '' }})</span> }</td>
            <td>{{ c.nbTuteursValides }}</td>
            <td>{{ c.nbSujets ? (c.nbAffectes / c.nbSujets * 100 | number: '1.0-0') + ' %' : '—' }}</td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="6" class="help">Aucune campagne : créez votre première campagne.</td></tr></ng-template>
      </p-table>

      @if (selection(); as c) {
        <div class="card detail-campagne-ordi">
          <ng-container [ngTemplateOutlet]="detailCampagne" [ngTemplateOutletContext]="{ $implicit: c }" />
        </div>
      }
    </div>

    <!-- Téléphone : le détail de la campagne sélectionnée s'ouvre en plein écran (sinon il reste caché sous la liste) -->
    <p-drawer [(visible)]="detailMobile" position="full" [modal]="true" styleClass="detail-campagne-mobile" [showCloseIcon]="false" [blockScroll]="true">
      <ng-template #headless>
        @if (selection(); as c) {
          <div class="dcm-tete">
            <button type="button" class="dcm-retour" (click)="detailMobile.set(false)" aria-label="Retour à la liste"><i class="pi pi-chevron-left"></i></button>
            <div class="dcm-titre"><small>Campagnes de stage</small><b>{{ c.titre }}</b></div>
            <p-tag [value]="statuts[c.statut]" [severity]="severite(c.statut)" />
          </div>
          <div class="dcm-corps">
            <div class="small help" style="margin-bottom:.5rem">{{ c.niveau }} · {{ c.periode }} · {{ c.nbSujets }} sujet(s) · {{ c.nbTuteursValides }} tuteur(s) validé(s)</div>
            <ng-container [ngTemplateOutlet]="detailCampagne" [ngTemplateOutletContext]="{ $implicit: c }" />
          </div>
        }
      </ng-template>
    </p-drawer>

    <ng-template #detailCampagne let-c>
          <div class="page-head">
            <h2>{{ c.titre }}</h2>
            <div class="toolbar">
              @if (c.statut < 6 && peut(c, 'GERER_CAMPAGNE')) { <p-button label="Modifier" icon="pi pi-pencil" size="small" [text]="true" (onClick)="modifier(c)" /> }
              @if (c.statut === 0 && peut(c, 'PROPRIETAIRE')) { <p-button label="Supprimer" icon="pi pi-trash" size="small" [text]="true" severity="danger" (onClick)="supprimer(c)" /> }
              @if (c.statut >= 1 && c.statut <= 5 && peut(c, 'PROPRIETAIRE')) { <p-button label="Annuler la campagne" icon="pi pi-ban" size="small" [text]="true" severity="danger" (onClick)="ouvrirAnnulation(c)" /> }
            </div>
          </div>
          @if (c.deleguee) {
            <p-message severity="info" [text]="'Campagne de ' + c.responsable + ' gérée par délégation jusqu’au ' + (c.finDelegation | date: 'dd/MM/yyyy' : 'UTC') + '. Vos actions sont tracées.'" />
          }
          <p-steps [model]="etapesDe(c.statut, c.statutAvantAnnulation, c.dateAnnulation)" [activeIndex]="etape(c.statut, c.statutAvantAnnulation)" [readonly]="true" [class.annulee]="c.statut === 7" />
          <div class="grid small">
            <div>Soumission : <b>{{ c.dateOuvertureSoumission | date: 'dd/MM/yyyy' }} → {{ c.dateClotureSoumission | date: 'dd/MM/yyyy' }}</b></div>
            <div>Lancement de l'affectation : <b>{{ c.dateLancementAffectation ? (c.dateLancementAffectation | date: 'dd/MM/yyyy HH:mm') : '—' }}</b></div>
            <div>Validation des tuteurs : <b>{{ c.dateOuvertureValidationTuteurs ? (c.dateOuvertureValidationTuteurs | date: 'dd/MM/yyyy') : '—' }} → {{ c.dateClotureValidationTuteurs ? (c.dateClotureValidationTuteurs | date: 'dd/MM/yyyy') : '—' }}</b></div>
            <div>Validation finale : <b>{{ c.dateValidationFinale ? (c.dateValidationFinale | date: 'dd/MM/yyyy HH:mm') : '—' }}</b></div>
            @if (c.statut === 7) { <div style="color:var(--p-red-600)">Annulation : <b>{{ c.dateAnnulation | date: 'dd/MM/yyyy HH:mm' }}</b></div> }
          </div>
          @if (c.statut === 1) {
            <p class="help"><i class="pi pi-clock"></i> Clôture automatique de la soumission à la fin du {{ c.dateClotureSoumission | date: 'dd/MM/yyyy' }} (date prévisionnelle, modifiable).</p>
          } @else if (c.statut === 4 && c.dateClotureValidationTuteurs) {
            <p class="help"><i class="pi pi-clock"></i> Clôture automatique de la validation à la fin du {{ c.dateClotureValidationTuteurs | date: 'dd/MM/yyyy' }} (date prévisionnelle, modifiable).</p>
          } @else if (c.statut === 2 || c.statut === 5) {
            <p class="help"><i class="pi pi-replay"></i> @if (c.statut === 5) { Tant que la validation finale n’est pas exécutée, vous pouvez rouvrir la validation des tuteurs (bouton « Rouvrir la validation » ou nouvelle date de clôture via « Modifier »). } @else { Pour rouvrir la phase, prolongez sa date de clôture (bouton « Modifier ») tant que l’affectation n’est pas calculée. }</p>
          }
          @if (c.statut >= 3 && c.statut <= 5) {
            <p class="help"><i class="pi pi-lock"></i> Affectation calculée{{ c.statut >= 4 ? ' et validation des tuteurs ouverte' : '' }} : la phase de soumission ne peut plus être rouverte.</p>
          }
          @if (action(); as a) {
            <div class="actions" style="justify-content:flex-start">
              @if (a.lien) {
                <p-button [label]="a.libelle" icon="pi pi-arrow-right" iconPos="right" [routerLink]="a.lien" />
                @if (c.statut === 5 && peut(c, 'GERER_CAMPAGNE')) {
                  <p-button label="Rouvrir la validation (prolongation)" icon="pi pi-replay" severity="secondary" [outlined]="true" (onClick)="ouvrirProlongation(c)" />
                }
              } @else if (peut(c, 'GERER_CAMPAGNE')) {
                <p-button [label]="a.libelle" icon="pi pi-forward" [loading]="enCours()" (onClick)="phaseSuivante(c, a.message)" />
              } @else {
                <span class="help">Le changement de phase ne fait pas partie de votre délégation.</span>
              }
            </div>
          } @else if (c.statut === 7) {
            <p-message severity="error" [text]="'Campagne annulée le ' + (c.dateAnnulation | date: 'dd/MM/yyyy HH:mm') + ' (à l’étape « ' + statuts[c.statutAvantAnnulation ?? 0] + ' »). Motif : ' + c.motifAnnulation" />
          } @else {
            <p-message severity="success" text="Campagne validée : les résultats sont publiés." />
          }
    </ng-template>

    <p-dialog header="Rouvrir la validation des tuteurs" [visible]="!!aProlonger()" (visibleChange)="!$event && aProlonger.set(null)" [modal]="true" [style]="{ width: '30rem' }" [breakpoints]="{ '640px': '95vw' }">
      <p class="help">Tant que la validation finale n'est pas exécutée, vous pouvez prolonger la validation : la campagne repasse en « Validation des tuteurs ouverte », les tuteurs affectés sont notifiés et peuvent de nouveau contester ou proposer d'encadrer un sujet sans tuteur.</p>
      <div class="field">
        <label for="dp">Nouvelle date de clôture *</label>
        <p-datepicker inputId="dp" [(ngModel)]="dateProlongation" dateFormat="dd/mm/yy" [showIcon]="true" appendTo="body" [minDate]="aujourdhui" />
      </div>
      <p class="help">Clôture automatique à la fin de ce jour, ou manuelle avant.</p>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [text]="true" (onClick)="aProlonger.set(null)" />
        <p-button label="Rouvrir la validation" icon="pi pi-replay" [disabled]="!dateProlongation" [loading]="enCours()" (onClick)="prolonger()" />
      </ng-template>
    </p-dialog>
    <p-dialog [visible]="!!aAnnuler()" (visibleChange)="!$event && aAnnuler.set(null)" [modal]="true" [style]="{ width: '32rem' }" header="Annuler la campagne">
      <div style="display:flex;flex-direction:column;gap:.7rem">
        <p style="margin:0">L'annulation de « {{ aAnnuler()?.titre }} » est <b>définitive</b> :</p>
        <ul class="small" style="margin:0;padding-left:1.2rem">
          <li>les étudiants ne pourront plus déposer, modifier ni soumettre de sujet ;</li>
          <li>les enseignants ne pourront plus se positionner ni modifier leurs préférences ;</li>
          <li>aucun calcul ni aucune validation ne sera plus possible ;</li>
          <li>les données saisies sont conservées et la campagne reste consultable.</li>
        </ul>
        <p class="small" style="margin:0">Les étudiants de la formation et les tuteurs positionnés sont notifiés avec le motif.</p>
        <div class="field"><label for="motif-annul">Motif *</label><textarea pTextarea id="motif-annul" rows="3" [(ngModel)]="motifAnnulation"></textarea></div>
      </div>
      <ng-template #footer>
        <p-button label="Retour" severity="secondary" [outlined]="true" (onClick)="aAnnuler.set(null)" />
        <p-button label="Annuler la campagne" severity="danger" icon="pi pi-ban" [loading]="enCours()" [disabled]="motifAnnulation.trim().length < 5" (onClick)="annuler()" />
      </ng-template>
    </p-dialog>

    <p-drawer [(visible)]="panneau" position="right" [style]="{ width: '34rem' }" [header]="edition ? 'Modifier la campagne' : 'Nouvelle campagne'">
      <div style="display:flex;flex-direction:column;gap:.9rem">
        <div class="field">
          <label for="titre">Titre *</label>
          <input pInputText id="titre" [(ngModel)]="f.titre" placeholder="Stage PFE 2026/2027 - MIAGE M2" />
        </div>
        <div class="grid">
          <div class="field">
            <label for="niveau">Formations et niveaux * <span class="help">(un ou plusieurs)</span></label>
            <p-multiselect inputId="niveau" [options]="niveaux()" optionLabel="libelle" optionValue="idNiveauFormation" [(ngModel)]="f.idsNiveauxFormation"
                           [disabled]="!!edition && edition.statut >= 1" appendTo="body" placeholder="Choisir" styleClass="w-full" display="chip"
                           [filter]="true" [showToggleAll]="false" />
          </div>
          <div class="field">
            <label for="periode">Période académique *</label>
            <p-select inputId="periode" [options]="periodes()" optionLabel="libelle" optionValue="idPeriodeAcademique" [(ngModel)]="f.idPeriodeAcademique"
                      [disabled]="!!edition && edition.statut >= 1" appendTo="body" placeholder="Choisir" styleClass="w-full" />
          </div>
        </div>
        @if (!periodes().length) { <p-message severity="warn" text="Créez d'abord une période académique dans Référentiels." /> }
        <div class="grid">
          <div class="field"><label>Début de la campagne *</label><p-datepicker [(ngModel)]="f.dateDebut" dateFormat="dd/mm/yy" [showIcon]="true" appendTo="body" /></div>
          <div class="field"><label>Fin (facultative)</label><p-datepicker [(ngModel)]="f.dateFin" dateFormat="dd/mm/yy" [showIcon]="true" appendTo="body" [minDate]="f.dateDebut" /></div>
        </div>
        <div class="grid">
          <div class="field"><label>Ouverture de la soumission *</label><p-datepicker [(ngModel)]="f.dateOuvertureSoumission" dateFormat="dd/mm/yy" [showIcon]="true" appendTo="body" [disabled]="!!edition && edition.statut >= 1" /></div>
          <div class="field"><label>Clôture de la soumission * <span class="help">(prévisionnelle)</span></label><p-datepicker [(ngModel)]="f.dateClotureSoumission" dateFormat="dd/mm/yy" [showIcon]="true" appendTo="body" [disabled]="!!edition && edition.statut >= 3" [minDate]="lendemain(f.dateOuvertureSoumission)" />
            @if (edition && edition.statut >= 3) { <small class="help">Figée : l’affectation est calculée, la soumission ne peut plus être rouverte.</small> }</div>
        </div>
        <div class="grid">
          <div class="field"><label>Ouverture validation tuteurs</label><p-datepicker [(ngModel)]="f.dateOuvertureValidationTuteurs" dateFormat="dd/mm/yy" [showIcon]="true" appendTo="body" [disabled]="!!edition && edition.statut >= 4" [minDate]="f.dateClotureSoumission" [showClear]="true" /></div>
          <div class="field"><label>Clôture validation tuteurs <span class="help">(prévisionnelle)</span></label><p-datepicker [(ngModel)]="f.dateClotureValidationTuteurs" dateFormat="dd/mm/yy" [showIcon]="true" appendTo="body" [minDate]="f.dateOuvertureValidationTuteurs ? lendemain(f.dateOuvertureValidationTuteurs) : f.dateClotureSoumission" [showClear]="true" /></div>
        </div>
        <p class="help">Ordre imposé : ouverture de la soumission → clôture de la soumission → ouverture puis clôture de la validation des tuteurs.
          Les dates de clôture sont prévisionnelles : une phase ouverte se clôture automatiquement à la fin de son jour de clôture, et vous pouvez la clôturer plus tôt.
          Prolonger une date de clôture rouvre la phase si elle était déjà clôturée (soumission : tant que l’affectation n’est pas calculée).</p>
        <div class="actions">
          <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="panneau = false" />
          <p-button [label]="edition ? 'Enregistrer' : 'Créer la campagne'" icon="pi pi-check" [loading]="enCours()" (onClick)="enregistrer()" />
        </div>
      </div>
    </p-drawer>
  `,
})
export class CampagnesComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly actif = inject(CampagneActiveService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  readonly filtre = new FiltreListe<CampagneResume>(inject(PeriodeFiltreService));
  readonly campagnes = computed(() => this.filtre.liste());
  readonly niveaux = signal<Record<string, unknown>[]>([]);
  readonly periodes = signal<Record<string, unknown>[]>([]);
  readonly chargement = signal(true);
  readonly enCours = signal(false);
  readonly selection = computed(() => this.campagnes().find((c) => c.idCampagne === this.actif.id()) ?? null);
  readonly action = computed(() => {
    const c = this.selection();
    return c ? ACTIONS[c.statut] ?? null : null;
  });
  readonly statuts = STATUTS_CAMPAGNE;
  readonly etapes = ETAPES_CAMPAGNE;
  readonly etape = etapeCampagne;
  readonly peut = peut;
  readonly estResponsable = inject(AuthService).aRole('RESPONSABLE_STAGE');
  readonly etapesDe = etapesCampagne;
  readonly severite = severiteCampagne;

  panneau = false;
  edition: CampagneResume | null = null;
  f: Formulaire = this.vide();

  ngOnInit(): void {
    this.charger();
    this.api.optionsCampagne().subscribe({
      next: (o) => {
        this.niveaux.set(o.niveaux.map((n) => ({ ...n, libelle: String(n['libelle']).startsWith(String(n['formation'])) ? `${n['libelle']}` : `${n['formation']} – ${n['libelle']}` })));
        this.periodes.set(o.periodes);
      },
    });
  }

  charger(): void {
    this.api.campagnes().subscribe({
      next: (l) => {
        this.filtre.alimenter(l);
        if (!l.some((c) => c.idCampagne === this.actif.id())) this.actif.choisir(campagneParDefaut(this.filtre.liste())?.idCampagne ?? null);
        this.filtre.montrer(this.actif.id());
        this.chargement.set(false);
      },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  /** Détail en plein écran sur téléphone (≤ 640 px). */
  readonly detailMobile = signal(false);
  private readonly fermerSansSelection = effect(() => { if (!this.selection()) this.detailMobile.set(false); });

  selectionner(c: CampagneResume): void {
    this.actif.choisir(c.idCampagne);
    if (window.matchMedia('(max-width: 640px)').matches) this.detailMobile.set(true);
  }

  private vide(): Formulaire {
    return {
      titre: '', idsNiveauxFormation: [], idPeriodeAcademique: null, dateDebut: new Date(), dateFin: null,
      dateOuvertureSoumission: null, dateClotureSoumission: null, dateOuvertureValidationTuteurs: null, dateClotureValidationTuteurs: null,
    };
  }

  nouvelle(): void {
    this.edition = null;
    this.f = this.vide();
    this.panneau = true;
  }

  modifier(c: CampagneResume): void {
    const d = (x: string | null) => (x ? new Date(x) : null);
    this.edition = c;
    this.f = {
      titre: c.titre,
      idsNiveauxFormation: c.idsNiveauxFormation?.length ? [...c.idsNiveauxFormation] : [c.idNiveauFormation],
      idPeriodeAcademique: c.idPeriodeAcademique,
      dateDebut: d(c.dateDebut),
      dateFin: d(c.dateFin),
      dateOuvertureSoumission: d(c.dateOuvertureSoumission),
      dateClotureSoumission: d(c.dateClotureSoumission),
      dateOuvertureValidationTuteurs: d(c.dateOuvertureValidationTuteurs),
      dateClotureValidationTuteurs: d(c.dateClotureValidationTuteurs),
    };
    this.panneau = true;
  }

  enregistrer(): void {
    const f = this.f;
    if (!f.titre.trim() || !f.idsNiveauxFormation.length || !f.idPeriodeAcademique || !f.dateDebut || !f.dateOuvertureSoumission || !f.dateClotureSoumission) {
      this.toast.add({ severity: 'warn', summary: 'Champs obligatoires', detail: 'Titre, au moins un niveau, période et dates de soumission sont obligatoires.' });
      return;
    }
    const erreurDates = this.controlerDates(f);
    if (erreurDates) {
      this.toast.add({ severity: 'warn', summary: 'Calendrier incohérent', detail: erreurDates, life: 7000 });
      return;
    }
    const st = this.edition?.statut ?? 0;
    const d: Record<string, unknown> = { titre: f.titre.trim(), dateDebut: f.dateDebut, dateFin: f.dateFin,
      dateClotureValidationTuteurs: f.dateClotureValidationTuteurs };
    if (st === 0) {
      d['idsNiveauxFormation'] = f.idsNiveauxFormation;
      d['idPeriodeAcademique'] = f.idPeriodeAcademique;
      d['dateOuvertureSoumission'] = f.dateOuvertureSoumission;
    }
    if (st <= 2) d['dateClotureSoumission'] = f.dateClotureSoumission;
    if (st <= 3) d['dateOuvertureValidationTuteurs'] = f.dateOuvertureValidationTuteurs;
    this.enCours.set(true);
    const appel = this.edition ? this.api.modifierCampagne(this.edition.idCampagne, d) : this.api.creerCampagne(d);
    appel.subscribe({
      next: (c) => {
        this.enCours.set(false);
        this.panneau = false;
        if (!this.edition) this.actif.choisir(c['idCampagne'] as number);
        const message = c['message'] as string | null | undefined;
        this.toast.add({ severity: message ? 'info' : 'success', summary: this.edition ? 'Campagne modifiée' : 'Campagne créée', detail: message ?? undefined, life: message ? 9000 : 3000 });
        this.charger();
      },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  /** Lendemain d'une date (la clôture de la soumission doit suivre son ouverture). */
  lendemain(d: Date | null): Date | null {
    return d ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1) : null;
  }

  private controlerDates(f: Formulaire): string | null {
    const j = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const o = this.edition;
    const orig: Record<string, Date | null> = o ? {
      dateDebut: o.dateDebut ? new Date(o.dateDebut) : null, dateFin: o.dateFin ? new Date(o.dateFin) : null,
      dateOuvertureSoumission: new Date(o.dateOuvertureSoumission), dateClotureSoumission: new Date(o.dateClotureSoumission),
      dateOuvertureValidationTuteurs: o.dateOuvertureValidationTuteurs ? new Date(o.dateOuvertureValidationTuteurs) : null,
      dateClotureValidationTuteurs: o.dateClotureValidationTuteurs ? new Date(o.dateClotureValidationTuteurs) : null,
    } : {};
    const modifiee = (k: keyof Formulaire) => {
      if (!o) return true;
      const v = f[k] as Date | null; const a = orig[k as string] ?? null;
      return (v ? j(v) : null) !== (a ? j(a) : null);
    };
    const touche = (...k: (keyof Formulaire)[]) => k.some(modifiee);
    if (!touche('dateDebut', 'dateFin', 'dateOuvertureSoumission', 'dateClotureSoumission', 'dateOuvertureValidationTuteurs', 'dateClotureValidationTuteurs')) return null;
    const fr = (d: Date) => d.toLocaleDateString('fr-FR');
    if (touche('dateDebut', 'dateFin') && f.dateFin && f.dateDebut && j(f.dateFin) < j(f.dateDebut)) return 'La fin de la campagne ne peut pas précéder son début.';
    if (touche('dateOuvertureSoumission', 'dateClotureSoumission') && f.dateOuvertureSoumission && f.dateClotureSoumission && j(f.dateClotureSoumission) <= j(f.dateOuvertureSoumission)) {
      return 'La clôture de la soumission doit être postérieure à son ouverture.';
    }
    if (touche('dateOuvertureValidationTuteurs', 'dateClotureSoumission') && f.dateOuvertureValidationTuteurs && f.dateClotureSoumission && j(f.dateOuvertureValidationTuteurs) < j(f.dateClotureSoumission)) {
      return `L'ouverture de la validation des tuteurs ne peut pas être avant la clôture de la soumission (${fr(f.dateClotureSoumission)}).`;
    }
    if (touche('dateOuvertureValidationTuteurs', 'dateClotureValidationTuteurs') && f.dateClotureValidationTuteurs && f.dateOuvertureValidationTuteurs && j(f.dateClotureValidationTuteurs) <= j(f.dateOuvertureValidationTuteurs)) {
      return `La clôture de la validation des tuteurs doit être postérieure à son ouverture (${fr(f.dateOuvertureValidationTuteurs)}).`;
    }
    if (touche('dateClotureValidationTuteurs', 'dateClotureSoumission') && f.dateClotureValidationTuteurs && f.dateClotureSoumission && j(f.dateClotureValidationTuteurs) < j(f.dateClotureSoumission)) {
      return `La clôture de la validation des tuteurs ne peut pas être avant la clôture de la soumission (${fr(f.dateClotureSoumission)}).`;
    }
    return null;
  }

  phaseSuivante(c: CampagneResume, message: string): void {
    this.confirmation.confirm({
      header: ACTIONS[c.statut].libelle,
      message,
      acceptLabel: 'Confirmer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.enCours.set(true);
        this.api.phaseSuivante(c.idCampagne).subscribe({
          next: (r) => {
            this.enCours.set(false);
            this.toast.add({ severity: 'success', summary: `Phase : ${r.libelle}` });
            this.charger();
          },
          error: (e) => { this.enCours.set(false); this.erreur(e); },
        });
      },
    });
  }

  // ---------- Prolongation de la validation des tuteurs (statut 5, avant la validation finale)
  readonly aProlonger = signal<CampagneResume | null>(null);
  dateProlongation: Date | null = null;
  readonly aujourdhui = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; })();

  ouvrirProlongation(c: CampagneResume): void {
    const d = new Date(this.aujourdhui);
    d.setDate(d.getDate() + 7);
    this.dateProlongation = d;
    this.aProlonger.set(c);
  }

  prolonger(): void {
    const c = this.aProlonger();
    if (!c || !this.dateProlongation) return;
    this.enCours.set(true);
    this.api.rouvrirValidation(c.idCampagne, this.dateProlongation).subscribe({
      next: (r) => { this.enCours.set(false); this.aProlonger.set(null); this.toast.add({ severity: 'success', summary: r.message, life: 7000 }); this.charger(); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  readonly aAnnuler = signal<CampagneResume | null>(null);
  motifAnnulation = '';

  ouvrirAnnulation(c: CampagneResume): void {
    this.motifAnnulation = '';
    this.aAnnuler.set(c);
  }

  annuler(): void {
    const c = this.aAnnuler();
    if (!c) return;
    this.enCours.set(true);
    this.api.annulerCampagne(c.idCampagne, this.motifAnnulation.trim()).subscribe({
      next: (r) => { this.enCours.set(false); this.aAnnuler.set(null); this.toast.add({ severity: 'success', summary: r.message }); this.charger(); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  supprimer(c: CampagneResume): void {
    this.confirmation.confirm({
      header: 'Supprimer la campagne',
      message: `Supprimer définitivement « ${c.titre} » ? Possible tant que la soumission n'est pas ouverte ; les positionnements déjà saisis par des tuteurs seront supprimés.`,
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.api.supprimerCampagne(c.idCampagne).subscribe({
        next: () => { this.actif.choisir(null); this.charger(); },
        error: (e) => this.erreur(e),
      }),
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
