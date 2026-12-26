import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { DrawerModule } from 'primeng/drawer';
import { FiltreListe, PeriodeFiltreService, campagneParDefaut } from '../../core/periodes';
import { FiltreCampagnesComponent } from '../../shared/filtre-campagnes.component';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { ProgressBarModule } from 'primeng/progressbar';
import { MessageModule } from 'primeng/message';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
import { from } from 'rxjs';
import { concatMap, toArray } from 'rxjs/operators';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { CriterePositionnement, ETATS_POSITIONNEMENT, Positionnement, PreferenceSaisie, STATUTS_CAMPAGNE } from '../../core/metier';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Choix = '' | 'S' | 'I' | 'N';
interface LigneValeur { cle: string; libelle: string; nbSujets: number; valeurRef: number | null; valeurTexte: string | null; niveauZone: string | null; type: Choix; rang: number | null; horsCampagne?: boolean }
interface Saisie { indifferent: boolean; valeurs: LigneValeur[]; intervalle: { type: Choix; min: number | null; max: number | null }; modifie: boolean }

const cle = (v: { valeurRef: number | null; valeurTexte: string | null; niveauZone: string | null }) => `${v.valeurRef ?? ''}|${v.valeurTexte ?? ''}|${v.niveauZone ?? ''}`;

/** « Mes campagnes et préférences » (spécifications § 3.2.3.1 et § 3.2.3.2). */
@Component({
  selector: 'app-mes-campagnes',
  standalone: true,
  imports: [FiltreCampagnesComponent, NgTemplateOutlet, DrawerModule, DatePipe, FormsModule, TableModule, TagModule, ButtonModule, DialogModule, InputNumberModule, DatePickerModule,
    SelectButtonModule, SelectModule, CheckboxModule, ProgressBarModule, MessageModule, TooltipModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Mes campagnes et préférences</h1>
          <p class="lead">Positionnez-vous sur une campagne, indiquez votre capacité puis vos préférences pour chaque critère.</p>
          <p class="help seul-mobile" style="margin:.3rem 0 0"><i class="pi pi-hand-pointer"></i> « Mes préférences » ou « Consulter » ouvre le positionnement de la campagne en plein écran.</p>
        </div>
      </div>
      <app-filtre-campagnes [campagnes]="f.toutes()" [(periode)]="f.periode" [(etat)]="f.etat" [(recherche)]="f.recherche" [avecRecherche]="true" />
      <p-table [value]="campagnes()" [loading]="chargement()" styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '700px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header><tr><th>Campagne</th><th>Responsable</th><th>Phase</th><th>Mon positionnement</th><th></th></tr></ng-template>
        <ng-template #body let-c>
          <tr [class.ligne-active]="c.idCampagne === courante()?.campagne?.idCampagne">
            <td><b>{{ c.titre }}</b><div class="small">{{ c.niveau }} · {{ c.periode }}</div></td>
            <td class="small">{{ c.responsable }}</td>
            <td><p-tag [value]="statuts[c.statut]" [severity]="c.statut === 7 ? 'danger' : 'secondary'" />
              @if (c.statut === 7 && c.motifAnnulation) { <div class="small">{{ c.motifAnnulation }}</div> }</td>
            <td><p-tag [value]="etats[c.etat]" [severity]="c.etat === 'NON_POSITIONNE' ? 'secondary' : c.etat === 'BROUILLON' ? 'warn' : 'success'" />
              @if (c.capacite) { <div class="small">{{ c.capacite }} sujet(s) max</div> }</td>
            <td style="text-align:right">
              @if (c.etat === 'NON_POSITIONNE') {
                @if (c.statut < 3) { <p-button label="Me positionner" size="small" (onClick)="ouvrirPositionnement(c)" /> }
              } @else {
                <p-button [label]="c.statut !== 7 && (c.etat === 'BROUILLON' || c.etat === 'VALIDE') ? 'Mes préférences' : 'Consulter'" size="small" [outlined]="true" (onClick)="ouvrir(c.idCampagne)" />
              }
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="5" class="help">Aucune campagne ouverte pour le moment.</td></tr></ng-template>
      </p-table>

      @if (courante(); as p) {
        <div class="detail-ordi">
          <ng-container [ngTemplateOutlet]="detailPositionnement" [ngTemplateOutletContext]="{ $implicit: p }" />
        </div>
      }
    </div>

    <!-- Téléphone : le positionnement de la campagne choisie s'ouvre en plein écran (sinon il reste caché sous la liste) -->
    <p-drawer [(visible)]="detailMobile" position="full" [modal]="true" styleClass="detail-mobile" [showCloseIcon]="false" [blockScroll]="true">
      <ng-template #headless>
        @if (courante(); as p) {
          <div class="dcm-tete" style="background:#2563eb">
            <button type="button" class="dcm-retour" (click)="detailMobile.set(false)" aria-label="Retour à la liste"><i class="pi pi-chevron-left"></i></button>
            <div class="dcm-titre"><small>Mes préférences</small><b>{{ p.campagne.titre }}</b></div>
          </div>
          <div class="dcm-corps">
            <ng-container [ngTemplateOutlet]="detailPositionnement" [ngTemplateOutletContext]="{ $implicit: p }" />
          </div>
        }
      </ng-template>
    </p-drawer>

    <ng-template #detailPositionnement let-p>
        <div class="card">
          <div class="page-head">
            <div>
              <h2 class="titre-detail">{{ p.campagne.titre }}</h2>
              @if (p.campagne.statut === 7) { <p-message severity="error" text="Cette campagne a été annulée : le positionnement n'est plus possible." /> }
              <p class="small">
                @if (p.jeu?.dateFigeage) { Positionnement figé le {{ p.jeu?.dateFigeage | date: 'dd/MM/yyyy' }}. }
                @else if (p.jeu?.dateValidation) { Validé le {{ p.jeu?.dateValidation | date: 'dd/MM/yyyy HH:mm' }} : toute modification le repasse en brouillon. }
                @else { Brouillon : non pris en compte tant qu'il n'est pas validé. }
              </p>
            </div>
            @if (p.modifiable) { <p-button label="Capacité et disponibilité" icon="pi pi-pencil" size="small" [text]="true" (onClick)="ouvrirCapacite(p)" /> }
          </div>
          <div class="kpis">
            <div class="kpi"><span>Capacité</span><b>{{ p.jeu?.nombreMaxSujets }} sujet(s)</b></div>
            <div class="kpi"><span>Disponibilité</span><b class="small">{{ p.jeu?.dateDebutDisponibilite ? (p.jeu?.dateDebutDisponibilite | date: 'dd/MM/yy') : '…' }} → {{ p.jeu?.dateFinDisponibilite ? (p.jeu?.dateFinDisponibilite | date: 'dd/MM/yy') : '…' }}</b></div>
            <div class="kpi"><span>Critères traités</span><b>{{ traites() }} / {{ p.criteres.length }}</b></div>
          </div>
          <p-progressbar [value]="p.criteres.length ? traites() / p.criteres.length * 100 : 0" [showValue]="false" [style]="{ height: '.4rem' }" />
          <p class="help">Pour chaque critère : <b>Souhaité</b> augmente le score, <b>Uniquement</b> limite aux sujets correspondants, <b>Exclu</b> les écarte. Classez vos souhaits de 1 à 3 si le critère le permet, ou déclarez-vous indifférent.</p>
        </div>

        @for (c of p.criteres; track c.idCritere) {
          @let s = saisies()[c.idCritere];
          <div class="card">
            <div class="page-head">
              <div>
                <h2 style="font-size:1rem">{{ c.libelle }} @if (estTraite(c)) { <i class="pi pi-check-circle" style="color:var(--p-green-600)"></i> }</h2>
                <p class="small">Poids {{ c.poids }}{{ c.nombreMaxChoix ? ' · ' + c.nombreMaxChoix + ' choix max' : '' }}</p>
              </div>
              <label class="toolbar"><p-checkbox [(ngModel)]="s.indifferent" [binary]="true" [disabled]="!p.modifiable" (onChange)="marquer(s)" /> Indifférent</label>
            </div>
            @if (!s.indifferent) {
              @if (c.typeValeur === 'NOMBRE') {
                <div class="toolbar" style="flex-wrap:wrap">
                  <p-selectbutton [options]="optionsChoix(c)" optionLabel="label" optionValue="value" [(ngModel)]="s.intervalle.type" [disabled]="!p.modifiable" (onChange)="marquer(s)" />
                  <span>entre</span><p-inputnumber [(ngModel)]="s.intervalle.min" [disabled]="!p.modifiable" (onInput)="marquer(s)" [inputStyle]="{ width: '6rem' }" />
                  <span>et</span><p-inputnumber [(ngModel)]="s.intervalle.max" [disabled]="!p.modifiable" (onInput)="marquer(s)" [inputStyle]="{ width: '6rem' }" />
                </div>
              } @else {
                @if (c.valeursCampagne) {
                  <p class="help"><i class="pi pi-info-circle"></i> Critère fixé par la campagne : sa valeur est présélectionnée, les autres valeurs sont hors campagne.</p>
                }
                @if (c.autoriseRang) {
                  <p class="help rappel-rang"><i class="pi pi-info-circle"></i> Rang des valeurs « Souhaité » : 1er choix = 100 % du poids du critère, 2e = 70 %,
                    3e = 40 %, souhaité sans rang = 30 %. Le rang ne compare que les valeurs de ce critère ; « Uniquement » compte comme un 1er choix.</p>
                }
                @for (v of s.valeurs; track v.cle) {
                  <div class="toolbar valeur" [class.hors-campagne]="v.horsCampagne" [attr.title]="v.horsCampagne ? 'Hors campagne : non sélectionnable' : null">
                    <span style="flex:1">{{ v.libelle }} <span class="small">· {{ v.horsCampagne ? 'hors campagne' : v.nbSujets + ' sujet(s)' }}</span></span>
                    <p-selectbutton [options]="aUniquement(s) && v.type !== 'I' ? optionsBloquees(c) : optionsChoix(c)" optionLabel="label" optionValue="value" optionDisabled="disabled"
                                    [(ngModel)]="v.type" [disabled]="!p.modifiable || !!v.horsCampagne"
                                    (onChange)="choixChange(s, v)" />
                    @if (c.autoriseRang) {
                      <p-select [options]="rangs" [(ngModel)]="v.rang" [disabled]="!p.modifiable || !!v.horsCampagne || v.type !== 'S'" placeholder="Rang"
                                pTooltip="1er choix : 100 % · 2e : 70 % · 3e : 40 % · sans rang : 30 %" tooltipPosition="top"
                                [showClear]="true" (onChange)="marquer(s)" [style]="{ width: '6.5rem' }" appendTo="body" />
                    }
                  </div>
                } @empty { <p class="help">Aucune valeur proposée pour ce critère (aucun sujet ou référentiel vide) : déclarez-vous indifférent.</p> }
              }
            }
            @if (p.modifiable && s.modifie) {
              <div class="actions"><p-button label="Enregistrer ce critère" size="small" [loading]="enCours()" (onClick)="enregistrer(p, c)" /></div>
            }
          </div>
        }

        @if (p.modifiable) {
          <div class="actions">
            <p-button label="Enregistrer tout" icon="pi pi-save" [outlined]="true" [disabled]="!nonEnregistres()" [loading]="enCours()" (onClick)="enregistrerTout(p)" />
            <p-button label="Valider mon positionnement" icon="pi pi-check" [disabled]="traites() < p.criteres.length || nonEnregistres()" [loading]="enCours()" (onClick)="valider(p)" />
          </div>
          @if (nonEnregistres()) { <p class="help" style="text-align:right">Enregistrez les critères modifiés (« Enregistrer tout » ou critère par critère) avant de valider.</p> }
        }
    </ng-template>

    <p-dialog [(visible)]="dialogue" [modal]="true" [style]="{ width: '28rem' }" [breakpoints]="{ '640px': '95vw' }" [header]="creation ? 'Me positionner' : 'Capacité et disponibilité'">
      <div style="display:flex;flex-direction:column;gap:.8rem">
        <div class="field"><label>Nombre maximum de sujets *</label><p-inputnumber [(ngModel)]="cap.nombreMaxSujets" [min]="1" [max]="50" [showButtons]="true" /></div>
        <div class="grid">
          <div class="field"><label>Disponible à partir du</label><p-datepicker [(ngModel)]="cap.dateDebutDisponibilite" dateFormat="dd/mm/yy" appendTo="body" /></div>
          <div class="field"><label>Jusqu'au</label><p-datepicker [(ngModel)]="cap.dateFinDisponibilite" dateFormat="dd/mm/yy" appendTo="body" /></div>
        </div>
      </div>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="dialogue = false" />
        <p-button label="Enregistrer" [loading]="enCours()" (onClick)="enregistrerCapacite()" />
      </ng-template>
    </p-dialog>
  `,
  styles: [`
    .valeur { padding: .35rem 0; border-bottom: 1px solid var(--p-content-border-color); flex-wrap: wrap; }
    .ligne-active { background: var(--p-highlight-background); }
    .hors-campagne { opacity: .45; }
    .rappel-rang { margin: .2rem 0 .4rem; }
  `],
})
export class MesCampagnesComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);

  readonly f = new FiltreListe<Ligne>(inject(PeriodeFiltreService));
  readonly campagnes = computed(() => this.f.liste());
  readonly courante = signal<Positionnement | null>(null);
  /** Positionnement en plein écran sur téléphone (≤ 640 px). */
  readonly detailMobile = signal(false);
  readonly saisies = signal<Record<number, Saisie>>({});
  readonly chargement = signal(true);
  readonly enCours = signal(false);
  private readonly version = signal(0);
  readonly statuts = STATUTS_CAMPAGNE;
  readonly etats = ETATS_POSITIONNEMENT;
  readonly rangs = [1, 2, 3];

  readonly traites = computed(() => {
    this.version();
    return (this.courante()?.criteres ?? []).filter((c) => this.estTraite(c)).length;
  });
  readonly nonEnregistres = computed(() => {
    this.version();
    return Object.values(this.saisies()).some((s) => s.modifie);
  });

  dialogue = false;
  creation = false;
  private idCampagneDialogue = 0;
  cap: { nombreMaxSujets: number; dateDebutDisponibilite: Date | null; dateFinDisponibilite: Date | null } = { nombreMaxSujets: 3, dateDebutDisponibilite: null, dateFinDisponibilite: null };

  ngOnInit(): void {
    this.listerCampagnes();
  }

  private listerCampagnes(): void {
    this.api.campagnesTuteur().subscribe({
      next: (l) => { this.f.alimenter(l); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  /** Ouvre le positionnement d'une campagne (en plein écran sur téléphone). */
  ouvrir(idCampagne: number): void {
    this.charger(idCampagne);
    if (window.matchMedia('(max-width: 640px)').matches) this.detailMobile.set(true);
  }

  charger(idCampagne: number): void {
    this.api.positionnement(idCampagne).subscribe({
      next: (p) => {
        const saisies: Record<number, Saisie> = {};
        for (const c of p.criteres) {
          const prefs = new Map(c.preferences.map((x) => [cle(x), x]));
          const valeurs: LigneValeur[] = c.valeursProposees.map((v) => {
            const pr = prefs.get(cle(v));
            const horsCampagne = !!c.valeursCampagne && (v.valeurRef == null || !c.valeursCampagne.includes(v.valeurRef));
            return { cle: cle(v), libelle: v.libelle, nbSujets: v.nbSujets, valeurRef: v.valeurRef, valeurTexte: v.valeurTexte, niveauZone: v.niveauZone,
              type: (pr?.type ?? '') as Choix, rang: pr?.rang ?? null, horsCampagne };
          });
          // Préférences existantes dont la valeur n'est plus proposée : on les conserve
          for (const pr of c.preferences) {
            if (c.typeValeur !== 'NOMBRE' && !valeurs.some((v) => v.cle === cle(pr))) {
              valeurs.push({ cle: cle(pr), libelle: pr.valeurTexte ?? String(pr.valeurRef ?? pr.niveauZone ?? ''), nbSujets: 0, valeurRef: pr.valeurRef,
                valeurTexte: pr.valeurTexte, niveauZone: pr.niveauZone, type: pr.type, rang: pr.rang });
            }
          }
          const inter = c.typeValeur === 'NOMBRE' ? c.preferences[0] : undefined;
          // Critère porté par la campagne (niveau, formation) : la valeur de la campagne est présélectionnée (« Souhaité »)
          let preselection = false;
          if (c.valeursCampagne && p.modifiable && !c.indifferent && !c.preferences.length) {
            for (const v of valeurs) if (!v.horsCampagne) { v.type = 'S'; preselection = true; }
          }
          saisies[c.idCritere] = {
            indifferent: c.indifferent, valeurs, modifie: preselection,
            intervalle: { type: (inter?.type ?? '') as Choix, min: inter?.valeurMin ?? null, max: inter?.valeurMax ?? null },
          };
        }
        this.saisies.set(saisies);
        this.courante.set(p);
        this.version.update((v) => v + 1);
      },
      error: (e) => this.erreur(e),
    });
  }

  private readonly cacheOptions = new Map<string, { label: string; value: Choix; disabled?: boolean }[]>();

  optionsChoix(c: CriterePositionnement): { label: string; value: Choix; disabled?: boolean }[] {
    const k = `${c.idCritere}`;
    if (!this.cacheOptions.has(k)) {
      const o: { label: string; value: Choix; disabled?: boolean }[] = [{ label: '—', value: '' }, { label: 'Souhaité', value: 'S' }];
      if (c.autoriseInclusion) o.push({ label: 'Uniquement', value: 'I' });
      if (c.autoriseExclusion) o.push({ label: 'Exclu', value: 'N' });
      this.cacheOptions.set(k, o);
    }
    return this.cacheOptions.get(k)!;
  }

  /** Une seule valeur « Uniquement » par critère : les autres valeurs du critère sont alors entièrement grisées. */
  optionsBloquees(c: CriterePositionnement): { label: string; value: Choix; disabled?: boolean }[] {
    const k = `${c.idCritere}-I`;
    if (!this.cacheOptions.has(k)) {
      this.cacheOptions.set(k, this.optionsChoix(c).map((o) => ({ ...o, disabled: o.value !== '' })));
    }
    return this.cacheOptions.get(k)!;
  }

  aUniquement(s: Saisie): boolean {
    return s.valeurs.some((v) => v.type === 'I');
  }

  marquer(s: Saisie): void {
    s.modifie = true;
    this.version.update((x) => x + 1);
  }

  choixChange(s: Saisie, v: LigneValeur): void {
    s.modifie = true;
    if (v.type !== 'S') v.rang = null;
    if (v.type === 'I') {
      // « Uniquement » (une seule valeur par critère) : les choix des autres valeurs du critère sont retirés
      const retires = s.valeurs.filter((x) => x !== v && x.type);
      for (const x of retires) { x.type = ''; x.rang = null; }
      if (retires.length) {
        this.toast.add({ severity: 'info', summary: '« Uniquement » choisi', detail: `${retires.length} autre(s) choix de ce critère retiré(s) : une seule valeur « Uniquement » par critère.`, life: 4000 });
      }
    }
    this.version.update((x) => x + 1);
  }

  estTraite(c: CriterePositionnement): boolean {
    const s = this.saisies()[c.idCritere];
    if (!s) return false;
    if (s.modifie) return false;
    return c.indifferent || c.preferences.length > 0;
  }

  private valeursSaisies(c: CriterePositionnement, s: Saisie): PreferenceSaisie[] {
    if (s.indifferent) return [];
    if (c.typeValeur === 'NOMBRE') {
      const i = s.intervalle;
      return i.type ? [{ type: i.type, rang: null, valeurRef: null, valeurTexte: null, niveauZone: null, valeurMin: i.min, valeurMax: i.max }] : [];
    }
    return s.valeurs.filter((v) => v.type).map((v) => ({
      type: v.type as 'S' | 'I' | 'N', rang: v.type === 'S' ? v.rang : null, valeurRef: v.valeurRef, valeurTexte: v.valeurTexte,
      niveauZone: v.niveauZone, valeurMin: null, valeurMax: null,
    }));
  }

  /** Contrôle d'un critère avant enregistrement : message d'erreur, ou null si la saisie est correcte. */
  private controler(c: CriterePositionnement, s: Saisie, valeurs: PreferenceSaisie[]): string | null {
    if (!s.indifferent && !valeurs.length) return 'Choisissez au moins une valeur ou cochez « Indifférent ».';
    if (c.nombreMaxChoix && valeurs.length > c.nombreMaxChoix) return `Au plus ${c.nombreMaxChoix} choix pour ce critère.`;
    return null;
  }

  /** « Enregistrer tout » : enregistre en une fois tous les critères modifiés (l'un après l'autre côté serveur). */
  enregistrerTout(p: Positionnement): void {
    const aEnregistrer = p.criteres
      .map((c) => ({ c, s: this.saisies()[c.idCritere] }))
      .filter((x) => x.s?.modifie)
      .map((x) => ({ ...x, valeurs: this.valeursSaisies(x.c, x.s) }));
    const erreurs = aEnregistrer.map((x) => ({ x, m: this.controler(x.c, x.s, x.valeurs) })).filter((e) => e.m);
    if (erreurs.length) {
      this.toast.add({ severity: 'warn', summary: 'Rien n’a été enregistré', detail: erreurs.map((e) => `« ${e.x.c.libelle} » : ${e.m}`).join(' '), life: 8000 });
      return;
    }
    if (!aEnregistrer.length) return;
    this.enCours.set(true);
    from(aEnregistrer).pipe(
      concatMap((x) => this.api.enregistrerCritere(p.campagne.idCampagne, x.c.idCritere, x.s.indifferent, x.valeurs)),
      toArray(),
    ).subscribe({
      next: () => {
        this.enCours.set(false);
        for (const x of aEnregistrer) {
          x.c.indifferent = x.s.indifferent;
          x.c.preferences = x.valeurs;
          x.s.modifie = false;
        }
        if (p.jeu) p.jeu.dateValidation = null;
        this.version.update((v) => v + 1);
        this.toast.add({ severity: 'success', summary: `${aEnregistrer.length} critère(s) enregistré(s)`, detail: 'Pensez à valider votre positionnement.', life: 3000 });
        this.listerCampagnes();
      },
      error: (e) => {
        // Une partie a pu être enregistrée : on recharge l'état réel depuis le serveur
        this.enCours.set(false);
        this.erreur(e);
        this.charger(p.campagne.idCampagne);
      },
    });
  }

  enregistrer(p: Positionnement, c: CriterePositionnement): void {
    const s = this.saisies()[c.idCritere];
    const valeurs = this.valeursSaisies(c, s);
    const m = this.controler(c, s, valeurs);
    if (m) {
      this.toast.add({ severity: 'warn', summary: m });
      return;
    }
    this.enCours.set(true);
    this.api.enregistrerCritere(p.campagne.idCampagne, c.idCritere, s.indifferent, valeurs).subscribe({
      next: () => {
        this.enCours.set(false);
        c.indifferent = s.indifferent;
        c.preferences = valeurs;
        s.modifie = false;
        if (p.jeu) p.jeu.dateValidation = null;
        this.version.update((v) => v + 1);
        this.toast.add({ severity: 'success', summary: `« ${c.libelle} » enregistré`, life: 2000 });
        this.listerCampagnes();
      },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  valider(p: Positionnement): void {
    this.enCours.set(true);
    this.api.validerPositionnement(p.campagne.idCampagne).subscribe({
      next: () => {
        this.enCours.set(false);
        this.toast.add({ severity: 'success', summary: 'Positionnement validé', detail: 'Il sera pris en compte par le calcul d\'affectation.' });
        this.charger(p.campagne.idCampagne);
        this.listerCampagnes();
      },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  ouvrirPositionnement(c: Ligne): void {
    this.creation = true;
    this.idCampagneDialogue = c['idCampagne'];
    this.cap = { nombreMaxSujets: 3, dateDebutDisponibilite: null, dateFinDisponibilite: null };
    this.dialogue = true;
  }

  ouvrirCapacite(p: Positionnement): void {
    this.creation = false;
    this.idCampagneDialogue = p.campagne.idCampagne;
    const d = (x: string | null | undefined) => (x ? new Date(x) : null);
    this.cap = { nombreMaxSujets: p.jeu?.nombreMaxSujets ?? 3, dateDebutDisponibilite: d(p.jeu?.dateDebutDisponibilite), dateFinDisponibilite: d(p.jeu?.dateFinDisponibilite) };
    this.dialogue = true;
  }

  enregistrerCapacite(): void {
    const id = this.idCampagneDialogue;
    this.enCours.set(true);
    const appel = this.creation ? this.api.sePositionner(id, this.cap) : this.api.modifierCapacite(id, this.cap);
    appel.subscribe({
      next: () => { this.enCours.set(false); this.dialogue = false; this.listerCampagnes(); this.ouvrir(id); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
