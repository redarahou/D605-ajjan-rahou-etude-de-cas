import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { DrawerModule } from 'primeng/drawer';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { DatePickerModule } from 'primeng/datepicker';
import { MessageModule } from 'primeng/message';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { ChampEligible, Critere, MODES, SOURCES, TYPES_VALEUR, ValeurProposee } from '../../core/metier';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type NomRef = 'secteurs' | 'types-stage' | 'domaines' | 'periodes';

interface FormCritere {
  libelle: string;
  champ: string | null;
  modeComparaison: string | null;
  autoriseInclusion: boolean;
  autoriseExclusion: boolean;
  autoriseRang: boolean;
  nombreMaxChoix: number | null;
  poidsParDefaut: number;
  estActif: boolean;
}

/** « Référentiels » : secteurs, types, domaines, périodes et catalogue des critères (spécifications § 3.2.2.9). */
@Component({
  selector: 'app-referentiels',
  standalone: true,
  imports: [DatePipe, FormsModule, TableModule, TabsModule, TagModule, ButtonModule, DialogModule, DrawerModule, InputTextModule,
    InputNumberModule, SelectModule, CheckboxModule, ToggleSwitchModule, DatePickerModule, MessageModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Référentiels</h1>
          <p class="lead">Listes de valeurs utilisées par les sujets, les campagnes et les critères de préférence des tuteurs.</p>
        </div>
      </div>
      <p-tabs [(value)]="onglet">
        <p-tablist>
          <p-tab value="criteres">Critères</p-tab>
          <p-tab value="secteurs">Secteurs</p-tab>
          <p-tab value="types-stage">Types de stage</p-tab>
          <p-tab value="domaines">Domaines</p-tab>
          <p-tab value="periodes">Périodes</p-tab>
        </p-tablist>
        <p-tabpanels>
          <p-tabpanel value="criteres">
            <div class="actions" style="justify-content:flex-end;margin-bottom:.6rem">
              <p-button label="Nouveau critère" icon="pi pi-plus" size="small" (onClick)="nouveauCritere()" />
            </div>
            <p-table [value]="criteres()" styleClass="p-datatable-sm" selectionMode="single" (onRowSelect)="editerCritere($any($event.data))" [tableStyle]="{ 'min-width': '760px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
              <ng-template #header><tr><th>Critère</th><th>Source · champ</th><th>Comparaison</th><th>Options</th><th>Poids</th><th>Préférences</th><th>État</th><th></th></tr></ng-template>
              <ng-template #body let-c>
                <tr [pSelectableRow]="c" style="cursor:pointer">
                  <td><b>{{ c.libelle }}</b><div class="small">{{ c.code }}</div></td>
                  <td class="small">{{ sources[c.source] }}<br />{{ c.champ }}</td>
                  <td class="small">{{ modes[c.modeComparaison] }}<br />{{ typesValeur[c.typeValeur] }}</td>
                  <td class="small">{{ c.autoriseInclusion ? 'Uniquement · ' : '' }}{{ c.autoriseExclusion ? 'Exclu · ' : '' }}{{ c.autoriseRang ? 'Rang' : '' }}
                    @if (c.nombreMaxChoix) { <br />max {{ c.nombreMaxChoix }} choix }</td>
                  <td>{{ c.poidsParDefaut }}</td>
                  <td>{{ c.nbPreferences }}</td>
                  <td><p-tag [value]="c.estActif ? 'Actif' : 'Inactif'" [severity]="c.estActif ? 'success' : 'secondary'" /></td>
                  <td style="text-align:right"><p-button icon="pi pi-pencil" size="small" [text]="true" ariaLabel="Modifier le critère" title="Modifier le critère"
                    (onClick)="$event.stopPropagation(); editerCritere(c)" /></td>
                </tr>
              </ng-template>
            </p-table>
          </p-tabpanel>
          @for (r of refs; track r.nom) {
            <p-tabpanel [value]="r.nom">
              <div class="actions" style="justify-content:flex-end;margin-bottom:.6rem">
                <p-button [label]="'Ajouter'" icon="pi pi-plus" size="small" (onClick)="nouveau(r.nom)" />
              </div>
              <p-table [value]="lignes()[r.nom] ?? []" styleClass="p-datatable-sm" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
                <ng-template #header>
                  <tr>
                    @if (r.code) { <th>Code</th> }<th>Libellé</th>
                    @if (r.nom === 'periodes') { <th>Dates</th><th>Campagnes</th> } @else { <th>Sujets</th><th>Actif</th> }
                    <th></th>
                  </tr>
                </ng-template>
                <ng-template #body let-l>
                  <tr>
                    @if (r.code) { <td class="small">{{ l.code }}</td> }
                    <td [style.padding-left]="l.idParent ? '2rem' : null">{{ l.idParent ? '↳ ' : '' }}{{ l.libelle }}</td>
                    @if (r.nom === 'periodes') {
                      <td class="small">{{ l.dateDebut ? (l.dateDebut | date: 'dd/MM/yyyy') : '…' }} → {{ l.dateFin ? (l.dateFin | date: 'dd/MM/yyyy') : '…' }}</td>
                      <td>{{ l.nbCampagnes }}</td>
                    } @else {
                      <td>{{ l.nbSujets }}</td>
                      <td><p-toggleswitch [ngModel]="l.estActif" (ngModelChange)="basculer(r.nom, l, $event)" /></td>
                    }
                    <td style="text-align:right"><p-button icon="pi pi-pencil" size="small" [text]="true" ariaLabel="Modifier" (onClick)="modifier(r.nom, l)" /></td>
                  </tr>
                </ng-template>
                <ng-template #emptymessage><tr><td colspan="5" class="help">Aucune valeur.</td></tr></ng-template>
              </p-table>
            </p-tabpanel>
          }
        </p-tabpanels>
      </p-tabs>
    </div>

    <p-dialog [(visible)]="dialogue" [modal]="true" [style]="{ width: '30rem' }" [header]="(edition ? 'Modifier' : 'Ajouter') + ' — ' + libelleRef()">
      <div style="display:flex;flex-direction:column;gap:.8rem">
        @if (refCourant()?.code) {
          <div class="field"><label for="code">Code *</label><input pInputText id="code" [(ngModel)]="v['code']" [disabled]="!!edition && courant !== 'periodes'" /></div>
        }
        <div class="field"><label for="lib">Libellé *</label><input pInputText id="lib" [(ngModel)]="v['libelle']" /></div>
        @if (courant === 'domaines' && !edition) {
          <div class="field"><label>Domaine parent (sous-domaine)</label>
            <p-select [options]="parents()" optionLabel="libelle" optionValue="id" [(ngModel)]="v['idParent']" [showClear]="true" placeholder="Aucun (domaine principal)" appendTo="body" styleClass="w-full" /></div>
        }
        @if (courant === 'periodes') {
          <div class="grid">
            <div class="field"><label>Début</label><p-datepicker [(ngModel)]="v['dateDebut']" dateFormat="dd/mm/yy" appendTo="body" /></div>
            <div class="field"><label>Fin</label><p-datepicker [(ngModel)]="v['dateFin']" dateFormat="dd/mm/yy" appendTo="body" /></div>
          </div>
        }
      </div>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="dialogue = false" />
        <p-button label="Enregistrer" [loading]="enCours()" (onClick)="enregistrer()" />
      </ng-template>
    </p-dialog>

    <p-drawer [(visible)]="panneauCritere" position="right" [style]="{ width: '36rem' }" [header]="critereEdite ? 'Paramétrer le critère' : 'Nouveau critère'">
      <div style="display:flex;flex-direction:column;gap:.8rem">
        <div class="field"><label for="clib">Libellé affiché au tuteur *</label><input pInputText id="clib" [(ngModel)]="fc.libelle" /></div>
        <div class="field">
          <label>Champ comparé *</label>
          <p-select [options]="champs()" optionLabel="libelle" optionValue="champ" [(ngModel)]="fc.champ" (onChange)="champChange()" [disabled]="!!critereEdite && critereEdite.nbPreferences > 0"
                    [group]="false" appendTo="body" placeholder="Choisir un champ du sujet, de la campagne ou de l'étudiant" styleClass="w-full">
            <ng-template #item let-c><div>{{ c.libelle }} <span class="small">· {{ sources[c.source] }} · {{ typesValeur[c.typeValeur] }}</span></div></ng-template>
          </p-select>
        </div>
        <div class="field">
          <label>Mode de comparaison *</label>
          <p-select [options]="modesDuChamp()" optionLabel="label" optionValue="value" [(ngModel)]="fc.modeComparaison" appendTo="body" styleClass="w-full" />
        </div>
        <div class="toolbar" style="flex-wrap:wrap;gap:1rem">
          <label class="toolbar"><p-checkbox [(ngModel)]="fc.autoriseInclusion" [binary]="true" /> « Uniquement »</label>
          <label class="toolbar"><p-checkbox [(ngModel)]="fc.autoriseExclusion" [binary]="true" /> « Exclu »</label>
          <label class="toolbar"><p-checkbox [(ngModel)]="fc.autoriseRang" [binary]="true" /> Classement (rang)</label>
        </div>
        <div class="grid">
          <div class="field"><label>Nombre max de choix</label><p-inputnumber [(ngModel)]="fc.nombreMaxChoix" [min]="1" [max]="50" [showButtons]="true" placeholder="Illimité" /></div>
          <div class="field"><label>Poids par défaut (0–100)</label><p-inputnumber [(ngModel)]="fc.poidsParDefaut" [min]="0" [max]="100" [showButtons]="true" /></div>
        </div>
        <label class="toolbar"><p-toggleswitch [(ngModel)]="fc.estActif" /> Critère actif (proposé aux tuteurs)</label>
        @if (critereEdite) {
          <h2 style="font-size:.95rem;margin:.4rem 0 0">Aperçu des valeurs proposées</h2>
          @for (val of valeurs(); track $index) {
            <div class="toolbar" style="justify-content:space-between"><span>{{ val.libelle }}</span><span class="small">{{ val.nbSujets }} sujet(s)</span></div>
          } @empty { <p class="help">Aucune valeur (saisie libre ou référentiel vide).</p> }
        }
        <div class="actions">
          @if (critereEdite && !critereEdite.nbPreferences) {
            <p-button label="Supprimer" severity="danger" [text]="true" (onClick)="supprimerCritere()" />
          }
          <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="panneauCritere = false" />
          <p-button label="Enregistrer" icon="pi pi-check" [loading]="enCours()" (onClick)="enregistrerCritere()" />
        </div>
      </div>
    </p-drawer>
  `,
})
export class ReferentielsComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  readonly refs: { nom: NomRef; libelle: string; code: boolean }[] = [
    { nom: 'secteurs', libelle: "Secteur d'activité", code: false },
    { nom: 'types-stage', libelle: 'Type de stage', code: true },
    { nom: 'domaines', libelle: 'Domaine', code: true },
    { nom: 'periodes', libelle: 'Période académique', code: true },
  ];
  readonly lignes = signal<Record<string, Ligne[]>>({});
  readonly criteres = signal<Critere[]>([]);
  readonly champs = signal<ChampEligible[]>([]);
  readonly valeurs = signal<ValeurProposee[]>([]);
  readonly enCours = signal(false);
  readonly parents = computed(() => (this.lignes()['domaines'] ?? []).filter((d) => !d['idParent']));
  readonly sources = SOURCES;
  readonly modes = MODES;
  readonly typesValeur = TYPES_VALEUR;

  onglet = 'criteres';
  dialogue = false;
  courant: NomRef = 'secteurs';
  edition: Ligne | null = null;
  v: Ligne = {};
  panneauCritere = false;
  critereEdite: Critere | null = null;
  fc: FormCritere = this.critereVide();
  private readonly champChoisi = signal<string | null>(null);
  readonly modesDuChamp = computed(() => {
    const c = this.champs().find((x) => x.champ === this.champChoisi());
    return (c?.modes ?? []).map((m) => ({ value: m, label: MODES[m] ?? m }));
  });

  ngOnInit(): void {
    this.refs.forEach((r) => this.chargerRef(r.nom));
    this.chargerCriteres();
    this.api.champsEligibles().subscribe({ next: (l) => this.champs.set(l) });
  }

  refCourant() {
    return this.refs.find((r) => r.nom === this.courant);
  }
  libelleRef(): string {
    return this.refCourant()?.libelle ?? '';
  }

  private chargerRef(nom: NomRef): void {
    this.api.referentiel(nom).subscribe({
      next: (l) => this.lignes.update((x) => ({ ...x, [nom]: l })),
      error: (e) => this.erreur(e),
    });
  }

  private chargerCriteres(): void {
    this.api.criteres().subscribe({ next: (l) => this.criteres.set(l), error: (e) => this.erreur(e) });
  }

  nouveau(nom: NomRef): void {
    this.courant = nom;
    this.edition = null;
    this.v = { code: '', libelle: '', idParent: null, dateDebut: null, dateFin: null };
    this.dialogue = true;
  }

  modifier(nom: NomRef, l: Ligne): void {
    this.courant = nom;
    this.edition = l;
    this.v = { ...l, dateDebut: l['dateDebut'] ? new Date(l['dateDebut']) : null, dateFin: l['dateFin'] ? new Date(l['dateFin']) : null };
    this.dialogue = true;
  }

  enregistrer(): void {
    const nom = this.courant;
    const d: Ligne = { libelle: String(this.v['libelle'] ?? '').trim() };
    if (nom === 'periodes') Object.assign(d, { code: this.v['code'], dateDebut: this.v['dateDebut'], dateFin: this.v['dateFin'] });
    else if (!this.edition && nom !== 'secteurs') d['code'] = this.v['code'];
    if (nom === 'domaines' && !this.edition) d['idParent'] = this.v['idParent'] ?? null;
    this.enCours.set(true);
    const appel = this.edition ? this.api.modifierReferentiel(nom, this.edition['id'], d) : this.api.creerReferentiel(nom, d);
    appel.subscribe({
      next: () => { this.enCours.set(false); this.dialogue = false; this.chargerRef(nom); this.toast.add({ severity: 'success', summary: 'Enregistré' }); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  basculer(nom: NomRef, l: Ligne, actif: boolean): void {
    this.api.modifierReferentiel(nom, l['id'], { estActif: actif }).subscribe({
      next: () => this.chargerRef(nom),
      error: (e) => { this.erreur(e); this.chargerRef(nom); },
    });
  }

  private critereVide(): FormCritere {
    return { libelle: '', champ: null, modeComparaison: null, autoriseInclusion: true, autoriseExclusion: true, autoriseRang: true,
      nombreMaxChoix: null, poidsParDefaut: 10, estActif: true };
  }

  nouveauCritere(): void {
    this.critereEdite = null;
    this.fc = this.critereVide();
    this.champChoisi.set(null);
    this.valeurs.set([]);
    this.panneauCritere = true;
  }

  editerCritere(c: Critere): void {
    this.critereEdite = c;
    this.fc = {
      libelle: c.libelle, champ: c.champ, modeComparaison: c.modeComparaison, autoriseInclusion: c.autoriseInclusion,
      autoriseExclusion: c.autoriseExclusion, autoriseRang: c.autoriseRang, nombreMaxChoix: c.nombreMaxChoix,
      poidsParDefaut: c.poidsParDefaut, estActif: c.estActif,
    };
    this.champChoisi.set(c.champ);
    this.valeurs.set([]);
    this.api.valeursCritere(c.id).subscribe({ next: (l) => this.valeurs.set(l) });
    this.panneauCritere = true;
  }

  champChange(): void {
    this.champChoisi.set(this.fc.champ);
    const modes = this.modesDuChamp();
    if (!modes.some((m) => m.value === this.fc.modeComparaison)) this.fc.modeComparaison = modes[0]?.value ?? null;
  }

  enregistrerCritere(): void {
    if (!this.fc.libelle.trim() || !this.fc.champ || !this.fc.modeComparaison) {
      this.toast.add({ severity: 'warn', summary: 'Libellé, champ et mode sont obligatoires.' });
      return;
    }
    const d = { ...this.fc, libelle: this.fc.libelle.trim() };
    this.enCours.set(true);
    const appel = this.critereEdite ? this.api.modifierCritere(this.critereEdite.id, d) : this.api.creerCritere(d);
    appel.subscribe({
      next: () => { this.enCours.set(false); this.panneauCritere = false; this.chargerCriteres(); this.toast.add({ severity: 'success', summary: 'Critère enregistré' }); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  supprimerCritere(): void {
    const c = this.critereEdite;
    if (!c) return;
    this.confirmation.confirm({
      header: 'Supprimer le critère',
      message: `Supprimer « ${c.libelle} » ? (possible seulement s'il n'a jamais été utilisé)`,
      acceptLabel: 'Supprimer',
      rejectLabel: 'Annuler',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.api.supprimerCritere(c.id).subscribe({
        next: () => { this.panneauCritere = false; this.chargerCriteres(); },
        error: (e) => this.erreur(e),
      }),
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
