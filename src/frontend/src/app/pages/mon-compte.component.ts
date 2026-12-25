import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { MessageService } from 'primeng/api';
import { AuthService } from '../core/auth.service';
import { InscriptionApiService } from '../core/inscription-api.service';
import { messageErreur } from '../core/admin-api.service';
import { libelleRole } from '../core/models';

/** « Mon compte » : profil, coordonnées et mot de passe (accessible à tout utilisateur connecté). */
@Component({
  selector: 'app-mon-compte',
  standalone: true,
  imports: [FormsModule, InputTextModule, PasswordModule, ButtonModule, TagModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Mon compte</h1>
          <p class="lead">Votre profil, vos coordonnées et votre mot de passe.</p>
        </div>
      </div>
      <div class="row">
        <div class="col-main">
          <form class="card" (ngSubmit)="enregistrer()">
            <h2>Profil</h2>
            <div class="grid">
              <div class="field"><label for="prenom">Prénom *</label><input pInputText id="prenom" name="prenom" [(ngModel)]="prenom" /></div>
              <div class="field"><label for="nom">Nom *</label><input pInputText id="nom" name="nom" [(ngModel)]="nom" /></div>
            </div>
            <div class="grid">
              <div class="field"><label for="email">E-mail (identifiant)</label><input pInputText id="email" name="email" [value]="moi()?.email ?? ''" disabled /></div>
              <div class="field"><label for="tel">Téléphone</label><input pInputText id="tel" name="tel" [(ngModel)]="telephone" /></div>
            </div>
            <div class="actions"><p-button type="submit" label="Enregistrer" icon="pi pi-check" [loading]="enCours()" /></div>
          </form>

          <form class="card" (ngSubmit)="changerMotDePasse()">
            <h2>Mot de passe</h2>
            <div class="grid">
              <div class="field">
                <label for="mdp1">Nouveau mot de passe</label>
                <p-password inputId="mdp1" name="mdp1" [(ngModel)]="mdp1" [toggleMask]="true" styleClass="w-full" [inputStyle]="{ width: '100%' }"
                            weakLabel="Faible" mediumLabel="Moyen" strongLabel="Fort" promptLabel="Au moins 8 caractères" />
              </div>
              <div class="field">
                <label for="mdp2">Confirmation</label>
                <p-password inputId="mdp2" name="mdp2" [(ngModel)]="mdp2" [feedback]="false" [toggleMask]="true" styleClass="w-full" [inputStyle]="{ width: '100%' }" />
              </div>
            </div>
            <div class="actions"><p-button type="submit" label="Changer mon mot de passe" [outlined]="true" [loading]="enCoursMdp()" /></div>
          </form>
        </div>

        <div class="col-side">
          <!-- Téléphone : le menu du compte de la barre du haut est remplacé par ces actions -->
          <div class="card seul-mobile actions-compte">
            <p-button label="Thème clair / sombre" icon="pi pi-moon" [outlined]="true" severity="secondary" styleClass="w-full" (onClick)="basculerTheme()" />
            <p-button label="Se déconnecter" icon="pi pi-sign-out" severity="danger" [outlined]="true" styleClass="w-full" (onClick)="auth.deconnexion()" />
          </div>
          <div class="card">
            <h2>Rôles</h2>
            <div class="toolbar">@for (r of roles(); track r) { <p-tag [value]="r" severity="info" /> }</div>
          </div>
          @if (moi()?.etudiant; as e) {
            <div class="card">
              <h2>Scolarité</h2>
              <p class="help">Numéro étudiant : <b>{{ e.numeroEtudiant }}</b></p>
              <p class="help">Formation : <b>{{ e.formation }}</b></p>
              <p class="help">Dernier niveau connu : <b>{{ e.dernierNiveau ?? '— (aucun sujet soumis)' }}</b></p>
              <p class="small">Votre compte est conservé d'une année sur l'autre.</p>
            </div>
          }
          @if (moi()?.departement || moi()?.bureau) {
            <div class="card">
              <h2>Enseignant</h2>
              <p class="help">Département : <b>{{ moi()?.departement ?? '—' }}</b></p>
              <p class="help">Bureau : <b>{{ moi()?.bureau ?? '—' }}</b></p>
            </div>
          }
        </div>
      </div>
    </div>
  `,
})
export class MonCompteComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(InscriptionApiService);

  basculerTheme(): void {
    document.documentElement.classList.toggle('app-dark');
  }
  private readonly toast = inject(MessageService);

  readonly moi = this.auth.moi;
  readonly roles = computed(() => this.auth.roles().map(libelleRole));
  readonly enCours = signal(false);
  readonly enCoursMdp = signal(false);
  prenom = '';
  nom = '';
  telephone = '';
  mdp1 = '';
  mdp2 = '';

  ngOnInit(): void {
    const m = this.moi();
    this.prenom = m?.prenom ?? '';
    this.nom = m?.nom ?? '';
    this.telephone = m?.telephone ?? '';
  }

  enregistrer(): void {
    if (!this.prenom.trim() || !this.nom.trim()) {
      this.toast.add({ severity: 'warn', summary: 'Prénom et nom sont obligatoires.' });
      return;
    }
    this.enCours.set(true);
    this.api.modifierProfil({ prenom: this.prenom.trim(), nom: this.nom.trim(), telephone: this.telephone.trim() || null }).subscribe({
      next: (m) => {
        this.auth.majMoi(m);
        this.enCours.set(false);
        this.toast.add({ severity: 'success', summary: 'Profil enregistré' });
      },
      error: (e) => {
        this.enCours.set(false);
        this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) });
      },
    });
  }

  async changerMotDePasse(): Promise<void> {
    if (this.mdp1.length < 8) {
      this.toast.add({ severity: 'warn', summary: 'Le mot de passe doit contenir au moins 8 caractères.' });
      return;
    }
    if (this.mdp1 !== this.mdp2) {
      this.toast.add({ severity: 'warn', summary: 'Les deux mots de passe sont différents.' });
      return;
    }
    this.enCoursMdp.set(true);
    try {
      await this.auth.definirMotDePasse(this.mdp1);
      this.mdp1 = this.mdp2 = '';
      this.toast.add({ severity: 'success', summary: 'Mot de passe modifié' });
    } catch (e) {
      this.toast.add({ severity: 'error', summary: 'Erreur', detail: e instanceof Error ? e.message : 'Modification impossible.' });
    } finally {
      this.enCoursMdp.set(false);
    }
  }
}
