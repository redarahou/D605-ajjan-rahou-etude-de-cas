import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type { EmailOtpType } from '@supabase/supabase-js';
import { supabase } from '../core/supabase';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';
import { MessageModule } from 'primeng/message';
import { AuthService } from '../core/auth.service';

/** Page ouverte depuis l'e-mail d'invitation (compte créé par l'administrateur ou après inscription). */
@Component({
  selector: 'app-definir-mot-de-passe',
  standalone: true,
  imports: [FormsModule, PasswordModule, ButtonModule, MessageModule],
  template: `
    <div class="centre">
      <form class="card bloc" (ngSubmit)="valider()">
        <h1>Définir mon mot de passe</h1>
        @if (verification()) { <p-message severity="info" text="Vérification du lien…" /> }
        <p class="help">Au moins 8 caractères.</p>
        @if (erreur()) { <p-message severity="error" [text]="erreur()!" /> }
        <div class="field">
          <label for="mdp1">Nouveau mot de passe</label>
          <p-password inputId="mdp1" name="mdp1" [(ngModel)]="mdp1" [toggleMask]="true" styleClass="w-full"
                      [inputStyle]="{ width: '100%' }" weakLabel="Faible" mediumLabel="Moyen" strongLabel="Fort"
                      promptLabel="Choisissez un mot de passe" />
        </div>
        <div class="field">
          <label for="mdp2">Confirmation</label>
          <p-password inputId="mdp2" name="mdp2" [(ngModel)]="mdp2" [feedback]="false" [toggleMask]="true"
                      styleClass="w-full" [inputStyle]="{ width: '100%' }" />
        </div>
        <p-button type="submit" label="Enregistrer" [loading]="enCours()" styleClass="w-full" />
      </form>
    </div>
  `,
  styles: `.centre { min-height: 100vh; display: grid; place-items: center; padding: 1rem; } .bloc { width: 100%; max-width: 400px; }`,
})
export class DefinirMotDePasseComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  readonly verification = signal(false);
  mdp1 = '';
  mdp2 = '';
  readonly enCours = signal(false);
  readonly erreur = signal<string | null>(null);

  /**
   * Lien des e-mails Supabase (modèles personnalisés) : ?token_hash=…&type=invite|recovery.
   * Le jeton est vérifié ici, ce qui ouvre la session sans dépendre des « Redirect URLs » de Supabase.
   * Les anciens liens (#access_token=…) sont aussi pris en charge par supabase-js.
   */
  async ngOnInit(): Promise<void> {
    const q = this.route.snapshot.queryParamMap;
    const tokenHash = q.get('token_hash');
    const type = (q.get('type') ?? 'invite') as EmailOtpType;
    if (!tokenHash) return;
    this.verification.set(true);
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    this.verification.set(false);
    if (error) {
      this.erreur.set('Ce lien a expiré ou a déjà été utilisé. Demandez un nouveau lien à l’administrateur.');
    }
    // Retire le jeton de l'adresse
    await this.router.navigate([], { queryParams: {}, replaceUrl: true });
  }

  async valider(): Promise<void> {
    if (this.mdp1.length < 8) return this.erreur.set('Le mot de passe doit contenir au moins 8 caractères.');
    if (this.mdp1 !== this.mdp2) return this.erreur.set('Les deux mots de passe sont différents.');
    this.enCours.set(true);
    try {
      await this.auth.definirMotDePasse(this.mdp1);
      await this.router.navigateByUrl('/accueil');
    } catch (e) {
      this.erreur.set(e instanceof Error ? e.message : 'Enregistrement impossible.');
    } finally {
      this.enCours.set(false);
    }
  }
}
