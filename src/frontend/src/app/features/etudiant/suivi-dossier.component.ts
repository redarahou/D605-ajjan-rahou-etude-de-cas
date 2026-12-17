import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { TimelineModule } from 'primeng/timeline';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
interface Etape { titre: string; detail: string; date: string | null; fait: boolean; enCours: boolean }

/** « Suivi de mon dossier » (spécifications § 3.2.4.3). */
@Component({
  selector: 'app-suivi-dossier',
  standalone: true,
  imports: [DatePipe, TimelineModule, MessageModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Suivi de mon dossier</h1>
          <p class="lead">Où en est votre dossier, étape par étape.</p>
        </div>
      </div>
      @for (d of dossiers(); track d.titre) {
        <div class="card">
          <h2>{{ d.titre }}</h2>
          <p-timeline [value]="d.etapes">
            <ng-template #marker let-e>
              <i [class]="e.fait ? 'pi pi-check-circle' : e.enCours ? 'pi pi-spin pi-spinner' : 'pi pi-circle'"
                 [style.color]="e.fait ? 'var(--p-green-600)' : e.enCours ? 'var(--p-primary-color)' : 'var(--p-text-muted-color)'"></i>
            </ng-template>
            <ng-template #content let-e>
              <div [style.opacity]="e.fait || e.enCours ? 1 : .55">
                <b>{{ e.titre }}</b> @if (e.date) { <span class="small">· {{ e.date | date: 'dd/MM/yyyy' }}</span> }
                <div class="small">{{ e.detail }}</div>
              </div>
            </ng-template>
          </p-timeline>
        </div>
      } @empty {
        @if (!chargement()) { <p-message severity="info" text="Aucun dossier : aucune campagne n'est ouverte pour votre formation." /> }
      }
    </div>
  `,
})
export class SuiviDossierComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly dossiers = signal<{ titre: string; etapes: Etape[] }[]>([]);
  readonly chargement = signal(true);

  ngOnInit(): void {
    this.api.campagnesEtudiant().subscribe({
      next: (l) => { this.dossiers.set(l.map((c) => ({ titre: c['titre'], etapes: this.etapes(c) }))); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }

  private etapes(c: Ligne): Etape[] {
    const st: number = c['statut'];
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
