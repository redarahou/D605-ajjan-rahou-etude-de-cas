import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards';

export const TUTEUR_ROUTES: Routes = [
  {
    path: '',
    canActivate: [roleGuard('TUTEUR')],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'mes-campagnes' },
      { path: 'mes-campagnes', title: 'Mes campagnes et préférences', loadComponent: () => import('./mes-campagnes.component').then((m) => m.MesCampagnesComponent) },
      { path: 'mes-sujets', title: 'Mes sujets affectés', loadComponent: () => import('./mes-sujets.component').then((m) => m.MesSujetsComponent) },
      { path: 'mes-demandes', title: 'Mes demandes', loadComponent: () => import('./mes-demandes.component').then((m) => m.MesDemandesComponent) },
    ],
  },
];
