import { Component, computed, inject, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { CampagnePeriode, ETATS_FILTRE, EtatFiltre, PeriodeFiltreService, TOUTES_PERIODES, periodesDe } from '../core/periodes';

/**
 * Filtres communs des listes de campagnes : période académique (dernière choisie, mémorisée sur l'appareil),
 * état (les campagnes annulées sont masquées par défaut) et, en option, recherche par titre.
 */
@Component({
  selector: 'app-filtre-campagnes',
  standalone: true,
  imports: [FormsModule, SelectModule, InputTextModule, IconFieldModule, InputIconModule],
  template: `
    <div class="toolbar filtres">
      <p-select [options]="optionsPeriodes()" optionLabel="label" optionValue="value" [ngModel]="periode()"
                (ngModelChange)="choisirPeriode($event)" [style]="{ minWidth: '13rem' }" ariaLabel="Période académique" />
      <p-select [options]="etats" optionLabel="label" optionValue="value" [ngModel]="etat()" (ngModelChange)="etat.set($event)"
                [style]="{ minWidth: '12rem' }" ariaLabel="État des campagnes" />
      @if (avecRecherche()) {
        <p-iconfield>
          <p-inputicon styleClass="pi pi-search" />
          <input pInputText type="search" placeholder="Rechercher une campagne" [ngModel]="recherche()" (ngModelChange)="recherche.set($event)" />
        </p-iconfield>
      }
      @if (nbAnnulees() && etat() === 'ACTIVES') {
        <a class="small lien" (click)="etat.set('TOUTES')">Afficher les campagnes annulées ({{ nbAnnulees() }})</a>
      }
    </div>
  `,
  styles: [`.filtres { flex-wrap: wrap; gap: .5rem; } .lien { cursor: pointer; text-decoration: underline; }`],
})
export class FiltreCampagnesComponent {
  private readonly periodes = inject(PeriodeFiltreService);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly campagnes = input<any[]>([]);
  readonly avecRecherche = input(false);
  readonly periode = model<number>(TOUTES_PERIODES);
  readonly etat = model<EtatFiltre>('ACTIVES');
  readonly recherche = model('');
  readonly etats = ETATS_FILTRE;

  readonly optionsPeriodes = computed(() => [
    ...periodesDe(this.campagnes() as CampagnePeriode[]).map((p) => ({ value: p.id, label: `${p.libelle} (${p.nb})` })),
    { value: TOUTES_PERIODES, label: 'Toutes les périodes' },
  ]);
  readonly nbAnnulees = computed(() => (this.campagnes() as CampagnePeriode[])
    .filter((c) => c.statut === 7 && (!this.periode() || (c.idPeriodeAcademique ?? -1) === this.periode())).length);

  choisirPeriode(id: number): void {
    this.periode.set(id);
    this.periodes.choisir(id);
  }
}
