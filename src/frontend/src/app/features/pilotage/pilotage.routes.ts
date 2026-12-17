import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards';

export const PILOTAGE_ROUTES: Routes = [
  {
    path: '',
    canActivate: [roleGuard('RESPONSABLE_STAGE')],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'campagnes' },
      { path: 'campagnes', title: 'Campagnes de stage', loadComponent: () => import('./campagnes.component').then((m) => m.CampagnesComponent) },
      { path: 'sujets', title: 'Sujets de la campagne', loadComponent: () => import('./sujets-campagne.component').then((m) => m.SujetsCampagneComponent) },
      { path: 'tuteurs-positionnes', title: 'Tuteurs positionnés', loadComponent: () => import('./tuteurs-positionnes.component').then((m) => m.TuteursPositionnesComponent) },
      { path: 'affectation', title: 'Affectation et calcul', loadComponent: () => import('./affectation.component').then((m) => m.AffectationComponent) },
      { path: 'demandes', title: 'Demandes de modification', loadComponent: () => import('./demandes-modification.component').then((m) => m.DemandesModificationComponent) },
      { path: 'validation-finale', title: 'Validation finale', loadComponent: () => import('./validation-finale.component').then((m) => m.ValidationFinaleComponent) },
      { path: 'etudiants-enseignants', title: 'Étudiants et enseignants', loadComponent: () => import('./personnes.component').then((m) => m.PersonnesComponent) },
      { path: 'referentiels', title: 'Référentiels', loadComponent: () => import('./referentiels.component').then((m) => m.ReferentielsComponent) },
      { path: 'bilans', title: 'Bilans et indicateurs', loadComponent: () => import('./bilans.component').then((m) => m.BilansComponent) },
      {
        path: 'import-enseignants',
        title: 'Import des enseignants',
        loadComponent: () => import('../admin/import-enseignants/import-enseignants.component').then((m) => m.ImportEnseignantsComponent),
      },
    ],
  },
];
