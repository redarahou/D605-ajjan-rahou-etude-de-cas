import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TextareaModule } from 'primeng/textarea';
import { MessageModule } from 'primeng/message';
import { TagModule } from 'primeng/tag';
import { ConfirmationService, MessageService } from 'primeng/api';
import { InscriptionApiService } from '../../core/inscription-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { DemandeInscription } from '../../core/models';

/**
 * « Demandes d'inscription » (spécifications § 3.2.3.4) : demandes des étudiants des formations
 * dont l'enseignant est référent. Acceptation = création du compte ; refus = motif obligatoire.
 */
@Component({
  selector: 'app-demandes-inscription',
  standalone: true,
  imports: [DatePipe, FormsModule, TableModule, ButtonModule, TextareaModule, MessageModule, TagModule],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Demandes d'inscription</h1>
          <p class="lead">
            Demandes des étudiants des formations dont vous êtes référent
            @if (formations().length) { ({{ formations().join(', ') }}) }.
          </p>
        </div>
        <p-button icon="pi pi-refresh" [text]="true" severity="secondary" ariaLabel="Actualiser" (onClick)="charger()" />
      </div>

      @if (!chargement() && !formations().length) {
        <p-message severity="warn" text="Vous n'êtes référent actif d'aucune formation : contactez l'administrateur." />
      }

      <div class="row">
        <div class="col-main">
          <p-table [value]="demandes()" [loading]="chargement()" selectionMode="single" dataKey="idDemande"
                   [selection]="selection()" (onRowSelect)="choisir($any($event.data))" styleClass="p-datatable-sm"
                   [tableStyle]="{ 'min-width': '600px' }">
            <ng-template #header>
              <tr><th>Étudiant</th><th>N° étudiant</th><th>Niveau demandé</th><th>Reçue le</th></tr>
            </ng-template>
            <ng-template #body let-d>
              <tr [pSelectableRow]="d" style="cursor:pointer">
                <td><b>{{ d.prenom }} {{ d.nom }}</b><div class="small">{{ d.email }}</div></td>
                <td>{{ d.numeroEtudiant }}</td>
                <td>{{ d.niveau }}</td>
                <td>{{ d.dateSoumission | date: 'dd/MM/yyyy HH:mm' }}</td>
              </tr>
            </ng-template>
            <ng-template #emptymessage><tr><td colspan="4" class="help">Aucune demande en attente.</td></tr></ng-template>
          </p-table>
        </div>

        <div class="col-side">
          @if (selection(); as d) {
            <div class="card">
              <h2>{{ d.prenom }} {{ d.nom }}</h2>
              <p class="help">{{ d.email }} · {{ d.numeroEtudiant }}</p>
              <div class="toolbar"><p-tag [value]="d.formation" /><p-tag [value]="d.niveau" severity="secondary" /></div>
              <p-message severity="info"
                text="À l'acceptation, le compte est créé (formation du niveau demandé, dernier niveau vide) et un e-mail permet à l'étudiant de définir son mot de passe. Si l'e-mail ne part pas, le compte est quand même créé : le lien se renvoie depuis « Étudiants de ma formation »." />
              <div class="field">
                <label for="motif">Motif du refus</label>
                <textarea pTextarea id="motif" rows="3" [(ngModel)]="motif" [class.ng-invalid]="motifManquant()" [class.ng-dirty]="motifManquant()"
                          placeholder="Ex. : numéro étudiant introuvable"></textarea>
                @if (motifManquant()) { <small style="color:var(--p-red-600)">Indiquez un motif pour refuser.</small> }
              </div>
              <div class="actions">
                <p-button label="Refuser" severity="danger" [outlined]="true" [loading]="action() === 'refus'" [disabled]="!!action()" (onClick)="refuser(d)" />
                <p-button label="Accepter" icon="pi pi-check" [loading]="action() === 'acceptation'" [disabled]="!!action()" (onClick)="accepter(d)" />
              </div>
            </div>
          } @else if (demandes().length) {
            <div class="card"><p class="help">Sélectionnez une demande pour la traiter.</p></div>
          }
        </div>
      </div>
    </div>
  `,
})
export class DemandesInscriptionComponent implements OnInit {
  private readonly api = inject(InscriptionApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  readonly demandes = signal<DemandeInscription[]>([]);
  readonly formations = signal<string[]>([]);
  readonly chargement = signal(true);
  readonly selection = signal<DemandeInscription | null>(null);
  readonly action = signal<'acceptation' | 'refus' | null>(null);
  readonly motifManquant = signal(false);
  motif = '';

  readonly nombre = computed(() => this.demandes().length);

  ngOnInit(): void {
    this.api.formationsDuReferent().subscribe({ next: (l) => this.formations.set(l.map((f) => f.libelle)) });
    this.charger();
  }

  charger(): void {
    this.chargement.set(true);
    this.api.demandes('0').subscribe({
      next: (l) => {
        this.demandes.set(l);
        const sel = this.selection();
        this.selection.set(l.find((d) => d.idDemande === sel?.idDemande) ?? l[0] ?? null);
        this.chargement.set(false);
      },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  choisir(d: DemandeInscription): void {
    this.selection.set(d);
    this.motif = '';
    this.motifManquant.set(false);
  }

  accepter(d: DemandeInscription): void {
    this.confirmation.confirm({
      header: "Accepter l'inscription",
      message: `Créer le compte de ${d.prenom} ${d.nom} (${d.niveau}) et lui envoyer l'e-mail pour définir son mot de passe ?`,
      acceptLabel: 'Accepter',
      rejectLabel: 'Annuler',
      accept: () => {
        this.action.set('acceptation');
        this.api.accepter(d.idDemande).subscribe({
          next: (r) => {
            if (r.emailEnvoye === false) {
              this.toast.add({ severity: 'warn', summary: 'Compte créé, e-mail non envoyé', detail: r.message, life: 10000 });
              this.termine(null);
            } else {
              this.termine(r.message);
            }
          },
          error: (e) => { this.action.set(null); this.erreur(e); },
        });
      },
    });
  }

  refuser(d: DemandeInscription): void {
    if (this.motif.trim().length < 3) {
      this.motifManquant.set(true);
      return;
    }
    this.action.set('refus');
    this.api.refuser(d.idDemande, this.motif.trim()).subscribe({
      next: (r) => this.termine(r.message),
      error: (e) => { this.action.set(null); this.erreur(e); },
    });
  }

  private termine(message: string | null): void {
    this.action.set(null);
    this.motif = '';
    this.motifManquant.set(false);
    this.selection.set(null);
    if (message) this.toast.add({ severity: 'success', summary: message });
    this.charger();
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
