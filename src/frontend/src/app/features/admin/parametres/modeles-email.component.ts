import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AdminApiService, ContenuModele, ModeleEmail, messageErreur } from '../../../core/admin-api.service';
import { AuthService } from '../../../core/auth.service';

const DESCRIPTION: Record<string, string> = {
  prenom: 'prénom du destinataire', nom: 'nom du destinataire', formation: 'formation demandée',
  motif: 'motif du refus saisi par le référent', lien: 'lien sécurisé (porté par le bouton)',
};

/** Paramètres → Modèles d'e-mails : modification, aperçu, test et retour au modèle par défaut. */
@Component({
  selector: 'app-modeles-email',
  standalone: true,
  imports: [FormsModule, SelectModule, InputTextModule, TextareaModule, ButtonModule, TagModule],
  template: `
    <div class="card">
      <div class="page-head">
        <h2>Modèles d'e-mails</h2>
        @if (courant(); as m) { <p-tag [value]="m.personnalise ? 'Personnalisé' : 'Par défaut'" [severity]="m.personnalise ? 'info' : 'secondary'" /> }
      </div>
      <p class="help">Textes des e-mails envoyés par l'application (via le serveur SMTP ci-dessus). Séparez les paragraphes par une ligne vide.</p>

      <div class="form">
        <div class="field">
          <label>Modèle</label>
          <p-select [options]="modeles()" optionLabel="libelle" optionValue="code" [ngModel]="courant()?.code" (ngModelChange)="choisir($event)" styleClass="w-full" />
        </div>
        @if (courant(); as m) {
          <div class="variables">
            <span class="small">Variables (cliquer pour insérer dans le texte) :</span>
            @for (v of m.variables; track v) {
              <button type="button" class="chip" [title]="description(v)" (click)="inserer(v)">{{ jeton(v) }}</button>
            }
          </div>
          <div class="field"><label for="me-sujet">Objet *</label><input pInputText id="me-sujet" [(ngModel)]="f.sujet" (ngModelChange)="modifie()" /></div>
          <div class="field"><label for="me-titre">Titre *</label><input pInputText id="me-titre" [(ngModel)]="f.titre" (ngModelChange)="modifie()" /></div>
          <div class="field">
            <label for="me-corps">Texte *</label>
            <textarea #zone pTextarea id="me-corps" rows="9" [(ngModel)]="f.corps" (ngModelChange)="modifie()" (click)="memoriser(zone)" (keyup)="memoriser(zone)"></textarea>
          </div>
          @if (m.avecLien) {
            <div class="field">
              <label for="me-bouton">Libellé du bouton *</label>
              <input pInputText id="me-bouton" [(ngModel)]="f.libelleBouton" (ngModelChange)="modifie()" />
              <small class="help">Le bouton ouvre le lien sécurisé ; il est ajouté automatiquement sous le texte.</small>
            </div>
          }
          <div class="actions" style="flex-wrap:wrap">
            <p-button label="Aperçu" icon="pi pi-eye" [outlined]="true" (onClick)="apercu()" />
            @if (m.personnalise) { <p-button label="Revenir au modèle par défaut" severity="secondary" [text]="true" (onClick)="reinitialiser(m)" /> }
            <p-button label="Enregistrer" icon="pi pi-check" [loading]="enCours()" (onClick)="enregistrer(m)" />
          </div>

          @if (html(); as h) {
            <div class="apercu">
              <div class="small"><b>Objet :</b> {{ sujetApercu() }}</div>
              <iframe [srcdoc]="h" title="Aperçu de l'e-mail" sandbox=""></iframe>
              <p class="help">Aperçu avec des valeurs d'exemple (Camille MARTIN, Master MIAGE…).</p>
            </div>
          }
          <div class="test">
            <div class="field" style="flex:1"><label for="me-dest">Envoyer cet exemple à</label><input pInputText id="me-dest" type="email" [(ngModel)]="destinataire" /></div>
            <p-button label="Envoyer un exemple" icon="pi pi-send" [outlined]="true" [loading]="test()" [disabled]="!destinataire" (onClick)="tester(m)" />
          </div>
        }
      </div>
    </div>
  `,
  styles: `
    .form { display: flex; flex-direction: column; gap: .8rem; }
    .variables { display: flex; flex-wrap: wrap; gap: .35rem; align-items: center; }
    .chip { border: 1px solid var(--p-content-border-color); background: var(--p-content-hover-background); border-radius: 999px;
            padding: .15rem .55rem; font-family: monospace; font-size: .8rem; cursor: pointer; color: inherit; }
    .apercu { display: flex; flex-direction: column; gap: .4rem; }
    .apercu iframe { width: 100%; height: 460px; border: 1px solid var(--p-content-border-color); border-radius: 8px; background: #f4f5f7; }
    .test { display: flex; gap: .6rem; align-items: flex-end; flex-wrap: wrap; }
  `,
})
export class ModelesEmailComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly auth = inject(AuthService);

  readonly modeles = signal<ModeleEmail[]>([]);
  readonly courant = signal<ModeleEmail | null>(null);
  readonly html = signal<SafeHtml | null>(null);
  readonly sujetApercu = signal('');
  readonly enCours = signal(false);
  readonly test = signal(false);
  f: ContenuModele = { sujet: '', titre: '', corps: '', libelleBouton: '' };
  destinataire = '';
  private curseur: { debut: number; fin: number } | null = null;

  ngOnInit(): void {
    this.destinataire = this.auth.moi()?.email ?? '';
    this.charger();
  }

  private charger(code?: string): void {
    this.api.modelesEmail().subscribe({
      next: (l) => {
        this.modeles.set(l);
        this.choisir(code ?? this.courant()?.code ?? l[0]?.code);
      },
      error: (e) => this.erreur(e),
    });
  }

  choisir(code: string | undefined): void {
    const m = this.modeles().find((x) => x.code === code) ?? null;
    this.courant.set(m);
    this.html.set(null);
    this.curseur = null;
    if (m) this.f = { sujet: m.sujet, titre: m.titre, corps: m.corps, libelleBouton: m.libelleBouton ?? '' };
  }

  jeton(v: string): string {
    return '{' + '{' + v + '}' + '}';
  }

  description(v: string): string {
    return DESCRIPTION[v] ?? v;
  }

  memoriser(zone: HTMLTextAreaElement): void {
    this.curseur = { debut: zone.selectionStart, fin: zone.selectionEnd };
  }

  inserer(v: string): void {
    const jeton = `{{${v}}}`;
    const c = this.curseur ?? { debut: this.f.corps.length, fin: this.f.corps.length };
    this.f.corps = this.f.corps.slice(0, c.debut) + jeton + this.f.corps.slice(c.fin);
    this.curseur = { debut: c.debut + jeton.length, fin: c.debut + jeton.length };
    this.modifie();
  }

  modifie(): void {
    this.html.set(null);
  }

  private contenu(): ContenuModele {
    return { sujet: this.f.sujet.trim(), titre: this.f.titre.trim(), corps: this.f.corps.trim(), libelleBouton: this.f.libelleBouton?.trim() || null };
  }

  apercu(): void {
    const m = this.courant();
    if (!m) return;
    this.api.apercuModele(m.code, this.contenu()).subscribe({
      next: (r) => { this.sujetApercu.set(r.sujet); this.html.set(this.sanitizer.bypassSecurityTrustHtml(r.html)); },
      error: (e) => this.erreur(e),
    });
  }

  enregistrer(m: ModeleEmail): void {
    this.enCours.set(true);
    this.api.enregistrerModele(m.code, this.contenu()).subscribe({
      next: () => { this.enCours.set(false); this.toast.add({ severity: 'success', summary: 'Modèle enregistré', detail: m.libelle }); this.charger(m.code); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  reinitialiser(m: ModeleEmail): void {
    this.confirmation.confirm({
      header: 'Revenir au modèle par défaut',
      message: `Le texte personnalisé de « ${m.libelle} » sera supprimé.`,
      acceptLabel: 'Revenir au défaut',
      rejectLabel: 'Annuler',
      accept: () => this.api.reinitialiserModele(m.code).subscribe({
        next: () => { this.toast.add({ severity: 'success', summary: 'Modèle par défaut rétabli' }); this.charger(m.code); },
        error: (e) => this.erreur(e),
      }),
    });
  }

  tester(m: ModeleEmail): void {
    this.test.set(true);
    this.api.testerModele(m.code, this.destinataire.trim(), this.contenu()).subscribe({
      next: (r) => { this.test.set(false); this.toast.add({ severity: 'success', summary: r.message }); },
      error: (e) => { this.test.set(false); this.erreur(e); },
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 8000 });
  }
}
