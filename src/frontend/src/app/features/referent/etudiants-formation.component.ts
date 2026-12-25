import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FichePersonneComponent } from '../../shared/fiche-personne.component';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { MessageModule } from 'primeng/message';
import { ConfirmationService, MessageService } from 'primeng/api';
import { FiltreReferent, FiltreReferentComponent, PeriodeReferent, dansPeriode, lireFiltreReferent } from '../../shared/filtre-referent.component';
import { InscriptionApiService } from '../../core/inscription-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { EtudiantFormation, FormationPublique, STATUTS_SUJET } from '../../core/models';

/**
 * « Étudiants de ma formation » (spécifications § 3.2.3.5) : étudiants inscrits, dernier niveau connu
 * (renseigné seulement si l'étudiant a déjà soumis un sujet), sujet en cours, désactivation/réactivation.
 */
@Component({
  selector: 'app-etudiants-formation',
  standalone: true,
  imports: [FormsModule, DialogModule, SelectModule, TextareaModule, MessageModule, TableModule, TagModule, ButtonModule, InputTextModule, IconFieldModule, InputIconModule, FichePersonneComponent, FiltreReferentComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Étudiants de ma formation</h1>
          <p class="lead">Les comptes sont conservés d'une année sur l'autre : un étudiant ne refait pas de demande d'inscription.</p>
        </div>
      </div>
      <app-filtre-referent [(valeur)]="filtre" [aide]="filtre().periode ? 'Période : étudiants inscrits pendant la période ou ayant un sujet dans une campagne de la période.' : ''" (periodesChargees)="periodes.set($event)" />
      <div class="kpis">
        <div class="kpi"><span>Étudiants</span><b>{{ filtres().length }}@if (filtres().length !== etudiants().length) { <small> / {{ etudiants().length }}</small> }</b></div>
        <div class="kpi"><span>Actifs</span><b>{{ actifs() }}</b></div>
        <div class="kpi"><span>Avec un sujet</span><b>{{ avecSujet() }}</b></div>
      </div>
      <div class="toolbar">
        <p-iconfield>
          <p-inputicon styleClass="pi pi-search" />
          <input pInputText type="search" placeholder="Nom, e-mail ou numéro" [(ngModel)]="recherche" />
        </p-iconfield>
        <p-button [label]="'Changer le niveau (' + cochees().length + ')'" icon="pi pi-arrow-up-right" size="small"
                  [disabled]="!cochees().length" (onClick)="ouvrirNiveau()" />
        <span class="small">Cochez les étudiants concernés après vérification de leurs résultats.</span>
      </div>
      <p-table [value]="filtres()" [loading]="chargement()" dataKey="id"
               [selection]="cochees()" (selectionChange)="cochees.set($any($event))"
               styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '800px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header>
          <tr>
            <th style="width:2.5rem"><p-tableHeaderCheckbox /></th>
            <th pSortableColumn="nom">Étudiant <p-sortIcon field="nom" /></th>
            <th>N° étudiant</th>
            <th>Formation</th>
            <th>Niveau actuel</th>
            <th>Dernier niveau connu</th>
            <th>Sujet en cours</th>
            <th>Compte</th>
            <th></th>
          </tr>
        </ng-template>
        <ng-template #body let-e>
          <tr>
            <td><p-tableCheckbox [value]="e" /></td>
            <td><b>{{ e.prenom }} {{ e.nom }}</b><div class="small">{{ e.email }}</div></td>
            <td>{{ e.numeroEtudiant }}</td>
            <td>{{ e.formation }}</td>
            <td>{{ e.niveau ?? '—' }}</td>
            <td>@if (e.dernierNiveau) { {{ e.dernierNiveau }} } @else { <span class="small">— (aucun sujet soumis)</span> }</td>
            <td>
              @if (e.sujet) { {{ e.sujet }} <div class="small">{{ statutSujet(e.statutSujet) }}</div> }
              @else { <span class="small">Aucun sujet</span> }
            </td>
            <td><p-tag [value]="e.estActif ? 'Actif' : 'Désactivé'" [severity]="e.estActif ? 'success' : 'secondary'" /></td>
            <td style="text-align:right;white-space:nowrap">
              <p-button icon="pi pi-pencil" size="small" [text]="true" ariaLabel="Modifier l'étudiant" title="Modifier les données" (onClick)="edite.set(e.id)" />
              @if (e.estActif) {
                <p-button icon="pi pi-envelope" size="small" [text]="true" ariaLabel="Renvoyer le lien pour définir le mot de passe"
                          title="Renvoyer le lien pour définir le mot de passe" [loading]="envoi() === e.id" (onClick)="renvoyerLien(e)" />
              }
              <p-button size="small" [text]="true" [severity]="e.estActif ? 'danger' : 'success'"
                        [label]="e.estActif ? 'Désactiver' : 'Réactiver'" (onClick)="basculer(e)" />
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="9" class="help">Aucun étudiant.</td></tr></ng-template>
      </p-table>
    </div>
    <p-dialog header="Changement de niveau groupé" [(visible)]="dialogue" [modal]="true" [style]="{ width: '34rem' }" [breakpoints]="{ '640px': '95vw' }">
      <p class="help">{{ cochees().length }} étudiant(s) sélectionné(s). Choisissez le niveau cible ; changez la formation pour les étudiants qui basculent dans une autre formation.</p>
      <div class="field">
        <label for="gf">Formation cible</label>
        <p-select inputId="gf" [options]="formations()" optionLabel="libelle" optionValue="idFormation" [(ngModel)]="idFormationCible"
                  (onChange)="idNiveauCible = null" appendTo="body" styleClass="w-full" />
      </div>
      <div class="field">
        <label for="gn">Niveau cible</label>
        <p-select inputId="gn" [options]="niveauxCible()" optionLabel="libelle" optionValue="idNiveauFormation" [(ngModel)]="idNiveauCible"
                  placeholder="Choisir" appendTo="body" styleClass="w-full" />
      </div>
      <div class="field">
        <label for="gc">Commentaire (facultatif)</label>
        <textarea pTextarea id="gc" rows="2" maxlength="500" [(ngModel)]="commentaire" placeholder="Ex. : jury de juin 2027"></textarea>
      </div>
      @if (idFormationCible && !mesFormations().includes(idFormationCible)) {
        <p-message severity="warn" text="Vous n'êtes pas référent de cette formation : une demande sera transmise à son référent, qui la validera. Le niveau des étudiants ne change qu'à sa validation." />
      } @else {
        <p-message severity="info" text="Le changement est appliqué immédiatement et tracé dans l'historique des décisions. Les étudiants ayant un sujet dans une campagne en cours ou une demande en attente sont ignorés." />
      }
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [text]="true" (onClick)="dialogue = false" />
        <p-button label="Appliquer" icon="pi pi-check" [disabled]="!idNiveauCible" [loading]="enCours()" (onClick)="appliquerNiveau()" />
      </ng-template>
    </p-dialog>
    <app-fiche-personne type="etudiant" portee="referent" [id]="edite()" (fermer)="edite.set(null)" (enregistre)="charger()" />
  `,
})
export class EtudiantsFormationComponent implements OnInit {
  private readonly api = inject(InscriptionApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  readonly etudiants = signal<EtudiantFormation[]>([]);
  readonly chargement = signal(true);
  readonly rechercheSignal = signal('');
  get recherche(): string { return this.rechercheSignal(); }
  set recherche(v: string) { this.rechercheSignal.set(v); }

  readonly filtre = signal<FiltreReferent>(lireFiltreReferent());
  readonly periodes = signal<PeriodeReferent[]>([]);
  /** Étudiants après les filtres formation, niveau actuel, période (inscription ou sujet) et recherche. */
  readonly filtres = computed(() => {
    const q = this.rechercheSignal().trim().toLowerCase();
    const f = this.filtre();
    const p = this.periodes().find((x) => x.id === f.periode);
    return this.etudiants().filter((e) => (!f.formation || e.idFormation === f.formation)
      && (!f.niveau || e.idNiveauFormation === f.niveau)
      && (!f.periode || !p || (e.periodes ?? []).includes(f.periode) || dansPeriode(e.dateInscription, p))
      && (!q || `${e.prenom} ${e.nom} ${e.email} ${e.numeroEtudiant}`.toLowerCase().includes(q)));
  });
  readonly actifs = computed(() => this.filtres().filter((e) => e.estActif).length);
  readonly avecSujet = computed(() => this.filtres().filter((e) => e.sujet).length);

  readonly cochees = signal<EtudiantFormation[]>([]);
  readonly formations = signal<FormationPublique[]>([]);
  readonly mesFormations = signal<number[]>([]);
  readonly enCours = signal(false);
  dialogue = false;
  idFormationCible: number | null = null;
  idNiveauCible: number | null = null;
  commentaire = '';

  niveauxCible(): { idNiveauFormation: number; libelle: string }[] {
    return this.formations().find((f) => f.idFormation === this.idFormationCible)?.niveaux ?? [];
  }

  ngOnInit(): void {
    this.charger();
    this.api.formationsPubliques().subscribe({ next: (l) => this.formations.set(l) });
    this.api.formationsDuReferent().subscribe({ next: (l) => this.mesFormations.set(l.map((f) => f.idFormation)) });
  }

  ouvrirNiveau(): void {
    this.idFormationCible = this.mesFormations()[0] ?? null;
    this.idNiveauCible = null;
    this.commentaire = '';
    this.dialogue = true;
  }

  appliquerNiveau(): void {
    if (!this.idNiveauCible) return;
    this.enCours.set(true);
    this.api.changerNiveauEtudiants(this.cochees().map((e) => e.id), this.idNiveauCible, this.commentaire.trim() || null).subscribe({
      next: (r) => {
        this.enCours.set(false);
        this.dialogue = false;
        this.cochees.set([]);
        const echecs = r.resultats.filter((x) => !x.ok);
        this.toast.add({
          severity: echecs.length ? 'warn' : 'success', summary: r.message, life: echecs.length ? 15000 : 6000,
          detail: echecs.length ? 'Non traités : ' + echecs.map((x) => `${x.nom} ${x.message}`).join(' · ') : undefined,
        });
        this.charger();
      },
      error: (e) => { this.enCours.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 8000 }); },
    });
  }

  statutSujet(s: number | null): string {
    return s === null ? '' : (STATUTS_SUJET[s] ?? '');
  }

  charger(): void {
    this.chargement.set(true);
    this.api.etudiants().subscribe({
      next: (l) => { this.etudiants.set(l); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }

  readonly envoi = signal<string | null>(null);
  readonly edite = signal<string | null>(null);

  renvoyerLien(e: EtudiantFormation): void {
    this.envoi.set(e.id);
    this.api.envoyerLienEtudiant(e.id).subscribe({
      next: (r) => { this.envoi.set(null); this.toast.add({ severity: 'success', summary: r.message }); },
      error: (err) => { this.envoi.set(null); this.toast.add({ severity: 'error', summary: 'Envoi impossible', detail: messageErreur(err), life: 8000 }); },
    });
  }

  basculer(e: EtudiantFormation): void {
    const activer = !e.estActif;
    this.confirmation.confirm({
      header: activer ? 'Réactiver le compte' : 'Désactiver le compte',
      message: activer
        ? `${e.prenom} ${e.nom} pourra de nouveau se connecter.`
        : `${e.prenom} ${e.nom} ne pourra plus se connecter. Son historique est conservé.`,
      acceptLabel: activer ? 'Réactiver' : 'Désactiver',
      rejectLabel: 'Annuler',
      accept: () => this.api.activerEtudiant(e.id, activer).subscribe({
        next: () => {
          this.etudiants.update((l) => l.map((x) => (x.id === e.id ? { ...x, estActif: activer } : x)));
          this.toast.add({ severity: 'success', summary: activer ? 'Compte réactivé' : 'Compte désactivé' });
        },
        error: (err) => this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(err) }),
      }),
    });
  }
}
