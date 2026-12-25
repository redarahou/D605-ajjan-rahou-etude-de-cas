import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { DemandeInscription, DemandeInscriptionSaisie, EtudiantFormation, FormationPublique, Moi } from './models';

/** API publique (visiteur), espace référent et compte de l'utilisateur connecté. */
@Injectable({ providedIn: 'root' })
export class InscriptionApiService {
  private readonly http = inject(HttpClient);
  private readonly url = environment.apiUrl;

  // Visiteur
  formationsPubliques(): Observable<FormationPublique[]> {
    return this.http.get<FormationPublique[]>(`${this.url}/public/formations`);
  }
  motDePasseOublie(email: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.url}/public/mot-de-passe-oublie`, { email });
  }
  deposerDemande(d: DemandeInscriptionSaisie): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.url}/public/inscriptions`, d);
  }

  // Référent de formation
  filtresReferent(): Observable<{ formations: { id: number; libelle: string; niveaux: { id: number; libelle: string }[] }[]; periodes: { id: number; libelle: string; debut: string | null; fin: string | null }[] }> {
    return this.http.get<{ formations: { id: number; libelle: string; niveaux: { id: number; libelle: string }[] }[]; periodes: { id: number; libelle: string; debut: string | null; fin: string | null }[] }>(`${this.url}/referent/filtres`);
  }
  formationsDuReferent(): Observable<{ idFormation: number; code: string; libelle: string }[]> {
    return this.http.get<{ idFormation: number; code: string; libelle: string }[]>(`${this.url}/referent/formations`);
  }
  demandes(statut: '0' | 'traitees'): Observable<DemandeInscription[]> {
    return this.http.get<DemandeInscription[]>(`${this.url}/referent/demandes`, { params: { statut } });
  }
  accepter(id: number): Observable<{ message: string; emailEnvoye?: boolean }> {
    return this.http.post<{ message: string; emailEnvoye?: boolean }>(`${this.url}/referent/demandes/${id}/accepter`, {});
  }
  accepterLot(ids: number[]): Observable<{ message: string; resultats: { idDemande: number; ok: boolean; message: string }[] }> {
    return this.http.post<{ message: string; resultats: { idDemande: number; ok: boolean; message: string }[] }>(`${this.url}/referent/demandes/accepter-lot`, { ids });
  }
  refuser(id: number, motif: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.url}/referent/demandes/${id}/refuser`, { motif });
  }
  etudiants(): Observable<EtudiantFormation[]> {
    return this.http.get<EtudiantFormation[]>(`${this.url}/referent/etudiants`);
  }
  changerNiveauEtudiants(ids: string[], idNiveauFormation: number, commentaire: string | null): Observable<{ message: string; direct: boolean; resultats: { id: string; nom: string; ok: boolean; message: string }[] }> {
    return this.http.post<{ message: string; direct: boolean; resultats: { id: string; nom: string; ok: boolean; message: string }[] }>(
      `${this.url}/referent/etudiants/changement-niveau`, { ids, idNiveauFormation, commentaire });
  }
  envoyerLienEtudiant(id: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.url}/referent/etudiants/${id}/lien-mot-de-passe`, {});
  }
  activerEtudiant(id: string, estActif: boolean): Observable<{ estActif: boolean }> {
    return this.http.patch<{ estActif: boolean }>(`${this.url}/referent/etudiants/${id}`, { estActif });
  }

  // Mon compte
  modifierProfil(d: { prenom: string; nom: string; telephone: string | null }): Observable<Moi> {
    return this.http.patch<Moi>(`${this.url}/me`, d);
  }
}
