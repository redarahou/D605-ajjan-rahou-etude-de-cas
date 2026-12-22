import { Component, computed, inject, input } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';

export interface FormationLien { code: string; libelle: string }

/**
 * Liens d'inscription à communiquer aux étudiants : un lien par formation (formation présélectionnée
 * dans le formulaire) et, si demandé, le lien général. Boutons copier / ouvrir / message prêt à envoyer.
 */
@Component({
  selector: 'app-liens-inscription',
  standalone: true,
  imports: [ButtonModule],
  template: `
    <div class="liens">
      @if (avecLienGeneral()) {
        <div class="lien">
          <div class="txt"><b>Toutes les formations</b><code>{{ base() }}</code></div>
          <div class="btns">
            <p-button icon="pi pi-copy" size="small" [text]="true" ariaLabel="Copier le lien" (onClick)="copier(base(), 'Lien copié')" />
            <p-button icon="pi pi-external-link" size="small" [text]="true" ariaLabel="Ouvrir" (onClick)="ouvrir(base())" />
          </div>
        </div>
      }
      @for (f of formations(); track f.code) {
        <div class="lien">
          <div class="txt"><b>{{ f.libelle }}</b><code>{{ lien(f) }}</code></div>
          <div class="btns">
            <p-button icon="pi pi-copy" size="small" [text]="true" ariaLabel="Copier le lien" (onClick)="copier(lien(f), 'Lien copié')" />
            <p-button icon="pi pi-envelope" size="small" [text]="true" ariaLabel="Copier un message pour les étudiants" (onClick)="copier(message(f), 'Message copié : collez-le dans votre e-mail ou sur Moodle')" />
            <p-button icon="pi pi-external-link" size="small" [text]="true" ariaLabel="Ouvrir" (onClick)="ouvrir(lien(f))" />
          </div>
        </div>
      } @empty {
        @if (!avecLienGeneral()) { <p class="help">Aucune formation.</p> }
      }
      <p class="help">
        <i class="pi pi-copy"></i> copie le lien · <i class="pi pi-envelope"></i> copie un message prêt à envoyer aux étudiants ·
        le lien d'une formation ouvre le formulaire avec cette formation déjà choisie.
      </p>
    </div>
  `,
  styles: [`
    .liens { display: flex; flex-direction: column; gap: .4rem; }
    .lien { display: flex; align-items: center; justify-content: space-between; gap: .5rem; padding: .45rem .6rem;
            border: 1px solid var(--p-content-border-color); border-radius: 8px; }
    .txt { display: flex; flex-direction: column; min-width: 0; }
    .txt code { font-size: .78rem; opacity: .75; overflow-wrap: anywhere; }
    .btns { display: flex; flex-shrink: 0; }
  `],
})
export class LiensInscriptionComponent {
  private readonly toast = inject(MessageService);
  readonly formations = input<FormationLien[]>([]);
  readonly avecLienGeneral = input(false);
  readonly base = computed(() => `${window.location.origin}/inscription`);

  lien(f: FormationLien): string {
    return `${this.base()}?formation=${encodeURIComponent(f.code)}`;
  }

  message(f: FormationLien): string {
    return [
      'Bonjour,',
      '',
      `Pour participer à la campagne de stage de la formation ${f.libelle}, vous devez d'abord demander la création de votre compte sur la plate-forme d'attribution des tuteurs de stage :`,
      this.lien(f),
      '',
      'Renseignez votre nom, votre e-mail universitaire, votre numéro étudiant et votre niveau. Une fois votre demande acceptée, vous recevrez un e-mail pour définir votre mot de passe.',
      '',
      'Cordialement,',
    ].join('\n');
  }

  copier(texte: string, ok: string): void {
    const fin = () => this.toast.add({ severity: 'success', summary: ok, life: 2500 });
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(texte).then(fin, () => this.secours(texte, fin));
    } else {
      this.secours(texte, fin);
    }
  }

  private secours(texte: string, fin: () => void): void {
    const zone = document.createElement('textarea');
    zone.value = texte;
    zone.style.position = 'absolute';
    zone.style.left = '-9999px';
    document.body.appendChild(zone);
    zone.select();
    try { document.execCommand('copy'); fin(); } finally { document.body.removeChild(zone); }
  }

  ouvrir(url: string): void {
    window.open(url, '_blank', 'noopener');
  }
}
