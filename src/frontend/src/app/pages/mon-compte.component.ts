import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { MessageModule } from 'primeng/message';
import { CheckboxModule } from 'primeng/checkbox';
import { MessageService } from 'primeng/api';
import { AuthService } from '../core/auth.service';
import { PushService } from '../core/push.service';
import { InscriptionApiService } from '../core/inscription-api.service';
import { messageErreur } from '../core/admin-api.service';
import { libelleRole } from '../core/models';

/** « Mon compte » : profil, coordonnées et mot de passe (accessible à tout utilisateur connecté). */
import { VersionComponent } from '../shared/version.component';
@Component({
  selector: 'app-mon-compte',
  standalone: true,
  imports: [VersionComponent, FormsModule, InputTextModule, PasswordModule, ButtonModule, TagModule, MessageModule, CheckboxModule],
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
          <div class="card">
            <h2><i class="pi pi-bell"></i> Notifications sur cet appareil</h2>
            @switch (push.etat()) {
              @case ('ACTIF') {
                <p class="help">Activées : vous recevez les notifications de la plate-forme sur cet appareil, même application fermée.</p>
                <div class="prefs-push">
                  <span class="small"><b>Recevoir en push :</b></span>
                  @for (c of categoriesPush(); track c.code) {
                    <label class="pref-push">
                      <p-checkbox [binary]="true" [ngModel]="!desactivees().includes(c.code)" (ngModelChange)="basculerCategorie(c.code, $event)" />
                      <span><b>{{ c.libelle }}</b><small>{{ c.description }}</small></span>
                    </label>
                  }
                  <p class="help" style="margin:.2rem 0 0">Les notifications non reçues en push restent visibles dans l’écran Notifications.</p>
                </div>
                <div class="actions-push">
                  <p-button label="Envoyer un test" icon="pi pi-send" size="small" [outlined]="true" (onClick)="testerPush()" />
                  <p-button label="Désactiver" icon="pi pi-bell-slash" size="small" severity="secondary" [text]="true" [loading]="push.enCours()" (onClick)="push.desactiver()" />
                </div>
              }
              @case ('INACTIF') {
                <p class="help">Recevez une notification sur cet appareil à chaque nouvelle information (sujet validé, affectation, demande à traiter…).</p>
                <p-button label="Activer les notifications" icon="pi pi-bell" size="small" [loading]="push.enCours()" (onClick)="activerPush()" />
              }
              @case ('REFUSE') {
                <p-message severity="warn" text="Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages du navigateur (ou de l'iPhone : Réglages › Notifications), puis revenez ici." />
              }
              @case ('INSTALLER') {
                <p-message severity="info" text="Sur iPhone et iPad, ajoutez d'abord l'application à l'écran d'accueil (Partager › Sur l'écran d'accueil), ouvrez-la depuis l'icône, puis activez les notifications ici." />
              }
              @default {
                <p class="help">Ce navigateur ne permet pas les notifications push.</p>
              }
            }
          </div>
          <!-- Téléphone : le menu du compte de la barre du haut est remplacé par ces actions -->
          <div class="card seul-mobile actions-compte">
            <p-button label="Thème clair / sombre" icon="pi pi-moon" [outlined]="true" severity="secondary" styleClass="w-full" (onClick)="basculerTheme()" />
            <p-button label="Se déconnecter" icon="pi pi-sign-out" severity="danger" [outlined]="true" styleClass="w-full" (onClick)="auth.deconnexion()" />
            <app-version [centre]="true" />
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
  readonly push = inject(PushService);
  private readonly toastPush = inject(MessageService);
  private readonly api = inject(InscriptionApiService);

  readonly categoriesPush = signal<{ code: string; libelle: string; description: string }[]>([]);
  readonly desactivees = signal<string[]>([]);

  private chargerPreferencesPush(): void {
    this.push.preferences().then((p) => { this.categoriesPush.set(p.categories); this.desactivees.set(p.desactivees); }, () => undefined);
  }

  basculerCategorie(code: string, recue: boolean): void {
    const l = recue ? this.desactivees().filter((c) => c !== code) : [...new Set([...this.desactivees(), code])];
    this.desactivees.set(l);
    this.push.enregistrerPreferences(l).then(
      () => undefined,
      () => this.toastPush.add({ severity: 'error', summary: 'Préférence non enregistrée', life: 5000 }));
  }

  async activerPush(): Promise<void> {
    try {
      await this.push.activer();
      if (this.push.etat() === 'ACTIF') { this.toastPush.add({ severity: 'success', summary: 'Notifications activées sur cet appareil' }); this.chargerPreferencesPush(); }
    } catch {
      this.toastPush.add({ severity: 'error', summary: 'Activation impossible', detail: 'Réessayez ; vérifiez que les notifications sont autorisées.', life: 6000 });
    }
  }

  testerPush(): void {
    this.push.tester().then(
      () => this.toastPush.add({ severity: 'info', summary: 'Notification de test envoyée', detail: 'Elle doit arriver dans quelques secondes.' }),
      () => this.toastPush.add({ severity: 'error', summary: 'Envoi impossible', life: 6000 }));
  }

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
    this.push.actualiser().then(() => { if (this.push.etat() === 'ACTIF') this.chargerPreferencesPush(); }, () => undefined);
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
