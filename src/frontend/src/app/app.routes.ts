import { Routes } from '@angular/router';
import { authGuard } from './core/guards';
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
      { path: 'notifications', title: 'Notifications', loadComponent: () => import('./pages/notifications.component').then((m) => m.NotificationsComponent) },
      { path: 'mon-compte', title: 'Mon compte', loadComponent: () => import('./pages/mon-compte.component').then((m) => m.MonCompteComponent) },
      {
        path: 'referent',
        loadChildren: () => import('./features/referent/referent.routes').then((m) => m.REFERENT_ROUTES),
      },
      { path: 'pilotage', loadChildren: () => import('./features/pilotage/pilotage.routes').then((m) => m.PILOTAGE_ROUTES) },
      { path: 'tuteur', loadChildren: () => import('./features/tuteur/tuteur.routes').then((m) => m.TUTEUR_ROUTES) },
      { path: 'etudiant', loadChildren: () => import('./features/etudiant/etudiant.routes').then((m) => m.ETUDIANT_ROUTES) },
      { path: 'a-venir/:ecran', loadComponent: () => import('./pages/a-venir.component').then((m) => m.AVenirComponent) },
    ],
  },
  { path: '**', redirectTo: '' },
];
