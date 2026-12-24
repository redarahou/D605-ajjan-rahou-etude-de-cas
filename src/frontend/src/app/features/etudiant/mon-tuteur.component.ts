import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { FiltreListe, PeriodeFiltreService, campagneParDefaut } from '../../core/periodes';
import { FiltreCampagnesComponent } from '../../shared/filtre-campagnes.component';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Mon tuteur » : visible seulement après la validation finale (spécifications § 3.2.4.4). */
@Component({
  selector: 'app-mon-tuteur',
  standalone: true,
  imports: [FiltreCampagnesComponent, MessageModule],
  template: `
    <div class="page">
      <div class="page-head"><div><h1>Mon tuteur</h1><p class="lead">Votre tuteur universitaire, une fois les résultats publiés.</p></div></div>
      @if (f.toutes().length > 1) { <app-filtre-campagnes [campagnes]="f.toutes()" [(periode)]="f.periode" [(etat)]="f.etat" /> }
      @for (r of resultats(); track r.idCampagne) {
        <div class="card">
          <h2>{{ r.titre }}</h2>
          @if (r.tuteur; as t) {
            <p style="font-size:1.15rem;margin:.2rem 0"><b>{{ t['prenom'] }} {{ t['nom'] }}</b></p>
            <div class="grid small">
              <div>E-mail : <a [href]="'mailto:' + t['email']">{{ t['email'] }}</a></div>
              @if (t['telephone']) { <div>Téléphone : {{ t['telephone'] }}</div> }
              @if (t['departement']) { <div>Département : {{ t['departement'] }}</div> }
              @if (t['bureau']) { <div>Bureau : {{ t['bureau'] }}</div> }
              <div>Sujet : {{ t['sujet'] }}</div>
            </div>
          } @else if (r.publie) {
            <p-message severity="warn" text="Résultats publiés, mais aucun tuteur n'est rattaché à votre dossier : contactez le responsable de stage." />
          } @else {
            <p-message severity="info" text="Votre tuteur sera visible après la validation finale de la campagne." />
          }
        </div>
      } @empty {
        @if (!chargement()) { <p-message severity="info" text="Aucune campagne en cours." /> }
      }
    </div>
  `,
})
export class MonTuteurComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly f = new FiltreListe<Ligne>(inject(PeriodeFiltreService));
  readonly tous = signal<{ idCampagne: number; titre: string; publie: boolean; tuteur: Ligne | null }[]>([]);
  readonly resultats = computed(() => this.f.liste().map((c) => this.tous().find((r) => r.idCampagne === c['idCampagne'])).filter((r): r is NonNullable<typeof r> => !!r));
  readonly chargement = signal(true);

  ngOnInit(): void {
    this.api.campagnesEtudiant().subscribe({
      next: (l) => {
        const avecSujet = l.filter((c) => c['idSujet']);
        this.f.alimenter(avecSujet);
        if (!avecSujet.length) this.chargement.set(false);
        for (const c of avecSujet) {
          this.api.monTuteur(c['idCampagne']).subscribe({
            next: (r) => { this.tous.update((x) => [...x, { idCampagne: c['idCampagne'], titre: c['titre'], ...r }]); this.chargement.set(false); },
            error: (e) => this.erreur(e),
          });
        }
      },
      error: (e) => this.erreur(e),
    });
  }

  private erreur(e: unknown): void {
    this.chargement.set(false);
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) });
  }
}
