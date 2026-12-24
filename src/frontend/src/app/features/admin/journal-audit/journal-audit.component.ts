import { Component, inject, signal } from '@angular/core';
import { DatePipe, JsonPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { MessageService } from 'primeng/api';
import { AdminApiService, messageErreur, versDateIso } from '../../../core/admin-api.service';
import { LigneAudit } from '../../../core/models';

const LIBELLES_ENTITES: Record<string, string> = {
  campagne_stage: 'Campagne de stage',
  sujet_stage: 'Sujet de stage',
  affectation: 'Affectation',
  demande_modification: 'Demande de modification',
  demande_inscription: "Demande d'inscription",
  jeu_preferences_tuteur: 'Positionnement tuteur',
  utilisateur_role: "Rôle d'un utilisateur",
};

/** Écran « Journal d'audit » (spécifications § 3.2.1.4) : consultation en lecture seule. */
@Component({
  selector: 'app-journal-audit',
  standalone: true,
  imports: [DatePipe, JsonPipe, FormsModule, TableModule, SelectModule, DatePickerModule, InputNumberModule, ButtonModule, TagModule],
  templateUrl: './journal-audit.component.html',
})
export class JournalAuditComponent {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(MessageService);

  taille = 25;
  readonly lignes = signal<LigneAudit[]>([]);
  readonly total = signal(0);
  readonly chargement = signal(false);
  readonly optionsEntites = signal<{ label: string; value: string | null }[]>([{ label: 'Toutes les entités', value: null }]);
  readonly optionsActions = [
    { label: 'Toutes les actions', value: null },
    { label: 'Création', value: 'INSERT' },
    { label: 'Modification', value: 'UPDATE' },
    { label: 'Suppression', value: 'DELETE' },
  ];

  entite: string | null = null;
  action: string | null = null;
  idCampagne: number | null = null;
  periode: Date[] | null = null;
  private page = 0;

  libelleEntite(e: string): string {
    return LIBELLES_ENTITES[e] ?? e;
  }

  libelleAction(a: string): string {
    return a === 'INSERT' ? 'Création' : a === 'UPDATE' ? 'Modification' : 'Suppression';
  }

  severite(a: string): 'success' | 'info' | 'danger' {
    return a === 'INSERT' ? 'success' : a === 'UPDATE' ? 'info' : 'danger';
  }

  /** Champs modifiés entre l'ancienne et la nouvelle valeur (UPDATE). */
  differences(l: LigneAudit): { champ: string; avant: unknown; apres: unknown }[] {
    const a = (l.anciennesValeurs ?? {}) as Record<string, unknown>;
    const n = (l.nouvellesValeurs ?? {}) as Record<string, unknown>;
    return Object.keys({ ...a, ...n })
      .filter((k) => JSON.stringify(a[k]) !== JSON.stringify(n[k]))
      .map((k) => ({ champ: k, avant: a[k], apres: n[k] }));
  }

  chargerPage(ev: TableLazyLoadEvent): void {
    if (ev.rows && ev.rows !== this.taille) this.taille = ev.rows;
    this.page = Math.floor((ev.first ?? 0) / (ev.rows ?? this.taille));
    this.charger();
  }

  filtrer(): void {
    this.page = 0;
    this.charger();
  }

  reinitialiser(): void {
    this.entite = this.action = null;
    this.idCampagne = null;
    this.periode = null;
    this.filtrer();
  }

  private charger(): void {
    this.chargement.set(true);
    const [du, au] = this.periode ?? [];
    const fin = au ? new Date(au.getFullYear(), au.getMonth(), au.getDate(), 23, 59, 59) : null;
    this.api.audit({
      entite: this.entite, action: this.action, idCampagne: this.idCampagne,
      du: versDateIso(du), au: fin ? fin.toISOString() : null,
      page: this.page, taille: this.taille,
    }).subscribe({
      next: (p) => {
        this.lignes.set(p.lignes);
        this.total.set(p.total);
        this.optionsEntites.set([{ label: 'Toutes les entités', value: null }, ...p.entites.map((e) => ({ label: this.libelleEntite(e), value: e }))]);
        this.chargement.set(false);
      },
      error: (e) => {
        this.chargement.set(false);
        this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e) });
      },
    });
  }
}
