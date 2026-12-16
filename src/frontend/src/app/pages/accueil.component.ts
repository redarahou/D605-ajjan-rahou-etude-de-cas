import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../core/auth.service';

interface Carte { titre: string; texte: string; lien: string; action: string }

@Component({
  selector: 'app-accueil',
  standalone: true,
  imports: [RouterLink, ButtonModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Bonjour {{ auth.moi()?.prenom }}</h1>
          <p class="lead">Tableau de bord adapté à vos rôles.</p>
        </div>
      </div>
      <div class="grid">
        @for (c of cartes(); track c.titre) {
          <div class="card">
            <h2>{{ c.titre }}</h2>
            <p class="help">{{ c.texte }}</p>
            <div><p-button size="small" [outlined]="true" [label]="c.action" [routerLink]="c.lien" /></div>
          </div>
        } @empty {
          <p class="help">Aucun rôle ne vous est attribué : contactez l'administrateur.</p>
        }
      </div>
    </div>
  `,
})
export class AccueilComponent {
  readonly auth = inject(AuthService);
  readonly cartes = computed<Carte[]>(() => {
    const c: Carte[] = [];
    if (this.auth.aRole('ADMIN')) {
      c.push({ titre: 'Administration', texte: 'Comptes, rôles et habilitations.', lien: '/admin/utilisateurs', action: 'Gérer les utilisateurs' });
      c.push({ titre: 'Formations et référents', texte: 'Formations, niveaux et enseignants référents.', lien: '/admin/formations', action: 'Ouvrir' });
    }
    if (this.auth.aRole('RESPONSABLE_STAGE')) c.push({ titre: 'Pilotage', texte: 'Campagnes de stage et affectations.', lien: '/a-venir/campagnes', action: 'Mes campagnes' });
    if (this.auth.aRole('TUTEUR')) c.push({ titre: 'Espace tuteur', texte: 'Positionnement sur les campagnes.', lien: '/a-venir/mes-campagnes', action: 'Mon positionnement' });
    if (this.auth.aRole('REFERENT_FORMATION')) c.push({ titre: 'Espace référent', texte: "Demandes d'inscription des étudiants.", lien: '/a-venir/demandes-inscription', action: 'Traiter les demandes' });
    if (this.auth.aRole('ETUDIANT')) c.push({ titre: 'Mon stage', texte: 'Ma campagne et mon sujet de stage.', lien: '/a-venir/ma-campagne', action: 'Ma campagne' });
    return c;
  });
}
