import { Component, inject } from '@angular/core';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ChargementService } from './core/chargement';
import { TableauxResponsifsService } from './core/tableaux-responsifs';
import { RouterOutlet } from '@angular/router';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, ToastModule, ConfirmDialogModule, ProgressSpinnerModule],
  template: `
    <p-toast position="top-right" />
    <p-confirmDialog />
    <router-outlet />
    @if (chargement.visible()) {
      <div class="chargement-barre" aria-hidden="true"></div>
      <div class="chargement-badge" role="status" aria-live="polite">
        <p-progressSpinner strokeWidth="5" [style]="{ width: '22px', height: '22px' }" animationDuration=".8s" />
        <span>Chargement…</span>
      </div>
    }
  `,
  styles: [`
    .chargement-barre { position: fixed; top: 0; left: 0; right: 0; height: 3px; z-index: 2000; overflow: hidden;
      background: color-mix(in srgb, var(--p-primary-color) 18%, transparent); }
    .chargement-barre::after { content: ''; position: absolute; top: 0; bottom: 0; width: 35%;
      background: linear-gradient(90deg, #6366f1, #8b5cf6, #0ea5e9); animation: glisse 1.1s ease-in-out infinite; }
    @keyframes glisse { from { left: -35%; } to { left: 100%; } }
    .chargement-badge { position: fixed; top: 14px; left: 50%; transform: translateX(-50%); z-index: 2000; pointer-events: none;
      display: flex; align-items: center; gap: .55rem; padding: .45rem .9rem; border-radius: 999px; font-size: .85rem;
      background: var(--p-content-background); color: var(--p-text-color); border: 1px solid var(--p-content-border-color);
      box-shadow: 0 6px 18px rgba(15, 23, 42, .14); }
    /* Ordinateur : au centre de l'écran */
    @media (min-width: 768px) {
      .chargement-badge { top: 50%; transform: translate(-50%, -50%); padding: .8rem 1.3rem; font-size: .95rem; gap: .7rem; }
    }
  `],
})
export class AppComponent {
  readonly chargement = inject(ChargementService);
  constructor() { inject(TableauxResponsifsService).demarrer(); }
}
