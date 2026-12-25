import { Component, OnInit, inject, signal } from '@angular/core';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Aide et contacts » (spécifications § 3.2.4.5). */
@Component({
  selector: 'app-aide',
  standalone: true,
  template: `
    <div class="page">
      <div class="page-head"><div><h1>Aide et contacts</h1><p class="lead">Vos interlocuteurs pour la campagne de stage.</p></div></div>
      <div class="card">
        <h2>Déroulement</h2>
        <ol class="small" style="line-height:1.7">
          <li>Déposez votre sujet dans « Mon sujet de stage » puis <b>soumettez-le</b> avant la date de clôture.</li>
          <li>En binôme : un seul étudiant dépose le sujet et communique son <b>numéro de sujet</b> à l'autre, qui s'y rattache.</li>
          <li>Après la clôture, le responsable de stage calcule l'affectation selon les préférences des tuteurs.</li>
          <li>Votre tuteur est visible dans « Mon tuteur » après la validation finale.</li>
        </ol>
      </div>
      <div class="card">
        <h2>Responsable(s) de stage</h2>
        @for (r of responsables(); track $index) {
          <p><b>{{ r['nom'] }}</b> — <a [href]="'mailto:' + r['email']">{{ r['email'] }}</a> @if (r['telephone']) { · {{ r['telephone'] }} } <span class="small">({{ r['campagne'] }})</span></p>
        } @empty { <p class="help">Aucune campagne ouverte.</p> }
      </div>
      <div class="card">
        <h2>Référent(s) de formation</h2>
        @for (r of referents(); track $index) {
          <p><b>{{ r['nom'] }}</b> — <a [href]="'mailto:' + r['email']">{{ r['email'] }}</a> @if (r['telephone']) { · {{ r['telephone'] }} } <span class="small">({{ r['formation'] }})</span></p>
        } @empty { <p class="help">Aucun référent désigné pour votre formation.</p> }
      </div>
    </div>
  `,
})
export class AideComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly responsables = signal<Ligne[]>([]);
  readonly referents = signal<Ligne[]>([]);

  ngOnInit(): void {
    this.api.aide().subscribe({
      next: (r) => { this.responsables.set(r.responsables); this.referents.set(r.referents); },
      error: (e) => this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }),
    });
  }
}
