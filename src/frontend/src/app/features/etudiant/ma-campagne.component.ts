import { Component, OnInit, inject, signal } from '@angular/core';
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
  imports: [DatePipe, RouterLink, StepsModule, TagModule, ButtonModule, MessageModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Ma campagne de stage</h1>
          <p class="lead">Calendrier de la campagne de votre niveau de formation et état de votre sujet.</p>
        </div>
      </div>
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
        @if (!chargement()) { <p-message severity="info" text="Aucune campagne de stage n'est ouverte pour votre formation." /> }
      }
    </div>
  `,
})
export class MaCampagneComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly campagnes = signal<Ligne[]>([]);
  readonly chargement = signal(true);
  readonly statuts = STATUTS_CAMPAGNE;
  readonly statutsSujet = STATUTS_SUJET;
  readonly sevSujet = severiteSujet;
  readonly etapes = ETAPES_CAMPAGNE;
  readonly etape = etapeCampagne;
  readonly etapesDe = etapesCampagne;

  ngOnInit(): void {
    this.api.campagnesEtudiant().subscribe({
      next: (l) => { this.campagnes.set(l); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }
}
