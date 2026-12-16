export type CodeRole = 'ADMIN' | 'RESPONSABLE_STAGE' | 'TUTEUR' | 'REFERENT_FORMATION' | 'ETUDIANT';

export const ROLES: { code: CodeRole; libelle: string; couleur: string }[] = [
  { code: 'ADMIN', libelle: 'Administrateur', couleur: '#dc2626' },
  { code: 'RESPONSABLE_STAGE', libelle: 'Responsable de stage', couleur: '#ea580c' },
  { code: 'TUTEUR', libelle: 'Enseignant tuteur', couleur: '#0284c7' },
  { code: 'REFERENT_FORMATION', libelle: 'Référent de formation', couleur: '#4f46e5' },
  { code: 'ETUDIANT', libelle: 'Étudiant', couleur: '#64748b' },
];

export const libelleRole = (code: string): string => ROLES.find((r) => r.code === code)?.libelle ?? code;

export interface Moi {
  id: string;
  email: string;
  prenom: string;
  nom: string;
  roles: CodeRole[];
}

export interface Utilisateur {
  id: string;
  email: string;
  prenom: string;
  nom: string;
  telephone: string | null;
  estActif: boolean;
  dateCreation: string;
  dateDerniereConnexion: string | null;
  roles: CodeRole[];
  departement: string | null;
  bureau: string | null;
  referentDe: { idFormation: number; formation: string; dateDebut: string; dateFin: string | null }[];
}

export interface UtilisateurSaisie {
  email?: string;
  prenom: string;
  nom: string;
  telephone?: string | null;
  estActif?: boolean;
  roles: CodeRole[];
  departement?: string | null;
  bureau?: string | null;
}

export interface Niveau { idNiveauFormation: number; code: string; libelle: string }
export interface Referent { idEnseignant: string; nom: string; email: string; dateDebut: string; dateFin: string | null }
export interface Formation { idFormation: number; code: string; libelle: string; niveaux: Niveau[]; referents: Referent[] }
export interface EnseignantResume { idEnseignant: string; nom: string; email: string; departement: string | null }

export interface LigneImport {
  numeroLigne: number;
  nom: string;
  prenom: string;
  email: string;
  departement?: string | null;
  bureau?: string | null;
}
export interface OptionsImport { attribuerRoleTuteur: boolean; envoyerInvitation: boolean; mettreAJourExistants: boolean }
export interface LigneAnalysee extends LigneImport { statut: 'A_CREER' | 'EXISTANT' | 'REJETEE'; motif?: string }
export interface Verification { synthese: { aCreer: number; existants: number; rejetees: number }; lignes: LigneAnalysee[] }
export interface ResultatImport {
  crees: number;
  misAJour: number;
  ignores: number;
  rejetees: { numeroLigne: number; email: string; motif: string }[];
}

export interface LigneAudit {
  idJournal: string;
  dateAction: string;
  utilisateur: string;
  codeAction: 'INSERT' | 'UPDATE' | 'DELETE';
  nomEntite: string;
  idEntite: string;
  idCampagne: number | null;
  anciennesValeurs: unknown;
  nouvellesValeurs: unknown;
}
export interface PageAudit { total: number; entites: string[]; lignes: LigneAudit[] }
