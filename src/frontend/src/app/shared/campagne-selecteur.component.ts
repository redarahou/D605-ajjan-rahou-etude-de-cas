import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SelectModule } from 'primeng/select';
import { StepsModule } from 'primeng/steps';
import { TagModule } from 'primeng/tag';
import { MetierApiService } from '../core/metier-api.service';
import { CampagneActiveService } from '../core/campagne-active.service';
import { CampagneResume, ETAPES_CAMPAGNE, STATUTS_CAMPAGNE, etapeCampagne, etapesCampagne, severiteCampagne } from '../core/metier';
import { MessageModule } from 'primeng/message';

/**
 * Choix de la campagne dans les écrans de pilotage (uniquement les campagnes du responsable connecté),
 * avec le cycle de vie affiché sous forme d'étapes.
 */
@Component({
  selector: 'app-campagne-selecteur',
  standalone: true,
  imports: [FormsModule, RouterLink, SelectModule, StepsModule, TagModule, MessageModule],
  template: `
    <div class="card" style="gap:.6rem">
      <div class="toolbar" style="justify-content:space-between">
        <div class="toolbar">
          <p-select [options]="campagnes()" optionLabel="titre" optionValue="idCampagne" [ngModel]="actif.id()"
                    (ngModelChange)="choisir($event)" placeholder="Choisir une campagne" [style]="{ minWidth: '18rem' }"
                    [loading]="chargement()" emptyMessage="Aucune campagne" />
          @if (campagne(); as c) {
            <p-tag [value]="statuts[c.statut]" [severity]="severite(c.statut)" />
            <span class="small">{{ c.niveau }} · {{ c.periode }}</span>
          }
        </div>
        @if (!chargement() && !campagnes().length) {
          <a routerLink="/pilotage/campagnes" class="small">Créer une campagne</a>
        }
      </div>
      @if (campagne() && avecEtapes()) {
        <p-steps [model]="etapesDe(campagne()!.statut, campagne()!.statutAvantAnnulation, campagne()!.dateAnnulation)" [activeIndex]="etape(campagne()!.statut, campagne()!.statutAvantAnnulation)" [readonly]="true" [class.annulee]="campagne()!.statut === 7" />
        @if (campagne()!.statut === 7) { <p-message severity="error" [text]="'Campagne annulée : ' + (campagne()!.motifAnnulation ?? '')" /> }
      }
    </div>
  `,
})
export class CampagneSelecteurComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  readonly actif = inject(CampagneActiveService);

  readonly avecEtapes = input(true);
  readonly campagneChange = output<CampagneResume | null>();

  readonly campagnes = signal<CampagneResume[]>([]);
  readonly chargement = signal(true);
  readonly campagne = computed(() => this.campagnes().find((c) => c.idCampagne === this.actif.id()) ?? null);
  readonly statuts = STATUTS_CAMPAGNE;
  readonly etapes = ETAPES_CAMPAGNE;
  readonly etape = etapeCampagne;
  readonly etapesDe = etapesCampagne;
  readonly severite = severiteCampagne;

  ngOnInit(): void {
    this.recharger();
  }

  /** Recharge la liste (après un changement de phase, par exemple). */
  recharger(): void {
    this.api.campagnes().subscribe({
      next: (l) => {
        this.campagnes.set(l);
        this.chargement.set(false);
        if (!l.some((c) => c.idCampagne === this.actif.id())) this.actif.choisir(l[0]?.idCampagne ?? null);
        this.campagneChange.emit(this.campagne());
      },
      error: () => this.chargement.set(false),
    });
  }

  choisir(id: number | null): void {
    this.actif.choisir(id);
    this.campagneChange.emit(this.campagne());
  }
}
