import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { PasswordModule } from 'primeng/password';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { AdminApiService, ConfigurationSmtp, SaisieSmtp, messageErreur } from '../../../core/admin-api.service';
import { AuthService } from '../../../core/auth.service';

interface Preset { id: string; libelle: string; hote: string; port: number; securite: SaisieSmtp['securite']; aide: string }

const PRESETS: Preset[] = [
  { id: 'fac', libelle: 'Serveur SMTP de la faculté', hote: '', port: 587, securite: 'STARTTLS',
    aide: "Renseignez l'hôte, le port et le compte fournis par la DSI de l'université." },
  { id: 'brevo', libelle: 'Brevo (gratuit : 300 e-mails/jour)', hote: 'smtp-relay.brevo.com', port: 587, securite: 'STARTTLS',
    aide: 'Identifiant : le « login SMTP » affiché dans Brevo → SMTP & API ; mot de passe : une clé SMTP. L’expéditeur doit être une adresse validée dans Brevo.' },
  { id: 'resend', libelle: 'Resend (gratuit : 100 e-mails/jour)', hote: 'smtp.resend.com', port: 465, securite: 'SSL',
    aide: 'Identifiant : « resend » ; mot de passe : une clé d’API Resend. L’expéditeur doit appartenir à un domaine vérifié dans Resend (Domains).' },
  { id: 'gmail', libelle: 'Gmail / Google Workspace', hote: 'smtp.gmail.com', port: 587, securite: 'STARTTLS',
    aide: 'Identifiant : l’adresse Gmail ; mot de passe : un « mot de passe d’application » (validation en deux étapes requise).' },
  { id: 'm365', libelle: 'Microsoft 365 / Outlook', hote: 'smtp.office365.com', port: 587, securite: 'STARTTLS',
    aide: 'Identifiant : l’adresse de la boîte ; l’authentification SMTP doit être autorisée pour ce compte.' },
];

/** Paramètres → Serveur d'envoi des e-mails (SMTP) : configuration, test et activation. */
@Component({
  selector: 'app-smtp',
  standalone: true,
  imports: [DatePipe, FormsModule, InputTextModule, InputNumberModule, PasswordModule, SelectModule, ToggleSwitchModule, ButtonModule, TagModule, MessageModule],
  template: `
    <div class="card">
      <div class="page-head">
        <h2>Serveur d'envoi des e-mails (SMTP)</h2>
        @if (config(); as c) {
          <p-tag [value]="c.estActif ? 'Actif' : 'Inactif'" [severity]="c.estActif ? 'success' : 'secondary'" />
        } @else {
          <p-tag value="Non configuré" severity="warn" />
        }
      </div>
      <p class="help">
        Utilisé pour les invitations et les liens de mot de passe. Sans serveur actif, ces e-mails passent par le service de
        test de Supabase : limité à quelques envois par heure et aux seuls membres de l'équipe du projet.
      </p>

      <div class="form">
        <div class="field">
          <label>Modèle</label>
          <p-select [options]="presets" optionLabel="libelle" optionValue="id" [(ngModel)]="preset" (onChange)="appliquerPreset()" styleClass="w-full" />
          <small class="help">{{ aidePreset() }}</small>
        </div>
        <div class="grid3">
          <div class="field" style="grid-column: span 2"><label for="hote">Hôte *</label><input pInputText id="hote" [(ngModel)]="f.hote" placeholder="smtp.u-picardie.fr" /></div>
          <div class="field"><label>Port *</label><p-inputnumber [(ngModel)]="f.port" [useGrouping]="false" [min]="1" [max]="65535" /></div>
        </div>
        <div class="field">
          <label>Sécurité</label>
          <p-select [options]="securites" optionLabel="label" optionValue="value" [(ngModel)]="f.securite" styleClass="w-full" />
        </div>
        <div class="grid2">
          <div class="field"><label for="user">Identifiant</label><input pInputText id="user" [(ngModel)]="f.utilisateur" autocomplete="off" /></div>
          <div class="field">
            <label for="mdp">Mot de passe / clé SMTP</label>
            <p-password inputId="mdp" [(ngModel)]="f.motDePasse" [feedback]="false" [toggleMask]="true" autocomplete="new-password"
                        [placeholder]="config()?.motDePasseEnregistre ? 'Enregistré : laisser vide pour le conserver' : ''"
                        styleClass="w-full" [inputStyle]="{ width: '100%' }" />
          </div>
        </div>
        <div class="grid2">
          <div class="field"><label for="exp">Adresse d'expédition *</label><input pInputText id="exp" type="email" [(ngModel)]="f.expediteurEmail" placeholder="stages@u-picardie.fr" /></div>
          <div class="field"><label for="nom">Nom d'expéditeur</label><input pInputText id="nom" [(ngModel)]="f.expediteurNom" placeholder="Tuteurs de stage – UPJV" /></div>
        </div>
        <div class="field"><label for="rep">Adresse de réponse</label><input pInputText id="rep" type="email" [(ngModel)]="f.repondreA" placeholder="Facultatif" /></div>
        <label class="toolbar"><p-toggleswitch [(ngModel)]="f.estActif" /> Utiliser ce serveur pour les e-mails de l'application</label>

        <div class="test">
          <div class="field" style="flex:1"><label for="dest">Envoyer un e-mail de test à</label><input pInputText id="dest" type="email" [(ngModel)]="destinataire" /></div>
          <p-button label="Tester" icon="pi pi-send" [outlined]="true" [loading]="test()" [disabled]="!destinataire || !f.hote || !f.expediteurEmail" (onClick)="tester()" />
        </div>
        @if (config()?.resultatDernierTest; as r) {
          <p-message [severity]="r.startsWith('OK') ? 'success' : 'error'" [text]="r + ' (' + (config()!.dateDernierTest | date: 'dd/MM/yyyy HH:mm') + ')'" />
        }
        <div class="actions">
          <p-button label="Enregistrer" icon="pi pi-check" [loading]="enregistrement()" (onClick)="enregistrer()" />
        </div>
        <p class="help">Le mot de passe est chiffré dans la base et n'est jamais réaffiché. Testez avant d'activer.</p>
      </div>
    </div>
  `,
  styles: `
    .form { display: flex; flex-direction: column; gap: .8rem; }
    .grid2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: .8rem; }
    .grid3 { display: grid; grid-template-columns: 2fr 1fr; gap: .8rem; }
    .grid3 .field:first-child { grid-column: auto; }
    .test { display: flex; gap: .6rem; align-items: flex-end; flex-wrap: wrap; }
  `,
})
export class SmtpComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(MessageService);
  private readonly auth = inject(AuthService);

  readonly presets = PRESETS;
  readonly securites = [
    { value: 'STARTTLS', label: 'STARTTLS (port 587, recommandé)' },
    { value: 'SSL', label: 'SSL/TLS (port 465)' },
    { value: 'AUCUNE', label: 'Aucune (déconseillé, réseau interne uniquement)' },
  ];
  readonly config = signal<ConfigurationSmtp | null>(null);
  readonly enregistrement = signal(false);
  readonly test = signal(false);
  readonly aidePreset = signal(PRESETS[0].aide);
  preset = 'fac';
  destinataire = '';
  f: SaisieSmtp = { hote: '', port: 587, securite: 'STARTTLS', utilisateur: '', motDePasse: '', expediteurEmail: '', expediteurNom: '', repondreA: '', estActif: true };

  ngOnInit(): void {
    this.destinataire = this.auth.moi()?.email ?? '';
    this.api.smtp().subscribe({
      next: (c) => {
        this.config.set(c);
        if (c) {
          this.f = { ...c, utilisateur: c.utilisateur ?? '', motDePasse: '', expediteurNom: c.expediteurNom ?? '', repondreA: c.repondreA ?? '' };
          const p = PRESETS.find((x) => x.hote && x.hote === c.hote);
          this.preset = p?.id ?? 'fac';
          this.aidePreset.set((p ?? PRESETS[0]).aide);
        }
      },
      error: (e) => this.erreur(e),
    });
  }

  appliquerPreset(): void {
    const p = PRESETS.find((x) => x.id === this.preset)!;
    this.aidePreset.set(p.aide);
    if (p.hote) this.f.hote = p.hote;
    if (p.id === 'resend') this.f.utilisateur = 'resend';
    this.f.port = p.port;
    this.f.securite = p.securite;
  }

  private saisie(): SaisieSmtp {
    return {
      ...this.f,
      hote: this.f.hote.trim(),
      utilisateur: this.f.utilisateur?.trim() || null,
      motDePasse: this.f.motDePasse || null,
      expediteurEmail: this.f.expediteurEmail.trim(),
      expediteurNom: this.f.expediteurNom?.trim() || null,
      repondreA: this.f.repondreA?.trim() || null,
    };
  }

  enregistrer(): void {
    if (!this.f.hote.trim() || !this.f.expediteurEmail.trim()) {
      this.toast.add({ severity: 'warn', summary: "L'hôte et l'adresse d'expédition sont obligatoires." });
      return;
    }
    this.enregistrement.set(true);
    this.api.enregistrerSmtp(this.saisie()).subscribe({
      next: (c) => {
        this.enregistrement.set(false);
        this.config.set(c);
        this.f.motDePasse = '';
        this.toast.add({ severity: 'success', summary: 'Configuration SMTP enregistrée', detail: c.estActif ? 'Les e-mails partent désormais par ce serveur.' : 'Serveur inactif.' });
      },
      error: (e) => { this.enregistrement.set(false); this.erreur(e); },
    });
  }

  tester(): void {
    this.test.set(true);
    this.api.testerSmtp(this.destinataire.trim(), this.saisie()).subscribe({
      next: (r) => { this.test.set(false); this.toast.add({ severity: 'success', summary: 'Test réussi', detail: r.message }); this.rafraichir(); },
      error: (e) => { this.test.set(false); this.erreur(e); this.rafraichir(); },
    });
  }

  private rafraichir(): void {
    this.api.smtp().subscribe({ next: (c) => this.config.set(c) });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 10000 });
  }
}
