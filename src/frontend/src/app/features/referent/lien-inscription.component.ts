import { Component, OnInit, inject, signal } from '@angular/core';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { InscriptionApiService } from '../../core/inscription-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { FormationLien, LiensInscriptionComponent } from '../../shared/liens-inscription.component';

/** « Lien d'inscription » : liens à communiquer aux étudiants des formations dont l'enseignant est référent. */
@Component({
  selector: 'app-lien-inscription',
  standalone: true,
  imports: [MessageModule, LiensInscriptionComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Lien d'inscription des étudiants</h1>
          <p class="lead">Communiquez ce lien à vos étudiants (e-mail, Moodle, ENT). Leurs demandes arriveront dans « Demandes d'inscription ».</p>
        </div>
      </div>
      @if (!chargement() && !formations().length) {
        <p-message severity="warn" text="Vous n'êtes référent actif d'aucune formation : contactez l'administrateur." />
      } @else {
        <div class="card"><app-liens-inscription [formations]="formations()" /></div>
      }
    </div>
  `,
})
export class LienInscriptionComponent implements OnInit {
  private readonly api = inject(InscriptionApiService);
  private readonly toast = inject(MessageService);
  readonly formations = signal<FormationLien[]>([]);
  readonly chargement = signal(true);

  ngOnInit(): void {
    this.api.formationsDuReferent().subscribe({
      next: (l) => { this.formations.set(l.map((f) => ({ code: f.code, libelle: f.libelle }))); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }
}
