/** Libellés et types métier partagés (campagnes, sujets, affectation, préférences). */

export const STATUTS_CAMPAGNE = [
  'Initialisation',
  'Soumission ouverte',
  'Soumission clôturée',
  'Affectation lancée',
  'Validation des tuteurs',
  'Validation clôturée',
  'Validation finale',
  'Annulée',
];
export const STATUT_ANNULEE = 7;
export const STATUTS_SUJET = ['Brouillon', 'Soumis', 'Figé', 'Affecté', 'Validé'];
export const STATUTS_AFFECTATION = ['Proposée', 'Contestée', 'Validée', 'Remplacée'];
export const ORIGINES_AFFECTATION = ['', 'Automatique', 'Manuelle', 'Suite à une demande', 'Exceptionnelle (force majeure)'];
export const STATUTS_DEMANDE = ['En attente', 'Acceptée', 'Refusée'];
export const TYPES_DEMANDE = ['', 'Retrait', 'Autre sujet', 'Encadrer un sujet sans tuteur'];
export const ETATS_POSITIONNEMENT: Record<string, string> = {
  NON_POSITIONNE: 'Non positionné',
  RETIRE: 'Retiré par le responsable',
  BROUILLON: 'Brouillon',
  VALIDE: 'Validé',
  FIGE: 'Figé',
};
export const CHOIX: Record<string, string> = { S: 'Souhaité', I: 'Uniquement', N: 'Exclu' };
export const SOURCES: Record<string, string> = { SUJET: 'Sujet de stage', CAMPAGNE: 'Campagne', ETUDIANT: 'Étudiant' };
export const MODES: Record<string, string> = {
  EGAL: 'Égalité',
  HIERARCHIE: 'Hiérarchie',
  ZONE: 'Zone',
  INTERVALLE: 'Intervalle',
  TEXTE_NORMALISE: 'Texte normalisé',
};
export const TYPES_VALEUR: Record<string, string> = { REFERENTIEL: 'Référentiel', TEXTE: 'Texte', NOMBRE: 'Nombre', ZONE: 'Zone géographique' };

export type Severite = 'success' | 'info' | 'warn' | 'danger' | 'secondary' | 'contrast';

export function severiteCampagne(s: number): Severite {
  return s === 7 ? 'danger' : s === 6 ? 'success' : s === 0 ? 'secondary' : s >= 3 ? 'warn' : 'info';
}
export function severiteSujet(s: number): Severite {
  return (['secondary', 'info', 'contrast', 'warn', 'success'] as Severite[])[s] ?? 'secondary';
}
export function severiteDemande(s: number): Severite {
  return s === 0 ? 'warn' : s === 1 ? 'success' : 'danger';
}

/** Étapes du cycle de vie d'une campagne (p-steps). */
export const ETAPES_CAMPAGNE = STATUTS_CAMPAGNE.slice(0, 7).map((label) => ({ label }));

/** Étape à afficher : pour une campagne annulée, l'étape « Annulée » ajoutée après l'étape atteinte. */
export function etapeCampagne(statut: number, statutAvantAnnulation?: number | null): number {
  return statut === STATUT_ANNULEE ? (statutAvantAnnulation ?? 0) + 1 : statut;
}

/**
 * Étapes du cycle de vie à afficher : cycle normal, ou, pour une campagne annulée, les étapes franchies
 * suivies de l'étape « Annulée le JJ/MM/AAAA » (statut 7).
 */
export function etapesCampagne(statut: number, statutAvantAnnulation?: number | null, dateAnnulation?: string | null): { label: string }[] {
  if (statut !== STATUT_ANNULEE) return ETAPES_CAMPAGNE;
  const date = dateAnnulation ? ` le ${new Date(dateAnnulation).toLocaleDateString('fr-FR')}` : '';
  return [...ETAPES_CAMPAGNE.slice(0, (statutAvantAnnulation ?? 0) + 1), { label: `Annulée${date}` }];
}

/** Export CSV (séparateur « ; », compatible Excel). */
export function exporterCsv(nom: string, lignes: Record<string, unknown>[]): void {
  if (!lignes.length) return;
  const cles = Object.keys(lignes[0]);
  const echap = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [cles.join(';'), ...lignes.map((l) => cles.map((k) => echap(l[k])).join(';'))].join('\n');
  const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  a.click();
  URL.revokeObjectURL(url);
}

// ---------- Types ----------
export interface CampagneResume {
  idCampagne: number;
  titre: string;
  statut: number;
  idNiveauFormation: number;
  /** Couples (formation, niveau) de la campagne, niveau principal en tête. */
  idsNiveauxFormation?: number[];
  niveau: string;
  periode: string;
  periodeDebut?: string | null;
  periodeFin?: string | null;
  idPeriodeAcademique: number;
  dateDebut: string;
  dateFin: string | null;
  dateOuvertureSoumission: string;
  dateClotureSoumission: string;
  dateLancementAffectation: string | null;
  dateOuvertureValidationTuteurs: string | null;
  dateClotureValidationTuteurs: string | null;
  dateValidationFinale: string | null;
  dateAnnulation: string | null;
  motifAnnulation: string | null;
  statutAvantAnnulation: number | null;
  /** Campagne d'un autre responsable, accessible par délégation */
  deleguee?: boolean;
  responsable?: string;
  idDelegation?: number | null;
  droitsDelegues?: string[] | null;
  finDelegation?: string | null;
  nbSujets: number;
  nbBrouillons: number;
  nbTuteursValides: number;
  nbAffectes: number;
}

export interface ValeurProposee { valeurRef: number | null; valeurTexte: string | null; niveauZone: string | null; libelle: string; nbSujets: number }
export interface PreferenceSaisie {
  type: 'S' | 'I' | 'N';
  rang: number | null;
  valeurRef: number | null;
  valeurTexte: string | null;
  niveauZone: string | null;
  valeurMin: number | null;
  valeurMax: number | null;
}
export interface CriterePositionnement {
  idCritere: number;
  code: string;
  libelle: string;
  source: string;
  typeValeur: string;
  referentiel: string | null;
  modeComparaison: string;
  autoriseInclusion: boolean;
  autoriseExclusion: boolean;
  autoriseRang: boolean;
  nombreMaxChoix: number | null;
  poids: number;
  indifferent: boolean;
  preferences: PreferenceSaisie[];
  valeursProposees: ValeurProposee[];
  /** Critère porté par la campagne (niveau, formation…) : seules ces valeurs sont sélectionnables. */
  valeursCampagne?: number[] | null;
}
export interface Positionnement {
  campagne: { idCampagne: number; titre: string; statut: number };
  jeu: {
    idJeuPreferences: number;
    nombreMaxSujets: number;
    dateDebutDisponibilite: string | null;
    dateFinDisponibilite: string | null;
    dateValidation: string | null;
    dateFigeage: string | null;
  } | null;
  modifiable: boolean;
  criteres: CriterePositionnement[];
}

export interface Critere {
  id: number;
  code: string;
  libelle: string;
  source: string;
  champ: string;
  typeValeur: string;
  referentiel: string | null;
  modeComparaison: string;
  autoriseInclusion: boolean;
  autoriseExclusion: boolean;
  autoriseRang: boolean;
  nombreMaxChoix: number | null;
  poidsParDefaut: number;
  estActif: boolean;
  nbPreferences: number;
}
export interface ChampEligible { champ: string; source: string; libelle: string; typeValeur: string; referentiel: string | null; modes: string[] }

export interface Solution {
  id: string;
  type: 'REAFFECTATION' | 'ECHANGE' | 'DEROGATION' | 'LIBERATION';
  groupe?: 'RECOMMANDEE' | 'AUTRE' | 'LIBERATION';
  description: string;
  changements: { idSujet: number; idEnseignant: string; titre: string; tuteur: string; score: number; derogation: boolean }[];
  deltaScore: number;
  depassements: number;
}

export interface SujetEtudiant {
  idSujet: number;
  codeSujet: string;
  idCampagne: number;
  titre: string;
  description: string;
  nomEntreprise: string;
  emailEntreprise: string;
  telephoneEntreprise: string;
  adresseEntreprise: string | null;
  codePostalEntreprise: string | null;
  villeEntreprise: string | null;
  codePaysEntreprise: string | null;
  idSecteurActivite: number;
  idTypeStage: number;
  idDomaine: number;
  idSousDomaine: number | null;
  lieuAdresse: string;
  lieuCodePostal: string;
  lieuDepartement: string | null;
  lieuVille: string;
  lieuCodePays: string;
  nomReferentEntreprise: string | null;
  emailReferentEntreprise: string | null;
  telephoneReferentEntreprise: string | null;
  dateDebutStage: string;
  dateFinStage: string;
  nombreStagiaires: number;
  statut: number;
  monNumero: number;
  jeSuisConfirme: boolean;
  stagiaires: { numero: number; nom: string; email: string; confirme: boolean }[];
}

/** Accueil : compteurs d'actions en attente (clé = compteur de la tuile) et campagne mise en avant. */
export interface TableauDeBord {
  compteurs: Record<string, number>;
  campagne: { idCampagne: number; titre: string; statut: number; echeance: string | null; lien: string; statutSujet: number | null; tuteur: string | null } | null;
}

export interface NotificationApp {
  idNotification: string;
  typeNotification: string;
  titre: string;
  message: string;
  idCampagne: number | null;
  dateCreation: string;
  dateLecture: string | null;
}

/** Droit d'agir sur une campagne : toujours pour son responsable, selon les droits délégués sinon. */
export type DroitDelegue = 'CONSULTER' | 'GERER_CAMPAGNE' | 'GERER_SUJETS' | 'AFFECTATION' | 'DEMANDES' | 'VALIDATION_FINALE';
export function peut(c: CampagneResume | null | undefined, droit: DroitDelegue | 'PROPRIETAIRE'): boolean {
  if (!c) return false;
  if (!c.deleguee) return true;
  return droit !== 'PROPRIETAIRE' && (droit === 'CONSULTER' || !!c.droitsDelegues?.includes(droit));
}

export interface Delegation {
  idDelegation: number; idDelegataire: string; delegataire: string; emailDelegataire: string;
  dateDebut: string; dateFin: string; droits: string[]; statut: string;
  etat: 'ACTIVE' | 'A_VENIR' | 'EXPIREE' | 'SUSPENDUE' | 'REVOQUEE';
  motif: string | null; dateCreation: string; dateRevocation: string | null;
  campagnes: { idCampagne: number; titre: string; statut: number }[]; nbActions: number;
}
export const ETATS_DELEGATION: Record<string, string> = { ACTIVE: 'Active', A_VENIR: 'À venir', EXPIREE: 'Expirée', SUSPENDUE: 'Suspendue', REVOQUEE: 'Révoquée' };
export function severiteDelegation(e: string): Severite {
  return e === 'ACTIVE' ? 'success' : e === 'A_VENIR' ? 'info' : e === 'SUSPENDUE' ? 'warn' : e === 'REVOQUEE' ? 'danger' : 'secondary';
}
