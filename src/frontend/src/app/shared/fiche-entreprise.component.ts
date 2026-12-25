import { Component, input, output } from '@angular/core';
import { DatePipe } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Fenêtre de consultation des données de l'entreprise d'accueil d'un sujet (responsable de stage, tuteur). */
@Component({
  selector: 'app-fiche-entreprise',
  standalone: true,
  imports: [DatePipe, DialogModule, ButtonModule],
  template: `
    <p-dialog [visible]="!!fiche()" (visibleChange)="!$event && fermer.emit()" [modal]="true" [style]="{ width: '36rem' }" [breakpoints]="{ '640px': '95vw' }"
              [header]="'Entreprise · ' + (fiche()?.['entreprise']?.['nom'] ?? '')">
      @if (fiche(); as f) {
        <p class="small" style="margin-top:0">Sujet {{ f['codeSujet'] }} · « {{ f['titre'] }} »</p>
        <div class="bloc">
          <h3><i class="pi pi-building"></i> Entreprise d'accueil</h3>
          <div><b>{{ f['entreprise']['nom'] }}</b></div>
          @if (f['entreprise']['adresse']) { <div>{{ f['entreprise']['adresse'] }}</div> }
          <div>{{ f['entreprise']['codePostal'] ?? '' }} {{ f['entreprise']['ville'] ?? '' }} @if (f['entreprise']['pays']) { ({{ f['entreprise']['pays'] }}) }</div>
          <div class="liens">
            @if (f['entreprise']['email']) { <a [href]="'mailto:' + f['entreprise']['email']"><i class="pi pi-envelope"></i> {{ f['entreprise']['email'] }}</a> }
            @if (f['entreprise']['telephone']) { <a [href]="'tel:' + f['entreprise']['telephone']"><i class="pi pi-phone"></i> {{ f['entreprise']['telephone'] }}</a> }
          </div>
        </div>
        <div class="bloc">
          <h3><i class="pi pi-user"></i> Référent dans l'entreprise</h3>
          @if (f['referent']['nom'] || f['referent']['email'] || f['referent']['telephone']) {
            @if (f['referent']['nom']) { <div><b>{{ f['referent']['nom'] }}</b></div> }
            <div class="liens">
              @if (f['referent']['email']) { <a [href]="'mailto:' + f['referent']['email']"><i class="pi pi-envelope"></i> {{ f['referent']['email'] }}</a> }
              @if (f['referent']['telephone']) { <a [href]="'tel:' + f['referent']['telephone']"><i class="pi pi-phone"></i> {{ f['referent']['telephone'] }}</a> }
            </div>
          } @else {
            <div class="help">Non renseigné par l'étudiant.</div>
          }
        </div>
        <div class="bloc">
          <h3><i class="pi pi-map-marker"></i> Lieu du stage</h3>
          <div>{{ f['lieu']['adresse'] }}</div>
          <div>{{ f['lieu']['codePostal'] }} {{ f['lieu']['ville'] }} ({{ f['lieu']['pays'] }})</div>
          <div class="small">Du {{ f['dateDebutStage'] | date: 'dd/MM/yyyy' }} au {{ f['dateFinStage'] | date: 'dd/MM/yyyy' }}</div>
        </div>
      }
      <ng-template #footer><p-button label="Fermer" severity="secondary" [outlined]="true" (onClick)="fermer.emit()" /></ng-template>
    </p-dialog>
  `,
  styles: [`
    .bloc { border-top: 1px solid var(--p-content-border-color); padding: .7rem 0; display: flex; flex-direction: column; gap: .15rem; }
    .bloc h3 { font-size: .9rem; margin: 0 0 .3rem; display: flex; gap: .4rem; align-items: center; color: var(--p-text-muted-color); }
    .liens { display: flex; flex-wrap: wrap; gap: .4rem 1.2rem; margin-top: .2rem; }
    .liens a { display: inline-flex; gap: .35rem; align-items: center; }
  `],
})
export class FicheEntrepriseComponent {
  readonly fiche = input<Ligne | null>(null);
  readonly fermer = output<void>();
}
