import { MenuItem } from 'primeng/api';
import { CodeRole, DelegationRecue } from '../core/models';

interface Groupe {
  libelle: string;
  roles: CodeRole[];
  icone: string;
  elements: MenuItem[];
}

/**
 * Menu global (spécifications § 3.2) : construit une seule fois puis filtré selon les rôles
 * de l'utilisateur connecté.
 */
const GROUPES: Groupe[] = [
  {
    libelle: 'Mon stage', roles: ['ETUDIANT'], icone: 'pi pi-briefcase',
    elements: [
      { label: 'Ma campagne de stage', icon: 'pi pi-calendar', routerLink: ['/etudiant/ma-campagne'] },
      { label: 'Mon sujet de stage', icon: 'pi pi-file-edit', routerLink: ['/etudiant/mon-sujet'] },
      { label: 'Suivi de mon dossier', icon: 'pi pi-list-check', routerLink: ['/etudiant/suivi-dossier'] },
      { label: 'Mon tuteur', icon: 'pi pi-user', routerLink: ['/etudiant/mon-tuteur'] },
      { label: 'Aide et contacts', icon: 'pi pi-question-circle', routerLink: ['/etudiant/aide'] },
    ],
  },
  {
    libelle: 'Espace tuteur', roles: ['TUTEUR'], icone: 'pi pi-users',
    elements: [
      { label: 'Mes campagnes et préférences', icon: 'pi pi-flag', routerLink: ['/tuteur/mes-campagnes'] },
      { label: 'Mes sujets affectés', icon: 'pi pi-check-square', routerLink: ['/tuteur/mes-sujets'] },
      { label: 'Mes demandes', icon: 'pi pi-arrow-right-arrow-left', routerLink: ['/tuteur/mes-demandes'] },
    ],
  },
  {
    libelle: 'Espace référent', roles: ['REFERENT_FORMATION'], icone: 'pi pi-id-card',
    elements: [
      { label: "Lien d'inscription", icon: 'pi pi-link', routerLink: ['/referent/lien-inscription'] },
      { label: "Demandes d'inscription", icon: 'pi pi-inbox', routerLink: ['/referent/demandes'] },
      { label: 'Étudiants de ma formation', icon: 'pi pi-users', routerLink: ['/referent/etudiants'] },
      { label: 'Historique des décisions', icon: 'pi pi-history', routerLink: ['/referent/historique'] },
    ],
  },
  {
    libelle: 'Pilotage', roles: ['RESPONSABLE_STAGE'], icone: 'pi pi-compass',
    elements: [
      { label: 'Campagnes de stage', icon: 'pi pi-calendar', routerLink: ['/pilotage/campagnes'] },
      { label: 'Sujets de la campagne', icon: 'pi pi-file', routerLink: ['/pilotage/sujets'] },
      { label: 'Tuteurs positionnés', icon: 'pi pi-users', routerLink: ['/pilotage/tuteurs-positionnes'] },
      { label: 'Affectation et calcul', icon: 'pi pi-sliders-h', routerLink: ['/pilotage/affectation'] },
      { label: 'Demandes de modification', icon: 'pi pi-arrow-right-arrow-left', routerLink: ['/pilotage/demandes'] },
      { label: 'Validation finale', icon: 'pi pi-verified', routerLink: ['/pilotage/validation-finale'] },
      { label: 'Étudiants et enseignants', icon: 'pi pi-address-book', routerLink: ['/pilotage/etudiants-enseignants'] },
      { label: 'Import des enseignants', icon: 'pi pi-upload', routerLink: ['/pilotage/import-enseignants'] },
      { label: 'Référentiels', icon: 'pi pi-database', routerLink: ['/pilotage/referentiels'] },
      { label: 'Bilans et indicateurs', icon: 'pi pi-chart-bar', routerLink: ['/pilotage/bilans'] },
      { label: 'Gestion des délégations', icon: 'pi pi-share-alt', routerLink: ['/pilotage/delegations'] },
    ],
  },
  {
    libelle: 'Administration', roles: ['ADMIN'], icone: 'pi pi-shield',
    elements: [
      { label: 'Utilisateurs et rôles', icon: 'pi pi-user-edit', routerLink: ['/admin/utilisateurs'] },
      { label: 'Import des enseignants', icon: 'pi pi-upload', routerLink: ['/admin/import-enseignants'] },
      { label: 'Formations et référents', icon: 'pi pi-sitemap', routerLink: ['/admin/formations'] },
      { label: "Journal d'audit", icon: 'pi pi-history', routerLink: ['/admin/journal-audit'] },
      { label: 'Paramètres', icon: 'pi pi-cog', routerLink: ['/admin/parametres'] },
    ],
  },
];

/** Écrans de pilotage accessibles par délégation (campagnes d'un autre responsable). */
const PILOTAGE_DELEGUE: MenuItem[] = [
  { label: 'Campagnes déléguées', icon: 'pi pi-calendar', routerLink: ['/pilotage/campagnes'] },
  { label: 'Sujets de la campagne', icon: 'pi pi-file', routerLink: ['/pilotage/sujets'] },
  { label: 'Tuteurs positionnés', icon: 'pi pi-users', routerLink: ['/pilotage/tuteurs-positionnes'] },
  { label: 'Affectation et calcul', icon: 'pi pi-sliders-h', routerLink: ['/pilotage/affectation'] },
  { label: 'Demandes de modification', icon: 'pi pi-arrow-right-arrow-left', routerLink: ['/pilotage/demandes'] },
  { label: 'Validation finale', icon: 'pi pi-verified', routerLink: ['/pilotage/validation-finale'] },
  { label: 'Bilans et indicateurs', icon: 'pi pi-chart-bar', routerLink: ['/pilotage/bilans'] },
];

export function construireMenu(roles: CodeRole[], delegations: DelegationRecue[] = []): MenuItem[] {
  const items: MenuItem[] = [{ label: 'Accueil', icon: 'pi pi-home', routerLink: ['/accueil'] }];
  for (const g of GROUPES) {
    if (!g.roles.some((r) => roles.includes(r))) continue;
    items.push({ label: g.libelle, icon: g.icone, expanded: true, items: g.elements });
  }
  // Délégataire sans rôle de responsable : accès aux seules campagnes déléguées
  if (delegations.length && !roles.includes('RESPONSABLE_STAGE')) {
    items.push({ label: 'Pilotage (délégation)', icon: 'pi pi-share-alt', expanded: true, items: PILOTAGE_DELEGUE });
  }
  return items;
}
