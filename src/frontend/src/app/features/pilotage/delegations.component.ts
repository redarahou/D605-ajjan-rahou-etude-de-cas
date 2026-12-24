import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { MultiSelectModule } from 'primeng/multiselect';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { TextareaModule } from 'primeng/textarea';
import { DrawerModule } from 'primeng/drawer';
import { SelectButtonModule } from 'primeng/selectbutton';
import { MessageModule } from 'primeng/message';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { CampagneResume, Delegation, ETATS_DELEGATION, STATUTS_CAMPAGNE, severiteDelegation } from '../../core/metier';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const LIBELLES_ROLES: Record<string, string> = { RESPONSABLE_STAGE: 'Responsable de stage', REFERENT_FORMATION: 'Référent', TUTEUR: 'Tuteur' };

interface Formulaire {
  idDelegataire: string | null;
  campagnes: number[];
  dateDebut: Date | null;
  dateFin: Date | null;
  droits: string[];
  motif: string;
}

/** « Gestion des délégations » : continuité du pilotage des campagnes en cas d'absence du responsable de stage. */
@Component({
  selector: 'app-delegations',
  standalone: true,
  imports: [DatePipe, FormsModule, TableModule, TagModule, ButtonModule, SelectModule, MultiSelectModule, DatePickerModule, CheckboxModule,
    TextareaModule, DrawerModule, SelectButtonModule, MessageModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Gestion des délégations</h1>
          <p class="lead">Confiez temporairement la gestion de vos campagnes à un autre responsable de stage, un enseignant référent ou un tuteur,
            par exemple pendant une absence. Toutes les actions du délégataire sont tracées.</p>
        </div>
        <p-button label="Nouvelle délégation" icon="pi pi-plus" (onClick)="nouvelle()" />
      </div>

      <p-selectbutton [options]="filtres()" optionLabel="label" optionValue="value" [ngModel]="filtre()" (ngModelChange)="filtre.set($event)" />

      <p-table [value]="affichees()" [loading]="chargement()" styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '860px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header>
          <tr><th>Délégataire</th><th>Campagnes</th><th>Période</th><th>Droits</th><th>État</th><th>Actions tracées</th><th></th></tr>
        </ng-template>
        <ng-template #body let-d>
          <tr>
            <td><b>{{ d.delegataire }}</b><div class="small">{{ d.emailDelegataire }}</div></td>
            <td class="small">@for (c of d.campagnes; track c.idCampagne) { <div>{{ c.titre }}</div> }</td>
            <td class="small">{{ d.dateDebut | date: 'dd/MM/yyyy' : 'UTC' }} → {{ d.dateFin | date: 'dd/MM/yyyy' : 'UTC' }}</td>
            <td class="small">{{ libellesDroits(d.droits) }}</td>
            <td><p-tag [value]="etats[d.etat]" [severity]="sev(d.etat)" /></td>
            <td>
              <p-button [label]="'' + d.nbActions" icon="pi pi-history" size="small" [text]="true" title="Journal des actions du délégataire" (onClick)="ouvrirJournal(d)" />
            </td>
            <td style="text-align:right;white-space:nowrap">
              @if (d.etat !== 'REVOQUEE') {
                <p-button icon="pi pi-pencil" size="small" [text]="true" ariaLabel="Modifier" title="Modifier" (onClick)="modifier(d)" />
                @if (d.statut === 'ACTIVE' && d.etat !== 'EXPIREE') {
                  <p-button icon="pi pi-pause" size="small" [text]="true" severity="warn" ariaLabel="Suspendre" title="Suspendre" (onClick)="action(d, 'suspendre')" />
                }
                @if (d.statut === 'SUSPENDUE') {
                  <p-button icon="pi pi-play" size="small" [text]="true" severity="success" ariaLabel="Réactiver" title="Réactiver" (onClick)="action(d, 'reactiver')" />
                }
                <p-button icon="pi pi-times-circle" size="small" [text]="true" severity="danger" ariaLabel="Révoquer" title="Révoquer" (onClick)="action(d, 'revoquer')" />
              }
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="7" class="help">Aucune délégation dans cette catégorie.</td></tr></ng-template>
      </p-table>
      <p class="help">
        Non délégables : création, suppression et annulation de campagne, création de délégations (pas de sous-délégation),
        référentiels et gestion des comptes. Le délégataire accède aux campagnes déléguées depuis son menu « Pilotage » pendant la période définie.
      </p>
    </div>

    <p-drawer [(visible)]="panneau" position="right" [style]="{ width: '36rem' }" [header]="edition ? 'Modifier la délégation' : 'Nouvelle délégation'">
      <div class="form">
        <div class="field">
          <label>Délégataire *</label>
          <p-select [options]="eligibles()" optionLabel="nom" optionValue="id" [(ngModel)]="f.idDelegataire" [filter]="true" filterBy="nom,email"
                    placeholder="Responsable de stage, référent ou tuteur" appendTo="body" styleClass="w-full">
            <ng-template #item let-u>
              <div>{{ u.nom }} <span class="small">· {{ roles(u.roles) }}</span><div class="small">{{ u.email }}</div></div>
            </ng-template>
          </p-select>
        </div>
        <div class="field">
          <label>Campagnes concernées *</label>
          <p-multiselect [options]="mesCampagnes()" optionLabel="libelle" optionValue="idCampagne" [(ngModel)]="f.campagnes" display="chip"
                         placeholder="Sélectionner une ou plusieurs campagnes" appendTo="body" styleClass="w-full" />
        </div>
        <div class="grid2">
          <div class="field"><label>Du *</label><p-datepicker [(ngModel)]="f.dateDebut" dateFormat="dd/mm/yy" [showIcon]="true" appendTo="body" /></div>
          <div class="field"><label>Au (inclus) *</label><p-datepicker [(ngModel)]="f.dateFin" dateFormat="dd/mm/yy" [showIcon]="true" appendTo="body" [minDate]="f.dateDebut" /></div>
        </div>
        <div class="field">
          <label>Droits accordés</label>
          @for (d of droits(); track d.code) {
            <label class="toolbar droit">
              <p-checkbox [binary]="true" [ngModel]="d.obligatoire || f.droits.includes(d.code)" (ngModelChange)="basculerDroit(d.code, $event)" [disabled]="d.obligatoire" />
              <span>{{ d.libelle }} @if (d.obligatoire) { <span class="small">(toujours accordé)</span> }</span>
            </label>
          }
          <div class="toolbar" style="gap:.4rem">
            <p-button label="Tous les droits" size="small" [text]="true" (onClick)="tousLesDroits()" />
            <p-button label="Consultation seule" size="small" [text]="true" (onClick)="f.droits = []" />
          </div>
        </div>
        <div class="field"><label for="motif-d">Motif / consignes</label><textarea pTextarea id="motif-d" rows="3" [(ngModel)]="f.motif" placeholder="Ex. : congé du 2 au 16 février, valider les demandes en attente"></textarea></div>
        <p class="help">Le délégataire est notifié. Vous pouvez modifier, suspendre ou révoquer la délégation à tout moment.</p>
        <div class="actions">
          <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="panneau = false" />
          <p-button [label]="edition ? 'Enregistrer' : 'Déléguer'" icon="pi pi-check" [loading]="enCours()" (onClick)="enregistrer()" />
        </div>
      </div>
    </p-drawer>

    <p-drawer [(visible)]="panneauJournal" position="right" [style]="{ width: '40rem' }" [header]="'Actions de ' + (journalDe()?.delegataire ?? '')">
      <p class="help">Actions réalisées au titre de cette délégation (journal d'audit).</p>
      <p-table [value]="journal()" styleClass="p-datatable-sm" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header><tr><th>Date</th><th>Action</th><th>Élément</th><th>Campagne</th></tr></ng-template>
        <ng-template #body let-j>
          <tr>
            <td class="small">{{ j.dateAction | date: 'dd/MM/yy HH:mm' }}</td>
            <td><p-tag [value]="actions[j.codeAction] ?? j.codeAction" severity="secondary" /></td>
            <td class="small">{{ entites[j.nomEntite] ?? j.nomEntite }} #{{ j.idEntite }}</td>
            <td class="small">{{ j.campagne ?? '—' }}</td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="4" class="help">Aucune action pour le moment.</td></tr></ng-template>
      </p-table>
    </p-drawer>
  `,
  styles: `
    .form { display: flex; flex-direction: column; gap: .8rem; }
    .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: .8rem; }
    .droit { padding: .2rem 0; align-items: flex-start; }
  `,
})
export class DelegationsComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  readonly delegations = signal<Delegation[]>([]);
  readonly eligibles = signal<{ id: string; nom: string; email: string; roles: string[] }[]>([]);
  readonly droits = signal<{ code: string; libelle: string; obligatoire: boolean }[]>([]);
  readonly mesCampagnes = signal<(CampagneResume & { libelle: string })[]>([]);
  readonly journal = signal<Ligne[]>([]);
  readonly journalDe = signal<Delegation | null>(null);
  readonly chargement = signal(true);
  readonly enCours = signal(false);
  readonly filtre = signal<string>('EN_COURS');
  readonly filtres = computed(() => {
    const n = (p: (d: Delegation) => boolean) => this.delegations().filter(p).length;
    return [
      { value: 'EN_COURS', label: `Actives (${n((d) => d.etat === 'ACTIVE')})` },
      { value: 'A_VENIR', label: `À venir (${n((d) => d.etat === 'A_VENIR')})` },
      { value: 'SUSPENDUE', label: `Suspendues (${n((d) => d.etat === 'SUSPENDUE')})` },
      { value: 'TERMINEES', label: `Expirées / révoquées (${n((d) => d.etat === 'EXPIREE' || d.etat === 'REVOQUEE')})` },
      { value: 'TOUTES', label: 'Toutes' },
    ];
  });
  readonly affichees = computed(() => {
    const f = this.filtre();
    return this.delegations().filter((d) =>
      f === 'TOUTES' ? true : f === 'EN_COURS' ? d.etat === 'ACTIVE' : f === 'TERMINEES' ? d.etat === 'EXPIREE' || d.etat === 'REVOQUEE' : d.etat === f);
  });
  readonly etats = ETATS_DELEGATION;
  readonly sev = severiteDelegation;
  readonly actions: Record<string, string> = { INSERT: 'Création', UPDATE: 'Modification', DELETE: 'Suppression' };
  readonly entites: Record<string, string> = {
    campagne_stage: 'Campagne', sujet_stage: 'Sujet', affectation: 'Affectation', regle_affectation: 'Poids de critère',
    demande_modification: 'Demande', execution_affectation: 'Calcul', jeu_preferences_tuteur: 'Positionnement',
  };

  panneau = false;
  panneauJournal = false;
  edition: Delegation | null = null;
  f: Formulaire = this.vide();

  ngOnInit(): void {
    this.charger();
    this.api.droitsDelegables().subscribe({ next: (l) => this.droits.set(l) });
    this.api.delegatairesEligibles().subscribe({ next: (l) => this.eligibles.set(l) });
    this.api.campagnes().subscribe({
      next: (l) => this.mesCampagnes.set(l.filter((c) => !c.deleguee && c.statut !== 7)
        .map((c) => ({ ...c, libelle: `${c.titre} (${STATUTS_CAMPAGNE[c.statut]})` }))),
    });
  }

  private charger(): void {
    this.api.delegations().subscribe({
      next: (l) => { this.delegations.set(l); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  private vide(): Formulaire {
    return { idDelegataire: null, campagnes: [], dateDebut: new Date(), dateFin: null, droits: ['GERER_CAMPAGNE', 'GERER_SUJETS', 'DEMANDES'], motif: '' };
  }

  roles(r: string[]): string {
    return r.map((x) => LIBELLES_ROLES[x] ?? x).join(', ');
  }

  libellesDroits(d: string[]): string {
    const autres = d.filter((x) => x !== 'CONSULTER');
    if (!autres.length) return 'Consultation seule';
    return autres.map((x) => this.droits().find((y) => y.code === x)?.libelle ?? x).join(' · ');
  }

  basculerDroit(code: string, actif: boolean): void {
    this.f.droits = actif ? [...new Set([...this.f.droits, code])] : this.f.droits.filter((x) => x !== code);
  }

  tousLesDroits(): void {
    this.f.droits = this.droits().filter((d) => !d.obligatoire).map((d) => d.code);
  }

  nouvelle(): void {
    this.edition = null;
    this.f = this.vide();
    this.panneau = true;
  }

  modifier(d: Delegation): void {
    this.edition = d;
    const jour = (x: string) => { const [a, m, j] = x.slice(0, 10).split('-').map(Number); return new Date(a, m - 1, j); };
    this.f = {
      idDelegataire: d.idDelegataire, campagnes: d.campagnes.map((c) => c.idCampagne),
      dateDebut: jour(d.dateDebut), dateFin: jour(d.dateFin), droits: d.droits.filter((x) => x !== 'CONSULTER'), motif: d.motif ?? '',
    };
    this.panneau = true;
  }

  enregistrer(): void {
    const f = this.f;
    if (!f.idDelegataire || !f.campagnes.length || !f.dateDebut || !f.dateFin) {
      this.toast.add({ severity: 'warn', summary: 'Délégataire, campagnes et période sont obligatoires.' });
      return;
    }
    if (f.dateFin < f.dateDebut) {
      this.toast.add({ severity: 'warn', summary: 'La date de fin doit suivre la date de début.' });
      return;
    }
    const corps = { ...f, motif: f.motif.trim() || null };
    this.enCours.set(true);
    const appel: Observable<unknown> = this.edition ? this.api.modifierDelegation(this.edition.idDelegation, corps) : this.api.creerDelegation(corps);
    appel.subscribe({
      next: () => {
        this.enCours.set(false);
        this.panneau = false;
        this.toast.add({ severity: 'success', summary: this.edition ? 'Délégation modifiée' : 'Délégation créée', detail: 'Le délégataire a été notifié.' });
        this.charger();
      },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  action(d: Delegation, a: 'suspendre' | 'reactiver' | 'revoquer'): void {
    const textes = {
      suspendre: ['Suspendre la délégation', `${d.delegataire} perdra l'accès à vos campagnes jusqu'à la réactivation.`, 'Suspendre'],
      reactiver: ['Réactiver la délégation', `${d.delegataire} retrouvera l'accès pendant la période prévue.`, 'Réactiver'],
      revoquer: ['Révoquer la délégation', `La délégation de ${d.delegataire} prend fin définitivement. L'historique de ses actions est conservé.`, 'Révoquer'],
    }[a];
    this.confirmation.confirm({
      header: textes[0], message: textes[1], acceptLabel: textes[2], rejectLabel: 'Retour',
      acceptButtonStyleClass: a === 'revoquer' ? 'p-button-danger' : undefined,
      accept: () => this.api.actionDelegation(d.idDelegation, a).subscribe({
        next: (r) => { this.toast.add({ severity: 'success', summary: r.message }); this.charger(); },
        error: (e) => this.erreur(e),
      }),
    });
  }

  ouvrirJournal(d: Delegation): void {
    this.journalDe.set(d);
    this.journal.set([]);
    this.panneauJournal = true;
    this.api.journalDelegation(d.idDelegation).subscribe({ next: (l) => this.journal.set(l), error: (e) => this.erreur(e) });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 7000 });
  }
}
