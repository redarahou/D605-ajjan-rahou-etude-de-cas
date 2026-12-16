import { MenuItem } from 'primeng/api';
import { CodeRole } from '../core/models';

interface Groupe {
  libelle: string;
  roles: CodeRole[];
  icone: string;
  elements: MenuItem[];
}

const aVenir = (ecran: string) => ['/a-venir', ecran];

/**
 * Menu global (spécifications § 3.2) : construit une seule fois puis filtré selon les rôles
 * de l'utilisateur connecté. Les écrans non encore réalisés mènent à une page « à venir ».
 */
const GROUPES: Groupe[] = [
  {
    libelle: 'Mon stage', roles: ['ETUDIANT'], icone: 'pi pi-briefcase',
    elements: [
      { label: 'Ma campagne de stage', icon: 'pi pi-calendar', routerLink: aVenir('ma-campagne') },
      { label: 'Mon sujet de stage', icon: 'pi pi-file-edit', routerLink: aVenir('mon-sujet') },
      { label: 'Suivi de mon dossier', icon: 'pi pi-list-check', routerLink: aVenir('suivi-dossier') },
      { label: 'Mon tuteur', icon: 'pi pi-user', routerLink: aVenir('mon-tuteur') },
      { label: 'Aide et contacts', icon: 'pi pi-question-circle', routerLink: aVenir('aide') },
    ],
  },
  {
    libelle: 'Espace tuteur', roles: ['TUTEUR'], icone: 'pi pi-users',
    elements: [
      { label: 'Mes campagnes et préférences', icon: 'pi pi-flag', routerLink: aVenir('mes-campagnes') },
      { label: 'Mes sujets affectés', icon: 'pi pi-check-square', routerLink: aVenir('mes-sujets') },
      { label: 'Mes demandes', icon: 'pi pi-arrow-right-arrow-left', routerLink: aVenir('mes-demandes') },
    ],
  },
  {
    libelle: 'Espace référent', roles: ['REFERENT_FORMATION'], icone: 'pi pi-id-card',
    elements: [
      { label: "Demandes d'inscription", icon: 'pi pi-inbox', routerLink: aVenir('demandes-inscription') },
      { label: 'Étudiants de ma formation', icon: 'pi pi-users', routerLink: aVenir('etudiants-formation') },
      { label: 'Historique des décisions', icon: 'pi pi-history', routerLink: aVenir('historique-decisions') },
    ],
  },
  {
    libelle: 'Pilotage', roles: ['RESPONSABLE_STAGE'], icone: 'pi pi-compass',
    elements: [
      { label: 'Campagnes de stage', icon: 'pi pi-calendar', routerLink: aVenir('campagnes') },
      { label: 'Sujets de la campagne', icon: 'pi pi-file', routerLink: aVenir('sujets') },
      { label: 'Tuteurs positionnés', icon: 'pi pi-users', routerLink: aVenir('tuteurs-positionnes') },
      { label: 'Affectation et calcul', icon: 'pi pi-sliders-h', routerLink: aVenir('affectation') },
      { label: 'Demandes de modification', icon: 'pi pi-arrow-right-arrow-left', routerLink: aVenir('demandes-modification') },
      { label: 'Validation finale', icon: 'pi pi-verified', routerLink: aVenir('validation-finale') },
      { label: 'Étudiants et enseignants', icon: 'pi pi-address-book', routerLink: aVenir('etudiants-enseignants') },
      { label: 'Import des enseignants', icon: 'pi pi-upload', routerLink: ['/pilotage/import-enseignants'] },
      { label: 'Référentiels', icon: 'pi pi-database', routerLink: aVenir('referentiels') },
      { label: 'Bilans et indicateurs', icon: 'pi pi-chart-bar', routerLink: aVenir('bilans') },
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

export function construireMenu(roles: CodeRole[]): MenuItem[] {
  const items: MenuItem[] = [{ label: 'Accueil', icon: 'pi pi-home', routerLink: ['/accueil'] }];
  for (const g of GROUPES) {
    if (!g.roles.some((r) => roles.includes(r))) continue;
    items.push({ label: g.libelle, icon: g.icone, expanded: true, items: g.elements });
  }
  return items;
}
