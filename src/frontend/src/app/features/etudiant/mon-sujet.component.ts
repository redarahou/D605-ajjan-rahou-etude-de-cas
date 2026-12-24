import { Component, OnDestroy, OnInit, computed, inject, signal, effect, untracked } from '@angular/core';
import { FiltreListe, PeriodeFiltreService, campagneParDefaut } from '../../core/periodes';
import { FiltreCampagnesComponent } from '../../shared/filtre-campagnes.component';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../../core/supabase';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { SelectModule } from 'primeng/select';
import { SelectButtonModule } from 'primeng/selectbutton';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { TagModule } from 'primeng/tag';
import { MessageModule } from 'primeng/message';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { STATUTS_SUJET, SujetEtudiant, severiteSujet } from '../../core/metier';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

interface Form {
  titre: string; description: string; idTypeStage: number | null; idDomaine: number | null; idSousDomaine: number | null;
  nomEntreprise: string; idSecteurActivite: number | null; autreSecteur: string; estAutreSecteur: boolean;
  emailEntreprise: string; telephoneEntreprise: string; adresseEntreprise: string; codePostalEntreprise: string; villeEntreprise: string; codePaysEntreprise: string;
  lieuAdresse: string; lieuCodePostal: string; lieuDepartement: string; lieuVille: string; lieuCodePays: string;
  nomReferentEntreprise: string; emailReferentEntreprise: string; telephoneReferentEntreprise: string;
  dateDebutStage: Date | null; dateFinStage: Date | null; nombreStagiaires: 1 | 2;
}

/** « Mon sujet de stage » : dépôt, binôme, soumission (spécifications § 3.2.4.2). */
@Component({
  selector: 'app-mon-sujet',
  standalone: true,
  imports: [FiltreCampagnesComponent, FormsModule, ButtonModule, InputTextModule, TextareaModule, SelectModule, SelectButtonModule, DatePickerModule, CheckboxModule, TagModule, MessageModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Mon sujet de stage</h1>
          <p class="lead">Décrivez votre stage. Le sujet n'est transmis qu'une fois <b>soumis</b> ; vous pouvez le modifier jusqu'à la clôture des dépôts.</p>
        </div>
        <div class="toolbar">
          @if (filtre.toutes().length > 1) { <app-filtre-campagnes [campagnes]="filtre.toutes()" [(periode)]="filtre.periode" [(etat)]="filtre.etat" /> }
          @if (campagnes().length > 1) {
            <p-select [options]="campagnes()" optionLabel="titre" optionValue="idCampagne" [(ngModel)]="idCampagne" (onChange)="charger()" [style]="{ 'min-width': '16rem' }" />
          }
          <p-button icon="pi pi-refresh" label="Rafraîchir" [outlined]="true" size="small" [loading]="rafraichissement()" (onClick)="rafraichir(true)" />
        </div>
      </div>

      @if (!chargement() && !idCampagne) {
        <p-message severity="info" text="Aucune campagne de stage n'est ouverte pour votre formation." />
      }

      @if (campagne(); as c) {
        @if (sujet(); as s) {
          <div class="card">
            <div class="page-head">
              <div>
                <h2>{{ s.titre }}</h2>
                <p class="small">Numéro de sujet : <b class="code">{{ s.codeSujet }}</b> · vous êtes stagiaire {{ s.monNumero }}</p>
              </div>
              <p-tag [value]="statutsSujet[s.statut]" [severity]="sevSujet(s.statut)" />
            </div>
            <div class="toolbar" style="flex-wrap:wrap">
              @for (st of s.stagiaires; track st.numero) {
                <p-tag [value]="'Stagiaire ' + st.numero + ' : ' + st.nom + (st.confirme ? '' : ' (non confirmé)')" [severity]="st.confirme ? 'success' : 'warn'" />
              }
            </div>
            @if (s.nombreStagiaires === 2 && s.stagiaires.length < 2) {
              <p-message severity="warn" text="Sujet en binôme : communiquez le numéro {{ s.codeSujet }} à votre binôme pour qu'il se rattache. Le sujet ne peut être soumis qu'avec les deux stagiaires." />
            }
            @if (c['statut'] === 1 && s.statut === 0) {
              @if (s.jeSuisConfirme) {
                <p-message severity="info" text="Vous avez confirmé ce sujet. Il sera soumis automatiquement dès que votre binôme l'aura confirmé à son tour." />
              } @else if (s.nombreStagiaires === 2 && s.stagiaires.length === 2 && s.stagiaires[s.monNumero === 1 ? 1 : 0].confirme) {
                <p-message severity="warn" text="Votre binôme a confirmé ce sujet : confirmez à votre tour pour le soumettre." />
              }
            }
            @if (s.statut >= 1) {
              <p-message severity="success" [text]="s.nombreStagiaires === 2 ? 'Sujet soumis : les deux stagiaires ont confirmé.' : 'Sujet soumis.'" />
            }
            @if (c['statut'] === 1) {
              <div class="actions" style="justify-content:flex-start;flex-wrap:wrap">
                @if (s.statut === 0 && !s.jeSuisConfirme) {
                  <p-button [label]="s.nombreStagiaires === 2 ? 'Confirmer et soumettre le sujet' : 'Soumettre le sujet'" icon="pi pi-send"
                            [loading]="enCours()" [disabled]="enCours()" (onClick)="soumettre(s)" />
                }
                @if (s.monNumero === 1) {
                  <p-button [label]="edition ? 'Fermer le formulaire' : 'Modifier'" icon="pi pi-pencil" [outlined]="true" (onClick)="basculerEdition(s)" />
                  @if (s.stagiaires.length === 2) { <p-button label="Retirer le stagiaire 2" severity="secondary" [text]="true" (onClick)="supprimer(s, true)" /> }
                  <p-button label="Supprimer le sujet" severity="danger" [text]="true" (onClick)="supprimer(s, false)" />
                } @else {
                  <p-button label="Me retirer de ce sujet" severity="danger" [outlined]="true" (onClick)="supprimer(s, false)" />
                }
              </div>
              @if (s.statut === 1) { <p class="help">Toute modification repasse le sujet en brouillon : pensez à le soumettre de nouveau.</p> }
            } @else {
              <p class="help">Les dépôts sont clôturés : le sujet n'est plus modifiable.</p>
            }
          </div>
        } @else if (c['statut'] === 1) {
          <div class="card">
            <h2>Vous êtes en binôme et votre partenaire a déjà déposé le sujet ?</h2>
            <div class="toolbar">
              <input pInputText [(ngModel)]="code" placeholder="Numéro de sujet communiqué" style="max-width:16rem" />
              <p-button label="Me rattacher" [outlined]="true" [disabled]="code.trim().length < 4" [loading]="enCours()" (onClick)="rattacher()" />
            </div>
            <p class="help">Sinon, déposez votre sujet ci-dessous.</p>
          </div>
        } @else {
          <p-message severity="info" text="Les dépôts de sujets ne sont pas ouverts pour cette campagne." />
        }

        @if (c['statut'] === 1 && (!sujet() || edition)) {
          <div class="card form">
            <h2>Le stage</h2>
            @if (niveauxCampagne().length > 1 && (!sujet() || sujet()!.monNumero === 1)) {
              <div class="field"><label>Niveau de formation *</label>
                <p-select [options]="niveauxCampagne()" optionLabel="libelle" optionValue="idNiveauFormation" [(ngModel)]="idNiveau" placeholder="Choisir votre niveau" styleClass="w-full" />
                <small class="help">Cette campagne concerne plusieurs niveaux de votre formation.</small></div>
            }
            <div class="field"><label for="titre">Titre *</label><input pInputText id="titre" [(ngModel)]="f.titre" maxlength="200" /></div>
            <div class="field"><label for="desc">Description des missions *</label><textarea pTextarea id="desc" rows="6" [(ngModel)]="f.description"></textarea></div>
            <div class="grid">
              <div class="field"><label>Type de stage *</label>
                <p-select [options]="ref().types" optionLabel="libelle" optionValue="idTypeStage" [(ngModel)]="f.idTypeStage" placeholder="Choisir" styleClass="w-full" /></div>
              <div class="field"><label>Stagiaires *</label>
                <p-selectbutton [options]="optionsStagiaires" optionLabel="label" optionValue="value" [(ngModel)]="f.nombreStagiaires" /></div>
            </div>
            <div class="grid">
              <div class="field"><label>Domaine *</label>
                <p-select [options]="domaines()" optionLabel="libelle" optionValue="idDomaineSujet" [(ngModel)]="f.idDomaine" (onChange)="f.idSousDomaine = null; domaineChoisi.set(f.idDomaine)" placeholder="Choisir" [filter]="true" styleClass="w-full" /></div>
              <div class="field"><label>Sous-domaine</label>
                <p-select [options]="sousDomaines()" optionLabel="libelle" optionValue="idDomaineSujet" [(ngModel)]="f.idSousDomaine" [showClear]="true" [disabled]="!sousDomaines().length" placeholder="Facultatif" styleClass="w-full" /></div>
            </div>
            <div class="grid">
              <div class="field"><label>Début du stage *</label><p-datepicker [(ngModel)]="f.dateDebutStage" dateFormat="dd/mm/yy" [showIcon]="true" /></div>
              <div class="field"><label>Fin du stage *</label><p-datepicker [(ngModel)]="f.dateFinStage" dateFormat="dd/mm/yy" [showIcon]="true" /></div>
            </div>

            <h2>L'entreprise</h2>
            <div class="field"><label for="ent">Raison sociale *</label><input pInputText id="ent" [(ngModel)]="f.nomEntreprise" /></div>
            <div class="grid">
              <div class="field"><label>Secteur d'activité *</label>
                @if (!f.estAutreSecteur) {
                  <p-select [options]="ref().secteurs" optionLabel="libelle" optionValue="idSecteurActivite" [(ngModel)]="f.idSecteurActivite" [filter]="true" placeholder="Choisir" styleClass="w-full" />
                } @else {
                  <input pInputText [(ngModel)]="f.autreSecteur" placeholder="Votre secteur d'activité" />
                }
                <label class="toolbar small"><p-checkbox [(ngModel)]="f.estAutreSecteur" [binary]="true" /> Autre activité (absente de la liste)</label>
              </div>
              <div class="field"><label for="tel">Téléphone *</label><input pInputText id="tel" [(ngModel)]="f.telephoneEntreprise" /></div>
            </div>
            <div class="field"><label for="mail">E-mail *</label><input pInputText id="mail" type="email" [(ngModel)]="f.emailEntreprise" /></div>
            <div class="field"><label for="adr">Adresse du siège</label><input pInputText id="adr" [(ngModel)]="f.adresseEntreprise" /></div>
            <div class="grid3">
              <div class="field"><label>Code postal</label><input pInputText [(ngModel)]="f.codePostalEntreprise" /></div>
              <div class="field"><label>Ville</label><input pInputText [(ngModel)]="f.villeEntreprise" /></div>
              <div class="field"><label>Pays (code)</label><input pInputText [(ngModel)]="f.codePaysEntreprise" maxlength="2" placeholder="FR" /></div>
            </div>

            <h2>Lieu du stage</h2>
            <label class="toolbar"><p-checkbox [(ngModel)]="memeLieu" [binary]="true" (onChange)="basculerMemeLieu()" /> Même lieu que l'adresse de l'entreprise</label>
            @if (memeLieu && !f.adresseEntreprise.trim()) {
              <small class="help">Renseignez d'abord l'adresse, le code postal et la ville de l'entreprise ci-dessus.</small>
            }
            <div class="field"><label>Adresse *</label><input pInputText [ngModel]="memeLieu ? f.adresseEntreprise : f.lieuAdresse" (ngModelChange)="f.lieuAdresse = $event" [disabled]="memeLieu" /></div>
            <div class="grid3">
              <div class="field"><label>Code postal *</label><input pInputText [ngModel]="memeLieu ? f.codePostalEntreprise : f.lieuCodePostal" (ngModelChange)="f.lieuCodePostal = $event" [disabled]="memeLieu" /></div>
              <div class="field"><label>Ville *</label><input pInputText [ngModel]="memeLieu ? f.villeEntreprise : f.lieuVille" (ngModelChange)="f.lieuVille = $event" [disabled]="memeLieu" /></div>
              <div class="field"><label>Pays (code) *</label><input pInputText [ngModel]="memeLieu ? f.codePaysEntreprise : f.lieuCodePays" (ngModelChange)="f.lieuCodePays = $event" maxlength="2" [disabled]="memeLieu" /></div>
            </div>

            <h2>Référent en entreprise</h2>
            <div class="grid3">
              <div class="field"><label>Nom</label><input pInputText [(ngModel)]="f.nomReferentEntreprise" /></div>
              <div class="field"><label>E-mail</label><input pInputText type="email" [(ngModel)]="f.emailReferentEntreprise" /></div>
              <div class="field"><label>Téléphone</label><input pInputText [(ngModel)]="f.telephoneReferentEntreprise" /></div>
            </div>

            <div class="actions">
              <p-button [label]="sujet() ? 'Enregistrer les modifications' : 'Enregistrer en brouillon'" icon="pi pi-save" [loading]="enCours()" (onClick)="enregistrer()" />
            </div>
            <p class="help">Un sujet enregistré reste en brouillon tant que vous ne l'avez pas soumis.</p>
          </div>
        }
      }
    </div>
  `,
  styles: [`
    .form { display: flex; flex-direction: column; gap: .8rem; }
    .form h2 { font-size: 1rem; margin: .6rem 0 0; }
    .grid3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: .8rem; }
    .code { font-family: monospace; font-size: 1.05rem; letter-spacing: .05em; }
  `],
})
export class MonSujetComponent implements OnInit, OnDestroy {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  readonly filtre = new FiltreListe<Ligne>(inject(PeriodeFiltreService));
  readonly campagnes = computed(() => this.filtre.liste());
  /** Changement de filtre : la campagne choisie doit rester dans la liste filtrée. */
  private readonly suiviFiltre = effect(() => {
    const l = this.filtre.liste();
    untracked(() => {
      if (!this.filtre.toutes().length || l.some((c) => c['idCampagne'] === this.idCampagne)) return;
      this.idCampagne = campagneParDefaut(l, (c) => c['statut'] === 1)?.['idCampagne'] ?? null;
      this.charger();
    });
  });
  readonly campagne = signal<Ligne | null>(null);
  /** Niveaux de la campagne pour la formation de l'étudiant (choix demandé s'il y en a plusieurs). */
  readonly niveauxCampagne = computed(() => (this.campagne()?.['niveaux'] ?? []) as { idNiveauFormation: number; libelle: string }[]);
  idNiveau: number | null = null;
  readonly sujet = signal<SujetEtudiant | null>(null);
  readonly ref = signal<{ types: Ligne[]; domaines: Ligne[]; secteurs: Ligne[] }>({ types: [], domaines: [], secteurs: [] });
  readonly chargement = signal(true);
  readonly enCours = signal(false);
  readonly domaineChoisi = signal<number | null>(null);
  readonly domaines = computed(() => this.ref().domaines.filter((d) => !d['idDomaineParent']));
  readonly sousDomaines = computed(() => this.ref().domaines.filter((d) => d['idDomaineParent'] && d['idDomaineParent'] === this.domaineChoisi()));
  readonly statutsSujet = STATUTS_SUJET;
  readonly sevSujet = severiteSujet;
  readonly optionsStagiaires = [{ label: 'Seul', value: 1 }, { label: 'Binôme', value: 2 }];

  idCampagne: number | null = null;
  edition = false;
  memeLieu = false;
  code = '';
  f: Form = this.vide();

  ngOnInit(): void {
    document.addEventListener('visibilitychange', this.surVisibilite);
    // Filet de sécurité si le temps réel est indisponible : vérification toutes les 30 s, page visible uniquement
    this.minuteur = setInterval(() => { if (document.visibilityState === 'visible') this.rafraichir(false); }, 30000);
    this.api.referentielsEtudiant().subscribe({ next: (r) => this.ref.set(r) });
    this.api.campagnesEtudiant().subscribe({
      next: (l) => {
        this.filtre.alimenter(l);
        this.idCampagne = campagneParDefaut(this.filtre.liste(), (c) => c['statut'] === 1)?.['idCampagne'] ?? null;
        this.charger();
      },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  // ---------- Synchronisation avec le binôme ----------
  readonly rafraichissement = signal(false);
  private canal: RealtimeChannel | null = null;
  private idSujetEcoute: number | null = null;
  private minuteur: ReturnType<typeof setInterval> | null = null;
  private delai: ReturnType<typeof setTimeout> | null = null;
  private readonly surVisibilite = () => { if (document.visibilityState === 'visible') this.rafraichir(false); };

  ngOnDestroy(): void {
    this.arreterEcoute();
    if (this.minuteur) clearInterval(this.minuteur);
    if (this.delai) clearTimeout(this.delai);
    document.removeEventListener('visibilitychange', this.surVisibilite);
  }

  /** Recharge le sujet sans fermer le formulaire en cours de saisie. */
  rafraichir(manuel: boolean): void {
    if (!this.idCampagne) return;
    if (manuel) this.rafraichissement.set(true);
    const avant = JSON.stringify(this.sujet());
    this.api.monSujet(this.idCampagne, !manuel).subscribe({
      next: (r) => {
        this.rafraichissement.set(false);
        this.campagne.set(r.campagne);
        this.sujet.set(r.sujet);
        if (!r.sujet) this.edition = false;
        this.ecouter(r.sujet?.idSujet ?? null);
        if (manuel) this.toast.add({ severity: 'success', summary: 'Données à jour', life: 2000 });
        else if (avant !== JSON.stringify(r.sujet)) this.toast.add({ severity: 'info', summary: 'Sujet mis à jour', detail: 'Votre binôme a modifié le sujet ou son statut.', life: 5000 });
      },
      error: (e) => { this.rafraichissement.set(false); if (manuel) this.erreur(e); },
    });
  }

  /** Écoute en temps réel les changements du sujet et de ses stagiaires (Supabase Realtime). */
  private ecouter(idSujet: number | null): void {
    if (idSujet === this.idSujetEcoute && this.canal) return;
    this.arreterEcoute();
    this.idSujetEcoute = idSujet;
    if (!idSujet) return;
    const declencher = () => {
      if (this.delai) clearTimeout(this.delai);
      this.delai = setTimeout(() => this.rafraichir(false), 600);
    };
    this.canal = supabase.channel(`sujet-${idSujet}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sujet_stage', filter: `id_sujet=eq.${idSujet}` }, declencher)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sujet_etudiant', filter: `id_sujet=eq.${idSujet}` }, declencher)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'sujet_etudiant' }, (p) => {
        if ((p.old as { id_sujet?: number })?.id_sujet === idSujet) declencher();
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'sujet_stage' }, (p) => {
        if ((p.old as { id_sujet?: number })?.id_sujet === idSujet) declencher();
      })
      .subscribe();
  }

  private arreterEcoute(): void {
    if (this.canal) supabase.removeChannel(this.canal);
    this.canal = null;
    this.idSujetEcoute = null;
  }

  charger(): void {
    if (!this.idCampagne) { this.chargement.set(false); return; }
    this.api.monSujet(this.idCampagne).subscribe({
      next: (r) => {
        this.campagne.set(r.campagne);
        this.sujet.set(r.sujet);
        this.edition = false;
        this.memeLieu = false;
        this.f = this.vide();
        this.idNiveau = (r.sujet as { idNiveauFormation?: number | null } | null)?.idNiveauFormation ?? null;
        this.chargement.set(false);
        this.ecouter(r.sujet?.idSujet ?? null);
      },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  private vide(): Form {
    return {
      titre: '', description: '', idTypeStage: null, idDomaine: null, idSousDomaine: null, nomEntreprise: '', idSecteurActivite: null,
      autreSecteur: '', estAutreSecteur: false, emailEntreprise: '', telephoneEntreprise: '', adresseEntreprise: '', codePostalEntreprise: '',
      villeEntreprise: '', codePaysEntreprise: 'FR', lieuAdresse: '', lieuCodePostal: '', lieuDepartement: '', lieuVille: '', lieuCodePays: 'FR',
      nomReferentEntreprise: '', emailReferentEntreprise: '', telephoneReferentEntreprise: '', dateDebutStage: null, dateFinStage: null, nombreStagiaires: 1,
    };
  }

  basculerEdition(s: SujetEtudiant): void {
    this.edition = !this.edition;
    if (!this.edition) return;
    this.f = {
      titre: s.titre, description: s.description, idTypeStage: s.idTypeStage, idDomaine: s.idDomaine, idSousDomaine: s.idSousDomaine,
      nomEntreprise: s.nomEntreprise, idSecteurActivite: s.idSecteurActivite, autreSecteur: '', estAutreSecteur: false,
      emailEntreprise: s.emailEntreprise, telephoneEntreprise: s.telephoneEntreprise, adresseEntreprise: s.adresseEntreprise ?? '',
      codePostalEntreprise: s.codePostalEntreprise ?? '', villeEntreprise: s.villeEntreprise ?? '', codePaysEntreprise: s.codePaysEntreprise ?? '',
      lieuAdresse: s.lieuAdresse, lieuCodePostal: s.lieuCodePostal, lieuDepartement: s.lieuDepartement ?? '', lieuVille: s.lieuVille, lieuCodePays: s.lieuCodePays,
      nomReferentEntreprise: s.nomReferentEntreprise ?? '', emailReferentEntreprise: s.emailReferentEntreprise ?? '',
      telephoneReferentEntreprise: s.telephoneReferentEntreprise ?? '', dateDebutStage: new Date(s.dateDebutStage), dateFinStage: new Date(s.dateFinStage),
      nombreStagiaires: s.nombreStagiaires === 2 ? 2 : 1,
    };
    this.domaineChoisi.set(s.idDomaine);
    const f = this.f;
    this.memeLieu = !!f.adresseEntreprise && f.adresseEntreprise === f.lieuAdresse && f.codePostalEntreprise === f.lieuCodePostal
      && f.villeEntreprise === f.lieuVille;
  }

  basculerMemeLieu(): void {
    if (this.memeLieu) this.copierLieu();
  }

  private copierLieu(): void {
    const f = this.f;
    f.lieuAdresse = f.adresseEntreprise;
    f.lieuCodePostal = f.codePostalEntreprise;
    f.lieuVille = f.villeEntreprise;
    f.lieuCodePays = f.codePaysEntreprise || 'FR';
  }

  enregistrer(): void {
    if (this.memeLieu) this.copierLieu();
    const f = this.f;
    const manquants = [
      !f.titre.trim() && 'titre', f.description.trim().length < 10 && 'description (10 caractères min.)', !f.idTypeStage && 'type de stage',
      !f.idDomaine && 'domaine', !f.nomEntreprise.trim() && 'entreprise', !(f.estAutreSecteur ? f.autreSecteur.trim() : f.idSecteurActivite) && 'secteur',
      !f.emailEntreprise.trim() && 'e-mail entreprise', !f.telephoneEntreprise.trim() && 'téléphone entreprise', !f.lieuAdresse.trim() && 'adresse du lieu',
      !f.lieuCodePostal.trim() && 'code postal du lieu', !f.lieuVille.trim() && 'ville du lieu', f.lieuCodePays.trim().length !== 2 && 'pays du lieu',
      !f.dateDebutStage && 'date de début', !f.dateFinStage && 'date de fin',
      this.niveauxCampagne().length > 1 && !this.idNiveau && (!this.sujet() || this.sujet()!.monNumero === 1) && 'niveau de formation',
    ].filter(Boolean);
    if (manquants.length) {
      this.toast.add({ severity: 'warn', summary: 'Champs à compléter', detail: manquants.join(', '), life: 6000 });
      return;
    }
    const vide = (x: string) => x.trim() || null;
    const d = {
      titre: f.titre.trim(), description: f.description.trim(), idTypeStage: f.idTypeStage, idDomaine: f.idDomaine, idSousDomaine: f.idSousDomaine,
      nomEntreprise: f.nomEntreprise.trim(), idSecteurActivite: f.estAutreSecteur ? null : f.idSecteurActivite,
      autreSecteur: f.estAutreSecteur ? f.autreSecteur.trim() : null, emailEntreprise: f.emailEntreprise.trim(), telephoneEntreprise: f.telephoneEntreprise.trim(),
      adresseEntreprise: vide(f.adresseEntreprise), codePostalEntreprise: vide(f.codePostalEntreprise), villeEntreprise: vide(f.villeEntreprise),
      codePaysEntreprise: f.codePaysEntreprise.trim().length === 2 ? f.codePaysEntreprise.trim() : null,
      lieuAdresse: f.lieuAdresse.trim(), lieuCodePostal: f.lieuCodePostal.trim(), lieuDepartement: vide(f.lieuDepartement), lieuVille: f.lieuVille.trim(),
      lieuCodePays: f.lieuCodePays.trim(), nomReferentEntreprise: vide(f.nomReferentEntreprise), emailReferentEntreprise: vide(f.emailReferentEntreprise),
      telephoneReferentEntreprise: vide(f.telephoneReferentEntreprise), dateDebutStage: f.dateDebutStage, dateFinStage: f.dateFinStage, nombreStagiaires: f.nombreStagiaires,
      idNiveauFormation: this.niveauxCampagne().length > 1 ? this.idNiveau : null,
    };
    const s = this.sujet();
    this.enCours.set(true);
    const appel = s ? this.api.modifierSujet(s.idSujet, d) : this.api.deposerSujet(this.idCampagne!, d);
    appel.subscribe({
      next: (r) => {
        this.enCours.set(false);
        this.sujet.set(r);
        this.edition = false;
        this.toast.add({ severity: 'success', summary: 'Sujet enregistré', detail: 'Pensez à le soumettre.' });
        if (f.estAutreSecteur) this.api.referentielsEtudiant().subscribe({ next: (x) => this.ref.set(x) });
      },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  soumettre(s: SujetEtudiant): void {
    this.enCours.set(true);
    this.api.soumettreSujet(s.idSujet).subscribe({
      next: (r) => {
        this.enCours.set(false);
        this.sujet.set(r);
        this.toast.add(r.statut >= 1
          ? { severity: 'success', summary: 'Sujet soumis' }
          : { severity: 'info', summary: 'Confirmation enregistrée', detail: 'Le sujet sera soumis dès que votre binôme aura confirmé.', life: 6000 });
      },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  rattacher(): void {
    if (!this.idCampagne) return;
    this.enCours.set(true);
    this.api.rattacher(this.idCampagne, this.code.trim()).subscribe({
      next: (r) => { this.enCours.set(false); this.sujet.set(r); this.code = ''; this.toast.add({ severity: 'success', summary: 'Rattaché au sujet' }); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  supprimer(s: SujetEtudiant, binome: boolean): void {
    const message = binome ? 'Retirer le stagiaire 2 de ce sujet ?'
      : s.monNumero === 2 ? 'Vous retirer de ce sujet ?' : 'Supprimer définitivement ce sujet (et le rattachement de votre binôme) ?';
    this.confirmation.confirm({
      header: 'Confirmation', message, acceptLabel: 'Confirmer', rejectLabel: 'Annuler', acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.api.supprimerSujet(s.idSujet, binome).subscribe({
        next: () => { this.toast.add({ severity: 'success', summary: 'Effectué' }); this.charger(); },
        error: (e) => this.erreur(e),
      }),
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
