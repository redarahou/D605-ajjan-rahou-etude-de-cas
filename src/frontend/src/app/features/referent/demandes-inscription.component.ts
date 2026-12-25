import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { DrawerModule } from 'primeng/drawer';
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
import { FiltreReferent, FiltreReferentComponent, PeriodeReferent, dansPeriode } from '../../shared/filtre-referent.component';
import { SelectButtonModule } from 'primeng/selectbutton';

/**
 * « Demandes d'inscription » (spécifications § 3.2.3.4) : demandes des étudiants des formations
 * dont l'enseignant est référent : inscriptions (acceptation = création du compte) et changements de niveau
 * (acceptation = nouveau niveau courant). Refus = motif obligatoire. Validation groupée des demandes cochées.
 */
@Component({
  selector: 'app-demandes-inscription',
  standalone: true,
  imports: [NgTemplateOutlet, DrawerModule, DatePipe, FormsModule, TableModule, ButtonModule, TextareaModule, MessageModule, TagModule, SelectButtonModule, FiltreReferentComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Demandes d'inscription</h1>
          <p class="lead">
            Demandes d'inscription et de changement de niveau des étudiants pour les formations dont vous êtes référent
            @if (formations().length) { ({{ formations().join(', ') }}) }.
          </p>
          <p class="help seul-mobile" style="margin:.3rem 0 0"><i class="pi pi-hand-pointer"></i> Touchez une demande pour l'ouvrir et l'accepter ou la refuser.</p>
        </div>
        <p-button icon="pi pi-refresh" [text]="true" severity="secondary" ariaLabel="Actualiser" (onClick)="charger()" />
      </div>

      @if (!chargement() && !formations().length) {
        <p-message severity="warn" text="Vous n'êtes référent actif d'aucune formation : contactez l'administrateur." />
      }

      <div class="toolbar" style="flex-wrap:wrap;align-items:flex-start;gap:.5rem">
        <p-selectbutton [options]="typesDemande" optionLabel="label" optionValue="value" [ngModel]="type()" (ngModelChange)="type.set($event ?? 0)" [allowEmpty]="false" ariaLabel="Type de demande" />
        <app-filtre-referent [(valeur)]="filtre" [memoriser]="false" [aide]="filtre().periode ? 'Période : demandes reçues entre ses dates de début et de fin.' : ''" (periodesChargees)="periodes.set($event)" />
      </div>
      @if (masquees() > 0) {
        <p class="help" style="margin:0">{{ masquees() }} demande(s) en attente masquée(s) par les filtres.
          <a href="javascript:void(0)" (click)="toutAfficher()">Tout afficher</a></p>
      }
      <div class="row">
        <div class="col-main">
          @if (visibles().length) {
            <div class="toolbar" style="margin-bottom:.5rem">
              <p-button [label]="'Accepter la sélection (' + cochees().length + ')'" icon="pi pi-check-square" size="small"
                        [disabled]="!cochees().length || !!action()" [loading]="action() === 'lot'" (onClick)="accepterLot()" />
              <span class="small">Cochez les demandes à valider en une fois ; chaque demande est contrôlée individuellement.</span>
            </div>
          }
          <p-table [value]="visibles()" [loading]="chargement()" dataKey="idDemande"
                   [selection]="cochees()" (selectionChange)="cochees.set($any($event))" styleClass="p-datatable-sm"
                   [tableStyle]="{ 'min-width': '640px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
            <ng-template #header>
              <tr><th style="width:2.5rem"><p-tableHeaderCheckbox /></th><th>Étudiant</th><th>Demande</th><th>Niveau demandé</th><th>Reçue le</th></tr>
            </ng-template>
            <ng-template #body let-d>
              <tr style="cursor:pointer" [class.ligne-active]="selection()?.idDemande === d.idDemande" (click)="choisir(d)">
                <td (click)="$event.stopPropagation()"><p-tableCheckbox [value]="d" /></td>
                <td><b>{{ d.prenom }} {{ d.nom }}</b><div class="small">{{ d.email }} · {{ d.numeroEtudiant }}</div></td>
                <td>
                  @if (d.typeDemande === 2) { <p-tag value="Changement de niveau" severity="info" /> }
                  @else { <p-tag value="Inscription" severity="secondary" /> }
                </td>
                <td>
                  @if (d.typeDemande === 2) {
                    <div class="cn-grille"><span class="cn-libelle cn-actuel">Actuel :</span> {{ d.origine ?? '—' }}</div>
                    <div class="cn-grille"><span class="cn-libelle cn-demande">Demandé :</span> {{ d.formation }} – {{ d.niveau }}</div>
                  } @else { {{ d.formation }} – {{ d.niveau }} }
                </td>
                <td>{{ d.dateSoumission | date: 'dd/MM/yyyy HH:mm' }}</td>
              </tr>
            </ng-template>
            <ng-template #emptymessage><tr><td colspan="5" class="help">Aucune demande en attente.</td></tr></ng-template>
          </p-table>
        </div>

        <div class="col-side detail-ordi">
          @if (selection(); as d) {
            <div class="card">
              <ng-container [ngTemplateOutlet]="traitement" [ngTemplateOutletContext]="{ $implicit: d }" />
            </div>
          } @else if (visibles().length) {
            <div class="card"><p class="help">Sélectionnez une demande pour la traiter.</p></div>
          }
        </div>
      </div>
    </div>

    <!-- Téléphone : la liste seule ; la demande touchée s'ouvre en plein écran pour être traitée -->
    <p-drawer [(visible)]="detailMobile" position="full" [modal]="true" styleClass="detail-mobile" [showCloseIcon]="false" [blockScroll]="true">
      <ng-template #headless>
        @if (selection(); as d) {
          <div class="dcm-tete" style="background:#7c3aed">
            <button type="button" class="dcm-retour" (click)="detailMobile.set(false)" aria-label="Retour à la liste"><i class="pi pi-chevron-left"></i></button>
            <div class="dcm-titre"><small>{{ d.typeDemande === 2 ? 'Changement de niveau' : 'Demande d’inscription' }}</small><b>{{ d.prenom }} {{ d.nom }}</b></div>
          </div>
          <div class="dcm-corps">
            <ng-container [ngTemplateOutlet]="traitement" [ngTemplateOutletContext]="{ $implicit: d }" />
          </div>
        }
      </ng-template>
    </p-drawer>

    <ng-template #traitement let-d>
              <h2 class="titre-detail">{{ d.prenom }} {{ d.nom }}</h2>
              <p class="help">{{ d.email }} · {{ d.numeroEtudiant }}</p>
              <div class="toolbar"><p-tag [value]="d.formation" /><p-tag [value]="d.niveau" severity="secondary" /></div>
              @if (d.typeDemande === 2) {
                <div class="changement-niveau">
                  <div><span class="cn-libelle cn-actuel">Niveau actuel :</span> {{ d.origine ?? 'non renseigné' }}</div>
                  <i class="pi pi-arrow-down cn-fleche"></i>
                  <div><span class="cn-libelle cn-demande">Niveau demandé :</span> {{ d.formation }} – {{ d.niveau }}</div>
                </div>
                @if (d.commentaire) { <p class="small">Commentaire de l'étudiant : « {{ d.commentaire }} »</p> }
                <p-message severity="info"
                  text="Vérifiez les résultats de l'étudiant avant d'accepter. À l'acceptation, son niveau courant change : il voit les campagnes de ce niveau ; ses sujets passés restent inchangés." />
              } @else {
                <p-message severity="info"
                  text="À l'acceptation, le compte est créé (formation et niveau demandés) et un e-mail permet à l'étudiant de définir son mot de passe. Si l'e-mail ne part pas, le compte est quand même créé : le lien se renvoie depuis « Étudiants de ma formation »." />
              }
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
    </ng-template>
  `,
  styles: [`.ligne-active > td { background: color-mix(in srgb, var(--p-primary-color) 8%, transparent); }`],
})
export class DemandesInscriptionComponent implements OnInit {
  private readonly api = inject(InscriptionApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  readonly demandes = signal<DemandeInscription[]>([]);
  readonly formations = signal<string[]>([]);
  readonly chargement = signal(true);
  readonly selection = signal<DemandeInscription | null>(null);
  /** Traitement en plein écran sur téléphone (≤ 640 px). */
  readonly detailMobile = signal(false);
  private readonly fermerSansSelection = effect(() => { if (!this.selection()) this.detailMobile.set(false); });
  readonly action = signal<'acceptation' | 'refus' | 'lot' | null>(null);
  readonly cochees = signal<DemandeInscription[]>([]);
  readonly motifManquant = signal(false);
  motif = '';

  readonly nombre = computed(() => this.visibles().length);
  /** Par défaut : toutes les demandes en cours (inscriptions et changements de niveau), sans filtre. */
  readonly filtre = signal<FiltreReferent>({ formation: null, niveau: null, periode: null });
  readonly type = signal<0 | 1 | 2>(0);
  readonly typesDemande = [{ value: 0, label: 'Toutes' }, { value: 1, label: 'Inscriptions' }, { value: 2, label: 'Changements de niveau' }];
  readonly masquees = computed(() => this.demandes().length - this.visibles().length);
  toutAfficher(): void {
    this.type.set(0);
    this.filtre.set({ formation: null, niveau: null, periode: null });
  }
  readonly periodes = signal<PeriodeReferent[]>([]);
  /** Demandes après les filtres formation, niveau et période (date de réception). */
  readonly visibles = computed(() => {
    const f = this.filtre();
    const p = this.periodes().find((x) => x.id === f.periode);
    const t = this.type();
    return this.demandes().filter((d) => (!t || d.typeDemande === t)
      && (!f.formation || d.idFormation === f.formation)
      && (!f.niveau || d.idNiveauFormation === f.niveau)
      && (!f.periode || !p || dansPeriode(d.dateSoumission, p)));
  });

  ngOnInit(): void {
    this.api.formationsDuReferent().subscribe({ next: (l) => this.formations.set(l.map((f) => f.libelle)) });
    this.charger();
  }

  charger(): void {
    this.chargement.set(true);
    this.api.demandes('0').subscribe({
      next: (l) => {
        this.demandes.set(l);
        this.cochees.set(this.cochees().filter((c) => l.some((d) => d.idDemande === c.idDemande)));
        const sel = this.selection();
        this.selection.set(l.find((d) => d.idDemande === sel?.idDemande) ?? l[0] ?? null);
        this.chargement.set(false);
      },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  choisir(d: DemandeInscription): void {
    this.selection.set(d);
    if (window.matchMedia('(max-width: 640px)').matches) this.detailMobile.set(true);
    this.motif = '';
    this.motifManquant.set(false);
  }

  accepter(d: DemandeInscription): void {
    this.confirmation.confirm({
      header: d.typeDemande === 2 ? 'Accepter le changement de niveau' : "Accepter l'inscription",
      message: d.typeDemande === 2
        ? `Faire passer ${d.prenom} ${d.nom} en ${d.formation} – ${d.niveau} ?`
        : `Créer le compte de ${d.prenom} ${d.nom} (${d.niveau}) et lui envoyer l'e-mail pour définir son mot de passe ?`,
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

  accepterLot(): void {
    const l = this.cochees();
    const nbNiveau = l.filter((d) => d.typeDemande === 2).length;
    this.confirmation.confirm({
      header: 'Validation groupée',
      message: `Accepter ${l.length} demande(s)`
        + (nbNiveau ? ` dont ${nbNiveau} changement(s) de niveau` : '')
        + (l.length - nbNiveau ? ` et ${l.length - nbNiveau} inscription(s) (création des comptes)` : '') + ' ?',
      acceptLabel: 'Accepter',
      rejectLabel: 'Annuler',
      accept: () => {
        this.action.set('lot');
        this.api.accepterLot(l.map((d) => d.idDemande)).subscribe({
          next: (r) => {
            const echecs = r.resultats.filter((x) => !x.ok);
            this.cochees.set([]);
            this.termine(echecs.length ? null : r.message);
            if (echecs.length) {
              this.toast.add({ severity: 'warn', summary: r.message, detail: echecs.map((x) => x.message).join(' · '), life: 12000 });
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
