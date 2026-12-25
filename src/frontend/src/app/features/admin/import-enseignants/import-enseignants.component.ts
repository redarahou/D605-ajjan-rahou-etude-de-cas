import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import Papa from 'papaparse';
import { StepperModule } from 'primeng/stepper';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { AdminApiService, messageErreur } from '../../../core/admin-api.service';
import { LigneAnalysee, LigneImport, OptionsImport, ResultatImport, Verification } from '../../../core/models';

type Champ = 'nom' | 'prenom' | 'email' | 'departement' | 'bureau';

const CHAMPS: { cle: Champ; libelle: string; obligatoire: boolean; synonymes: string[] }[] = [
  { cle: 'nom', libelle: 'Nom', obligatoire: true, synonymes: ['nom', 'name', 'lastname', 'nomdefamille'] },
  { cle: 'prenom', libelle: 'Prénom', obligatoire: true, synonymes: ['prenom', 'firstname', 'givenname'] },
  { cle: 'email', libelle: 'E-mail', obligatoire: true, synonymes: ['email', 'mail', 'courriel', 'adressemail', 'adresseemail'] },
  { cle: 'departement', libelle: 'Département', obligatoire: false, synonymes: ['departement', 'department', 'service'] },
  { cle: 'bureau', libelle: 'Bureau', obligatoire: false, synonymes: ['bureau', 'office', 'salle'] },
];

const normaliser = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

function telecharger(nom: string, contenu: string): void {
  const url = URL.createObjectURL(new Blob(['﻿' + contenu], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nom;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Assistant d'import des enseignants en 4 étapes (spécifications § 3.2.1.2 et § 3.2.2.8) :
 * fichier, correspondance des colonnes, vérification, résultat.
 */
@Component({
  selector: 'app-import-enseignants',
  standalone: true,
  imports: [FormsModule, StepperModule, ButtonModule, SelectModule, CheckboxModule, TableModule, TagModule, MessageModule],
  templateUrl: './import-enseignants.component.html',
  styles: `
    .depot { display: flex; flex-direction: column; align-items: center; gap: .5rem; padding: 1.5rem; cursor: pointer;
             border: 1px dashed var(--p-content-border-color); border-radius: 10px; color: var(--p-text-muted-color); }
    .depot:hover { border-color: var(--p-primary-color); color: var(--p-primary-color); }
  `,
})
export class ImportEnseignantsComponent {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(MessageService);

  readonly champs = CHAMPS;
  readonly etape = signal(1);

  // Étape 1 : fichier
  readonly separateurs = [
    { label: 'Détection automatique', value: '' },
    { label: 'Point-virgule ( ; )', value: ';' },
    { label: 'Virgule ( , )', value: ',' },
    { label: 'Tabulation', value: '\t' },
  ];
  readonly encodages = [
    { label: 'UTF-8', value: 'UTF-8' },
    { label: 'Windows-1252 / ISO-8859-1 (Excel)', value: 'windows-1252' },
  ];
  separateur = '';
  encodage = 'UTF-8';
  avecEntete = true;
  readonly nomFichier = signal<string | null>(null);
  readonly donnees = signal<string[][]>([]);
  private fichier: File | null = null;

  // Étape 2 : correspondance
  readonly colonnes = computed(() => {
    const d = this.donnees();
    if (!d.length) return [] as { label: string; value: number }[];
    const nb = Math.max(...d.slice(0, 20).map((l) => l.length));
    return Array.from({ length: nb }, (_, i) => ({
      label: this.avecEntete && d[0][i] ? d[0][i] : `Colonne ${i + 1}`,
      value: i,
    }));
  });
  correspondance: Record<string, number | null> = { nom: null, prenom: null, email: null, departement: null, bureau: null };

  // Étape 3 : vérification
  options: OptionsImport = { attribuerRoleTuteur: true, envoyerInvitation: true, mettreAJourExistants: false };
  readonly verification = signal<Verification | null>(null);
  readonly chargement = signal(false);

  // Étape 4 : résultat
  readonly resultat = signal<ResultatImport | null>(null);

  // ---------- Étape 1 ----------
  choisirFichier(ev: Event): void {
    const f = (ev.target as HTMLInputElement).files?.[0];
    if (!f) return;
    this.fichier = f;
    this.nomFichier.set(f.name);
    this.lire();
  }

  lire(): void {
    if (!this.fichier) return;
    Papa.parse<string[]>(this.fichier, {
      encoding: this.encodage,
      delimiter: this.separateur,
      skipEmptyLines: 'greedy',
      complete: (r) => {
        this.donnees.set(r.data.map((l) => l.map((c) => (c ?? '').trim())));
        this.associerAutomatiquement();
      },
      error: (e) => this.toast.add({ severity: 'error', summary: 'Lecture impossible', detail: e.message }),
    });
  }

  telechargerModele(): void {
    telecharger('modele-import-enseignants.csv',
      'nom;prenom;email;departement;bureau\nBenali;Karim;karim.benali@univ.fr;Informatique;B214\n');
  }

  // ---------- Étape 2 ----------
  associerAutomatiquement(): void {
    const entete = this.avecEntete ? (this.donnees()[0] ?? []).map(normaliser) : [];
    for (const c of CHAMPS) {
      const i = entete.findIndex((h) => c.synonymes.includes(h));
      this.correspondance[c.cle] = i >= 0 ? i : null;
    }
  }

  exemple(champ: Champ): string {
    const i = this.correspondance[champ];
    const ligne = this.lignesDonnees()[0];
    return i === null || !ligne ? '' : (ligne[i] ?? '');
  }

  correspondanceValide(): boolean {
    return CHAMPS.filter((c) => c.obligatoire).every((c) => this.correspondance[c.cle] !== null);
  }

  private lignesDonnees(): string[][] {
    return this.avecEntete ? this.donnees().slice(1) : this.donnees();
  }

  private lignes(): LigneImport[] {
    const decalage = this.avecEntete ? 2 : 1;
    const val = (l: string[], c: Champ) => {
      const i = this.correspondance[c];
      return i === null ? '' : (l[i] ?? '').trim();
    };
    return this.lignesDonnees().map((l, i) => ({
      numeroLigne: i + decalage,
      nom: val(l, 'nom'),
      prenom: val(l, 'prenom'),
      email: val(l, 'email').toLowerCase(),
      departement: val(l, 'departement') || null,
      bureau: val(l, 'bureau') || null,
    }));
  }

  // ---------- Étape 3 ----------
  verifier(): void {
    const lignes = this.lignes();
    if (!lignes.length) {
      this.toast.add({ severity: 'warn', summary: 'Fichier vide', detail: 'Aucune ligne à importer.' });
      return;
    }
    this.chargement.set(true);
    this.api.verifierImport(lignes, this.options).subscribe({
      next: (v) => { this.verification.set(v); this.chargement.set(false); this.etape.set(3); },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  severite(l: LigneAnalysee): 'success' | 'info' | 'danger' {
    return l.statut === 'A_CREER' ? 'success' : l.statut === 'EXISTANT' ? 'info' : 'danger';
  }

  libelleStatut(l: LigneAnalysee): string {
    if (l.statut === 'A_CREER') return 'À créer';
    if (l.statut === 'EXISTANT') return this.options.mettreAJourExistants ? 'À mettre à jour' : 'Existant (ignoré)';
    return 'Rejetée';
  }

  // ---------- Étape 4 ----------
  importer(): void {
    this.chargement.set(true);
    this.api.importer(this.lignes(), this.options).subscribe({
      next: (r) => { this.resultat.set(r); this.chargement.set(false); this.etape.set(4); },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  telechargerRejets(): void {
    const r = this.resultat();
    if (!r) return;
    const csv = Papa.unparse(r.rejetees.map((x) => ({ ligne: x.numeroLigne, email: x.email, motif: x.motif })), { delimiter: ';' });
    telecharger('lignes-rejetees.csv', csv);
  }

  recommencer(): void {
    this.fichier = null;
    this.nomFichier.set(null);
    this.donnees.set([]);
    this.verification.set(null);
    this.resultat.set(null);
    this.etape.set(1);
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
