import { Injectable, NgZone, inject } from '@angular/core';

/**
 * Adaptation des grilles au petit écran : chaque cellule reçoit en attribut data-label le titre de sa colonne,
 * ce qui permet au style (styles.scss, < 640 px) d'afficher chaque ligne sous forme de carte « Titre : valeur ».
 * Fonctionne pour toutes les grilles PrimeNG de l'application, sans modifier les écrans.
 */
@Injectable({ providedIn: 'root' })
export class TableauxResponsifsService {
  private readonly zone = inject(NgZone);
  private planifie = false;

  demarrer(): void {
    if (typeof MutationObserver === 'undefined') return;
    this.zone.runOutsideAngular(() => {
      const obs = new MutationObserver(() => this.planifier());
      obs.observe(document.body, { childList: true, subtree: true });
      this.planifier();
    });
  }

  private planifier(): void {
    if (this.planifie) return;
    this.planifie = true;
    requestAnimationFrame(() => { this.planifie = false; this.etiqueter(); });
  }

  private etiqueter(): void {
    document.querySelectorAll<HTMLTableElement>('.p-datatable table').forEach((table) => {
      const entetes = Array.from(table.querySelectorAll<HTMLTableCellElement>('thead tr:first-child th'))
        .map((th) => (th.textContent ?? '').replace(/\s+/g, ' ').trim());
      if (!entetes.length) return;
      table.querySelectorAll<HTMLTableRowElement>('tbody tr').forEach((tr) => {
        let i = 0;
        Array.from(tr.cells).forEach((td) => {
          const libelle = entetes[i] ?? '';
          if (td.getAttribute('data-label') !== libelle) td.setAttribute('data-label', libelle);
          i += td.colSpan || 1;
        });
      });
    });
  }
}
