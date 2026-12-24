import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { FichePersonneComponent } from '../../shared/fiche-personne.component';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Filtres mémorisés sur l'appareil pour cet écran. */
const CLE = 'filtre.personnes';
function lireFiltres(): Ligne {
  try { return JSON.parse(localStorage.getItem(CLE) ?? '{}'); } catch { return {}; }
}

/**
 * « Étudiants et enseignants » (consultation, spécifications § 6.2.2.7) avec filtres :
 * étudiants par période académique (sujet déposé dans une campagne de la période), formation, niveau, référent et tuteur ;
 * enseignants par période (positionné comme tuteur), rôle et formation dont il est référent.
 */
@Component({
  selector: 'app-personnes',
  standalone: true,
  imports: [FormsModule, TableModule, TabsModule, TagModule, InputTextModule, SelectModule, IconFieldModule, InputIconModule, ButtonModule, FichePersonneComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Étudiants et enseignants</h1>
          <p class="lead">Consultez et corrigez les données des étudiants et des enseignants. La création et l'activation des comptes relèvent de l'administrateur et des référents.</p>
        </div>
      </div>
      <p-tabs value="etu">
        <p-tablist>
          <p-tab value="etu">Étudiants ({{ etudiantsFiltres().length }}@if (etudiantsFiltres().length !== etudiants().length) { / {{ etudiants().length }} })</p-tab>
          <p-tab value="ens">Enseignants ({{ enseignantsFiltres().length }}@if (enseignantsFiltres().length !== enseignants().length) { / {{ enseignants().length }} })</p-tab>
        </p-tablist>
        <p-tabpanels>
          <p-tabpanel value="etu">
            <div class="filtres">
              <p-select [options]="optionsPeriodes()" optionLabel="libelle" optionValue="id" [(ngModel)]="periode" (ngModelChange)="memoriser()" placeholder="Toutes les périodes" [showClear]="true" ariaLabel="Période académique" />
              <p-select [options]="formations()" optionLabel="libelle" optionValue="id" [(ngModel)]="formation" (ngModelChange)="niveau = null; memoriser()" placeholder="Toutes les formations" [showClear]="true" [filter]="true" filterBy="libelle" ariaLabel="Formation" [style]="{ maxWidth: '20rem' }" />
              <p-select [options]="niveauxFormation()" optionLabel="libelle" optionValue="id" [(ngModel)]="niveau" (ngModelChange)="memoriser()" placeholder="Tous les niveaux" [showClear]="true" [disabled]="!formation" ariaLabel="Niveau de formation" [style]="{ maxWidth: '18rem' }" />
              <p-select [options]="referents()" optionLabel="nomComplet" optionValue="id" [(ngModel)]="referent" (ngModelChange)="memoriser()" placeholder="Tous les référents" [showClear]="true" [filter]="true" filterBy="nomComplet" ariaLabel="Enseignant référent" />
              <p-select [options]="tuteurs()" optionLabel="nomComplet" optionValue="id" [(ngModel)]="tuteur" (ngModelChange)="memoriser()" placeholder="Tous les tuteurs" [showClear]="true" [filter]="true" filterBy="nomComplet" ariaLabel="Enseignant tuteur" />
              <p-iconfield>
                <p-inputicon styleClass="pi pi-search" />
                <input pInputText type="search" placeholder="Nom, e-mail ou numéro" [(ngModel)]="rechercheEtu" />
              </p-iconfield>
              @if (filtresEtudiantsActifs()) { <p-button label="Effacer les filtres" icon="pi pi-filter-slash" size="small" [text]="true" (onClick)="effacerEtudiants()" /> }
            </div>
            <p-table [value]="etudiantsFiltres()" styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '820px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
              <ng-template #header><tr><th>Nom</th><th>N° étudiant</th><th>Formation · niveau actuel</th><th>{{ periode ? 'Sujet de la période' : 'Dernier sujet' }}</th><th>Tuteur</th><th>État</th><th></th></tr></ng-template>
              <ng-template #body let-p>
                <tr><td>{{ p.nom }} {{ p.prenom }}<div class="small">{{ p.email }}</div></td><td>{{ p.numeroEtudiant }}</td>
                    <td class="small">{{ p.formation }} · {{ p.niveau ?? '—' }}</td>
                    <td class="small">@if (sujetAffiche(p); as s) { {{ s['titre'] }}<div class="help" style="margin:0">{{ s['campagne'] }}</div> } @else { — }</td>
                    <td class="small">{{ sujetAffiche(p)?.['tuteur'] ?? '—' }}</td>
                    <td><p-tag [value]="p.estActif ? 'Actif' : 'Inactif'" [severity]="p.estActif ? 'success' : 'secondary'" /></td>
                    <td style="text-align:right"><p-button icon="pi pi-pencil" size="small" [text]="true" ariaLabel="Modifier l'étudiant" (onClick)="ouvrir('etudiant', p.id)" /></td></tr>
              </ng-template>
              <ng-template #emptymessage><tr><td colspan="7" class="help">Aucun étudiant ne correspond aux filtres.</td></tr></ng-template>
            </p-table>
          </p-tabpanel>
          <p-tabpanel value="ens">
            <div class="filtres">
              <p-select [options]="optionsPeriodes()" optionLabel="libelle" optionValue="id" [(ngModel)]="periodeEns" (ngModelChange)="memoriser()" placeholder="Toutes les périodes" [showClear]="true" ariaLabel="Période (tuteurs positionnés)" />
              <p-select [options]="roles" optionLabel="label" optionValue="value" [(ngModel)]="role" (ngModelChange)="memoriser()" placeholder="Tous les rôles" [showClear]="true" ariaLabel="Rôle" />
              <p-select [options]="formations()" optionLabel="libelle" optionValue="id" [(ngModel)]="formationRef" (ngModelChange)="memoriser()" placeholder="Référent de : toutes" [showClear]="true" [filter]="true" filterBy="libelle" ariaLabel="Formation dont il est référent" [style]="{ maxWidth: '20rem' }" />
              <p-iconfield>
                <p-inputicon styleClass="pi pi-search" />
                <input pInputText type="search" placeholder="Nom, e-mail ou département" [(ngModel)]="rechercheEns" />
              </p-iconfield>
              @if (periodeEns || role || formationRef || rechercheEns) { <p-button label="Effacer les filtres" icon="pi pi-filter-slash" size="small" [text]="true" (onClick)="effacerEnseignants()" /> }
            </div>
            @if (periodeEns) { <p class="help">Période : enseignants positionnés comme tuteurs sur au moins une campagne de la période.</p> }
            <p-table [value]="enseignantsFiltres()" styleClass="p-datatable-sm" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
              <ng-template #header><tr><th>Nom</th><th>E-mail</th><th>Département</th><th>Rôles</th><th>Référent de</th><th>État</th><th></th></tr></ng-template>
              <ng-template #body let-p>
                <tr><td>{{ p.nom }} {{ p.prenom }}</td><td class="small">{{ p.email }}</td><td>{{ p.departement ?? '—' }}</td>
                    <td class="small">{{ p.roles }}</td><td class="small">{{ libellesReferent(p) || '—' }}</td>
                    <td><p-tag [value]="p.estActif ? 'Actif' : 'Inactif'" [severity]="p.estActif ? 'success' : 'secondary'" /></td>
                    <td style="text-align:right"><p-button icon="pi pi-pencil" size="small" [text]="true" ariaLabel="Modifier l'enseignant" (onClick)="ouvrir('enseignant', p.id)" /></td></tr>
              </ng-template>
              <ng-template #emptymessage><tr><td colspan="7" class="help">Aucun enseignant ne correspond aux filtres.</td></tr></ng-template>
            </p-table>
          </p-tabpanel>
        </p-tabpanels>
      </p-tabs>
    </div>
    <app-fiche-personne [type]="typeEdite()" portee="pilotage" [id]="edite()" (fermer)="edite.set(null)" (enregistre)="ngOnInit()" />
  `,
  styles: [`.filtres { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin-bottom: .7rem; }`],
})
export class PersonnesComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly enseignants = signal<Ligne[]>([]);
  readonly etudiants = signal<Ligne[]>([]);
  readonly periodes = signal<Ligne[]>([]);
  readonly formations = signal<Ligne[]>([]);
  readonly edite = signal<string | null>(null);
  readonly typeEdite = signal<'etudiant' | 'enseignant'>('etudiant');
  readonly roles = [
    { value: 'TUTEUR', label: 'Tuteur' }, { value: 'REFERENT_FORMATION', label: 'Référent de formation' },
    { value: 'RESPONSABLE_STAGE', label: 'Responsable de stage' }, { value: 'ADMIN', label: 'Administrateur' },
  ];

  // Filtres (signaux pour recalculer les listes, valeurs mémorisées sur l'appareil)
  private readonly f = signal<Ligne>(lireFiltres());
  get periode(): number | null { return this.f()['periode'] ?? null; } set periode(v: number | null) { this.maj('periode', v); }
  get formation(): number | null { return this.f()['formation'] ?? null; } set formation(v: number | null) { this.maj('formation', v); }
  get niveau(): number | null { return this.f()['niveau'] ?? null; } set niveau(v: number | null) { this.maj('niveau', v); }
  get referent(): string | null { return this.f()['referent'] ?? null; } set referent(v: string | null) { this.maj('referent', v); }
  get tuteur(): string | null { return this.f()['tuteur'] ?? null; } set tuteur(v: string | null) { this.maj('tuteur', v); }
  get periodeEns(): number | null { return this.f()['periodeEns'] ?? null; } set periodeEns(v: number | null) { this.maj('periodeEns', v); }
  get role(): string | null { return this.f()['role'] ?? null; } set role(v: string | null) { this.maj('role', v); }
  get formationRef(): number | null { return this.f()['formationRef'] ?? null; } set formationRef(v: number | null) { this.maj('formationRef', v); }
  private readonly qEtu = signal('');
  private readonly qEns = signal('');
  get rechercheEtu(): string { return this.qEtu(); } set rechercheEtu(v: string) { this.qEtu.set(v ?? ''); }
  get rechercheEns(): string { return this.qEns(); } set rechercheEns(v: string) { this.qEns.set(v ?? ''); }

  private maj(cle: string, v: unknown): void { this.f.set({ ...this.f(), [cle]: v ?? null }); }
  memoriser(): void { try { localStorage.setItem(CLE, JSON.stringify(this.f())); } catch { /* stockage indisponible */ } }

  readonly optionsPeriodes = computed(() => this.periodes());
  readonly niveauxFormation = computed(() => (this.formations().find((x) => x['id'] === this.f()['formation'])?.['niveaux'] ?? []) as Ligne[]);
  readonly referents = computed(() => this.enseignants().filter((e) => (e['formationsReferent'] ?? []).length)
    .map((e) => ({ id: e['id'], nomComplet: `${e['nom']} ${e['prenom']}` })));
  readonly tuteurs = computed(() => this.enseignants().filter((e) => (e['codesRoles'] ?? []).includes('TUTEUR'))
    .map((e) => ({ id: e['id'], nomComplet: `${e['nom']} ${e['prenom']}` })));

  readonly etudiantsFiltres = computed(() => {
    const f = this.f();
    const q = this.qEtu().trim().toLowerCase();
    return this.etudiants().filter((e) => {
      const sujets = (e['sujets'] ?? []) as Ligne[];
      const duPeriode = f['periode'] ? sujets.filter((s) => s['idPeriode'] === f['periode']) : sujets;
      if (f['periode'] && !duPeriode.length) return false;
      if (f['formation'] && e['idFormation'] !== f['formation']) return false;
      if (f['niveau'] && e['idNiveauFormation'] !== f['niveau']) return false;
      if (f['referent'] && !(e['idsReferents'] ?? []).includes(f['referent'])) return false;
      if (f['tuteur'] && !duPeriode.some((s) => s['idTuteur'] === f['tuteur'])) return false;
      return !q || [e['nom'], e['prenom'], e['email'], e['numeroEtudiant'], e['formation']].some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  });
  readonly enseignantsFiltres = computed(() => {
    const f = this.f();
    const q = this.qEns().trim().toLowerCase();
    return this.enseignants().filter((e) => {
      if (f['periodeEns'] && !(e['periodesTuteur'] ?? []).includes(f['periodeEns'])) return false;
      if (f['role'] && !(e['codesRoles'] ?? []).includes(f['role'])) return false;
      if (f['formationRef'] && !(e['formationsReferent'] ?? []).some((x: Ligne) => x['id'] === f['formationRef'])) return false;
      return !q || [e['nom'], e['prenom'], e['email'], e['departement']].some((v) => String(v ?? '').toLowerCase().includes(q));
    });
  });
  readonly filtresEtudiantsActifs = computed(() => {
    const f = this.f();
    return !!(f['periode'] || f['formation'] || f['niveau'] || f['referent'] || f['tuteur'] || this.qEtu());
  });

  /** Sujet affiché : celui de la période filtrée (et du tuteur filtré), sinon le plus récent. */
  sujetAffiche(e: Ligne): Ligne | null {
    const f = this.f();
    let l = (e['sujets'] ?? []) as Ligne[];
    if (f['periode']) l = l.filter((s) => s['idPeriode'] === f['periode']);
    if (f['tuteur']) l = l.filter((s) => s['idTuteur'] === f['tuteur']);
    return l[0] ?? null;
  }
  libellesReferent(e: Ligne): string { return ((e['formationsReferent'] ?? []) as Ligne[]).map((x) => x['libelle']).join(', '); }

  effacerEtudiants(): void {
    this.f.set({ ...this.f(), periode: null, formation: null, niveau: null, referent: null, tuteur: null });
    this.qEtu.set('');
    this.memoriser();
  }
  effacerEnseignants(): void {
    this.f.set({ ...this.f(), periodeEns: null, role: null, formationRef: null });
    this.qEns.set('');
    this.memoriser();
  }

  ouvrir(type: 'etudiant' | 'enseignant', id: string): void {
    this.typeEdite.set(type);
    this.edite.set(id);
  }

  ngOnInit(): void {
    this.api.personnes().subscribe({
      next: (r) => {
        this.enseignants.set(r.enseignants); this.etudiants.set(r.etudiants);
        this.periodes.set(r.periodes ?? []); this.formations.set(r.formations ?? []);
      },
      error: (e) => this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }),
    });
  }
}
