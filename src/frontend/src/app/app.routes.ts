import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './core/guards';
import { ShellComponent } from './layout/shell.component';

export const routes: Routes = [
  { path: 'connexion', loadComponent: () => import('./pages/login.component').then((m) => m.LoginComponent) },
  {
    path: 'inscription',
    title: "Demande d'inscription",
    loadComponent: () => import('./pages/inscription.component').then((m) => m.InscriptionComponent),
  },
  {
    path: 'definir-mot-de-passe',
    loadComponent: () => import('./pages/definir-mot-de-passe.component').then((m) => m.DefinirMotDePasseComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'accueil' },
      { path: 'accueil', title: 'Accueil', loadComponent: () => import('./pages/accueil.component').then((m) => m.AccueilComponent) },
      {
        path: 'admin',
        loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
      },
      { path: 'mon-compte', title: 'Mon compte', loadComponent: () => import('./pages/mon-compte.component').then((m) => m.MonCompteComponent) },
      {
        path: 'referent',
        loadChildren: () => import('./features/referent/referent.routes').then((m) => m.REFERENT_ROUTES),
      },
      {
        path: 'pilotage/import-enseignants',
        title: 'Import des enseignants',
        canActivate: [roleGuard('RESPONSABLE_STAGE')],
        loadComponent: () =>
          import('./features/admin/import-enseignants/import-enseignants.component').then((m) => m.ImportEnseignantsComponent),
      },
      // Écrans des autres rôles : réalisés dans les prochaines itérations
      { path: 'a-venir/:ecran', loadComponent: () => import('./pages/a-venir.component').then((m) => m.AVenirComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
