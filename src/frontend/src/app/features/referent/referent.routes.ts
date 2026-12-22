import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards';

/** Espace référent de formation (spécifications § 3.2.3.4 à 3.2.3.6). */
export const REFERENT_ROUTES: Routes = [
  {
    path: '',
    canActivateChild: [roleGuard('REFERENT_FORMATION')],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'demandes' },
      {
        path: 'demandes',
        title: "Demandes d'inscription",
        loadComponent: () => import('./demandes-inscription.component').then((m) => m.DemandesInscriptionComponent),
      },
      {
        path: 'etudiants',
        title: 'Étudiants de ma formation',
        loadComponent: () => import('./etudiants-formation.component').then((m) => m.EtudiantsFormationComponent),
      },
      {
        path: 'lien-inscription',
        title: "Lien d'inscription",
        loadComponent: () => import('./lien-inscription.component').then((m) => m.LienInscriptionComponent),
      },
      {
        path: 'historique',
        title: 'Historique des décisions',
        loadComponent: () => import('./historique-decisions.component').then((m) => m.HistoriqueDecisionsComponent),
      },
    ],
  },
];
