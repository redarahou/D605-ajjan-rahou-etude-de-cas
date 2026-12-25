import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { DrawerModule } from 'primeng/drawer';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { TextareaModule } from 'primeng/textarea';
import { MessageModule } from 'primeng/message';
import { MultiSelectModule } from 'primeng/multiselect';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { CampagneResume, DroitDelegue, STATUTS_SUJET, exporterCsv, peut, severiteSujet } from '../../core/metier';
import { CampagneSelecteurComponent } from '../../shared/campagne-selecteur.component';
import { FicheEntrepriseComponent } from '../../shared/fiche-entreprise.component';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Sujets de la campagne » (spécifications § 3.2.2.2). */
@Component({
  selector: 'app-sujets-campagne',
  standalone: true,
  imports: [DatePipe, FormsModule, TableModule, TagModule, ButtonModule, DrawerModule, InputTextModule, IconFieldModule, InputIconModule, SelectModule, DatePickerModule, TextareaModule, MessageModule, MultiSelectModule, CheckboxModule, CampagneSelecteurComponent, FicheEntrepriseComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Sujets de la campagne</h1>
          <p class="lead">Sujets déposés par les étudiants. Pendant la soumission, ils ne sont pas visibles des tuteurs.</p>
        </div>
        <div class="toolbar">
          <p-button label="Export CSV" icon="pi pi-download" [outlined]="true" [disabled]="!sujets().length" (onClick)="exporter()" />
          @if (ajoutPossible()) {
            <p-button label="Ajouter un sujet (force majeure)" icon="pi pi-plus" severity="warn" [outlined]="true" (onClick)="nouvelleSaisie()" />
          }
          @if (campagne()?.statut === 1 && peutCampagne('GERER_CAMPAGNE')) {
            <p-button label="Clôturer la soumission" icon="pi pi-lock" [loading]="enCours()" (onClick)="cloturer()" />
          }
        </div>
      </div>
      <app-campagne-selecteur (campagneChange)="choisir($event)" />

      <p-iconfield>
        <p-inputicon styleClass="pi pi-search" />
        <input pInputText type="search" placeholder="Rechercher" (input)="table.filterGlobal($any($event.target).value, 'contains')" />
      </p-iconfield>
      <p-table #table [value]="sujets()" [loading]="chargement()" selectionMode="single"
               (onRowSelect)="ouvrir($any($event.data))" [globalFilterFields]="['codeSujet','titre','stagiaires','nomEntreprise','lieu']"
               styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '900px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header>
          <tr>
            <th>N°</th><th pSortableColumn="titre">Titre <p-sortIcon field="titre" /></th><th>Stagiaires</th><th>Type · domaine</th>
            <th>Lieu</th><th pSortableColumn="statut">Statut <p-sortIcon field="statut" /></th><th>Tuteur</th><th></th>
          </tr>
        </ng-template>
        <ng-template #body let-s>
          <tr [pSelectableRow]="s" style="cursor:pointer">
            <td class="small">{{ s.codeSujet }}</td>
            <td><b>{{ s.titre }}</b><div class="small">{{ s.nomEntreprise }}</div>
              @if (s.ajoutExceptionnel) { <p-tag value="Ajout exceptionnel" severity="warn" [title]="'Saisi par le responsable : ' + s.motifAjout" /> }</td>
            <td class="small">{{ s.stagiaires ?? '—' }}</td>
            <td class="small">{{ s.typeStage }}<br />{{ s.domaine }}</td>
            <td class="small">{{ s.lieu }}</td>
            <td><p-tag [value]="statutsSujet[s.statut]" [severity]="sevSujet(s.statut)" /></td>
            <td class="small">{{ s.tuteur ?? '—' }}</td>
            <td style="text-align:right;white-space:nowrap">
              <p-button icon="pi pi-building" size="small" [text]="true" severity="secondary" ariaLabel="Coordonnées de l'entreprise" title="Coordonnées de l'entreprise et du référent"
                        (onClick)="$event.stopPropagation(); voirEntreprise(s.idSujet)" />
              @if (modifiable()) {
                <p-button icon="pi pi-pencil" size="small" [text]="true" ariaLabel="Modifier le sujet" title="Modifier le sujet"
                          (onClick)="$event.stopPropagation(); modifierDepuisGrille(s)" />
              }
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="8" class="help">Aucun sujet déposé.</td></tr></ng-template>
      </p-table>
    </div>

    <p-drawer [(visible)]="panneau" position="right" [style]="{ width: '38rem' }" [header]="creation ? 'Ajouter un sujet (force majeure)' : edition ? 'Modifier le sujet' : (detail()?.['titre'] ?? 'Sujet')">
      @if (detail(); as d) {
        @if (!edition) {
          <div style="display:flex;flex-direction:column;gap:.6rem">
            <div class="toolbar" style="justify-content:space-between">
              <p class="small" style="margin:0">N° {{ d['codeSujet'] }} · {{ statutsSujet[d['statut']] }}</p>
              @if (modifiable()) { <p-button label="Modifier" icon="pi pi-pencil" size="small" [outlined]="true" (onClick)="ouvrirEdition(d)" /> }
            </div>
            @if (d['estAjoutExceptionnel']) { <p-message severity="warn" [text]="'Ajout exceptionnel saisi par le responsable. Motif : ' + d['motifAjout']" /> }
            <p style="white-space:pre-wrap;margin:0">{{ d['description'] }}</p>
            <h2 style="font-size:.95rem;margin:.5rem 0 0">Entreprise</h2>
            <p class="help">{{ d['nomEntreprise'] }} · {{ d['emailEntreprise'] }} · {{ d['telephoneEntreprise'] }}</p>
            @if (d['adresseEntreprise']) { <p class="help">{{ d['adresseEntreprise'] }} {{ d['codePostalEntreprise'] }} {{ d['villeEntreprise'] }}</p> }
            @if (d['nomReferentEntreprise']) { <p class="help">Référent : {{ d['nomReferentEntreprise'] }} {{ d['emailReferentEntreprise'] ?? '' }}</p> }
            <h2 style="font-size:.95rem;margin:.5rem 0 0">Lieu et dates</h2>
            <p class="help">{{ d['lieuAdresse'] }}, {{ d['lieuCodePostal'] }} {{ d['lieuVille'] }} ({{ d['lieuCodePays'] }})</p>
            <p class="help">Du {{ d['dateDebutStage'] | date: 'dd/MM/yyyy' }} au {{ d['dateFinStage'] | date: 'dd/MM/yyyy' }} · {{ d['nombreStagiaires'] === 2 ? 'Binôme' : 'Stagiaire seul' }}</p>
            @if (!modifiable()) { <p class="help">Modification possible de l'ouverture de la soumission jusqu'au calcul de l'affectation.</p> }
          </div>
        } @else {
          <div class="form-sujet">
            @if (creation) {
              <p-message severity="info" [text]="aideAjout()" />
              <div class="field"><label>Stagiaire(s) * <span class="help">(un seul, ou deux pour un binôme)</span></label>
                <p-multiselect [options]="etudiants()" optionLabel="libelle" optionValue="idEtudiant" [(ngModel)]="idsEtudiants" [selectionLimit]="2"
                               [filter]="true" placeholder="Étudiants de la formation sans sujet soumis" appendTo="body" styleClass="w-full" display="chip" /></div>
              @if ((campagne()?.idsNiveauxFormation?.length ?? 0) > 1) {
                <div class="field"><label>Niveau de formation du sujet</label>
                  <p-select [options]="niveauxCampagne()" optionLabel="libelle" optionValue="idNiveauFormation" [(ngModel)]="idNiveauSujet" [showClear]="true"
                            placeholder="Déduit de la formation du stagiaire si un seul niveau correspond" appendTo="body" styleClass="w-full" /></div>
              }
              <div class="field"><label>Motif de l'ajout exceptionnel *</label>
                <textarea pTextarea rows="2" [(ngModel)]="motifAjout" placeholder="Ex. : absence pour raison médicale pendant la soumission"></textarea></div>
              @if ((campagne()?.statut ?? 0) >= 3 && peutCampagne('AFFECTATION')) {
                <div class="field"><label>Tuteur {{ campagne()?.statut === 6 ? '*' : '(facultatif)' }}</label>
                  <p-select [options]="tuteursDispo()" optionLabel="libelle" optionValue="idEnseignant" [(ngModel)]="idTuteur" [filter]="true" [showClear]="true"
                            placeholder="Choisir un tuteur" appendTo="body" styleClass="w-full" /></div>
                @if (depassementAjout()) {
                  <div class="field"><label>Motif de dérogation (capacité dépassée) *</label><textarea pTextarea rows="2" [(ngModel)]="motifDerogation"></textarea></div>
                }
              }
              <h3>Sujet</h3>
            }
            @if (!creation && campagne()?.statut === 3) { <p-message severity="warn" text="L'affectation est déjà calculée : relancez le calcul après la modification." /> }
            <div class="field"><label>Titre *</label><input pInputText [(ngModel)]="f['titre']" /></div>
            <div class="field"><label>Description *</label><textarea pTextarea rows="5" [(ngModel)]="f['description']"></textarea></div>
            <div class="g2">
              <div class="field"><label>Type de stage *</label>
                <p-select [options]="types()" optionLabel="libelle" optionValue="id" [(ngModel)]="f['idTypeStage']" appendTo="body" styleClass="w-full" /></div>
              <div class="field"><label>Secteur *</label>
                <p-select [options]="secteurs()" optionLabel="libelle" optionValue="id" [(ngModel)]="f['idSecteurActivite']" [filter]="true" appendTo="body" styleClass="w-full" /></div>
            </div>
            <div class="g2">
              <div class="field"><label>Domaine *</label>
                <p-select [options]="domainesRacine()" optionLabel="libelle" optionValue="id" [(ngModel)]="f['idDomaine']" (onChange)="f['idSousDomaine'] = null" [filter]="true" appendTo="body" styleClass="w-full" /></div>
              <div class="field"><label>Sous-domaine</label>
                <p-select [options]="sousDomaines(f['idDomaine'])" optionLabel="libelle" optionValue="id" [(ngModel)]="f['idSousDomaine']" [showClear]="true" appendTo="body" styleClass="w-full" /></div>
            </div>
            <div class="g2">
              <div class="field"><label>Début *</label><p-datepicker [(ngModel)]="f['dateDebutStage']" dateFormat="dd/mm/yy" appendTo="body" /></div>
              <div class="field"><label>Fin *</label><p-datepicker [(ngModel)]="f['dateFinStage']" dateFormat="dd/mm/yy" appendTo="body" [minDate]="f['dateDebutStage']" /></div>
            </div>
            <h3>Entreprise</h3>
            <div class="field"><label>Raison sociale *</label><input pInputText [(ngModel)]="f['nomEntreprise']" /></div>
            <div class="g2">
              <div class="field"><label>E-mail *</label><input pInputText [(ngModel)]="f['emailEntreprise']" /></div>
              <div class="field"><label>Téléphone *</label><input pInputText [(ngModel)]="f['telephoneEntreprise']" /></div>
            </div>
            <div class="field"><label>Adresse</label><input pInputText [(ngModel)]="f['adresseEntreprise']" /></div>
            <div class="g3">
              <div class="field"><label>Code postal</label><input pInputText [(ngModel)]="f['codePostalEntreprise']" /></div>
              <div class="field"><label>Ville</label><input pInputText [(ngModel)]="f['villeEntreprise']" /></div>
              <div class="field"><label>Pays</label><input pInputText [(ngModel)]="f['codePaysEntreprise']" maxlength="2" /></div>
            </div>
            <h3>Lieu du stage</h3>
            <label class="toolbar"><p-checkbox [(ngModel)]="memeLieu" [binary]="true" (onChange)="basculerMemeLieu()" /> Même lieu que l'adresse de l'entreprise</label>
            @if (memeLieu && !(f['adresseEntreprise'] ?? '').trim()) {
              <p-message severity="warn" text="Renseignez l'adresse de l'entreprise pour l'utiliser comme lieu du stage." />
            }
            <div class="field"><label>Adresse *</label><input pInputText [ngModel]="memeLieu ? f['adresseEntreprise'] : f['lieuAdresse']" (ngModelChange)="f['lieuAdresse'] = $event" [disabled]="memeLieu" /></div>
            <div class="g3">
              <div class="field"><label>Code postal *</label><input pInputText [ngModel]="memeLieu ? f['codePostalEntreprise'] : f['lieuCodePostal']" (ngModelChange)="f['lieuCodePostal'] = $event" [disabled]="memeLieu" /></div>
              <div class="field"><label>Ville *</label><input pInputText [ngModel]="memeLieu ? f['villeEntreprise'] : f['lieuVille']" (ngModelChange)="f['lieuVille'] = $event" [disabled]="memeLieu" /></div>
              <div class="field"><label>Pays *</label><input pInputText [ngModel]="memeLieu ? f['codePaysEntreprise'] : f['lieuCodePays']" (ngModelChange)="f['lieuCodePays'] = $event" maxlength="2" [disabled]="memeLieu" /></div>
            </div>
            <h3>Référent en entreprise</h3>
            <div class="g3">
              <div class="field"><label>Nom</label><input pInputText [(ngModel)]="f['nomReferentEntreprise']" /></div>
              <div class="field"><label>E-mail</label><input pInputText [(ngModel)]="f['emailReferentEntreprise']" /></div>
              <div class="field"><label>Téléphone</label><input pInputText [(ngModel)]="f['telephoneReferentEntreprise']" /></div>
            </div>
            @if (creation) {
              <p class="help">Le sujet est figé d'emblée, sans confirmation des stagiaires ; il est marqué « Ajout exceptionnel » et les stagiaires sont notifiés.</p>
            } @else {
              <p class="help">Le statut du sujet, les confirmations et le nombre de stagiaires sont conservés ; les stagiaires sont notifiés.</p>
            }
            <div class="actions">
              <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="annulerSaisie()" />
              <p-button label="Enregistrer" icon="pi pi-check" [loading]="enCours()" (onClick)="enregistrer(d)" />
            </div>
          </div>
        }
      }
    </p-drawer>
    <app-fiche-entreprise [fiche]="ficheEntreprise()" (fermer)="ficheEntreprise.set(null)" />
  `,
  styles: `
    .form-sujet { display: flex; flex-direction: column; gap: .7rem; }
    .form-sujet h3 { font-size: .95rem; margin: .4rem 0 0; }
    .g2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: .7rem; }
    .g3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(8rem, 1fr)); gap: .7rem; }
  `,
})
export class SujetsCampagneComponent {
  readonly ficheEntreprise = signal<Record<string, any> | null>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  voirEntreprise(idSujet: number): void {
    const c = this.campagne();
    if (!c) return;
    this.api.entrepriseSujetPilotage(c.idCampagne, idSujet).subscribe({
      next: (f) => this.ficheEntreprise.set(f),
      error: (e) => this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 }),
    });
  }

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
  edition = false;
  creation = false;
  idsEtudiants: string[] = [];
  motifAjout = '';
  idTuteur: string | null = null;
  motifDerogation = '';
  readonly etudiants = signal<Ligne[]>([]);
  readonly niveauxCampagne = signal<Ligne[]>([]);
  idNiveauSujet: number | null = null;
  readonly tuteursDispo = signal<Ligne[]>([]);
  readonly ajoutPossible = computed(() => [2, 3, 4, 5, 6].includes(this.campagne()?.statut ?? -1) && peut(this.campagne(), 'GERER_SUJETS'));
  f: Ligne = {};
  readonly types = signal<Ligne[]>([]);
  readonly secteurs = signal<Ligne[]>([]);
  readonly domaines = signal<Ligne[]>([]);
  readonly domainesRacine = computed(() => this.domaines().filter((x) => !x['idParent']));
  readonly modifiable = computed(() => [1, 2, 3].includes(this.campagne()?.statut ?? -1) && peut(this.campagne(), 'GERER_SUJETS'));
  peutCampagne(d: DroitDelegue): boolean {
    return peut(this.campagne(), d);
  }

  aideAjout(): string {
    const st = this.campagne()?.statut ?? 0;
    if (st === 2) return 'Soumission clôturée : le sujet sera pris en compte par le calcul de l’affectation.';
    if (st === 6) return 'Validation finale prononcée : choisissez le tuteur ; l’affectation sera validée immédiatement, sans rouvrir la campagne.';
    return 'Affectation déjà calculée : choisissez le tuteur maintenant ou plus tard depuis « Affectation et calcul ».';
  }

  depassementAjout(): boolean {
    const t = this.tuteursDispo().find((x) => x['idEnseignant'] === this.idTuteur);
    return !!t && t['capacite'] != null && t['charge'] + 1 > t['capacite'];
  }

  /** Ajout exceptionnel d'un sujet par le responsable (force majeure), de la clôture de la soumission à la validation finale. */
  nouvelleSaisie(): void {
    const c = this.campagne();
    if (!c) return;
    this.chargerReferentiels();
    this.api.etudiantsSansSujet(c.idCampagne).subscribe({
      next: (l) => this.etudiants.set(l.map((e) => ({ ...e, libelle: `${e['nom']} (${e['numeroEtudiant']})${e['brouillon'] ? ' – brouillon non soumis' : ''}` }))),
      error: (e) => this.erreur(e),
    });
    this.tuteursDispo.set([]);
    if (c.statut >= 3 && peut(c, 'AFFECTATION')) {
      this.api.tuteursDisponibles(c.idCampagne).subscribe({
        next: (l) => this.tuteursDispo.set(l.map((t) => ({ ...t, libelle: t['positionne'] ? `${t['nom']} – ${t['charge']}/${t['capacite']}` : `${t['nom']} – non positionné (${t['charge']} sujet(s))` }))),
        error: (e) => this.erreur(e),
      });
    }
    this.idsEtudiants = [];
    this.idNiveauSujet = null;
    this.niveauxCampagne.set([]);
    if ((c.idsNiveauxFormation?.length ?? 0) > 1) {
      this.api.optionsCampagne().subscribe({
        next: (o) => this.niveauxCampagne.set(o.niveaux.filter((n) => c.idsNiveauxFormation!.includes(n['idNiveauFormation'] as number))),
      });
    }
    this.motifAjout = '';
    this.idTuteur = null;
    this.motifDerogation = '';
    this.f = { lieuCodePays: 'FR', codePaysEntreprise: 'FR', idSousDomaine: null };
    this.memeLieu = false;
    this.creation = true;
    this.edition = true;
    this.detail.set({});
    this.panneau = true;
  }

  annulerSaisie(): void {
    if (this.creation) { this.creation = false; this.panneau = false; }
    this.edition = false;
  }

  private chargerReferentiels(): void {
    if (this.types().length) return;
    this.api.referentiel('types-stage').subscribe({ next: (l) => this.types.set(l) });
    this.api.referentiel('secteurs').subscribe({ next: (l) => this.secteurs.set(l) });
    this.api.referentiel('domaines').subscribe({ next: (l) => this.domaines.set(l) });
  }

  sousDomaines(idDomaine: number | null): Ligne[] {
    return this.domaines().filter((x) => x['idParent'] && x['idParent'] === idDomaine);
  }

  ouvrirEdition(d: Ligne): void {
    this.chargerReferentiels();
    this.creation = false;
    const v = (x: unknown) => (x ?? '') as string;
    this.f = {
      ...d,
      adresseEntreprise: v(d['adresseEntreprise']), codePostalEntreprise: v(d['codePostalEntreprise']), villeEntreprise: v(d['villeEntreprise']),
      codePaysEntreprise: v(d['codePaysEntreprise']), nomReferentEntreprise: v(d['nomReferentEntreprise']),
      emailReferentEntreprise: v(d['emailReferentEntreprise']), telephoneReferentEntreprise: v(d['telephoneReferentEntreprise']),
      dateDebutStage: new Date(d['dateDebutStage']), dateFinStage: new Date(d['dateFinStage']),
    };
    const f = this.f;
    this.memeLieu = !!f['adresseEntreprise'] && f['adresseEntreprise'] === f['lieuAdresse']
      && f['codePostalEntreprise'] === f['lieuCodePostal'] && f['villeEntreprise'] === f['lieuVille'];
    this.edition = true;
  }

  /** Case « Même lieu que l'adresse de l'entreprise » : le lieu reprend l'adresse de l'entreprise. */
  memeLieu = false;
  basculerMemeLieu(): void {
    if (this.memeLieu) this.copierLieu();
  }
  private copierLieu(): void {
    const f = this.f;
    f['lieuAdresse'] = f['adresseEntreprise'];
    f['lieuCodePostal'] = f['codePostalEntreprise'];
    f['lieuVille'] = f['villeEntreprise'];
    f['lieuCodePays'] = f['codePaysEntreprise'] || 'FR';
  }

  enregistrer(d: Ligne): void {
    const c = this.campagne();
    if (!c) return;
    if (this.memeLieu) this.copierLieu();
    const f = this.f;
    const vide = (x: unknown) => String(x ?? '').trim() || null;
    const corps = {
      titre: String(f['titre'] ?? '').trim(), description: String(f['description'] ?? '').trim(),
      idTypeStage: f['idTypeStage'], idDomaine: f['idDomaine'], idSousDomaine: f['idSousDomaine'] ?? null,
      nomEntreprise: String(f['nomEntreprise'] ?? '').trim(), idSecteurActivite: f['idSecteurActivite'], autreSecteur: null,
      emailEntreprise: String(f['emailEntreprise'] ?? '').trim(), telephoneEntreprise: String(f['telephoneEntreprise'] ?? '').trim(),
      adresseEntreprise: vide(f['adresseEntreprise']), codePostalEntreprise: vide(f['codePostalEntreprise']), villeEntreprise: vide(f['villeEntreprise']),
      codePaysEntreprise: String(f['codePaysEntreprise'] ?? '').trim().length === 2 ? String(f['codePaysEntreprise']).trim() : null,
      lieuAdresse: String(f['lieuAdresse'] ?? '').trim(), lieuCodePostal: String(f['lieuCodePostal'] ?? '').trim(),
      lieuDepartement: vide(f['lieuDepartement']), lieuVille: String(f['lieuVille'] ?? '').trim(), lieuCodePays: String(f['lieuCodePays'] ?? '').trim(),
      nomReferentEntreprise: vide(f['nomReferentEntreprise']), emailReferentEntreprise: vide(f['emailReferentEntreprise']),
      telephoneReferentEntreprise: vide(f['telephoneReferentEntreprise']),
      dateDebutStage: f['dateDebutStage'], dateFinStage: f['dateFinStage'],
    };
    if (this.creation) {
      if (!this.idsEtudiants.length || this.motifAjout.trim().length < 5) {
        this.toast.add({ severity: 'warn', summary: 'Choisissez le ou les stagiaires et indiquez le motif (5 caractères minimum).' });
        return;
      }
      if (c.statut === 6 && !this.idTuteur) {
        this.toast.add({ severity: 'warn', summary: 'Choisissez le tuteur : la validation finale est déjà prononcée.' });
        return;
      }
      this.enCours.set(true);
      this.api.ajouterSujetExceptionnel(c.idCampagne, {
        ...corps, idsEtudiants: this.idsEtudiants, motif: this.motifAjout.trim(), idNiveauFormation: this.idNiveauSujet,
        idEnseignant: this.idTuteur, motifDerogation: this.depassementAjout() ? this.motifDerogation.trim() || null : null,
      }).subscribe({
        next: (r) => {
          this.enCours.set(false);
          this.creation = false;
          this.edition = false;
          this.panneau = false;
          this.toast.add({ severity: 'success', summary: r.message, life: 7000 });
          this.choisir(c);
        },
        error: (e) => { this.enCours.set(false); this.erreur(e); },
      });
      return;
    }
    this.enCours.set(true);
    this.api.modifierSujetCampagne(c.idCampagne, d['idSujet'], corps).subscribe({
      next: (r) => {
        this.enCours.set(false);
        this.edition = false;
        this.detail.set(r.sujet);
        this.toast.add({ severity: c.statut === 3 ? 'warn' : 'success', summary: r.message, life: 6000 });
        this.choisir(c);
      },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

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

  /** Bouton crayon de la grille : ouvre directement le formulaire de modification. */
  modifierDepuisGrille(s: Ligne): void {
    const c = this.campagne();
    if (!c) return;
    this.api.sujetCampagne(c.idCampagne, s['idSujet']).subscribe({
      next: (d) => { this.detail.set(d); this.ouvrirEdition(d); this.panneau = true; },
      error: (e) => this.erreur(e),
    });
  }

  ouvrir(s: Ligne): void {
    const c = this.campagne();
    if (!c) return;
    this.api.sujetCampagne(c.idCampagne, s['idSujet']).subscribe({
      next: (d) => { this.detail.set(d); this.creation = false; this.edition = false; this.panneau = true; },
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
