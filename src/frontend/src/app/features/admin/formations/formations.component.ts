import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { DrawerModule } from 'primeng/drawer';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { TagModule } from 'primeng/tag';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AdminApiService, messageErreur, versDateIso } from '../../../core/admin-api.service';
import { LiensInscriptionComponent } from '../../../shared/liens-inscription.component';
import { EnseignantResume, Formation, Niveau, Referent } from '../../../core/models';

/**
 * Écran « Formations et référents » (spécifications § 3.2.1.3) : formations, niveaux
 * et enseignants référents avec leur période de validité (historique conservé).
 */
@Component({
  selector: 'app-formations',
  standalone: true,
  imports: [NgTemplateOutlet, DrawerModule, DatePipe, FormsModule, TableModule, ButtonModule, InputTextModule, SelectModule, DatePickerModule, DialogModule, TagModule, LiensInscriptionComponent],
  templateUrl: './formations.component.html',
})
export class FormationsComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);

  readonly formations = signal<Formation[]>([]);
  readonly enseignants = signal<EnseignantResume[]>([]);
  readonly idSelection = signal<number | null>(null);
  readonly selection = computed(() => this.formations().find((f) => f.idFormation === this.idSelection()) ?? null);
  readonly chargement = signal(false);
  /** Détail en plein écran sur téléphone (≤ 640 px). */
  readonly detailMobile = signal(false);
  private readonly fermerSansSelection = effect(() => { if (!this.selection()) this.detailMobile.set(false); });
  readonly aujourdhui = new Date();

  // Dialogues
  readonly dialogue = signal<'formation' | 'niveau' | 'referent' | null>(null);
  saisie = { code: '', libelle: '' };
  edition: Formation | null = null;
  nouveauReferent: { idEnseignant: string | null; dateDebut: Date | null } = { idEnseignant: null, dateDebut: new Date() };

  readonly optionsEnseignants = computed(() =>
    this.enseignants().map((e) => ({ label: `${e.nom} (${e.email})`, value: e.idEnseignant })));

  selectionner(id: number): void {
    this.idSelection.set(id);
    if (window.matchMedia('(max-width: 640px)').matches) this.detailMobile.set(true);
  }

  ngOnInit(): void {
    this.charger();
    this.api.enseignants().subscribe({ next: (l) => this.enseignants.set(l), error: (e) => this.erreur(e) });
  }

  charger(): void {
    this.chargement.set(true);
    this.api.formations().subscribe({
      next: (l) => {
        this.formations.set(l);
        if (!this.selection() && l.length) this.idSelection.set(l[0].idFormation);
        this.chargement.set(false);
      },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  estActif(r: Referent): boolean {
    const debut = new Date(r.dateDebut);
    const fin = r.dateFin ? new Date(r.dateFin) : null;
    return debut <= this.aujourdhui && (!fin || fin >= this.aujourdhui);
  }

  nbReferentsActifs(f: Formation): number {
    return f.referents.filter((r) => this.estActif(r)).length;
  }

  // ---------- Formation ----------
  ouvrirFormation(f: Formation | null): void {
    this.edition = f;
    this.saisie = { code: f?.code ?? '', libelle: f?.libelle ?? '' };
    this.dialogue.set('formation');
  }

  enregistrerFormation(): void {
    const d = { code: this.saisie.code.trim(), libelle: this.saisie.libelle.trim() };
    if (!d.code || !d.libelle) return;
    const appel = this.edition ? this.api.modifierFormation(this.edition.idFormation, d) : this.api.creerFormation(d);
    appel.subscribe({ next: () => this.succes(this.edition ? 'Formation modifiée' : 'Formation créée'), error: (e) => this.erreur(e) });
  }

  // ---------- Niveau ----------
  niveauEdite: Niveau | null = null;

  ouvrirNiveau(n: Niveau | null): void {
    const f = this.selection();
    this.niveauEdite = n;
    this.saisie = n ? { code: n.code, libelle: n.libelle } : { code: '', libelle: f ? `${f.libelle} ` : '' };
    this.dialogue.set('niveau');
  }

  enregistrerNiveau(): void {
    const f = this.selection();
    const d = { code: this.saisie.code.trim(), libelle: this.saisie.libelle.trim() };
    if (!f || !d.code || !d.libelle) return;
    const appel = this.niveauEdite ? this.api.modifierNiveau(this.niveauEdite.idNiveauFormation, d) : this.api.creerNiveau(f.idFormation, d);
    appel.subscribe({ next: () => this.succes(this.niveauEdite ? 'Niveau modifié' : 'Niveau ajouté'), error: (e) => this.erreur(e) });
  }

  supprimerNiveau(n: Niveau): void {
    this.confirmation.confirm({
      header: 'Retirer le niveau',
      message: `Retirer « ${n.libelle} » de la formation ? Ce n'est possible que si aucun étudiant, aucune campagne ni aucune demande d'inscription ne l'utilise.`,
      acceptLabel: 'Retirer',
      rejectLabel: 'Annuler',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.api.supprimerNiveau(n.idNiveauFormation).subscribe({
        next: () => this.succes('Niveau retiré'),
        error: (e) => this.erreur(e),
      }),
    });
  }

  // ---------- Référent ----------
  ouvrirReferent(): void {
    this.nouveauReferent = { idEnseignant: null, dateDebut: new Date() };
    this.dialogue.set('referent');
  }

  nommerReferent(): void {
    const f = this.selection();
    if (!f || !this.nouveauReferent.idEnseignant) return;
    this.api.nommerReferent(f.idFormation, {
      idEnseignant: this.nouveauReferent.idEnseignant,
      dateDebut: versDateIso(this.nouveauReferent.dateDebut) ?? undefined,
    }).subscribe({ next: () => this.succes('Référent nommé'), error: (e) => this.erreur(e) });
  }

  terminer(r: Referent): void {
    const f = this.selection();
    if (!f) return;
    this.confirmation.confirm({
      header: 'Mettre fin à la période de référent',
      message: `${r.nom} ne pourra plus traiter les demandes d'inscription de la formation ${f.libelle} à partir de demain. L'historique est conservé.`,
      acceptLabel: 'Confirmer',
      rejectLabel: 'Annuler',
      accept: () => this.api.terminerReferent(f.idFormation, r.idEnseignant, versDateIso(new Date())).subscribe({
        next: () => this.succes('Période de référent terminée'),
        error: (e) => this.erreur(e),
      }),
    });
  }

  private succes(message: string): void {
    this.dialogue.set(null);
    this.toast.add({ severity: 'success', summary: message });
    this.charger();
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
