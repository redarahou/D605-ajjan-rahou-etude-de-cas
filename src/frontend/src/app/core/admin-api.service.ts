import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

import { environment } from '../../environments/environment';
import {
  EnseignantResume, Formation, LigneImport, OptionsImport, PageAudit, ResultatImport,
  Utilisateur, UtilisateurSaisie, Verification,
} from './models';

export interface SaisieSmtp {
  hote: string; port: number; securite: 'STARTTLS' | 'SSL' | 'AUCUNE'; utilisateur: string | null; motDePasse: string | null;
  expediteurEmail: string; expediteurNom: string | null; repondreA: string | null; estActif: boolean;
}
export interface ContenuModele { sujet: string; titre: string; corps: string; libelleBouton: string | null }
export interface ModeleEmail extends ContenuModele { code: string; libelle: string; variables: string[]; avecLien: boolean; personnalise: boolean }
export interface ConfigurationSmtp extends Omit<SaisieSmtp, 'motDePasse'> {
  motDePasseEnregistre: boolean; dateDerniereModification: string; dateDernierTest: string | null; resultatDernierTest: string | null;
}


function params(filtres: Record<string, string | number | null | undefined>): HttpParams {
  let p = new HttpParams();
  for (const [k, v] of Object.entries(filtres)) if (v !== null && v !== undefined && v !== '') p = p.set(k, String(v));
  return p;
}

/** Accès à l'API d'administration (Express : /api/admin). */
@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/admin`;

  // Utilisateurs et rôles
  utilisateurs(filtres: { recherche?: string; role?: string | null; statut?: string | null }): Observable<Utilisateur[]> {
    return this.http.get<Utilisateur[]>(`${this.url}/utilisateurs`, { params: params(filtres) });
  }
  creerUtilisateur(d: UtilisateurSaisie): Observable<Utilisateur> {
    return this.http.post<Utilisateur>(`${this.url}/utilisateurs`, d);
  }
  modifierUtilisateur(id: string, d: Partial<UtilisateurSaisie>): Observable<Utilisateur> {
    return this.http.patch<Utilisateur>(`${this.url}/utilisateurs/${id}`, d);
  }

  envoyerLienMotDePasse(id: string): Observable<{ type: string; message: string }> {
    return this.http.post<{ type: string; message: string }>(`${this.url}/utilisateurs/${id}/lien-mot-de-passe`, {});
  }

  // Import des enseignants
  verifierImport(lignes: LigneImport[], options: OptionsImport): Observable<Verification> {
    return this.http.post<Verification>(`${this.url}/enseignants/import/verification`, { lignes, options });
  }
  importer(lignes: LigneImport[], options: OptionsImport): Observable<ResultatImport> {
    return this.http.post<ResultatImport>(`${this.url}/enseignants/import`, { lignes, options });
  }

  // Modèles d'e-mails
  modelesEmail(): Observable<ModeleEmail[]> {
    return this.http.get<ModeleEmail[]>(`${this.url}/modeles-email`);
  }
  enregistrerModele(code: string, d: ContenuModele): Observable<ModeleEmail> {
    return this.http.put<ModeleEmail>(`${this.url}/modeles-email/${code}`, d);
  }
  reinitialiserModele(code: string): Observable<ModeleEmail> {
    return this.http.delete<ModeleEmail>(`${this.url}/modeles-email/${code}`);
  }
  apercuModele(code: string, d: ContenuModele): Observable<{ sujet: string; html: string; texte: string }> {
    return this.http.post<{ sujet: string; html: string; texte: string }>(`${this.url}/modeles-email/${code}/apercu`, d);
  }
  testerModele(code: string, destinataire: string, modele: ContenuModele): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.url}/modeles-email/${code}/test`, { destinataire, modele });
  }

  // Serveur d'envoi des e-mails (SMTP)
  smtp(): Observable<ConfigurationSmtp | null> {
    return this.http.get<ConfigurationSmtp | null>(`${this.url}/smtp`);
  }
  enregistrerSmtp(d: SaisieSmtp): Observable<ConfigurationSmtp> {
    return this.http.put<ConfigurationSmtp>(`${this.url}/smtp`, d);
  }
  testerSmtp(destinataire: string, configuration?: SaisieSmtp): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.url}/smtp/test`, { destinataire, configuration });
  }

  // Formations et référents
  formations(): Observable<Formation[]> {
    return this.http.get<Formation[]>(`${this.url}/formations`);
  }
  creerFormation(d: { code: string; libelle: string }): Observable<unknown> {
    return this.http.post(`${this.url}/formations`, d);
  }
  modifierFormation(id: number, d: { code?: string; libelle?: string }): Observable<unknown> {
    return this.http.patch(`${this.url}/formations/${id}`, d);
  }
  creerNiveau(idFormation: number, d: { code: string; libelle: string }): Observable<unknown> {
    return this.http.post(`${this.url}/formations/${idFormation}/niveaux`, d);
  }  modifierNiveau(id: number, d: { code?: string; libelle?: string }): Observable<unknown> {
    return this.http.patch(`${this.url}/niveaux/${id}`, d);
  }
  supprimerNiveau(id: number): Observable<unknown> {
    return this.http.delete(`${this.url}/niveaux/${id}`);
  }

  enseignants(): Observable<EnseignantResume[]> {
    return this.http.get<EnseignantResume[]>(`${this.url}/enseignants`);
  }
  nommerReferent(idFormation: number, d: { idEnseignant: string; dateDebut?: string; dateFin?: string | null }): Observable<unknown> {
    return this.http.post(`${this.url}/formations/${idFormation}/referents`, d);
  }
  terminerReferent(idFormation: number, idEnseignant: string, dateFin: string | null): Observable<unknown> {
    return this.http.patch(`${this.url}/formations/${idFormation}/referents/${idEnseignant}`, { dateFin });
  }

  // Journal d'audit
  audit(filtres: { entite?: string | null; action?: string | null; idCampagne?: number | null; du?: string | null; au?: string | null; page: number; taille: number }): Observable<PageAudit> {
    return this.http.get<PageAudit>(`${this.url}/audit`, { params: params(filtres) });
  }
}

/** Message lisible à partir d'une erreur HTTP de l'API. */
export function messageErreur(e: unknown): string {
  const err = e as { error?: { message?: string }; message?: string; status?: number };
  if (err?.status === 0) return "L'API est injoignable.";
  return err?.error?.message ?? err?.message ?? 'Une erreur est survenue.';
}

/** Date au format AAAA-MM-JJ (sans décalage de fuseau). */
export function versDateIso(d: Date | null | undefined): string | null {
  if (!d) return null;
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
