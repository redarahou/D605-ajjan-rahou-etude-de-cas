import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../core/metier-api.service';
import { InscriptionApiService } from '../core/inscription-api.service';
import { messageErreur } from '../core/admin-api.service';
import { FormationPublique } from '../core/models';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Modification des données d'un étudiant (référent de formation, responsable de stage)
 * ou d'un enseignant (responsable de stage). Ouverte quand « id » est renseigné.
 */
@Component({
  selector: 'app-fiche-personne',
  standalone: true,
  imports: [FormsModule, DialogModule, InputTextModule, SelectModule, ButtonModule, MessageModule],
  template: `
    <p-dialog [visible]="!!id()" (visibleChange)="!$event && fermer.emit()" [modal]="true" [style]="{ width: '34rem' }"
              [header]="type() === 'etudiant' ? 'Modifier l\\'étudiant' : 'Modifier l\\'enseignant'">
      @if (f(); as v) {
        <div class="form">
          <div class="grid2">
            <div class="field"><label for="fp-prenom">Prénom *</label><input pInputText id="fp-prenom" [(ngModel)]="v['prenom']" /></div>
            <div class="field"><label for="fp-nom">Nom *</label><input pInputText id="fp-nom" [(ngModel)]="v['nom']" /></div>
          </div>
          <div class="field">
            <label for="fp-email">E-mail *</label>
            <input pInputText id="fp-email" type="email" [(ngModel)]="v['email']" />
            @if (v['email']?.trim().toLowerCase() !== emailInitial) {
              <small class="help">L'adresse de connexion sera modifiée : la personne devra se connecter avec la nouvelle adresse.</small>
            }
          </div>
          <div class="field"><label for="fp-tel">Téléphone</label><input pInputText id="fp-tel" [(ngModel)]="v['telephone']" /></div>
          @if (type() === 'etudiant') {
            <div class="field"><label for="fp-num">Numéro étudiant *</label><input pInputText id="fp-num" [(ngModel)]="v['numeroEtudiant']" /></div>
            <div class="grid2">
              <div class="field">
                <label>Formation *</label>
                <p-select [options]="formations()" optionLabel="libelle" optionValue="idFormation" [(ngModel)]="v['idFormation']"
                          (onChange)="v['idDernierNiveauFormation'] = null; formationChoisie.set(v['idFormation'])" appendTo="body" styleClass="w-full" />
              </div>
              <div class="field">
                <label>Niveau</label>
                <p-select [options]="niveaux()" optionLabel="libelle" optionValue="idNiveauFormation" [(ngModel)]="v['idDernierNiveauFormation']"
                          [showClear]="true" placeholder="Non renseigné" appendTo="body" styleClass="w-full" />
              </div>
            </div>
          } @else {
            <div class="grid2">
              <div class="field"><label for="fp-dep">Département</label><input pInputText id="fp-dep" [(ngModel)]="v['departement']" /></div>
              <div class="field"><label for="fp-bur">Bureau</label><input pInputText id="fp-bur" [(ngModel)]="v['bureau']" /></div>
            </div>
          }
        </div>
      } @else {
        <p class="help">Chargement…</p>
      }
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="fermer.emit()" />
        <p-button label="Enregistrer" icon="pi pi-check" [loading]="enCours()" [disabled]="!f()" (onClick)="enregistrer()" />
      </ng-template>
    </p-dialog>
  `,
  styles: `
    .form { display: flex; flex-direction: column; gap: .8rem; }
    .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); gap: .8rem; }
  `,
})
export class FichePersonneComponent {
  private readonly api = inject(MetierApiService);
  private readonly inscription = inject(InscriptionApiService);
  private readonly toast = inject(MessageService);

  readonly type = input<'etudiant' | 'enseignant'>('etudiant');
  readonly portee = input<'pilotage' | 'referent'>('pilotage');
  readonly id = input<string | null>(null);
  readonly fermer = output<void>();
  readonly enregistre = output<void>();

  readonly f = signal<Ligne | null>(null);
  readonly enCours = signal(false);
  private readonly toutes = signal<FormationPublique[]>([]);
  private readonly autorisees = signal<number[] | null>(null);
  readonly formationChoisie = signal<number | null>(null);
  readonly formations = computed(() => {
    const a = this.autorisees();
    return a ? this.toutes().filter((x) => a.includes(x.idFormation)) : this.toutes();
  });
  readonly niveaux = computed(() => this.toutes().find((x) => x.idFormation === this.formationChoisie())?.niveaux ?? []);
  emailInitial = '';

  constructor() {
    effect(() => {
      const id = this.id();
      const type = this.type();
      const portee = this.portee();
      untracked(() => this.charger(id, type, portee));
    });
  }

  private charger(id: string | null, type: 'etudiant' | 'enseignant', portee: 'pilotage' | 'referent'): void {
    {
      this.f.set(null);
      if (!id) return;
      if (type === 'etudiant') {
        if (!this.toutes().length) this.inscription.formationsPubliques().subscribe({ next: (l) => this.toutes.set(l) });
        if (portee === 'referent' && this.autorisees() === null) {
          this.inscription.formationsDuReferent().subscribe({ next: (l) => this.autorisees.set(l.map((x) => x.idFormation)) });
        }
      }
      const appel = type === 'etudiant' ? this.api.ficheEtudiant(portee, id) : this.api.ficheEnseignant(id);
      appel.subscribe({
        next: (d) => {
          this.emailInitial = String(d['email'] ?? '').toLowerCase();
          this.formationChoisie.set(d['idFormation'] ?? null);
          this.f.set({ ...d, telephone: d['telephone'] ?? '' });
        },
        error: (e) => { this.erreur(e); this.fermer.emit(); },
      });
    }
  }

  enregistrer(): void {
    const v = this.f();
    const id = this.id();
    if (!v || !id) return;
    const manque = ['prenom', 'nom', 'email', ...(this.type() === 'etudiant' ? ['numeroEtudiant'] : [])].filter((k) => !String(v[k] ?? '').trim());
    if (manque.length) {
      this.toast.add({ severity: 'warn', summary: 'Champs obligatoires', detail: 'Prénom, nom, e-mail' + (this.type() === 'etudiant' ? ' et numéro étudiant' : '') + ' sont obligatoires.' });
      return;
    }
    this.enCours.set(true);
    const appel = this.type() === 'etudiant' ? this.api.modifierEtudiant(this.portee(), id, v) : this.api.modifierEnseignant(id, v);
    appel.subscribe({
      next: () => {
        this.enCours.set(false);
        this.toast.add({ severity: 'success', summary: 'Modifications enregistrées', detail: `${v['prenom']} ${v['nom']}` });
        this.enregistre.emit();
        this.fermer.emit();
      },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 8000 });
  }
}
