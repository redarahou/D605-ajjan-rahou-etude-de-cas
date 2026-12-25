import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { RadioButtonModule } from 'primeng/radiobutton';
import { DatePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ProgressBarModule } from 'primeng/progressbar';
import { MessageModule } from 'primeng/message';
import { DrawerModule } from 'primeng/drawer';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { MetierApiService } from '../../core/metier-api.service';
import { messageErreur } from '../../core/admin-api.service';
import { CampagneResume, ETATS_POSITIONNEMENT, peut } from '../../core/metier';
import { CampagneSelecteurComponent } from '../../shared/campagne-selecteur.component';

type Ligne = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** « Tuteurs positionnés » (spécifications § 3.2.2.3). */
@Component({
  selector: 'app-tuteurs-positionnes',
  standalone: true,
  imports: [DatePipe, FormsModule, DialogModule, SelectModule, TextareaModule, RadioButtonModule, TableModule, TagModule, ProgressBarModule, MessageModule, DrawerModule, ButtonModule, CampagneSelecteurComponent],
  template: `
    <div class="page">
      <div class="page-head">
        <div>
          <h1>Tuteurs positionnés</h1>
          <p class="lead">Seuls les positionnements validés sont pris en compte par l'algorithme d'affectation.</p>
        </div>
      </div>
      <app-campagne-selecteur (campagneChange)="choisir($event)" />
      <div class="kpis">
        <div class="kpi"><span>Positionnés</span><b>{{ tuteurs().length }}</b></div>
        <div class="kpi"><span>Validés ou figés</span><b>{{ valides() }}</b></div>
        <div class="kpi"><span>Capacité totale</span><b>{{ capacite() }}</b></div>
      </div>
      <p-table [value]="tuteurs()" [loading]="chargement()" styleClass="p-datatable-sm" [tableStyle]="{ 'min-width': '760px' }" [paginator]="true" [rows]="10" [rowsPerPageOptions]="[10, 25, 50, 100]" [alwaysShowPaginator]="false" [showCurrentPageReport]="true" currentPageReportTemplate="{first}–{last} sur {totalRecords}">
        <ng-template #header>
          <tr><th>Tuteur</th><th>Département</th><th>Capacité</th><th>Disponibilité</th><th>Critères traités</th><th>Positionnement</th><th>Charge</th><th></th></tr>
        </ng-template>
        <ng-template #body let-t>
          <tr style="cursor:pointer" (click)="voir(t)">
            <td><b>{{ t.nom }}</b><div class="small">{{ t.email }}</div></td>
            <td>{{ t.departement ?? '—' }}</td>
            <td>{{ t.capacite }}</td>
            <td class="small">{{ t.debutDispo ? (t.debutDispo | date: 'dd/MM/yy') : '…' }} → {{ t.finDispo ? (t.finDispo | date: 'dd/MM/yy') : '…' }}</td>
            <td style="min-width:9rem">
              <p-progressbar [value]="t.criteresTotal ? (t.criteresTraites / t.criteresTotal * 100) : 0" [showValue]="false" [style]="{ height: '.5rem' }" />
              <span class="small">{{ t.criteresTraites }} / {{ t.criteresTotal }}</span>
            </td>
            <td><p-tag [value]="etats[t.etat]" [severity]="t.etat === 'RETIRE' ? 'danger' : t.etat === 'BROUILLON' ? 'warn' : t.etat === 'FIGE' ? 'contrast' : 'success'" />
                @if (t.etat === 'RETIRE') { <div class="small" style="max-width:14rem">{{ t.dateRetrait | date: 'dd/MM/yy' }} · {{ t.motifRetrait }}</div> }</td>
            <td>{{ t.charge }} / {{ t.capacite }}</td>
            <td style="text-align:right;white-space:nowrap" (click)="$event.stopPropagation()">
              <p-button icon="pi pi-eye" size="small" [text]="true" ariaLabel="Voir les préférences" title="Voir les préférences" (onClick)="voir(t)" />
              @if (gestion()) {
                @if (t.etat === 'RETIRE') {
                  <p-button icon="pi pi-undo" size="small" [text]="true" severity="secondary" ariaLabel="Réintégrer" title="Réintégrer dans la campagne" (onClick)="reintegrer(t)" />
                } @else {
                  <p-button icon="pi pi-user-minus" size="small" [text]="true" severity="danger" ariaLabel="Retirer de la campagne" title="Retirer de la campagne (absence)" (onClick)="ouvrirRetrait(t)" />
                }
              }
            </td>
          </tr>
        </ng-template>
        <ng-template #emptymessage><tr><td colspan="8" class="help">Aucun tuteur positionné sur cette campagne.</td></tr></ng-template>
      </p-table>
    </div>

    <p-dialog [visible]="!!aRetirer()" (visibleChange)="!$event && aRetirer.set(null)" [modal]="true" [style]="{ width: '34rem' }" [breakpoints]="{ '640px': '95vw' }"
              [header]="'Retirer ' + (aRetirer()?.['nom'] ?? '') + ' de la campagne'">
      @if (aRetirer(); as t) {
        <div style="display:flex;flex-direction:column;gap:.8rem">
          <p class="help" style="margin:0">En cas d'absence ou d'indisponibilité : le tuteur est exclu du calcul et des propositions ; ses demandes en attente sont refusées ; il est prévenu. Vous pourrez le réintégrer tant que la validation finale n'est pas exécutée.</p>
          <div class="field"><label for="mr">Motif *</label><textarea pTextarea id="mr" rows="2" [(ngModel)]="motifRetrait" placeholder="Ex. : arrêt maladie jusqu'à fin mars"></textarea></div>
          @if (t['charge'] > 0) {
            <div class="field">
              <label>Ses {{ t['charge'] }} sujet(s) affecté(s)</label>
              <label class="toolbar"><p-radiobutton name="dest" value="REMPLACANT" [(ngModel)]="destination" /> Les confier en une fois à un autre tuteur</label>
              <label class="toolbar"><p-radiobutton name="dest" value="LIBRE" [(ngModel)]="destination" /> Les laisser sans tuteur (les tuteurs pourront se proposer)</label>
            </div>
            @if (destination === 'REMPLACANT') {
              <div class="field">
                <label for="rp">Remplaçant *</label>
                <p-select inputId="rp" [options]="remplacants()" optionLabel="libelle" optionValue="idEnseignant" [(ngModel)]="idRemplacant" [filter]="true" filterBy="libelle" placeholder="Choisir un enseignant" appendTo="body" styleClass="w-full" />
              </div>
              @if (depassement()) {
                <div class="field"><label for="md">Motif de dérogation * <span class="help">(capacité du remplaçant dépassée)</span></label>
                  <textarea pTextarea id="md" rows="2" [(ngModel)]="motifDerogation"></textarea></div>
              }
            }
          } @else {
            <p class="small" style="margin:0">Aucun sujet ne lui est affecté actuellement.</p>
          }
        </div>
      }
      <ng-template #footer>
        <p-button label="Annuler" severity="secondary" [text]="true" (onClick)="aRetirer.set(null)" />
        <p-button label="Retirer de la campagne" icon="pi pi-user-minus" severity="danger" [loading]="enCours()"
                  [disabled]="motifRetrait.trim().length < 5 || (aRetirer()?.['charge'] > 0 && destination === 'REMPLACANT' && (!idRemplacant || (depassement() && !motifDerogation.trim())))"
                  (onClick)="retirer()" />
      </ng-template>
    </p-dialog>

    <p-drawer [(visible)]="panneau" position="right" [style]="{ width: '40rem' }" [header]="'Préférences de ' + (detail()?.['tuteur'] ?? '')">
      @if (detail(); as d) {
        <p class="help" style="margin-top:0">Consultation seule. Capacité {{ d['capacite'] }} sujet(s) · disponibilité
          {{ d['debutDispo'] ? (d['debutDispo'] | date: 'dd/MM/yyyy') : '…' }} → {{ d['finDispo'] ? (d['finDispo'] | date: 'dd/MM/yyyy') : '…' }} ·
          @if (d['dateFigeage']) { figé le {{ d['dateFigeage'] | date: 'dd/MM/yyyy' }} } @else if (d['dateValidation']) { validé le {{ d['dateValidation'] | date: 'dd/MM/yyyy HH:mm' }} } @else { brouillon }</p>
        @for (c of d['criteres']; track c.idCritere) {
          <div class="crit">
            <div class="toolbar" style="justify-content:space-between"><b>{{ c.libelle }}</b><span class="small">Poids {{ c.poids }}</span></div>
            @if (c.indifferent) {
              <p-tag value="Indifférent" severity="secondary" />
            } @else if (!c.preferences.length) {
              <p-tag value="Non traité" severity="warn" />
            } @else {
              <div class="vals">
                @for (v of c.preferences; track $index) {
                  <p-tag [severity]="v.type === 'S' ? 'success' : v.type === 'I' ? 'info' : 'danger'"
                         [value]="(v.type === 'S' ? 'Souhaité' : v.type === 'I' ? 'Uniquement' : 'Exclu') + ' : ' + v.libelle + (v.rang ? ' (' + v.rang + (v.rang === 1 ? 'er' : 'e') + ' choix)' : '')" />
                }
              </div>
            }
          </div>
        }
      }
    </p-drawer>
  `,
  styles: [`
    .crit { padding: .6rem 0; border-bottom: 1px solid var(--p-content-border-color); display: flex; flex-direction: column; gap: .4rem; }
    .vals { display: flex; flex-wrap: wrap; gap: .35rem; }
  `],
})
export class TuteursPositionnesComponent {
  private readonly api = inject(MetierApiService);
  private readonly toast = inject(MessageService);
  readonly tuteurs = signal<Ligne[]>([]);
  readonly chargement = signal(false);
  readonly valides = signal(0);
  readonly capacite = signal(0);
  readonly etats = ETATS_POSITIONNEMENT;
  readonly detail = signal<Ligne | null>(null);
  panneau = false;
  private campagne: CampagneResume | null = null;
  readonly campagneSel = signal<CampagneResume | null>(null);
  readonly gestion = computed(() => { const c = this.campagneSel(); return !!c && c.statut <= 5 && c.statut !== 7 && peut(c, 'AFFECTATION'); });

  // ---------- Retrait d'un tuteur (absence)
  readonly aRetirer = signal<Ligne | null>(null);
  readonly disponibles = signal<Ligne[]>([]);
  readonly enCours = signal(false);
  motifRetrait = '';
  motifDerogation = '';
  destination: 'REMPLACANT' | 'LIBRE' = 'REMPLACANT';
  idRemplacant: string | null = null;
  readonly remplacants = computed(() => this.disponibles()
    .filter((e) => e['idEnseignant'] !== this.aRetirer()?.['idEnseignant'])
    .map((e) => ({ ...e, libelle: `${e['nom']} · ${e['charge']}${e['capacite'] ? ' / ' + e['capacite'] : ''} sujet(s)${e['positionne'] ? '' : ' (non positionné)'}` })));
  depassement(): boolean {
    const r = this.disponibles().find((e) => e['idEnseignant'] === this.idRemplacant);
    const t = this.aRetirer();
    return !!r && !!t && r['capacite'] != null && r['charge'] + t['charge'] > r['capacite'];
  }

  ouvrirRetrait(t: Ligne): void {
    if (!this.campagne) return;
    this.motifRetrait = ''; this.motifDerogation = ''; this.idRemplacant = null;
    this.destination = t['charge'] > 0 ? 'REMPLACANT' : 'LIBRE';
    this.aRetirer.set(t);
    this.api.tuteursDisponibles(this.campagne.idCampagne).subscribe({ next: (l) => this.disponibles.set(l) });
  }

  retirer(): void {
    const t = this.aRetirer();
    if (!t || !this.campagne) return;
    this.enCours.set(true);
    const remplacant = t['charge'] > 0 && this.destination === 'REMPLACANT' ? this.idRemplacant : null;
    this.api.retirerTuteur(this.campagne.idCampagne, t['idJeu'], {
      motif: this.motifRetrait.trim(), idRemplacant: remplacant, motifDerogation: this.depassement() ? this.motifDerogation.trim() : null,
    }).subscribe({
      next: (r) => { this.enCours.set(false); this.aRetirer.set(null); this.toast.add({ severity: 'success', summary: r.message, life: 8000 }); this.choisir(this.campagne); },
      error: (e) => { this.enCours.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 8000 }); },
    });
  }

  reintegrer(t: Ligne): void {
    if (!this.campagne) return;
    this.api.reintegrerTuteur(this.campagne.idCampagne, t['idJeu']).subscribe({
      next: (r) => { this.toast.add({ severity: 'success', summary: r.message }); this.choisir(this.campagne); },
      error: (e) => this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }),
    });
  }

  voir(t: Ligne): void {
    if (!this.campagne) return;
    this.api.preferencesTuteur(this.campagne.idCampagne, t['idJeu']).subscribe({
      next: (d) => { this.detail.set(d); this.panneau = true; },
      error: (e) => this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }),
    });
  }

  choisir(c: CampagneResume | null): void {
    this.campagne = c;
    this.campagneSel.set(c);
    this.tuteurs.set([]);
    if (!c) return;
    this.chargement.set(true);
    this.api.tuteursCampagne(c.idCampagne).subscribe({
      next: (l) => {
        this.tuteurs.set(l);
        const v = l.filter((t) => t['etat'] !== 'BROUILLON' && t['etat'] !== 'RETIRE');
        this.valides.set(v.length);
        this.capacite.set(v.reduce((s, t) => s + (t['capacite'] as number), 0));
        this.chargement.set(false);
      },
      error: (e) => { this.chargement.set(false); this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) }); },
    });
  }
}
