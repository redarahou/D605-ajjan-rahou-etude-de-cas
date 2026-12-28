import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { AuthService } from '../core/auth.service';
import { MetierApiService } from '../core/metier-api.service';
import { NotificationsService } from '../core/notifications.service';
import { STATUTS_CAMPAGNE, STATUTS_SUJET, TableauDeBord } from '../core/metier';
import { construireTuiles } from '../layout/menu';

interface Carte { titre: string; texte: string; lien: string; action: string }

import { VersionComponent } from '../shared/version.component';
@Component({
  selector: 'app-accueil',
  standalone: true,
  imports: [VersionComponent, RouterLink, ButtonModule, DatePipe],
  template: `
    <!-- Téléphone : bandeau et menu en tuiles (§ 6.3) -->
    <div class="accueil-mobile">
      <div class="hero" [style.background]="degrade()">
        <div class="hero-tete">
          <span class="hero-logo"><i class="pi pi-graduation-cap"></i></span>
          <div class="hero-app"><b>Tuteurs de stage</b><small>{{ roles() }}</small></div>
          <a routerLink="/mon-compte" class="hero-avatar" aria-label="Mon compte">{{ initiales() }}</a>
        </div>
        <div class="hero-bonjour">Bonjour {{ auth.moi()?.prenom }}</div>
        @if (auth.moi()?.etudiant; as e) { <div class="hero-sous">{{ e.formation }}{{ e.dernierNiveau ? ' · ' + e.dernierNiveau : '' }}</div> }
        @if (bord()?.campagne; as c) {
          <a class="hero-campagne" [routerLink]="c.lien">
            <i class="pi pi-calendar"></i>
            <span class="hc-texte"><b>{{ c.titre }}</b>
              <small>{{ statutCampagne(c.statut) }}@if (c.echeance) { · jusqu’au {{ c.echeance | date: 'dd/MM' }} }</small>
              @if (estEtudiant()) {
                <span class="progression" [attr.aria-label]="'Étape ' + (c.statut + 1) + ' sur 7'">
                  @for (k of etapes; track k) { <span [class.faite]="k <= c.statut"></span> }
                </span>
                @if (c.statutSujet !== null) { <small>Mon sujet : {{ statutSujet(c.statutSujet) }}{{ c.tuteur ? ' · tuteur ' + c.tuteur : '' }}</small> }
              }
            </span>
            <i class="pi pi-chevron-right"></i>
          </a>
        }
      </div>
      @for (e of espaces(); track e.libelle) {
        <section class="espace" [style.--esp]="e.couleur">
          <h2><i [class]="e.icone"></i>{{ e.libelle }}</h2>
          <div class="tuiles">
            @for (t of e.tuiles; track t.lien) {
              <a class="tuile" [routerLink]="t.lien">
                @if (t.compteur && compteur(t.compteur)) { <span class="pastille">{{ compteur(t.compteur) }}</span> }
                <span class="rond"><i [class]="t.icon"></i></span>
                <span class="lib">{{ t.label }}</span>
              </a>
            }
          </div>
        </section>
      } @empty {
        <p class="help" style="padding:1rem">Aucun rôle ne vous est attribué : contactez l'administrateur.</p>
      }
      @if (derniere(); as n) {
        <a class="card derniere" routerLink="/notifications"><i class="pi pi-bell"></i><span><b>{{ n.titre }}</b><small>{{ n.dateCreation | date: 'dd/MM HH:mm' }}</small></span></a>
      }
      <div class="version-mobile"><app-version [centre]="true" /></div>
    </div>

    <div class="page accueil-ordi">
      <div class="page-head">
        <div>
          <h1>Bonjour {{ auth.moi()?.prenom }}</h1>
          <p class="lead">Tableau de bord adapté à vos rôles.</p>
        </div>
      </div>
      <div class="grid">
        @for (c of cartes(); track c.titre) {
          <div class="card">
            <h2>{{ c.titre }}</h2>
            <p class="help">{{ c.texte }}</p>
            <div><p-button size="small" [outlined]="true" [label]="c.action" [routerLink]="c.lien" /></div>
          </div>
        } @empty {
          <p class="help">Aucun rôle ne vous est attribué : contactez l'administrateur.</p>
        }
      </div>
    </div>
  `,
})
export class AccueilComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(MetierApiService);
  private readonly notifs = inject(NotificationsService);
  readonly bord = signal<TableauDeBord | null>(null);
  readonly etapes = [0, 1, 2, 3, 4, 5, 6];
  readonly espaces = computed(() => construireTuiles(this.auth.roles(), this.auth.moi()?.delegationsRecues ?? []));
  readonly estEtudiant = computed(() => this.auth.aRole('ETUDIANT'));
  readonly roles = computed(() => this.espaces().map((e) => e.libelle).join(' · '));
  readonly initiales = computed(() => {
    const m = this.auth.moi();
    return m ? `${m.prenom.charAt(0)}${m.nom.charAt(0)}`.toUpperCase() : '?';
  });
  /** Bandeau aux couleurs du premier espace (étudiant : vert d'eau ; enseignant : indigo). */
  readonly degrade = computed(() => this.estEtudiant() && this.espaces().length === 1
    ? 'linear-gradient(135deg, #134e4a, #0d9488)' : 'linear-gradient(135deg, #1e1b4b, #4338ca 60%, #6366f1)');
  readonly derniere = computed(() => this.notifs.notifications().find((n) => !n.dateLecture) ?? null);

  ngOnInit(): void {
    this.notifs.demarrer();
    this.api.tableauDeBord().subscribe({ next: (b) => this.bord.set(b), error: () => undefined });
  }

  compteur(cle: string): number { return this.bord()?.compteurs[cle] ?? 0; }
  statutCampagne(s: number): string { return STATUTS_CAMPAGNE[s] ?? ''; }
  statutSujet(s: number): string { return STATUTS_SUJET[s] ?? ''; }

  readonly cartes = computed<Carte[]>(() => {
    const c: Carte[] = [];
    if (this.auth.aRole('ADMIN')) {
      c.push({ titre: 'Administration', texte: 'Comptes, rôles et habilitations.', lien: '/admin/utilisateurs', action: 'Gérer les utilisateurs' });
      c.push({ titre: 'Formations et référents', texte: 'Formations, niveaux et enseignants référents.', lien: '/admin/formations', action: 'Ouvrir' });
    }
    if (this.auth.aRole('RESPONSABLE_STAGE')) c.push({ titre: 'Pilotage', texte: 'Campagnes de stage et affectations.', lien: '/pilotage/campagnes', action: 'Mes campagnes' });
    if (this.auth.aRole('TUTEUR')) c.push({ titre: 'Espace tuteur', texte: 'Positionnement sur les campagnes.', lien: '/tuteur/mes-campagnes', action: 'Mon positionnement' });
    if (this.auth.aRole('REFERENT_FORMATION')) c.push({ titre: 'Espace référent', texte: "Demandes d'inscription des étudiants.", lien: '/referent/demandes', action: 'Traiter les demandes' });
    if (this.auth.aRole('ETUDIANT')) c.push({ titre: 'Mon stage', texte: 'Ma campagne et mon sujet de stage.', lien: '/etudiant/ma-campagne', action: 'Ma campagne' });
    return c;
  });
}
