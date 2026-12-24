import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { DialogModule } from 'primeng/dialog';
import { RadioButtonModule } from 'primeng/radiobutton';
import { TextareaModule } from 'primeng/textarea';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { STATUTS_AFFECTATION, STATUTS_CAMPAGNE, STATUTS_DEMANDE } from '../../core/metier';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Mes sujets affectés » (spécifications § 3.2.3.3). */
@Component({
  selector: 'app-mes-sujets',
  standalone: true,
  imports: [DatePipe, DecimalPipe, FormsModule, TableModule, TagModule, ButtonModule, SelectModule, DialogModule, RadioButtonModule, TextareaModule, MessageModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Mes sujets affectés</h1>
          <p class="lead">Sujets qui vous sont proposés. Pendant la validation des tuteurs, vous pouvez contester une affectation ; sans retour, la proposition fait foi.</p>
        </div>
      </div>
      <div class="toolbar">
        <p-select [options]="campagnes()" optionLabel="titre" optionValue="idCampagne" [(ngModel)]="idCampagne" (onChange)="charger()" placeholder="Choisir une campagne" [style]="{ 'min-width': '18rem' }" />
        @if (info(); as i) { <p-tag [value]="statutsCampagne[i['statut']]" severity="secondary" /> }
      </div>
      @if (info(); as i) {
        @if (i['statut'] < 3) {
          <p-message severity="info" text="L'affectation n'a pas encore été calculée pour cette campagne." />
        }
        @if (i['statut'] < 4) {
          <p-message severity="warn" styleClass="rappel-validation">
            <span>
              <b>La validation des tuteurs n'est pas encore ouverte.</b>
              @if (i['dateOuvertureValidationTuteurs']) {
                Ouverture prévue le <b>{{ i['dateOuvertureValidationTuteurs'] | date: 'EEEE d MMMM y' }}</b>@if (i['dateClotureValidationTuteurs']) {, clôture prévue le <b>{{ i['dateClotureValidationTuteurs'] | date: 'EEEE d MMMM y' }}</b>}.
              } @else {
                Sa date d'ouverture n'est pas encore fixée par le responsable de stage.
              }
              Vous pourrez alors consulter les sujets qui vous sont proposés et, si besoin, contester une affectation.
            </span>
          </p-message>
        } @else if (i['statut'] === 4) {
          <p-message severity="info">
            <span>
              <b>Validation des tuteurs ouverte</b>
              @if (i['dateClotureValidationTuteurs']) { jusqu'au <b>{{ i['dateClotureValidationTuteurs'] | date: 'EEEE d MMMM y' }}</b> }.
              Contestez une affectation avant cette date si besoin ; sans retour de votre part, la proposition fait foi.
            </span>
          </p-message>
        }
      }
      @for (s of mesSujets(); track s['idAffectation']) {
        <div class="card">
          <div class="page-head">
            <div>
              <h2 style="font-size:1.05rem">{{ s['titre'] }}</h2>
              <p class="small">{{ s['codeSujet'] }} · {{ s['nomEntreprise'] }} · {{ s['secteur'] }}</p>
            </div>
            <div class="toolbar">
              <p-tag [value]="statutsAff[s['statut']]" [severity]="s['statut'] === 1 ? 'warn' : s['statut'] === 2 ? 'success' : 'info'" />
              @if (s['rang']) { <p-tag [value]="s['rang'] + (s['rang'] === 1 ? 'er' : 'e') + ' choix'" severity="secondary" /> }
            </div>
          </div>
          <p style="white-space:pre-wrap;margin:.3rem 0">{{ s['description'] }}</p>
          <div class="grid small">
            <div>Type · domaine : <b>{{ s['typeStage'] }} · {{ s['domaine'] }}</b></div>
            <div>Lieu : <b>{{ s['lieu'] }}</b></div>
            <div>Dates : <b>{{ s['dateDebutStage'] | date: 'dd/MM/yyyy' }} → {{ s['dateFinStage'] | date: 'dd/MM/yyyy' }}</b></div>
            <div>Stagiaire(s) : <b>{{ s['stagiaires'] }}</b></div>
            @if (s['referentEntreprise']) { <div>Référent entreprise : <b>{{ s['referentEntreprise'] }} {{ s['emailReferentEntreprise'] ?? '' }}</b></div> }
          </div>
          @if (s['statutDemande'] !== null && s['statutDemande'] !== undefined) {
            <p class="small">Demande de modification : <b>{{ statutsDemande[s['statutDemande']] }}</b></p>
          }
          @if (info()?.['statut'] === 4 && s['statut'] === 0 && s['statutDemande'] !== 0) {
            <div class="actions"><p-button label="Contester" icon="pi pi-flag" severity="warn" [outlined]="true" size="small" (onClick)="ouvrir(s)" /></div>
          }
        </div>
      } @empty {
        @if (info() && info()!['statut'] >= 3) { <p class="help">Aucun sujet ne vous est affecté sur cette campagne.</p> }
      }

      @if (toutes().length) {
        <h2>Ensemble des affectations proposées</h2>
        <p-table [value]="toutes()" [paginator]="toutes().length > 15" [rows]="15" styleClass="p-datatable-sm">
          <ng-template #header><tr><th>Sujet</th><th>Type</th><th>Tuteur</th></tr></ng-template>
          <ng-template #body let-a>
            <tr [style.font-weight]="a.estMoi ? 600 : null"><td>{{ a.titre }}<div class="small">{{ a.codeSujet }} · {{ a.nomEntreprise }}</div></td><td class="small">{{ a.typeStage }}</td><td>{{ a.tuteur }}</td></tr>
          </ng-template>
        </p-table>
      }
    </div>

    <p-dialog [visible]="!!contestee()" (visibleChange)="!$event && contestee.set(null)" [modal]="true" [style]="{ width: '34rem' }" header="Contester l'affectation">
      <div style="display:flex;flex-direction:column;gap:.8rem">
        <p class="small">« {{ contestee()?.['titre'] }} »</p>
        <label class="toolbar"><p-radiobutton name="type" [value]="1" [(ngModel)]="typeDemande" /> Je demande à être retiré de ce sujet</label>
        <label class="toolbar"><p-radiobutton name="type" [value]="2" [(ngModel)]="typeDemande" /> Je préférerais un autre sujet</label>
        @if (typeDemande === 2) {
          <p-select [options]="autresSujets()" optionLabel="libelle" optionValue="idSujet" [(ngModel)]="idSujetDemande" [filter]="true" placeholder="Sujet souhaité" appendTo="body" styleClass="w-full" />
        }
        <div class="field"><label for="motif">Motif *</label><textarea pTextarea id="motif" rows="4" [(ngModel)]="motif"></textarea></div>
      </div>
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [outlined]="true" (onClick)="contestee.set(null)" />
        <p-button label="Envoyer la demande" [loading]="enCours()" [disabled]="motif.trim().length < 5 || (typeDemande === 2 && !idSujetDemande)" (onClick)="envoyer()" />
      </ng-template>
    </p-dialog>
  `,
})
export class MesSujetsComponent implements OnInit {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly campagnes = signal<Ligne[]>([]);
  readonly info = signal<Ligne | null>(null);
  readonly mesSujets = signal<Ligne[]>([]);
  readonly toutes = signal<Ligne[]>([]);
  readonly contestee = signal<Ligne | null>(null);
  readonly enCours = signal(false);
  readonly autresSujets = computed(() => this.toutes().filter((a) => !a['estMoi']).map((a) => ({ idSujet: a['idSujet'], libelle: `${a['titre']} (${a['tuteur']})` })));
  readonly statutsCampagne = STATUTS_CAMPAGNE;
  readonly statutsAff = STATUTS_AFFECTATION;
  readonly statutsDemande = STATUTS_DEMANDE;
  idCampagne: number | null = null;
  typeDemande: 1 | 2 = 1;
  idSujetDemande: number | null = null;
  motif = '';

  ngOnInit(): void {
    this.api.campagnesTuteur().subscribe({
      next: (l) => {
        const avec = l.filter((c) => c['etat'] !== 'NON_POSITIONNE');
        this.campagnes.set(avec);
        this.idCampagne = (avec.find((c) => c['statut'] >= 3) ?? avec[0])?.['idCampagne'] ?? null;
        this.charger();
      },
      error: (e) => this.erreur(e),
    });
  }

  charger(): void {
    if (!this.idCampagne) return;
    this.api.sujetsAffectes(this.idCampagne).subscribe({
      next: (r) => { this.info.set(r.campagne); this.mesSujets.set(r.mesSujets); this.toutes.set(r.toutes); },
      error: (e) => this.erreur(e),
    });
  }

  ouvrir(s: Ligne): void {
    this.typeDemande = 1;
    this.idSujetDemande = null;
    this.motif = '';
    this.contestee.set(s);
  }

  envoyer(): void {
    const s = this.contestee();
    if (!s) return;
    this.enCours.set(true);
    this.api.contester(s['idAffectation'], { typeDemande: this.typeDemande, idSujetDemande: this.typeDemande === 2 ? this.idSujetDemande : null, motif: this.motif.trim() }).subscribe({
      next: (r) => { this.enCours.set(false); this.contestee.set(null); this.toast.add({ severity: 'success', summary: r.message }); this.charger(); },
      error: (e) => { this.enCours.set(false); this.erreur(e); },
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
