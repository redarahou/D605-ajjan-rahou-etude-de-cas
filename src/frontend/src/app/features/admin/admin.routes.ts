import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards';

/** Menu « Administration » (spécifications § 3.2.1) : réservé au rôle ADMIN. */
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    canActivateChild: [roleGuard('ADMIN')],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'utilisateurs' },
      {
        path: 'utilisateurs',
        title: 'Utilisateurs et rôles',
        loadComponent: () => import('./utilisateurs/utilisateurs.component').then((m) => m.UtilisateursComponent),
      },
      {
        path: 'import-enseignants',
        title: 'Import des enseignants',
        loadComponent: () =>
          import('./import-enseignants/import-enseignants.component').then((m) => m.ImportEnseignantsComponent),
      },
      {
        path: 'formations',
        title: 'Formations et référents',
        loadComponent: () => import('./formations/formations.component').then((m) => m.FormationsComponent),
      },
      {
        path: 'journal-audit',
        title: "Journal d'audit",
        loadComponent: () => import('./journal-audit/journal-audit.component').then((m) => m.JournalAuditComponent),
      },
      {
        path: 'parametres',
        title: 'Paramètres',
        loadComponent: () => import('./parametres/parametres.component').then((m) => m.ParametresComponent),
      },
    ],
  },
];
