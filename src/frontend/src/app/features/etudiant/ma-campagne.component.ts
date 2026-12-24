import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FiltreListe, PeriodeFiltreService, campagneParDefaut } from '../../core/periodes';
import { FiltreCampagnesComponent } from '../../shared/filtre-campagnes.component';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { StepsModule } from 'primeng/steps';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { ETAPES_CAMPAGNE, etapeCampagne, etapesCampagne, STATUTS_CAMPAGNE, STATUTS_SUJET, severiteSujet } from '../../core/metier';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Ma campagne de stage » (spécifications § 3.2.4.1). */
@Component({
  selector: 'app-ma-campagne',
  standalone: true,
  imports: [FiltreCampagnesComponent, DatePipe, RouterLink, FormsModule, DialogModule, SelectModule, TextareaModule, StepsModule, TagModule, ButtonModule, MessageModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Ma campagne de stage</h1>
          <p class="lead">Calendrier de la campagne de votre niveau de formation et état de votre sujet.</p>
        </div>
      </div>
      @if (niveau(); as n) {
        <div class="card">
          <div class="page-head">
            <div>
              <h2>Mon niveau d'études</h2>
              <p class="small">
                {{ n['formation'] }} –
                @if (n['actuel']) { <b>{{ n['actuel']['niveau'] }}</b> } @else { <b>niveau non renseigné</b> }
                · vous voyez les campagnes de stage de ce niveau.
              </p>
            </div>
            @if (!enAttente()) {
              <p-button label="Demander un changement de niveau" icon="pi pi-arrow-up-right" [outlined]="true" size="small"
                        [disabled]="!!n['blocage']" (onClick)="ouvrir()" />
            }
          </div>
          @if (enAttente(); as d) {
            <p-message severity="info">
              <span>Demande en attente : passage en <b>{{ d['formation'] }} – {{ d['niveau'] }}</b> (envoyée le {{ d['dateSoumission'] | date: 'dd/MM/yyyy' }}).
                Votre niveau reste inchangé jusqu'à la décision du référent de la formation.</span>
            </p-message>
            <div class="actions" style="justify-content:flex-start">
              <p-button label="Annuler ma demande" severity="secondary" [text]="true" size="small" [loading]="envoi()" (onClick)="annuler(d['idDemande'])" />
            </div>
          }
          @if (refusAffiche(); as d) {
            <p-message severity="warn" [text]="'Dernière demande refusée (' + d['formation'] + ' – ' + d['niveau'] + '). Motif : ' + d['motifRefus']" />
          }
          @if (n['blocage'] && !enAttente()) { <p class="help">{{ n['blocage'] }}</p> }
        </div>
      }
      <p-dialog header="Demander un changement de niveau" [(visible)]="dialogue" [modal]="true" [style]="{ width: '30rem' }" [breakpoints]="{ '640px': '95vw' }">
        <p class="help">Par exemple à la rentrée, pour passer de M1 à M2. Le référent de la formation choisie vérifie vos résultats puis valide ou refuse la demande.</p>
        <div class="field">
          <label for="fo">Formation</label>
          <p-select inputId="fo" [options]="niveau()?.['formations'] ?? []" optionLabel="libelle" optionValue="idFormation"
                    [(ngModel)]="idFormation" (onChange)="idNiveau = null" appendTo="body" styleClass="w-full" />
        </div>
        <div class="field">
          <label for="ni">Niveau demandé</label>
          <p-select inputId="ni" [options]="niveauxDe(idFormation)" optionLabel="libelle" optionValue="idNiveauFormation"
                    [(ngModel)]="idNiveau" placeholder="Choisir" appendTo="body" styleClass="w-full" />
        </div>
        <div class="field">
          <label for="co">Commentaire (facultatif)</label>
          <textarea pTextarea id="co" rows="2" [(ngModel)]="commentaire" maxlength="500" placeholder="Ex. : M1 validé en juin 2027"></textarea>
        </div>
        <ng-template #footer>
          <p-button label="Annuler" severity="secondary" [text]="true" (onClick)="dialogue = false" />
          <p-button label="Envoyer la demande" icon="pi pi-send" [disabled]="!idNiveau" [loading]="envoi()" (onClick)="envoyer()" />
        </ng-template>
      </p-dialog>
      @if (f.toutes().length) { <app-filtre-campagnes [campagnes]="f.toutes()" [(periode)]="f.periode" [(etat)]="f.etat" /> }
      @for (c of campagnes(); track c['idCampagne']) {
        <div class="card">
          <div class="page-head">
            <div>
              <h2>{{ c['titre'] }}</h2>
              <p class="small">{{ c['niveau'] }} · {{ c['periode'] }}</p>
            </div>
            <p-tag [value]="statuts[c['statut']]" [severity]="c['statut'] === 7 ? 'danger' : 'info'" />
          </div>
          <p-steps [model]="etapesDe(c['statut'], c['statutAvantAnnulation'], c['dateAnnulation'])" [activeIndex]="etape(c['statut'], c['statutAvantAnnulation'])" [readonly]="true" [class.annulee]="c['statut'] === 7" />
          @if (c['statut'] === 7) {
            <p-message severity="error" [text]="'Cette campagne a été annulée par le responsable de stage le ' + (c['dateAnnulation'] | date: 'dd/MM/yyyy') + '. Motif : ' + (c['motifAnnulation'] ?? '')" />
          }
          <div class="grid small">
            <div>Dépôt des sujets : <b>du {{ c['dateOuvertureSoumission'] | date: 'dd/MM/yyyy' }} au {{ c['dateClotureSoumission'] | date: 'dd/MM/yyyy' }}</b></div>
            <div>Validation des tuteurs : <b>{{ c['dateOuvertureValidationTuteurs'] ? (c['dateOuvertureValidationTuteurs'] | date: 'dd/MM/yyyy') : 'à venir' }}</b></div>
            <div>Publication des résultats : <b>{{ c['dateValidationFinale'] ? (c['dateValidationFinale'] | date: 'dd/MM/yyyy') : 'à venir' }}</b></div>
          </div>
          @if (c['statut'] === 7) {
          } @else if (c['idSujet']) {
            <p>Mon sujet : <b>{{ c['titreSujet'] }}</b> <p-tag [value]="statutsSujet[c['statutSujet']]" [severity]="sevSujet(c['statutSujet'])" /></p>
          } @else if (c['statut'] === 1) {
            <p-message severity="warn" text="Vous n'avez pas encore déposé de sujet." />
          } @else if (c['statut'] > 1) {
            <p-message severity="secondary" text="Aucun sujet déposé pour cette campagne." />
          }
          <div class="actions" style="justify-content:flex-start">
            @if (c['statut'] === 1) { <p-button [label]="c['idSujet'] ? 'Voir mon sujet' : 'Déposer mon sujet'" icon="pi pi-file-edit" routerLink="/etudiant/mon-sujet" /> }
            @if (c['statut'] === 6 && c['idSujet']) { <p-button label="Voir mon tuteur" icon="pi pi-user" routerLink="/etudiant/mon-tuteur" /> }
            <p-button label="Suivi du dossier" [outlined]="true" routerLink="/etudiant/suivi-dossier" />
          </div>
        </div>
      } @empty {
        @if (!chargement()) { <p-message severity="info" text="Aucune campagne de stage n'est ouverte pour votre niveau de formation." /> }
      }
    </div>
  `,
})
export class MaCampagneComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly f = new FiltreListe<Ligne>(inject(PeriodeFiltreService));
  readonly campagnes = computed(() => this.f.liste());
  readonly chargement = signal(true);
  readonly statuts = STATUTS_CAMPAGNE;
  readonly statutsSujet = STATUTS_SUJET;
  readonly sevSujet = severiteSujet;
  readonly etapes = ETAPES_CAMPAGNE;
  readonly etape = etapeCampagne;
  readonly etapesDe = etapesCampagne;
  readonly niveau = signal<Ligne | null>(null);
  readonly envoi = signal(false);
  readonly enAttente = computed(() => (this.niveau()?.['demandes'] as Ligne[] | undefined)?.find((d) => d['statut'] === 0) ?? null);
  readonly dernierRefus = computed(() => {
    const d = (this.niveau()?.['demandes'] as Ligne[] | undefined)?.[0];
    return d && d['statut'] === 2 ? d : null;
  });
  readonly refusAffiche = computed(() => (this.enAttente() ? null : this.dernierRefus()));
  dialogue = false;
  idFormation: number | null = null;
  idNiveau: number | null = null;
  commentaire = '';

  niveauxDe(idFormation: number | null): Ligne[] {
    const f = (this.niveau()?.['formations'] as Ligne[] | undefined)?.find((x) => x['idFormation'] === idFormation);
    const actuel = this.niveau()?.['actuel']?.['idNiveauFormation'];
    return ((f?.['niveaux'] ?? []) as Ligne[]).filter((n) => n['idNiveauFormation'] !== actuel);
  }

  ouvrir(): void {
    this.idFormation = this.niveau()?.['idFormation'] ?? null;
    this.idNiveau = null;
    this.commentaire = '';
    this.dialogue = true;
  }

  envoyer(): void {
    if (!this.idNiveau) return;
    this.envoi.set(true);
    this.api.demanderChangementNiveau(this.idNiveau, this.commentaire.trim() || null).subscribe({
      next: (r) => { this.envoi.set(false); this.dialogue = false; this.toast.add({ severity: 'success', summary: r.message, life: 7000 }); this.chargerNiveau(); },
      error: (e) => { this.envoi.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 7000 }); },
    });
  }

  annuler(id: number): void {
    this.envoi.set(true);
    this.api.annulerChangementNiveau(id).subscribe({
      next: (r) => { this.envoi.set(false); this.toast.add({ severity: 'success', summary: r.message }); this.chargerNiveau(); },
      error: (e) => { this.envoi.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }

  private chargerNiveau(): void {
    this.api.niveauEtudiant().subscribe({ next: (n) => this.niveau.set(n) });
  }

  ngOnInit(): void {
    this.chargerNiveau();
    this.api.campagnesEtudiant().subscribe({
      next: (l) => { this.f.alimenter(l); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }
}
