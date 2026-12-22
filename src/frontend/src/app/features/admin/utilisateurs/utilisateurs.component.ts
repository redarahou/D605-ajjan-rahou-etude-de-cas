import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime } from 'rxjs';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { DrawerModule } from 'primeng/drawer';
import { CheckboxModule } from 'primeng/checkbox';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { MessageModule } from 'primeng/message';
import { ConfirmationService, MessageService } from 'primeng/api';
import { AdminApiService, messageErreur } from '../../../core/admin-api.service';
import { AuthService } from '../../../core/auth.service';
import { CodeRole, ROLES, Utilisateur, UtilisateurSaisie, libelleRole } from '../../../core/models';

interface Formulaire extends UtilisateurSaisie {
  id: string | null;
  email: string;
  estActif: boolean;
}

const VIDE: Formulaire = {
  id: null, email: '', prenom: '', nom: '', telephone: '', estActif: true, roles: [], departement: '', bureau: '',
};

/** Écran « Utilisateurs et rôles » (spécifications § 3.2.1.1). */
@Component({
  selector: 'app-utilisateurs',
  standalone: true,
  imports: [
    DatePipe, FormsModule, RouterLink, TableModule, ButtonModule, InputTextModule, IconFieldModule, InputIconModule,
    SelectModule, TagModule, DrawerModule, CheckboxModule, ToggleSwitchModule, MessageModule,
  ],
  templateUrl: './utilisateurs.component.html',
})
export class UtilisateursComponent implements OnInit {
  private readonly api = inject(AdminApiService);
  private readonly toast = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly roles = ROLES;
  readonly libelleRole = libelleRole;
  readonly optionsRoles = [{ label: 'Tous les rôles', value: null }, ...ROLES.map((r) => ({ label: r.libelle, value: r.code }))];
  readonly optionsStatut = [
    { label: 'Tous les statuts', value: null },
    { label: 'Actifs', value: 'actif' },
    { label: 'Inactifs', value: 'inactif' },
  ];

  recherche = '';
  filtreRole: CodeRole | null = null;
  filtreStatut: string | null = null;
  private readonly recherche$ = new Subject<void>();

  readonly utilisateurs = signal<Utilisateur[]>([]);
  readonly chargement = signal(false);
  readonly selection = signal<Utilisateur | null>(null);
  readonly panneauOuvert = signal(false);
  readonly enregistrement = signal(false);
  readonly envoiLien = signal(false);
  form: Formulaire = { ...VIDE };

  readonly estCreation = computed(() => this.selection() === null);
  readonly nbActifs = computed(() => this.utilisateurs().filter((u) => u.estActif).length);

  ngOnInit(): void {
    this.recherche$.pipe(debounceTime(300), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.charger());
    this.charger();
  }

  rechercher(): void {
    this.recherche$.next();
  }

  charger(): void {
    this.chargement.set(true);
    this.api.utilisateurs({ recherche: this.recherche, role: this.filtreRole, statut: this.filtreStatut }).subscribe({
      next: (l) => { this.utilisateurs.set(l); this.chargement.set(false); },
      error: (e) => { this.chargement.set(false); this.erreur(e); },
    });
  }

  nouveau(): void {
    this.selection.set(null);
    this.form = { ...VIDE, roles: ['TUTEUR'] };
    this.panneauOuvert.set(true);
  }

  ouvrir(u: Utilisateur): void {
    this.selection.set(u);
    this.form = {
      id: u.id, email: u.email, prenom: u.prenom, nom: u.nom, telephone: u.telephone ?? '', estActif: u.estActif,
      roles: [...u.roles], departement: u.departement ?? '', bureau: u.bureau ?? '',
    };
    this.panneauOuvert.set(true);
  }

  estSoi(): boolean {
    return this.form.id !== null && this.form.id === this.auth.moi()?.id;
  }

  basculerRole(code: CodeRole, coche: boolean): void {
    this.form.roles = coche ? [...new Set([...this.form.roles, code])] : this.form.roles.filter((r) => r !== code);
  }

  enregistrer(): void {
    if (!this.form.prenom.trim() || !this.form.nom.trim() || (this.estCreation() && !this.form.email.trim())) {
      this.toast.add({ severity: 'warn', summary: 'Champs obligatoires', detail: 'Prénom, nom et e-mail sont obligatoires.' });
      return;
    }
    if (!this.form.roles.length) {
      this.toast.add({ severity: 'warn', summary: 'Rôles', detail: 'Attribuez au moins un rôle.' });
      return;
    }
    const sel = this.selection();
    if (sel && sel.estActif && !this.form.estActif) {
      this.confirmation.confirm({
        header: 'Désactiver le compte',
        message: `${sel.prenom} ${sel.nom} ne pourra plus se connecter. Ses données et son historique sont conservés.`,
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Désactiver',
        rejectLabel: 'Annuler',
        acceptButtonStyleClass: 'p-button-danger',
        accept: () => this.envoyer(),
      });
      return;
    }
    this.envoyer();
  }

  /** Renvoie un lien pour définir le mot de passe (invitation ou réinitialisation). */
  envoyerLien(): void {
    const u = this.selection();
    if (!u) return;
    this.confirmation.confirm({
      header: 'Envoyer un lien de mot de passe',
      message: `Envoyer à ${u.email} un e-mail pour définir son mot de passe ? Les liens envoyés précédemment ne seront plus valables.`,
      acceptLabel: 'Envoyer',
      rejectLabel: 'Annuler',
      accept: () => {
        this.envoiLien.set(true);
        this.api.envoyerLienMotDePasse(u.id).subscribe({
          next: (r) => {
            this.envoiLien.set(false);
            this.toast.add({ severity: 'success', summary: 'E-mail envoyé', detail: r.message });
          },
          error: (e) => { this.envoiLien.set(false); this.erreur(e); },
        });
      },
    });
  }

  private envoyer(): void {
    const d: UtilisateurSaisie = {
      prenom: this.form.prenom.trim(),
      nom: this.form.nom.trim(),
      telephone: this.form.telephone?.trim() || null,
      roles: this.form.roles,
      departement: this.form.departement?.trim() || null,
      bureau: this.form.bureau?.trim() || null,
    };
    this.enregistrement.set(true);
    const appel = this.form.id
      ? this.api.modifierUtilisateur(this.form.id, { ...d, estActif: this.form.estActif })
      : this.api.creerUtilisateur({ ...d, email: this.form.email.trim() });
    appel.subscribe({
      next: (u) => {
        this.enregistrement.set(false);
        this.panneauOuvert.set(false);
        const sansEmail = !this.form.id && (u as { emailEnvoye?: boolean }).emailEnvoye === false;
        this.toast.add({
          severity: sansEmail ? 'warn' : 'success',
          summary: this.form.id ? 'Utilisateur modifié' : sansEmail ? 'Compte créé, e-mail non envoyé' : 'Compte créé',
          ...(sansEmail ? { life: 10000 } : {}),
          detail: this.form.id ? `${u.prenom} ${u.nom}`
            : sansEmail ? `L'invitation n'a pas pu partir : renvoyez le lien à ${u.email} plus tard avec « Envoyer un lien pour définir le mot de passe ».`
            : `Invitation envoyée à ${u.email}`,
        });
        this.charger();
      },
      error: (e) => { this.enregistrement.set(false); this.erreur(e); },
    });
  }

  private erreur(e: unknown): void {
    this.toast.add({ severity: 'error', summary: 'Erreur', detail: messageErreur(e), life: 6000 });
  }
}
