import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { AuthService } from '../core/auth.service';
import { InscriptionApiService } from '../core/inscription-api.service';

import { VersionComponent } from '../shared/version.component';
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [VersionComponent, FormsModule, RouterLink, InputTextModule, PasswordModule, ButtonModule, MessageModule],
  template: `
    <div class="centre">
      <form class="card connexion" (ngSubmit)="valider()" #f="ngForm">
        <div class="brand"><div class="logo">TS</div><b>Tuteurs de stage</b></div>
        <h1>Se connecter</h1>
        @if (erreur()) { <p-message severity="error" [text]="erreur()!" /> }
        <div class="field">
          <label for="email">E-mail</label>
          <input pInputText id="email" name="email" type="email" autocomplete="email" [(ngModel)]="email" required />
        </div>
        <div class="field">
          <label for="mdp">Mot de passe</label>
          <p-password inputId="mdp" name="mdp" [(ngModel)]="motDePasse" [feedback]="false" [toggleMask]="true"
                      autocomplete="current-password" styleClass="w-full" [inputStyle]="{ width: '100%' }" required />
        </div>
        <p-button type="submit" label="Se connecter" [loading]="enCours()" [disabled]="!f.valid" styleClass="w-full" />
        @if (info()) { <p-message severity="success" [text]="info()!" /> }
        <p-button type="button" label="Mot de passe oublié ou jamais défini ?" [link]="true" size="small" [loading]="envoiLien()"
                  (onClick)="motDePasseOublie()" />
        <p class="help">
          Étudiant sans compte ? <a routerLink="/inscription">Demander une inscription</a>.
          Le lien pour définir votre mot de passe est envoyé par e-mail après l'acceptation par le référent de votre formation.
        </p>
      </form>
      <app-version [centre]="true" class="version-connexion" />
    </div>
  `,
  styles: `
    .centre { min-height: 100vh; display: grid; place-items: center; align-content: center; padding: 1rem; }
    .connexion { width: 100%; max-width: 400px; }
    .brand { display: flex; align-items: center; gap: .6rem; }
    .logo { width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; font-weight: 700;
            background: var(--p-primary-color); color: var(--p-primary-contrast-color); }
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  email = '';
  motDePasse = '';
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);
  readonly info = signal<string | null>(null);
  readonly envoiLien = signal(false);
  private readonly api = inject(InscriptionApiService);

  motDePasseOublie(): void {
    this.erreur.set(null);
    this.info.set(null);
    const email = this.email.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      this.erreur.set('Saisissez votre adresse e-mail ci-dessus, puis cliquez de nouveau.');
      return;
    }
    this.envoiLien.set(true);
    this.api.motDePasseOublie(email).subscribe({
      next: (r) => { this.envoiLien.set(false); this.info.set(r.message); },
      error: () => { this.envoiLien.set(false); this.erreur.set('Envoi impossible pour le moment, réessayez plus tard.'); },
    });
  }

  async valider(): Promise<void> {
    this.enCours.set(true);
    this.erreur.set(null);
    try {
      await this.auth.connexion(this.email.trim(), this.motDePasse);
      await this.router.navigateByUrl(this.route.snapshot.queryParamMap.get('retour') ?? '/accueil');
    } catch (e) {
      this.erreur.set(e instanceof Error ? e.message : 'Connexion impossible.');
    } finally {
      this.enCours.set(false);
    }
  }
}
