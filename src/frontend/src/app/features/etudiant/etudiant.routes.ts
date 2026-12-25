import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards';

export const ETUDIANT_ROUTES: Routes = [
  {
    path: '',
    canActivate: [roleGuard('ETUDIANT')],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'ma-campagne' },
      { path: 'ma-campagne', title: 'Ma campagne de stage', loadComponent: () => import('./ma-campagne.component').then((m) => m.MaCampagneComponent) },
      { path: 'mon-sujet', title: 'Mon sujet de stage', loadComponent: () => import('./mon-sujet.component').then((m) => m.MonSujetComponent) },
      { path: 'suivi-dossier', title: 'Suivi de mon dossier', loadComponent: () => import('./suivi-dossier.component').then((m) => m.SuiviDossierComponent) },
      { path: 'mon-tuteur', title: 'Mon tuteur', loadComponent: () => import('./mon-tuteur.component').then((m) => m.MonTuteurComponent) },
      { path: 'aide', title: 'Aide et contacts', loadComponent: () => import('./aide.component').then((m) => m.AideComponent) },
    ],
  },
];
