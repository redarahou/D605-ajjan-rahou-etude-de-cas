import { MenuItem } from 'primeng/api';
import { CodeRole, DelegationRecue } from '../core/models';

interface Groupe {
  libelle: string;
  roles: CodeRole[];
  icone: string;
  /** Couleur de l'espace (menu latéral, tuiles et en-tête mobile) */
  couleur: string;
  /** Préfixe des routes de l'espace (en-tête mobile) */
  prefixe: string;
  elements: MenuItem[];
}

/** Tuile de l'accueil sur téléphone : libellé court et compteur d'actions en attente. */
export interface Tuile { label: string; icon: string; lien: string; compteur?: string }
export interface EspaceTuiles { libelle: string; icone: string; couleur: string; tuiles: Tuile[] }

/**
 * Menu global (spécifications § 3.2) : construit une seule fois puis filtré selon les rôles
 * de l'utilisateur connecté.
 */
const GROUPES: Groupe[] = [
  {
    libelle: 'Mon stage', couleur: '#0d9488', prefixe: '/etudiant', roles: ['ETUDIANT'], icone: 'pi pi-briefcase',
    elements: [
      { label: 'Ma campagne de stage', icon: 'pi pi-calendar', routerLink: ['/etudiant/ma-campagne'] },
      { label: 'Mon sujet de stage', icon: 'pi pi-file-edit', routerLink: ['/etudiant/mon-sujet'] },
      { label: 'Suivi de mon dossier', icon: 'pi pi-list-check', routerLink: ['/etudiant/suivi-dossier'] },
      { label: 'Mon tuteur', icon: 'pi pi-user', routerLink: ['/etudiant/mon-tuteur'] },
      { label: 'Aide et contacts', icon: 'pi pi-question-circle', routerLink: ['/etudiant/aide'] },
    ],
  },
  {
    libelle: 'Espace tuteur', couleur: '#2563eb', prefixe: '/tuteur', roles: ['TUTEUR'], icone: 'pi pi-users',
    elements: [
      { label: 'Mes campagnes et préférences', icon: 'pi pi-flag', routerLink: ['/tuteur/mes-campagnes'] },
      { label: 'Mes sujets affectés', icon: 'pi pi-check-square', routerLink: ['/tuteur/mes-sujets'] },
      { label: 'Mes demandes', icon: 'pi pi-arrow-right-arrow-left', routerLink: ['/tuteur/mes-demandes'] },
    ],
  },
  {
    libelle: 'Espace référent', couleur: '#7c3aed', prefixe: '/referent', roles: ['REFERENT_FORMATION'], icone: 'pi pi-id-card',
    elements: [
      { label: "Lien d'inscription", icon: 'pi pi-link', routerLink: ['/referent/lien-inscription'] },
      { label: "Demandes d'inscription", icon: 'pi pi-inbox', routerLink: ['/referent/demandes'] },
      { label: 'Étudiants de ma formation', icon: 'pi pi-users', routerLink: ['/referent/etudiants'] },
      { label: 'Historique des décisions', icon: 'pi pi-history', routerLink: ['/referent/historique'] },
    ],
  },
  {
    libelle: 'Pilotage', couleur: '#16a34a', prefixe: '/pilotage', roles: ['RESPONSABLE_STAGE'], icone: 'pi pi-compass',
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
    libelle: 'Administration', couleur: '#475569', prefixe: '/admin', roles: ['ADMIN'], icone: 'pi pi-shield',
    elements: [
      { label: 'Utilisateurs et rôles', icon: 'pi pi-user-edit', routerLink: ['/admin/utilisateurs'] },
      { label: 'Import des enseignants', icon: 'pi pi-upload', routerLink: ['/admin/import-enseignants'] },
      { label: 'Formations et référents', icon: 'pi pi-sitemap', routerLink: ['/admin/formations'] },
      { label: "Journal d'audit", icon: 'pi pi-history', routerLink: ['/admin/journal-audit'] },
      { label: 'Paramètres', icon: 'pi pi-cog', routerLink: ['/admin/parametres'] },
    ],
  },
];

/** Libellés courts des tuiles et compteur d'actions en attente (clé = libellé du menu). */
const TUILES: Record<string, { court: string; compteur?: string }> = {
  "Ma campagne de stage": { court: "Ma campagne" },
  "Mon sujet de stage": { court: "Mon sujet" },
  "Suivi de mon dossier": { court: "Suivi du dossier" },
  "Mes campagnes et préférences": { court: "Campagnes et préférences" },
  "Mes sujets affectés": { court: "Sujets affectés", compteur: 'tuteur.sujets' },
  "Mes demandes": { court: "Mes demandes", compteur: 'tuteur.demandes' },
  "Étudiants de ma formation": { court: "Étudiants" },
  "Historique des décisions": { court: "Historique" },
  "Campagnes de stage": { court: "Campagnes" },
  "Sujets de la campagne": { court: "Sujets" },
  "Demandes de modification": { court: "Demandes de modif.", compteur: 'pilotage.demandes' },
  "Import des enseignants": { court: "Import enseignants" },
  "Bilans et indicateurs": { court: "Bilans" },
  "Gestion des délégations": { court: "Délégations" },
  "Utilisateurs et rôles": { court: "Utilisateurs" },
  "Formations et référents": { court: "Formations" },
  "Demandes d'inscription": { court: "Demandes", compteur: 'referent.demandes' },
};

/** Accueil sur téléphone : un bloc de tuiles par espace accessible. */
export function construireTuiles(roles: CodeRole[], delegations: DelegationRecue[] = []): EspaceTuiles[] {
  const vers = (e: MenuItem): Tuile => ({ label: TUILES[e.label!]?.court ?? e.label!, icon: e.icon!,
    lien: (e.routerLink as string[])[0], compteur: TUILES[e.label!]?.compteur });
  const l: EspaceTuiles[] = GROUPES.filter((g) => g.roles.some((r) => roles.includes(r)))
    .map((g) => ({ libelle: g.libelle, icone: g.icone, couleur: g.couleur, tuiles: g.elements.map(vers) }));
  if (delegations.length && !roles.includes('RESPONSABLE_STAGE')) {
    l.push({ libelle: 'Pilotage (délégation)', icone: 'pi pi-share-alt', couleur: '#0284c7', tuiles: PILOTAGE_DELEGUE.map(vers) });
  }
  return l;
}

/** Espace d'une URL (en-tête coloré sur téléphone). */
export function espaceDeUrl(url: string): { libelle: string; couleur: string } | null {
  if (url.startsWith('/mon-compte')) return { libelle: 'Mon compte', couleur: '#4338ca' };
  if (url.startsWith('/notifications')) return { libelle: 'Notifications', couleur: '#4338ca' };
  const g = GROUPES.find((x) => url.startsWith(x.prefixe + '/'));
  return g ? { libelle: g.libelle, couleur: g.couleur } : null;
}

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
