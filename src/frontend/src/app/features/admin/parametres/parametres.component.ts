import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { MessageModule } from 'primeng/message';
import { environment } from '../../../../environments/environment';

/**
 * Écran « Paramètres » (spécifications § 3.2.1.5).
 * Les modèles d'e-mails et la politique de sécurité sont gérés par Supabase Auth :
 * l'écran les présente et renvoie vers la console Supabase pour les modifier.
 */
@Component({
  selector: 'app-parametres',
  standalone: true,
  imports: [ButtonModule, TagModule, MessageModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Paramètres</h1>
          <p class="lead">Modèles d'e-mails et paramètres de sécurité de la plate-forme.</p>
        </div>
      </div>

      <p-message severity="info"
                 text="L'authentification est assurée par Supabase Auth : ces paramètres se modifient dans la console Supabase du projet." />

      <div class="grid">
        <div class="card">
          <h2>Modèles d'e-mails</h2>
          <table class="liste">
            @for (m of modeles; track m.libelle) {
              <tr>
                <td>{{ m.libelle }}</td>
                <td><p-tag [value]="m.source" [severity]="m.source === 'Supabase Auth' ? 'info' : 'secondary'" /></td>
              </tr>
            }
          </table>
          <div>
            <p-button label="Modifier les modèles" icon="pi pi-external-link" [outlined]="true" size="small"
                      (onClick)="ouvrir('/auth/templates')" />
          </div>
        </div>

        <div class="card">
          <h2>Sécurité</h2>
          <ul class="help">
            <li>Connexion par e-mail et mot de passe ; le mot de passe est défini par l'utilisateur via le lien d'invitation.</li>
            <li>Aucun mot de passe n'est stocké dans la base applicative.</li>
            <li>Durée de session et rafraîchissement des jetons : paramètres Supabase Auth.</li>
            <li>Accès aux données contrôlé par l'API et par les règles RLS de chaque table.</li>
            <li>Un compte désactivé ne peut plus se connecter ; son historique est conservé.</li>
          </ul>
          <div class="toolbar">
            <p-button label="Politique de mot de passe" icon="pi pi-external-link" [outlined]="true" size="small"
                      (onClick)="ouvrir('/auth/providers')" />
            <p-button label="URL de redirection" icon="pi pi-external-link" [outlined]="true" size="small"
                      (onClick)="ouvrir('/auth/url-configuration')" />
          </div>
        </div>

        <div class="card">
          <h2>Environnement</h2>
          <table class="liste">
            <tr><td>Projet Supabase</td><td class="small">{{ refProjet }}</td></tr>
            <tr><td>API</td><td class="small">{{ apiUrl }}</td></tr>
            <tr><td>Mode</td><td><p-tag [value]="production ? 'Production' : 'Développement'" /></td></tr>
          </table>
        </div>
      </div>
    </div>
  `,
  styles: `
    .liste { width: 100%; border-collapse: collapse; font-size: .9rem; }
    .liste td { padding: .4rem 0; border-bottom: 1px solid var(--p-content-border-color); }
    .liste td:last-child { text-align: right; }
    ul.help { padding-left: 1.1rem; display: flex; flex-direction: column; gap: .3rem; }
  `,
})
export class ParametresComponent {
  readonly refProjet = new URL(environment.supabaseUrl).hostname.split('.')[0];
  readonly apiUrl = environment.apiUrl;
  readonly production = environment.production;

  readonly modeles = [
    { libelle: "Invitation (définir son mot de passe)", source: 'Supabase Auth' },
    { libelle: 'Réinitialisation du mot de passe', source: 'Supabase Auth' },
    { libelle: "Acceptation d'une demande d'inscription", source: 'Supabase Auth' },
    { libelle: "Refus d'une demande d'inscription", source: 'Application' },
    { libelle: 'Binôme rattaché au sujet', source: 'Application' },
    { libelle: 'Sujet soumis', source: 'Application' },
    { libelle: 'Résultats publiés', source: 'Application' },
  ];

  ouvrir(chemin: string): void {
    window.open(`https://supabase.com/dashboard/project/${this.refProjet}${chemin}`, '_blank', 'noopener');
  }
}
