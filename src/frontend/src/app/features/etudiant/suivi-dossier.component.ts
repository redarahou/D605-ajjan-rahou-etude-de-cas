import { Component, OnInit, computed, inject, signal, effect, untracked } from '@angular/core';
import { FiltreListe, PeriodeFiltreService, campagneParDefaut } from '../../core/periodes';
import { FiltreCampagnesComponent } from '../../shared/filtre-campagnes.component';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { DatePipe } from '@angular/common';
import { TimelineModule } from 'primeng/timeline';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
interface Etape { titre: string; detail: string; date: string | null; fait: boolean; enCours: boolean; annulee?: boolean }

/** « Suivi de mon dossier » (spécifications § 3.2.4.3). */
@Component({
  selector: 'app-suivi-dossier',
  standalone: true,
  imports: [FiltreCampagnesComponent, DatePipe, FormsModule, SelectModule, TimelineModule, MessageModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Suivi de mon dossier</h1>
          <p class="lead">Où en est votre dossier, étape par étape.</p>
        </div>
        @if (tousDossiers().length > 1) { <app-filtre-campagnes [campagnes]="f.toutes()" [(periode)]="f.periode" [(etat)]="f.etat" /> }
        @if (dossiers().length > 1) {
          <p-select [options]="dossiers()" optionLabel="libelle" optionValue="idCampagne" [ngModel]="choisi()" (ngModelChange)="choisi.set($event)"
                    placeholder="Choisir un sujet" [style]="{ 'min-width': '18rem', 'max-width': '100%' }" />
        }
      </div>
      @if (courant(); as d) {
        <div class="card">
          <h2>{{ d.titre }}</h2>
          <p class="small">{{ d.sujet ? 'Sujet : ' + d.sujet : 'Aucun sujet déposé' }}</p>
          <p-timeline [value]="d.etapes">
            <ng-template #marker let-e>
              <i [class]="e.annulee ? 'pi pi-ban' : e.fait ? 'pi pi-check-circle' : e.enCours ? 'pi pi-spin pi-spinner' : 'pi pi-circle'"
                 [style.color]="e.annulee ? 'var(--p-red-600)' : e.fait ? 'var(--p-green-600)' : e.enCours ? 'var(--p-primary-color)' : 'var(--p-text-muted-color)'"></i>
            </ng-template>
            <ng-template #content let-e>
              <div [style.opacity]="e.fait || e.enCours ? 1 : .55">
                <b [style.color]="e.annulee ? 'var(--p-red-600)' : null">{{ e.titre }}</b> @if (e.date) { <span class="small">· {{ e.date | date: 'dd/MM/yyyy' }}</span> }
                <div class="small">{{ e.detail }}</div>
              </div>
            </ng-template>
          </p-timeline>
        </div>
      } @else {
        @if (!chargement()) { <p-message severity="info" text="Aucun dossier : aucune campagne n'est ouverte pour votre formation." /> }
      }
    </div>
  `,
})
export class SuiviDossierComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly f = new FiltreListe<Ligne>(inject(PeriodeFiltreService));
  readonly tousDossiers = signal<{ idCampagne: number; titre: string; sujet: string | null; libelle: string; etapes: Etape[] }[]>([]);
  readonly dossiers = computed(() => this.f.liste().map((c) => this.tousDossiers().find((d) => d.idCampagne === c['idCampagne'])!).filter(Boolean));
  private readonly suiviFiltre = effect(() => {
    const l = this.dossiers();
    untracked(() => {
      if (!this.tousDossiers().length || l.some((d) => d.idCampagne === this.choisi())) return;
      this.choisi.set(l.find((d) => d.sujet)?.idCampagne ?? l[0]?.idCampagne ?? null);
    });
  });
  readonly choisi = signal<number | null>(null);
  readonly courant = computed(() => this.dossiers().find((d) => d.idCampagne === this.choisi()) ?? null);
  readonly chargement = signal(true);

  ngOnInit(): void {
    this.api.campagnesEtudiant().subscribe({
      next: (l) => {
        this.f.alimenter(l);
        this.tousDossiers.set(l.map((c) => ({
          idCampagne: c['idCampagne'], titre: c['titre'], sujet: c['titreSujet'] ?? null,
          libelle: `${c['titreSujet'] ?? 'Aucun sujet'} — ${c['titre']}`, etapes: this.etapes(c),
        })));
        // Par défaut : le dossier d'une campagne en cours avec un sujet, sinon le premier
        const v = this.f.liste();
        const enCours = v.find((c) => c['idSujet'] && c['statut'] < 6) ?? v.find((c) => c['idSujet']) ?? v[0];
        this.choisi.set(enCours?.['idCampagne'] ?? null);
        this.chargement.set(false);
      },
      error: (e) => { this.chargement.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }

  private etapes(c: Ligne): Etape[] {
    const st: number = c['statut'];
    if (st === 7) {
      // Campagne annulée : étapes franchies avant l'annulation, puis l'annulation datée
      const avant = c['statutAvantAnnulation'] ?? 0;
      const franchies = this.etapesNormales(c, avant).filter((e) => e.fait);
      return [...franchies, {
        titre: 'Campagne annulée', detail: `Motif : ${c['motifAnnulation'] ?? '—'}`, date: c['dateAnnulation'] ?? null, fait: true, enCours: false, annulee: true,
      }];
    }
    return this.etapesNormales(c, st);
  }

  private etapesNormales(c: Ligne, st: number): Etape[] {
    const ss: number | null = c['statutSujet'] ?? null;
    return [
      { titre: 'Sujet déposé', detail: c['titreSujet'] ?? 'Aucun sujet déposé', date: null, fait: ss !== null, enCours: ss === null && st === 1 },
      { titre: 'Sujet soumis', detail: ss === 0 ? 'Brouillon : soumettez-le avant la clôture' : 'Transmis au responsable de stage', date: null, fait: ss !== null && ss >= 1, enCours: ss === 0 },
      { titre: 'Clôture des dépôts', detail: 'Les sujets soumis sont figés', date: c['dateClotureSoumission'], fait: st >= 2, enCours: false },
      { titre: 'Affectation calculée', detail: 'Un tuteur est proposé pour chaque sujet', date: c['dateLancementAffectation'], fait: st >= 3, enCours: st === 2 },
      { titre: 'Validation par les tuteurs', detail: 'Les tuteurs confirment ou contestent', date: c['dateOuvertureValidationTuteurs'], fait: st >= 5, enCours: st === 3 || st === 4 },
      { titre: 'Résultats publiés', detail: st === 6 ? 'Consultez « Mon tuteur »' : 'Après la validation finale', date: c['dateValidationFinale'], fait: st === 6, enCours: st === 5 },
    ];
  }
}
