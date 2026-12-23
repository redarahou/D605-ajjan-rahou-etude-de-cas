import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FichePersonneComponent } from '../../shared/fiche-personne.component';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { ConfirmationService, MessageService } from 'primeng/api';
import { InscriptionApiService } from '../../core/inscription-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { EtudiantFormation, STATUTS_SUJET } from '../../core/models';

/**
 * « Étudiants de ma formation » (spécifications § 3.2.3.5) : étudiants inscrits, dernier niveau connu
 * (renseigné seulement si l'étudiant a déjà soumis un sujet), sujet en cours, désactivation/réactivation.
 */
@Component({
  selector: 'app-etudiants-formation',
  standalone: true,
  imports: [FormsModule, TableModule, TagModule, ButtonModule, InputTextModule, IconFieldModule, InputIconModule, FichePersonneComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Étudiants de ma formation</h1>
          <p class="lead">Les comptes sont conservés d'une année sur l'autre : un étudiant ne refait pas de demande d'inscription.</p>
        </div>
      </div>
      <div class="kpis">
        <div class="kpi"><span>Étudiants</span><b>{{ etudiants().length }}</b></div>
        <div class="kpi"><span>Actifs</span><b>{{ actifs() }}</b></div>
        <div class="kpi"><span>Avec un sujet</span><b>{{ avecSujet() }}</b></div>
      </div>
      <p-iconfield>
        <p-inputicon styleClass="pi pi-search" />
        <input pInputText type="search" placeholder="Nom, e-mail ou numéro" [(ngModel)]="recherche" />
      </p-iconfield>
      <p-table [value]="filtres()" [loading]="chargement()" [paginator]="filtres().length > 20" [rows]="20"
               styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '760px' }">
        <ng-template #header>
          <tr>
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
        <ng-template #emptymessage><tr><td colspan="8" class="help">Aucun étudiant.</td></tr></ng-template>
      </p-table>
    </div>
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

  readonly filtres = computed(() => {
    const q = this.rechercheSignal().trim().toLowerCase();
    return q
      ? this.etudiants().filter((e) => `${e.prenom} ${e.nom} ${e.email} ${e.numeroEtudiant}`.toLowerCase().includes(q))
      : this.etudiants();
  });
  readonly actifs = computed(() => this.etudiants().filter((e) => e.estActif).length);
  readonly avecSujet = computed(() => this.etudiants().filter((e) => e.sujet).length);

  ngOnInit(): void {
    this.charger();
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
