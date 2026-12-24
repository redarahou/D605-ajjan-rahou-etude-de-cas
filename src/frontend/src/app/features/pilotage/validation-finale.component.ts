import { Component, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { CampagneResume, peut } from '../../core/metier';
import { CampagneSelecteurComponent } from '../../shared/campagne-selecteur.component';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Validation finale » (spécifications § 3.2.2.6). */
@Component({
  selector: 'app-validation-finale',
  standalone: true,
  imports: [RouterLink, ButtonModule, MessageModule, CampagneSelecteurComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Validation finale</h1>
          <p class="lead">Contrôle global puis publication des résultats aux étudiants et aux tuteurs.</p>
        </div>
      </div>
      <app-campagne-selecteur (campagneChange)="choisir($event)" />
      @if (k(); as x) {
        <div class="card">
          <h2>Contrôle global</h2>
          <ul class="checks">
            <li>{{ x['sujets'] > 0 ? '✅' : '❌' }} {{ x['sujets'] }} sujet(s) dans la campagne</li>
            <li>{{ x['sujetsSansTuteur'] === 0 ? '✅' : '❌' }} Sujets sans tuteur : {{ x['sujetsSansTuteur'] }}
              @if (x['sujetsSansTuteur']) { — <a routerLink="/pilotage/affectation">affecter</a> }</li>
            <li>{{ x['demandesEnAttente'] === 0 ? '✅' : '❌' }} Demandes en attente : {{ x['demandesEnAttente'] }}
              @if (x['demandesEnAttente']) { — <a routerLink="/pilotage/demandes">traiter</a> }</li>
            <li>{{ x['derogationsSansMotif'] === 0 ? '✅' : '❌' }} Dérogations de capacité : {{ x['derogations'] }} (sans motif : {{ x['derogationsSansMotif'] }})</li>
          </ul>
          @if (x['statut'] === 6) {
            <p-message severity="success" text="Campagne validée : les résultats sont publiés." />
          } @else if (x['statut'] === 7) {
            <p-message severity="error" text="Campagne annulée." />
          } @else if (x['statut'] === 5 && !peut(campagne(), 'VALIDATION_FINALE')) {
            <p-message severity="info" text="Votre délégation ne comprend pas la validation finale : le responsable de la campagne doit la prononcer." />
          } @else if (x['statut'] !== 5) {
            <p-message severity="info" text="La validation finale est possible après la clôture de la validation des tuteurs (étape 5)." />
          } @else {
            <div class="actions" style="justify-content:flex-start">
              <p-button label="Valider et publier les résultats" icon="pi pi-verified" [disabled]="!x['ok']" [loading]="enCours()" (onClick)="valider()" />
              <p-button label="Rouvrir la validation des tuteurs" icon="pi pi-replay" severity="secondary" [outlined]="true" routerLink="/pilotage/campagnes" />
            </div>
            <p class="help">Besoin de plus de temps pour les tuteurs ? Rouvrez la validation (prolongation) depuis « Campagnes de stage » tant que la validation finale n'est pas exécutée.</p>
          }
        </div>
      }
    </div>
  `,
  styles: [`.checks { list-style: none; padding: 0; display: flex; flex-direction: column; gap: .5rem; }`],
})
export class ValidationFinaleComponent {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly selecteur = viewChild.required(CampagneSelecteurComponent);
  readonly campagne = signal<CampagneResume | null>(null);
  readonly k = signal<Ligne | null>(null);
  readonly enCours = signal(false);
  readonly peut = peut;

  choisir(c: CampagneResume | null): void {
    this.campagne.set(c);
    this.k.set(null);
    if (!c) return;
    this.api.controlesValidation(c.idCampagne).subscribe({ next: (r) => this.k.set(r), error: (e) => this.erreur(e) });
  }

  valider(): void {
    const c = this.campagne();
    if (!c) return;
    this.confirmation.confirm({
      header: 'Validation finale',
      message: 'Les affectations deviennent définitives et les étudiants découvrent leur tuteur. Cette action est irréversible.',
      acceptLabel: 'Valider',
      rejectLabel: 'Annuler',
      accept: () => {
        this.enCours.set(true);
        this.api.validationFinale(c.idCampagne).subscribe({
          next: (r) => { this.enCours.set(false); this.toast.add({ severity: 'success', summary: r.message }); this.selecteur().recharger(); },
          error: (e) => { this.enCours.set(false); this.erreur(e); },
        });
      },
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
