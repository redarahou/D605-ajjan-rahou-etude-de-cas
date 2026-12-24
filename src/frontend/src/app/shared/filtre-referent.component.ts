import { Component, OnInit, computed, inject, input, model, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { InscriptionApiService } from '../core/inscription-api.service';

export interface PeriodeReferent { id: number; libelle: string; debut: string | null; fin: string | null }
export interface FiltreReferent { formation: number | null; niveau: number | null; periode: number | null }

const CLE = 'filtre.referent';
export function lireFiltreReferent(): FiltreReferent {
  try { return { formation: null, niveau: null, periode: null, ...JSON.parse(localStorage.getItem(CLE) ?? '{}') }; } catch { return { formation: null, niveau: null, periode: null }; }
}

/** Une date (ISO) tombe-t-elle dans la période ? */
export function dansPeriode(date: string | Date | null | undefined, p: PeriodeReferent | null | undefined): boolean {
  if (!date || !p) return false;
  const j = (typeof date === 'string' ? date : date.toISOString()).slice(0, 10);
  return (!p.debut || j >= p.debut.slice(0, 10)) && (!p.fin || j <= p.fin.slice(0, 10));
}

/**
 * Filtres de l'espace référent (formation dont l'enseignant est référent, niveau, période académique),
 * partagés par « Demandes d'inscription » et « Étudiants de ma formation » et mémorisés sur l'appareil.
 */
@Component({
  selector: 'app-filtre-referent',
  standalone: true,
  imports: [FormsModule, SelectModule, ButtonModule],
  template: `
    <div class="filtres">
      <p-select [options]="formations()" optionLabel="libelle" optionValue="id" [ngModel]="valeur().formation"
                (ngModelChange)="changer({ formation: $event, niveau: null })" placeholder="Toutes mes formations" [showClear]="formations().length > 1"
                ariaLabel="Formation" [style]="{ maxWidth: '20rem' }" />
      <p-select [options]="niveaux()" optionLabel="libelle" optionValue="id" [ngModel]="valeur().niveau" (ngModelChange)="changer({ niveau: $event })"
                placeholder="Tous les niveaux" [showClear]="true" [disabled]="!valeur().formation" ariaLabel="Niveau de formation" [style]="{ maxWidth: '18rem' }" />
      <p-select [options]="periodes()" optionLabel="libelle" optionValue="id" [ngModel]="valeur().periode" (ngModelChange)="changer({ periode: $event })"
                placeholder="Toutes les périodes" [showClear]="true" ariaLabel="Période académique" />
      @if (valeur().formation || valeur().niveau || valeur().periode) {
        <p-button label="Effacer les filtres" icon="pi pi-filter-slash" size="small" [text]="true" (onClick)="changer({ formation: null, niveau: null, periode: null })" />
      }
      @if (aide()) { <span class="small">{{ aide() }}</span> }
    </div>
  `,
  styles: [`.filtres { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; margin-bottom: .7rem; }`],
})
export class FiltreReferentComponent implements OnInit {
  private readonly api = inject(InscriptionApiService);
  readonly valeur = model<FiltreReferent>(lireFiltreReferent());
  readonly aide = model<string>('');
  /** false : filtres propres à l'écran, non mémorisés (par défaut toutes les valeurs). */
  readonly memoriser = input(true);
  readonly periodesChargees = output<PeriodeReferent[]>();
  readonly formations = signal<{ id: number; libelle: string; niveaux: { id: number; libelle: string }[] }[]>([]);
  readonly periodes = signal<PeriodeReferent[]>([]);
  readonly niveaux = computed(() => this.formations().find((f) => f.id === this.valeur().formation)?.niveaux ?? []);

  ngOnInit(): void {
    this.api.filtresReferent().subscribe({
      next: (r) => {
        this.formations.set(r.formations);
        this.periodes.set(r.periodes);
        this.periodesChargees.emit(r.periodes);
        // Une formation mémorisée dont l'enseignant n'est plus référent est oubliée
        const v = this.valeur();
        if (v.formation && !r.formations.some((f) => f.id === v.formation)) this.changer({ formation: null, niveau: null });
      },
    });
  }

  changer(p: Partial<FiltreReferent>): void {
    const v = { ...this.valeur(), ...p };
    this.valeur.set(v);
    if (!this.memoriser()) return;
    try { localStorage.setItem(CLE, JSON.stringify(v)); } catch { /* stockage indisponible */ }
  }
}
