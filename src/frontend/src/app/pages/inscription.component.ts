import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { InscriptionApiService } from '../core/inscription-api.service';
import { messageErreur } from '../core/admin-api.service';
import { FormationPublique } from '../core/models';

/**
 * « Demander une inscription » — formulaire public accessible par lien (spécifications § 3.2.5.1).
 * Aucun mot de passe : le compte n'existe qu'après l'acceptation par le référent de la formation.
 */
@Component({
  selector: 'app-inscription',
  standalone: true,
  imports: [FormsModule, RouterLink, InputTextModule, SelectModule, CheckboxModule, ButtonModule, MessageModule],
  template: `
    <div class="centre">
      @if (envoyee()) {
        <div class="card bloc">
          <div class="brand"><div class="logo">TS</div><b>Tuteurs de stage</b></div>
          <h1>Demande envoyée</h1>
          <p class="lead">
            Le référent de votre formation va examiner votre demande. Dès qu'elle sera acceptée, vous recevrez
            un e-mail pour définir votre mot de passe et accéder à la plate-forme.
          </p>
          <div><p-button label="Retour à la connexion" [outlined]="true" routerLink="/connexion" /></div>
        </div>
      } @else {
        <div class="disposition">
          <div class="card etapes">
            <div class="brand"><div class="logo">TS</div><b>Tuteurs de stage</b></div>
            <h1 style="font-size:1.3rem">Demande d'inscription</h1>
            <ol>
              <li><b>Vous envoyez ce formulaire</b> avec votre formation et votre niveau.</li>
              <li><b>Le référent de votre formation</b> accepte ou refuse la demande.</li>
              <li><b>Vous définissez votre mot de passe</b> grâce au lien reçu par e-mail.</li>
            </ol>
            <p class="help">Déjà inscrit une année précédente ? Votre compte est conservé : <a routerLink="/connexion">connectez-vous</a>.</p>
          </div>

          <form class="card formulaire" #f="ngForm" (ngSubmit)="envoyer(f)" novalidate>
            @if (erreur()) { <p-message severity="error" [text]="erreur()!" /> }
            <div class="grid">
              <div class="field">
                <label for="prenom">Prénom *</label>
                <input pInputText id="prenom" name="prenom" [(ngModel)]="d.prenom" required maxlength="100" #prenom="ngModel"
                       [class.ng-dirty]="soumis()" />
                @if (soumis() && prenom.invalid) { <small class="err">Champ obligatoire.</small> }
              </div>
              <div class="field">
                <label for="nom">Nom *</label>
                <input pInputText id="nom" name="nom" [(ngModel)]="d.nom" required maxlength="100" #nom="ngModel"
                       [class.ng-dirty]="soumis()" />
                @if (soumis() && nom.invalid) { <small class="err">Champ obligatoire.</small> }
              </div>
            </div>
            <div class="field">
              <label for="email">E-mail universitaire *</label>
              <input pInputText id="email" name="email" type="email" [(ngModel)]="d.email" required email
                     placeholder="prenom.nom@etu.univ.fr" autocomplete="email" #email="ngModel" [class.ng-dirty]="soumis()" />
              @if (soumis() && email.invalid) { <small class="err">E-mail invalide.</small> }
            </div>
            <div class="field">
              <label for="num">Numéro étudiant *</label>
              <input pInputText id="num" name="num" [(ngModel)]="d.numeroEtudiant" required pattern="[A-Za-z0-9-]{4,30}"
                     placeholder="22104578" #num="ngModel" [class.ng-dirty]="soumis()" />
              @if (soumis() && num.invalid) { <small class="err">Numéro étudiant invalide.</small> }
            </div>
            <div class="grid">
              <div class="field">
                <label for="formation">Formation *</label>
                <p-select inputId="formation" name="formation" [options]="formations()" optionLabel="libelle" optionValue="idFormation"
                          [ngModel]="idFormation" (ngModelChange)="choisirFormation($event); idNiveau = null" placeholder="Choisir" styleClass="w-full"
                          [loading]="chargement()" />
              </div>
              <div class="field">
                <label for="niveau">Niveau *</label>
                <p-select inputId="niveau" name="niveau" [options]="niveaux()" optionLabel="libelle" optionValue="idNiveauFormation"
                          [(ngModel)]="idNiveau" [disabled]="!idFormation" placeholder="Choisir" styleClass="w-full" />
              </div>
            </div>
            @if (soumis() && !idNiveau) { <small class="err">Choisissez votre formation et votre niveau.</small> }
            <!-- Champ piège anti-robot, invisible pour les utilisateurs -->
            <input type="text" name="site" [(ngModel)]="d.site" tabindex="-1" autocomplete="off" class="piege" aria-hidden="true" />
            <div style="display:flex;gap:.6rem;align-items:flex-start">
              <p-checkbox inputId="ok" name="ok" [binary]="true" [(ngModel)]="d.consentement" />
              <label for="ok" style="font-size:.9rem">J'accepte que mes données soient utilisées pour la gestion des stages.</label>
            </div>
            @if (soumis() && !d.consentement) { <small class="err">Cochez la case pour continuer.</small> }
            <div class="actions" style="justify-content:space-between;align-items:center">
              <a routerLink="/connexion" class="small">J'ai déjà un compte</a>
              <p-button type="submit" label="Envoyer ma demande" icon="pi pi-send" [loading]="envoi()" />
            </div>
          </form>
        </div>
      }
    </div>
  `,
  styles: `
    .centre { min-height: 100vh; display: grid; place-items: center; padding: 1rem; }
    .disposition { display: flex; flex-wrap: wrap; gap: 1rem; width: 100%; max-width: 920px; align-items: flex-start; }
    .etapes { flex: 1 1 280px; max-width: 340px; }
    .etapes ol { margin: 0; padding-left: 1.1rem; display: flex; flex-direction: column; gap: .5rem; font-size: .9rem; }
    .formulaire { flex: 999 1 420px; }
    .bloc { max-width: 520px; }
    .brand { display: flex; align-items: center; gap: .6rem; }
    .logo { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; font-weight: 700;
            background: var(--p-primary-color); color: var(--p-primary-contrast-color); }
    .err { color: var(--p-red-600); font-size: .78rem; }
    .piege { position: absolute; left: -9999px; width: 1px; height: 1px; opacity: 0; }
  `,
})
export class InscriptionComponent implements OnInit {
  private readonly api = inject(InscriptionApiService);
  private readonly route = inject(ActivatedRoute);

  readonly formations = signal<FormationPublique[]>([]);
  readonly chargement = signal(true);
  readonly envoi = signal(false);
  readonly envoyee = signal(false);
  readonly soumis = signal(false);
  readonly erreur = signal<string | null>(null);

  idFormation: number | null = null;
  idNiveau: number | null = null;
  d = { prenom: '', nom: '', email: '', numeroEtudiant: '', consentement: false, site: '' };

  readonly niveaux = computed(() => this.formations().find((f) => f.idFormation === this.idFormationSignal())?.niveaux ?? []);
  private readonly idFormationSignal = signal<number | null>(null);

  ngOnInit(): void {
    this.api.formationsPubliques().subscribe({
      next: (l) => {
        this.formations.set(l);
        const code = (this.route.snapshot.queryParamMap.get('formation') ?? '').trim().toUpperCase();
        const ciblee = code ? l.find((f) => f.code.toUpperCase() === code) : undefined;
        if (ciblee) this.choisirFormation(ciblee.idFormation);
        else if (l.length === 1) this.choisirFormation(l[0].idFormation);
        this.chargement.set(false);
      },
      error: (e) => { this.chargement.set(false); this.erreur.set(messageErreur(e)); },
    });
  }

  choisirFormation(id: number | null): void {
    this.idFormation = id;
    this.idFormationSignal.set(id);
  }

  envoyer(f: NgForm): void {
    this.soumis.set(true);
    this.erreur.set(null);
    this.idFormationSignal.set(this.idFormation);
    if (f.invalid || !this.idNiveau || !this.d.consentement) return;
    this.envoi.set(true);
    this.api.deposerDemande({
      prenom: this.d.prenom.trim(),
      nom: this.d.nom.trim(),
      email: this.d.email.trim().toLowerCase(),
      numeroEtudiant: this.d.numeroEtudiant.trim(),
      idNiveauFormation: this.idNiveau,
      consentement: true,
      ...(this.d.site ? { site: this.d.site } : {}),
    }).subscribe({
      next: () => { this.envoi.set(false); this.envoyee.set(true); },
      error: (e) => { this.envoi.set(false); this.erreur.set(messageErreur(e)); },
    });
  }
}
