import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { silencieux } from './chargement';
import { TableauDeBord, CampagneResume, ChampEligible, Critere, NotificationApp, Positionnement, PreferenceSaisie, Solution, SujetEtudiant, ValeurProposee, Delegation,
} from './metier';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Accès à l'API métier : référentiels, pilotage, tuteur, étudiant et notifications. */
@Injectable({ providedIn: 'root' })
export class MetierApiService {
  private readonly http = inject(HttpClient);
  private readonly api = environment.apiUrl;

  // ---------- Référentiels ----------
  referentiel(nom: 'secteurs' | 'types-stage' | 'domaines' | 'periodes'): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/referentiels/${nom}`);
  }
  creerReferentiel(nom: string, d: Ligne): Observable<Ligne> {
    return this.http.post<Ligne>(`${this.api}/referentiels/${nom}`, d);
  }
  modifierReferentiel(nom: string, id: number, d: Ligne): Observable<Ligne> {
    return this.http.patch<Ligne>(`${this.api}/referentiels/${nom}/${id}`, d);
  }
  criteres(): Observable<Critere[]> {
    return this.http.get<Critere[]>(`${this.api}/referentiels/criteres`);
  }
  champsEligibles(): Observable<ChampEligible[]> {
    return this.http.get<ChampEligible[]>(`${this.api}/referentiels/criteres/champs`);
  }
  valeursCritere(id: number): Observable<ValeurProposee[]> {
    return this.http.get<ValeurProposee[]>(`${this.api}/referentiels/criteres/${id}/valeurs`);
  }
  creerCritere(d: Ligne): Observable<Ligne> {
    return this.http.post<Ligne>(`${this.api}/referentiels/criteres`, d);
  }
  modifierCritere(id: number, d: Ligne): Observable<Ligne> {
    return this.http.patch<Ligne>(`${this.api}/referentiels/criteres/${id}`, d);
  }
  supprimerCritere(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.api}/referentiels/criteres/${id}`);
  }

  // ---------- Pilotage (responsable de stage) ----------
  optionsCampagne(): Observable<{ niveaux: Ligne[]; periodes: Ligne[] }> {
    return this.http.get<{ niveaux: Ligne[]; periodes: Ligne[] }>(`${this.api}/pilotage/options`);
  }
  campagnes(): Observable<CampagneResume[]> {
    return this.http.get<CampagneResume[]>(`${this.api}/pilotage/campagnes`);
  }
  creerCampagne(d: Ligne): Observable<Ligne> {
    return this.http.post<Ligne>(`${this.api}/pilotage/campagnes`, d);
  }
  modifierCampagne(id: number, d: Ligne): Observable<Ligne> {
    return this.http.patch<Ligne>(`${this.api}/pilotage/campagnes/${id}`, d);
  }
  supprimerCampagne(id: number): Observable<Ligne> {
    return this.http.delete<Ligne>(`${this.api}/pilotage/campagnes/${id}`);
  }
  annulerCampagne(id: number, motif: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/pilotage/campagnes/${id}/annuler`, { motif });
  }
  rouvrirValidation(id: number, dateClotureValidationTuteurs: Date): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/pilotage/campagnes/${id}/rouvrir-validation`, { dateClotureValidationTuteurs });
  }
  phaseSuivante(id: number): Observable<{ statut: number; libelle: string }> {
    return this.http.post<{ statut: number; libelle: string }>(`${this.api}/pilotage/campagnes/${id}/phase-suivante`, {});
  }
  sujetsCampagne(id: number): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/pilotage/campagnes/${id}/sujets`);
  }
  sujetCampagne(id: number, idSujet: number): Observable<Ligne> {
    return this.http.get<Ligne>(`${this.api}/pilotage/campagnes/${id}/sujets/${idSujet}`);
  }
  modifierSujetCampagne(id: number, idSujet: number, d: Ligne): Observable<{ sujet: Ligne; message: string }> {
    return this.http.put<{ sujet: Ligne; message: string }>(`${this.api}/pilotage/campagnes/${id}/sujets/${idSujet}`, d);
  }
  preferencesTuteur(id: number, idJeu: number): Observable<Ligne> {
    return this.http.get<Ligne>(`${this.api}/pilotage/campagnes/${id}/tuteurs/${idJeu}/preferences`);
  }
  tuteursCampagne(id: number): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/pilotage/campagnes/${id}/tuteurs`);
  }
  regles(id: number): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/pilotage/campagnes/${id}/regles`);
  }
  enregistrerRegles(id: number, d: { idRegle: number; poids: number; estActif: boolean }[]): Observable<Ligne> {
    return this.http.put<Ligne>(`${this.api}/pilotage/campagnes/${id}/regles`, d);
  }
  lancerCalcul(id: number): Observable<{ execution: Ligne; nonAffectes: { idSujet: number; motif: string }[] }> {
    return this.http.post<{ execution: Ligne; nonAffectes: { idSujet: number; motif: string }[] }>(`${this.api}/pilotage/campagnes/${id}/calcul`, {});
  }
  affectations(id: number): Observable<{ statut: number; execution: Ligne | null; affectations: Ligne[]; nonAffectes: Ligne[]; tuteurs: Ligne[] }> {
    return this.http.get<{ statut: number; execution: Ligne | null; affectations: Ligne[]; nonAffectes: Ligne[]; tuteurs: Ligne[] }>(`${this.api}/pilotage/campagnes/${id}/affectations`);
  }
  candidats(id: number, idSujet: number): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/pilotage/campagnes/${id}/sujets/${idSujet}/candidats`);
  }
  ajouterSujetExceptionnel(id: number, d: Ligne): Observable<{ sujet: Ligne; message: string }> {
    return this.http.post<{ sujet: Ligne; message: string }>(`${this.api}/pilotage/campagnes/${id}/sujets`, d);
  }
  etudiantsSansSujet(id: number): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/pilotage/campagnes/${id}/etudiants-sans-sujet`);
  }
  retirerTuteur(id: number, idJeu: number, d: { motif: string; idRemplacant: string | null; motifDerogation: string | null }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/pilotage/campagnes/${id}/tuteurs/${idJeu}/retirer`, d);
  }
  reintegrerTuteur(id: number, idJeu: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/pilotage/campagnes/${id}/tuteurs/${idJeu}/reintegrer`, {});
  }
  tuteursDisponibles(id: number): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/pilotage/campagnes/${id}/tuteurs-disponibles`);
  }
  affecterManuellement(id: number, d: { idSujet: number; idEnseignant: string; motifDerogation: string | null; motifExceptionnel?: string | null }): Observable<Ligne> {
    return this.http.post<Ligne>(`${this.api}/pilotage/campagnes/${id}/affectations`, d);
  }
  demandesCampagne(id: number): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/pilotage/campagnes/${id}/demandes`);
  }
  solutions(id: number, idDemande: number): Observable<Solution[]> {
    return this.http.get<Solution[]>(`${this.api}/pilotage/campagnes/${id}/demandes/${idDemande}/solutions`);
  }
  accepterDemande(id: number, idDemande: number, idSolution: string, commentaire: string): Observable<Ligne> {
    return this.http.post<Ligne>(`${this.api}/pilotage/campagnes/${id}/demandes/${idDemande}/accepter`, { idSolution, commentaire });
  }
  refuserDemande(id: number, idDemande: number, commentaire: string): Observable<Ligne> {
    return this.http.post<Ligne>(`${this.api}/pilotage/campagnes/${id}/demandes/${idDemande}/refuser`, { commentaire });
  }
  controlesValidation(id: number): Observable<Ligne> {
    return this.http.get<Ligne>(`${this.api}/pilotage/campagnes/${id}/validation`);
  }
  validationFinale(id: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/pilotage/campagnes/${id}/validation-finale`, {});
  }
  bilan(id: number): Observable<{ campagne: Ligne; indicateurs: Ligne; charges: Ligne[] }> {
    return this.http.get<{ campagne: Ligne; indicateurs: Ligne; charges: Ligne[] }>(`${this.api}/pilotage/campagnes/${id}/bilan`);
  }
  ficheEtudiant(portee: 'pilotage' | 'referent', id: string): Observable<Ligne> {
    return this.http.get<Ligne>(portee === 'referent' ? `${this.api}/referent/etudiants/${id}/fiche` : `${this.api}/pilotage/etudiants/${id}`);
  }
  modifierEtudiant(portee: 'pilotage' | 'referent', id: string, d: Ligne): Observable<Ligne> {
    return this.http.put<Ligne>(`${this.api}/${portee}/etudiants/${id}`, d);
  }
  ficheEnseignant(id: string): Observable<Ligne> {
    return this.http.get<Ligne>(`${this.api}/pilotage/enseignants/${id}`);
  }
  modifierEnseignant(id: string, d: Ligne): Observable<Ligne> {
    return this.http.put<Ligne>(`${this.api}/pilotage/enseignants/${id}`, d);
  }
  personnes(): Observable<{ enseignants: Ligne[]; etudiants: Ligne[]; periodes: Ligne[]; formations: Ligne[] }> {
    return this.http.get<{ enseignants: Ligne[]; etudiants: Ligne[]; periodes: Ligne[]; formations: Ligne[] }>(`${this.api}/pilotage/personnes`);
  }

  // ---------- Tuteur ----------
  campagnesTuteur(): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/tuteur/campagnes`);
  }
  sePositionner(id: number, d: Ligne): Observable<Ligne> {
    return this.http.post<Ligne>(`${this.api}/tuteur/campagnes/${id}/positionnement`, d);
  }
  positionnement(id: number): Observable<Positionnement> {
    return this.http.get<Positionnement>(`${this.api}/tuteur/campagnes/${id}/positionnement`);
  }
  modifierCapacite(id: number, d: Ligne): Observable<Ligne> {
    return this.http.put<Ligne>(`${this.api}/tuteur/campagnes/${id}/positionnement`, d);
  }
  enregistrerCritere(id: number, idCritere: number, indifferent: boolean, valeurs: PreferenceSaisie[]): Observable<Ligne> {
    return this.http.put<Ligne>(`${this.api}/tuteur/campagnes/${id}/positionnement/criteres/${idCritere}`, { indifferent, valeurs });
  }
  validerPositionnement(id: number): Observable<Ligne> {
    return this.http.post<Ligne>(`${this.api}/tuteur/campagnes/${id}/positionnement/valider`, {});
  }
  entrepriseSujetPilotage(idCampagne: number, idSujet: number): Observable<Ligne> {
    return this.http.get<Ligne>(`${this.api}/pilotage/campagnes/${idCampagne}/sujets/${idSujet}/entreprise`);
  }
  entrepriseSujetTuteur(idSujet: number): Observable<Ligne> {
    return this.http.get<Ligne>(`${this.api}/tuteur/sujets/${idSujet}/entreprise`);
  }
  proposerSujet(idSujet: number, motif: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/tuteur/sujets/${idSujet}/proposer`, { motif });
  }
  sujetsAffectes(id: number, fond = false): Observable<{ campagne: Ligne; mesSujets: Ligne[]; toutes: Ligne[]; libres?: Ligne[] }> {
    return this.http.get<{ campagne: Ligne; mesSujets: Ligne[]; toutes: Ligne[]; libres?: Ligne[] }>(`${this.api}/tuteur/campagnes/${id}/sujets-affectes`, { context: silencieux(fond) });
  }
  contester(idAffectation: number, d: { typeDemande: 1 | 2; idSujetDemande: number | null; motif: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/tuteur/affectations/${idAffectation}/contester`, d);
  }
  mesDemandes(): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/tuteur/demandes`);
  }

  // ---------- Étudiant ----------
  niveauEtudiant(): Observable<Ligne> {
    return this.http.get<Ligne>(`${this.api}/etudiant/niveau`);
  }
  demanderChangementNiveau(idNiveauFormation: number, commentaire: string | null): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/etudiant/niveau/demandes`, { idNiveauFormation, commentaire });
  }
  annulerChangementNiveau(id: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/etudiant/niveau/demandes/${id}/annuler`, {});
  }
  campagnesEtudiant(): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/etudiant/campagnes`);
  }
  referentielsEtudiant(): Observable<{ types: Ligne[]; domaines: Ligne[]; secteurs: Ligne[] }> {
    return this.http.get<{ types: Ligne[]; domaines: Ligne[]; secteurs: Ligne[] }>(`${this.api}/etudiant/referentiels`);
  }
  monSujet(idCampagne: number, fond = false): Observable<{ campagne: Ligne; sujet: SujetEtudiant | null }> {
    return this.http.get<{ campagne: Ligne; sujet: SujetEtudiant | null }>(`${this.api}/etudiant/campagnes/${idCampagne}/sujet`, { context: silencieux(fond) });
  }
  deposerSujet(idCampagne: number, d: Ligne): Observable<SujetEtudiant> {
    return this.http.post<SujetEtudiant>(`${this.api}/etudiant/campagnes/${idCampagne}/sujet`, d);
  }
  modifierSujet(idSujet: number, d: Ligne): Observable<SujetEtudiant> {
    return this.http.put<SujetEtudiant>(`${this.api}/etudiant/sujets/${idSujet}`, d);
  }
  soumettreSujet(idSujet: number): Observable<SujetEtudiant> {
    return this.http.post<SujetEtudiant>(`${this.api}/etudiant/sujets/${idSujet}/soumettre`, {});
  }
  rattacher(idCampagne: number, code: string): Observable<SujetEtudiant> {
    return this.http.post<SujetEtudiant>(`${this.api}/etudiant/campagnes/${idCampagne}/rattacher`, { code });
  }
  supprimerSujet(idSujet: number, binome = false): Observable<Ligne> {
    return this.http.delete<Ligne>(`${this.api}/etudiant/sujets/${idSujet}`, { params: binome ? { binome: '1' } : {} });
  }
  monTuteur(idCampagne: number): Observable<{ publie: boolean; tuteur: Ligne | null }> {
    return this.http.get<{ publie: boolean; tuteur: Ligne | null }>(`${this.api}/etudiant/campagnes/${idCampagne}/tuteur`);
  }
  aide(): Observable<{ responsables: Ligne[]; referents: Ligne[] }> {
    return this.http.get<{ responsables: Ligne[]; referents: Ligne[] }>(`${this.api}/etudiant/aide`);
  }

  // ---------- Accueil ----------
  tableauDeBord(): Observable<TableauDeBord> {
    return this.http.get<TableauDeBord>(`${this.api}/me/tableau-de-bord`, { context: silencieux() });
  }

  // ---------- Notifications ----------
  notifications(): Observable<{ nonLues: number; notifications: NotificationApp[] }> {
    return this.http.get<{ nonLues: number; notifications: NotificationApp[] }>(`${this.api}/notifications`, { context: silencieux() });
  }
  marquerLues(): Observable<Ligne> {
    return this.http.post<Ligne>(`${this.api}/notifications/lues`, {});
  }

  // ---------- Délégations (responsable de stage) ----------
  delegations(): Observable<Delegation[]> {
    return this.http.get<Delegation[]>(`${this.api}/delegations`);
  }
  droitsDelegables(): Observable<{ code: string; libelle: string; obligatoire: boolean }[]> {
    return this.http.get<{ code: string; libelle: string; obligatoire: boolean }[]>(`${this.api}/delegations/droits`);
  }
  delegatairesEligibles(): Observable<{ id: string; nom: string; email: string; roles: string[] }[]> {
    return this.http.get<{ id: string; nom: string; email: string; roles: string[] }[]>(`${this.api}/delegations/eligibles`);
  }
  creerDelegation(d: Ligne): Observable<{ idDelegation: number }> {
    return this.http.post<{ idDelegation: number }>(`${this.api}/delegations`, d);
  }
  modifierDelegation(id: number, d: Ligne): Observable<{ message: string }> {
    return this.http.put<{ message: string }>(`${this.api}/delegations/${id}`, d);
  }
  actionDelegation(id: number, action: 'suspendre' | 'reactiver' | 'revoquer'): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.api}/delegations/${id}/${action}`, {});
  }
  journalDelegation(id: number): Observable<Ligne[]> {
    return this.http.get<Ligne[]>(`${this.api}/delegations/${id}/journal`);
  }

}
