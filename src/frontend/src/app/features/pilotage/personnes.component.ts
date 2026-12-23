import { Component, OnInit, inject, signal } from '@angular/core';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { FichePersonneComponent } from '../../shared/fiche-personne.component';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Étudiants et enseignants » (consultation, spécifications § 3.2.2.7). */
@Component({
  selector: 'app-personnes',
  standalone: true,
  imports: [TableModule, TabsModule, TagModule, InputTextModule, ButtonModule, FichePersonneComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Étudiants et enseignants</h1>
          <p class="lead">Consultez et corrigez les données des étudiants et des enseignants. La création et l'activation des comptes relèvent de l'administrateur et des référents.</p>
        </div>
      </div>
      <p-tabs value="ens">
        <p-tablist><p-tab value="ens">Enseignants ({{ enseignants().length }})</p-tab><p-tab value="etu">Étudiants ({{ etudiants().length }})</p-tab></p-tablist>
        <p-tabpanels>
          <p-tabpanel value="ens">
            <input pInputText type="search" placeholder="Rechercher" (input)="te.filterGlobal($any($event.target).value, 'contains')" style="margin-bottom:.6rem" />
            <p-table #te [value]="enseignants()" [globalFilterFields]="['nom','prenom','email','departement']" [paginator]="enseignants().length > 20" [rows]="20" styleClass="p-datatable-sm">
              <ng-template #header><tr><th>Nom</th><th>E-mail</th><th>Département</th><th>Rôles</th><th>État</th><th></th></tr></ng-template>
              <ng-template #body let-p>
                <tr><td>{{ p.nom }} {{ p.prenom }}</td><td class="small">{{ p.email }}</td><td>{{ p.departement ?? '—' }}</td>
                    <td class="small">{{ p.roles }}</td><td><p-tag [value]="p.estActif ? 'Actif' : 'Inactif'" [severity]="p.estActif ? 'success' : 'secondary'" /></td>
                    <td style="text-align:right"><p-button icon="pi pi-pencil" size="small" [text]="true" ariaLabel="Modifier l'enseignant" (onClick)="ouvrir('enseignant', p.id)" /></td></tr>
              </ng-template>
            </p-table>
          </p-tabpanel>
          <p-tabpanel value="etu">
            <input pInputText type="search" placeholder="Rechercher" (input)="tt.filterGlobal($any($event.target).value, 'contains')" style="margin-bottom:.6rem" />
            <p-table #tt [value]="etudiants()" [globalFilterFields]="['nom','prenom','email','numeroEtudiant','formation']" [paginator]="etudiants().length > 20" [rows]="20" styleClass="p-datatable-sm">
              <ng-template #header><tr><th>Nom</th><th>N° étudiant</th><th>Formation · niveau</th><th>Dernier sujet</th><th>État</th><th></th></tr></ng-template>
              <ng-template #body let-p>
                <tr><td>{{ p.nom }} {{ p.prenom }}<div class="small">{{ p.email }}</div></td><td>{{ p.numeroEtudiant }}</td>
                    <td class="small">{{ p.formation }} · {{ p.dernierNiveau ?? '—' }}</td><td class="small">{{ p.sujet ?? '—' }}</td>
                    <td><p-tag [value]="p.estActif ? 'Actif' : 'Inactif'" [severity]="p.estActif ? 'success' : 'secondary'" /></td>
                    <td style="text-align:right"><p-button icon="pi pi-pencil" size="small" [text]="true" ariaLabel="Modifier l'étudiant" (onClick)="ouvrir('etudiant', p.id)" /></td></tr>
              </ng-template>
            </p-table>
          </p-tabpanel>
        </p-tabpanels>
      </p-tabs>
    </div>
    <app-fiche-personne [type]="typeEdite()" portee="pilotage" [id]="edite()" (fermer)="edite.set(null)" (enregistre)="ngOnInit()" />
  `,
})
export class PersonnesComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly enseignants = signal<Ligne[]>([]);
  readonly etudiants = signal<Ligne[]>([]);
  readonly edite = signal<string | null>(null);
  readonly typeEdite = signal<'etudiant' | 'enseignant'>('etudiant');

  ouvrir(type: 'etudiant' | 'enseignant', id: string): void {
    this.typeEdite.set(type);
    this.edite.set(id);
  }

  ngOnInit(): void {
    this.api.personnes().subscribe({
      next: (r) => { this.enseignants.set(r.enseignants); this.etudiants.set(r.etudiants); },
      error: (e) => this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }),
    });
  }
}
