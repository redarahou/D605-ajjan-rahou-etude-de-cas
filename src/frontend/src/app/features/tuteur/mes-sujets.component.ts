import { Component, OnDestroy, OnInit, computed, inject, signal, effect, untracked } from '@angular/core';
import { FiltreListe, PeriodeFiltreService, campagneParDefaut } from '../../core/periodes';
import { FiltreCampagnesComponent } from '../../shared/filtre-campagnes.component';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../../core/supabase';
import { FicheEntrepriseComponent } from '../../shared/fiche-entreprise.component';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TextareaModule } from 'primeng/textarea';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { STATUTS_AFFECTATION, STATUTS_CAMPAGNE, STATUTS_DEMANDE } from '../../core/metier';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Mes sujets affectés » (spécifications § 3.2.3.3). */
@Component({
  selector: 'app-mes-sujets',
  standalone: true,
  imports: [FiltreCampagnesComponent, DatePipe, DecimalPipe, FormsModule, TableModule, TagModule, ButtonModule, SelectModule, DialogModule, RadioButtonModule, TextareaModule, MessageModule, FicheEntrepriseComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Mes sujets affectés</h1>
          <p class="lead">Sujets qui vous sont proposés. Pendant la validation des tuteurs, vous pouvez contester une affectation ; sans retour, la proposition fait foi.</p>
        </div>
      </div>
      <div class="toolbar">
        <app-filtre-campagnes [campagnes]="f.toutes()" [(periode)]="f.periode" [(etat)]="f.etat" />
        <p-select [options]="campagnes()" optionLabel="titre" optionValue="idCampagne" [(ngModel)]="idCampagne" (onChange)="charger()" placeholder="Choisir une campagne" [style]="{ 'min-width': '18rem' }" />
        @if (info(); as i) { <p-tag [value]="statutsCampagne[i['statut']]" severity="secondary" /> }
      </div>
      @if (info(); as i) {
        @if (i['statut'] < 3) {
          <p-message severity="info" text="L'affectation n'a pas encore été calculée pour cette campagne." />
        }
        @if (i['statut'] < 4) {
          <p-message severity="warn" styleClass="rappel-validation">
            <span>
              <b>La validation des tuteurs n'est pas encore ouverte.</b>
              @if (i['dateOuvertureValidationTuteurs']) {
                Ouverture prévue le <b>{{ i['dateOuvertureValidationTuteurs'] | date: 'EEEE d MMMM y' }}</b>@if (i['dateClotureValidationTuteurs']) {, clôture prévue le <b>{{ i['dateClotureValidationTuteurs'] | date: 'EEEE d MMMM y' }}</b>}.
              } @else {
                Sa date d'ouverture n'est pas encore fixée par le responsable de stage.
              }
              Vous pourrez alors consulter les sujets qui vous sont proposés, contester une affectation si besoin et proposer d'encadrer un sujet resté sans tuteur.
            </span>
          </p-message>
        } @else if (i['statut'] === 4) {
          <p-message severity="info">
            <span>
              <b>Validation des tuteurs ouverte</b>
              @if (i['dateClotureValidationTuteurs']) { jusqu'au <b>{{ i['dateClotureValidationTuteurs'] | date: 'EEEE d MMMM y' }}</b> }.
              Contestez une affectation avant cette date si besoin ; sans retour de votre part, la proposition fait foi.
            </span>
          </p-message>
        }
      }
      @for (s of mesSujets(); track s['idAffectation']) {
        <div class="card">
          <div class="page-head">
            <div>
              <h2 style="font-size:1.05rem">{{ s['titre'] }}</h2>
              <p class="small">{{ s['codeSujet'] }} · {{ s['nomEntreprise'] }} · {{ s['secteur'] }}</p>
            </div>
            <div class="toolbar">
              <p-tag [value]="statutsAff[s['statut']]" [severity]="s['statut'] === 1 ? 'warn' : s['statut'] === 2 ? 'success' : 'info'" />
              @if (s['rang']) { <p-tag [value]="s['rang'] + (s['rang'] === 1 ? 'er' : 'e') + ' choix'" severity="secondary" /> }
            </div>
          </div>
          <p style="white-space:pre-wrap;margin:.3rem 0">{{ s['description'] }}</p>
          <div class="grid small">
            <div>Type · domaine : <b>{{ s['typeStage'] }} · {{ s['domaine'] }}</b></div>
            <div>Lieu : <b>{{ s['lieu'] }}</b></div>
            <div>Dates : <b>{{ s['dateDebutStage'] | date: 'dd/MM/yyyy' }} → {{ s['dateFinStage'] | date: 'dd/MM/yyyy' }}</b></div>
            <div>Stagiaire(s) : <b>{{ s['stagiaires'] }}</b></div>
            @if (s['referentEntreprise']) { <div>Référent entreprise : <b>{{ s['referentEntreprise'] }} {{ s['emailReferentEntreprise'] ?? '' }}</b></div> }
          </div>
          <div class="actions" style="justify-content:flex-start;margin:.3rem 0 0">
            <p-button label="Coordonnées de l'entreprise" icon="pi pi-building" size="small" severity="secondary" [text]="true" (onClick)="voirEntreprise(s['idSujet'])" />
          </div>
          @if (s['statutDemande'] !== null && s['statutDemande'] !== undefined) {
            <p class="small">Demande de modification : <b>{{ statutsDemande[s['statutDemande']] }}</b></p>
          }
          @if (info()?.['statut'] === 4 && s['statut'] === 0 && s['statutDemande'] !== 0) {
            <div class="actions"><p-button label="Contester" icon="pi pi-flag" severity="warn" [outlined]="true" size="small" (onClick)="ouvrir(s)" /></div>
          }
        </div>
      } @empty {
        @if (info() && info()!['statut'] >= 3) { <p class="help">Aucun sujet ne vous est affecté sur cette campagne.</p> }
      }

      @if (libres().length) {
        <div class="card libres">
          <div class="page-head">
            <div>
              <h2 style="font-size:1.05rem"><i class="pi pi-inbox"></i> Sujets sans tuteur ({{ libres().length }})</h2>
              <p class="small">
                @if (info()?.['statut'] === 4) {
                  Ces sujets n'ont pas trouvé de tuteur au calcul. Vous pouvez proposer d'en encadrer un (motif obligatoire) ; le responsable de stage arbitre si plusieurs tuteurs se proposent.
                } @else if ((info()?.['statut'] ?? 0) < 4) {
                  Ces sujets n'ont pas trouvé de tuteur au calcul. Vous pourrez proposer d'en encadrer un dès l'ouverture de la validation des tuteurs.
                } @else {
                  La validation des tuteurs est close : le responsable de stage affecte ces sujets.
                }
              </p>
            </div>
          </div>
          @for (l of libres(); track l['idSujet']) {
            <div class="libre">
              <div style="flex:1;min-width:0">
                <b>{{ l['titre'] }}</b> <span class="small">· {{ l['codeSujet'] }} · {{ l['nomEntreprise'] }}</span>
                <div class="small">{{ l['typeStage'] }} · {{ l['domaine'] }} · {{ l['lieu'] }} · {{ l['dateDebutStage'] | date: 'dd/MM/yyyy' }} → {{ l['dateFinStage'] | date: 'dd/MM/yyyy' }}</div>
                @if (l['description']) { <div class="small desc">{{ l['description'] }}</div> }
              </div>
              <div class="toolbar" style="flex:none">
                @if (l['statutProposition'] === 0) {
                  <p-tag value="Proposition envoyée" severity="info" />
                } @else {
                  @if (l['statutProposition'] === 2) { <p-tag value="Proposition non retenue" severity="secondary" /> }
                  @if (info()?.['statut'] === 4) {
                    <p-button label="Proposer d'encadrer" icon="pi pi-user-plus" size="small" [outlined]="true" (onClick)="ouvrirProposition(l)" />
                  }
                }
                @if (l['propositions'] > 0 && l['statutProposition'] !== 0) { <span class="small">{{ l['propositions'] }} proposition(s) en cours</span> }
              </div>
            </div>
          }
        </div>
      }
      @if (toutes().length) {
        <h2>Ensemble des affectations proposées</h2>
        <p-table [value]="toutes()" styleClass="p-datatable-sm" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
          <ng-template #header><tr><th>Sujet</th><th>Type</th><th>Tuteur</th></tr></ng-template>
          <ng-template #body let-a>
            <tr [style.font-weight]="a.estMoi ? 600 : null"><td>{{ a.titre }}<div class="small">{{ a.codeSujet }} · {{ a.nomEntreprise }}</div></td><td class="small">{{ a.typeStage }}</td><td>{{ a.tuteur }}</td></tr>
          </ng-template>
        </p-table>
      }
    </div>

    <p-dialog [visible]="!!proposition()" (visibleChange)="!$event && proposition.set(null)" [modal]="true" [style]="{ width: '34rem' }" [breakpoints]="{ '640px': '95vw' }" header="Proposer d'encadrer ce sujet">
      <div style="display:flex;flex-direction:column;gap:.8rem">
        <p class="small">« {{ proposition()?.['titre'] }} » · {{ proposition()?.['nomEntreprise'] }}</p>
        <p class="help">Le responsable de stage examine votre proposition. Si elle dépasse votre capacité déclarée, il peut l'accepter par dérogation.</p>
        <div class="field"><label for="motifP">Motif *</label><textarea pTextarea id="motifP" rows="4" [(ngModel)]="motifProposition" placeholder="Ex. : sujet dans mon domaine, entreprise que je connais"></textarea></div>
      </div>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="proposition.set(null)" />
        <p-button label="Envoyer la proposition" icon="pi pi-send" [loading]="enCours()" [disabled]="motifProposition.trim().length < 5" (onClick)="proposer()" />
      </ng-template>
    </p-dialog>

    <p-dialog [visible]="!!contestee()" (visibleChange)="!$event && contestee.set(null)" [modal]="true" [style]="{ width: '34rem' }" header="Contester l'affectation">
      <div style="display:flex;flex-direction:column;gap:.8rem">
        <p class="small">« {{ contestee()?.['titre'] }} »</p>
        <label class="toolbar"><p-radiobutton name="type" [value]="1" [(ngModel)]="typeDemande" /> Je demande à être retiré de ce sujet</label>
        <label class="toolbar"><p-radiobutton name="type" [value]="2" [(ngModel)]="typeDemande" /> Je préférerais un autre sujet</label>
        @if (typeDemande === 2) {
          <p-select [options]="autresSujets()" optionLabel="libelle" optionValue="idSujet" [(ngModel)]="idSujetDemande" [filter]="true" placeholder="Sujet souhaité" appendTo="body" styleClass="w-full" />
        }
        <div class="field"><label for="motif">Motif *</label><textarea pTextarea id="motif" rows="4" [(ngModel)]="motif"></textarea></div>
      </div>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="contestee.set(null)" />
        <p-button label="Envoyer la demande" [loading]="enCours()" [disabled]="motif.trim().length < 5 || (typeDemande === 2 && !idSujetDemande)" (onClick)="envoyer()" />
      </ng-template>
    </p-dialog>
    <app-fiche-entreprise [fiche]="ficheEntreprise()" (fermer)="ficheEntreprise.set(null)" />
  `,
  styles: [`
    .libres .libre { display: flex; gap: .8rem; align-items: center; padding: .6rem 0; border-top: 1px solid var(--p-content-border-color); flex-wrap: wrap; }
    .libres .desc { margin-top: .2rem; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  `],
})
export class MesSujetsComponent implements OnInit, OnDestroy {
  readonly ficheEntreprise = signal<Ligne | null>(null);
  voirEntreprise(idSujet: number): void {
    this.api.entrepriseSujetTuteur(idSujet).subscribe({ next: (f) => this.ficheEntreprise.set(f), error: (e) => this.erreur(e) });
  }

  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly f = new FiltreListe<Ligne>(inject(PeriodeFiltreService));
  readonly campagnes = computed(() => this.f.liste());
  private readonly suiviFiltre = effect(() => {
    const l = this.f.liste();
    untracked(() => {
      if (!this.f.toutes().length || l.some((c) => c['idCampagne'] === this.idCampagne)) return;
      this.idCampagne = campagneParDefaut(l, (c) => c['statut'] >= 3 && c['statut'] <= 6)?.['idCampagne'] ?? null;
      this.charger();
    });
  });
  readonly info = signal<Ligne | null>(null);
  readonly mesSujets = signal<Ligne[]>([]);
  readonly toutes = signal<Ligne[]>([]);
  readonly contestee = signal<Ligne | null>(null);
  readonly libres = signal<Ligne[]>([]);
  readonly proposition = signal<Ligne | null>(null);
  motifProposition = '';
  readonly enCours = signal(false);
  readonly autresSujets = computed(() => this.toutes().filter((a) => !a['estMoi']).map((a) => ({ idSujet: a['idSujet'], libelle: `${a['titre']} (${a['tuteur']})` })));
  readonly statutsCampagne = STATUTS_CAMPAGNE;
  readonly statutsAff = STATUTS_AFFECTATION;
  readonly statutsDemande = STATUTS_DEMANDE;
  idCampagne: number | null = null;
  typeDemande: 1 | 2 = 1;
  idSujetDemande: number | null = null;
  motif = '';

  // ---------- Synchronisation automatique ----------
  private canal: RealtimeChannel | null = null;
  private campagneEcoutee: number | null = null;
  private minuteur: ReturnType<typeof setInterval> | null = null;
  private delai: ReturnType<typeof setTimeout> | null = null;
  private empreinte = '';
  private readonly surVisibilite = () => { if (document.visibilityState === 'visible') this.charger(true); };

  ngOnDestroy(): void {
    this.arreterEcoute();
    if (this.minuteur) clearInterval(this.minuteur);
    if (this.delai) clearTimeout(this.delai);
    document.removeEventListener('visibilitychange', this.surVisibilite);
  }

  /** Temps réel (Supabase Realtime, filtré par les droits de lecture) : campagne, sujets, mes affectations et mes demandes. */
  private ecouter(idCampagne: number | null): void {
    if (idCampagne === this.campagneEcoutee && this.canal) return;
    this.arreterEcoute();
    this.campagneEcoutee = idCampagne;
    if (!idCampagne) return;
    const declencher = () => {
      if (this.delai) clearTimeout(this.delai);
      this.delai = setTimeout(() => this.charger(true), 700);
    };
    this.canal = supabase.channel(`sujets-affectes-${idCampagne}-${Date.now()}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'campagne_stage', filter: `id_campagne=eq.${idCampagne}` }, declencher)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sujet_stage', filter: `id_campagne=eq.${idCampagne}` }, declencher)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'affectation' }, declencher)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'demande_modification' }, declencher)
      .subscribe();
  }

  private arreterEcoute(): void {
    if (this.canal) supabase.removeChannel(this.canal);
    this.canal = null;
    this.campagneEcoutee = null;
  }

  ngOnInit(): void {
    document.addEventListener('visibilitychange', this.surVisibilite);
    // Filet de sécurité (changements non diffusés, comme l'affectation d'un autre tuteur) : toutes les 20 s, page visible uniquement
    this.minuteur = setInterval(() => { if (document.visibilityState === 'visible') this.charger(true); }, 20000);
    this.api.campagnesTuteur().subscribe({
      next: (l) => {
        const avec = l.filter((c) => c['etat'] !== 'NON_POSITIONNE');
        this.f.alimenter(avec);
        this.idCampagne = campagneParDefaut(this.f.liste(), (c) => c['statut'] >= 3 && c['statut'] <= 6)?.['idCampagne'] ?? null;
        this.charger();
      },
      error: (e) => this.erreur(e),
    });
  }

  /** Charge l'écran ; en arrière-plan (auto), signale seulement un changement réel, sans fermer une fenêtre ouverte. */
  charger(auto = false): void {
    if (!this.idCampagne) return;
    const id = this.idCampagne;
    this.ecouter(id);
    this.api.sujetsAffectes(id, auto).subscribe({
      next: (r) => {
        if (id !== this.idCampagne) return;
        const empreinte = JSON.stringify([r.campagne, r.mesSujets, r.toutes, r.libres ?? []]);
        const change = this.empreinte !== '' && empreinte !== this.empreinte;
        this.empreinte = empreinte;
        this.info.set(r.campagne); this.mesSujets.set(r.mesSujets); this.toutes.set(r.toutes); this.libres.set(r.libres ?? []);
        if (auto && change) this.toast.add({ severity: 'info', summary: 'Écran mis à jour', detail: 'Les affectations ou la campagne ont changé.', life: 4000 });
      },
      error: (e) => { if (!auto) this.erreur(e); },
    });
  }

  ouvrirProposition(l: Ligne): void {
    this.motifProposition = '';
    this.proposition.set(l);
  }

  proposer(): void {
    const l = this.proposition();
    if (!l) return;
    this.enCours.set(true);
    this.api.proposerSujet(l['idSujet'], this.motifProposition.trim()).subscribe({
      next: (r) => { this.enCours.set(false); this.proposition.set(null); this.toast.add({ severity: 'success', summary: r.message }); this.charger(); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  ouvrir(s: Ligne): void {
    this.typeDemande = 1;
    this.idSujetDemande = null;
    this.motif = '';
    this.contestee.set(s);
  }

  envoyer(): void {
    const s = this.contestee();
    if (!s) return;
    this.enCours.set(true);
    this.api.contester(s['idAffectation'], { typeDemande: this.typeDemande, idSujetDemande: this.typeDemande === 2 ? this.idSujetDemande : null, motif: this.motif.trim() }).subscribe({
      next: (r) => { this.enCours.set(false); this.contestee.set(null); this.toast.add({ severity: 'success', summary: r.message }); this.charger(); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
