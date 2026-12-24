import { Component, OnInit, computed, inject, input, output, signal, effect, untracked } from '@angular/core';
import { FiltreListe, PeriodeFiltreService, campagneParDefaut } from '../core/periodes';
import { FiltreCampagnesComponent } from './filtre-campagnes.component';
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
  imports: [FiltreCampagnesComponent, FormsModule, RouterLink, SelectModule, StepsModule, TagModule, MessageModule],
  template: `
    <div class="card" style="gap:.6rem">
      <div class="toolbar" style="justify-content:space-between">
        <div class="toolbar" style="flex-wrap:wrap">
          <app-filtre-campagnes [campagnes]="f.toutes()" [(periode)]="f.periode" [(etat)]="f.etat" />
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

  readonly f = new FiltreListe<CampagneResume>(inject(PeriodeFiltreService));
  readonly campagnes = computed(() => this.f.liste());
  /** Changement de filtre : la campagne active doit rester dans la liste filtrée. */
  private readonly suiviFiltre = effect(() => {
    const l = this.f.liste();
    untracked(() => {
      if (!this.f.toutes().length || l.some((c) => c.idCampagne === this.actif.id())) return;
      this.choisir(campagneParDefaut(l)?.idCampagne ?? null);
    });
  });
  readonly chargement = signal(true);
  readonly campagne = computed(() => this.f.toutes().find((c) => c.idCampagne === this.actif.id()) ?? null);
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
        this.f.alimenter(l);
        this.chargement.set(false);
        if (!l.some((c) => c.idCampagne === this.actif.id())) this.actif.choisir(campagneParDefaut(this.f.liste())?.idCampagne ?? null);
        this.f.montrer(this.actif.id());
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
