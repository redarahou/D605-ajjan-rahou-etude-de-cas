import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-a-venir',
  standalone: true,
  imports: [RouterLink, ButtonModule],
  template: `
    <div class="page">
      <div class="card" style="align-items:flex-start">
        <h1>Écran à venir</h1>
        <p class="lead">L'écran « {{ ecran() }} » sera réalisé dans une prochaine itération (voir les spécifications, § 3.2).</p>
        <p-button label="Retour à l'accueil" [outlined]="true" routerLink="/accueil" />
      </div>
    </div>
  `,
})
export class AVenirComponent {
  readonly ecran = input<string>('');
}
