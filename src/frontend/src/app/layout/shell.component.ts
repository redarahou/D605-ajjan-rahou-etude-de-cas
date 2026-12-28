import { Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { filter } from 'rxjs';
import { PanelMenuModule } from 'primeng/panelmenu';
import { DrawerModule } from 'primeng/drawer';
import { ButtonModule } from 'primeng/button';
import { AvatarModule } from 'primeng/avatar';
import { MenuModule } from 'primeng/menu';
import { MenuItem } from 'primeng/api';
import { AuthService } from '../core/auth.service';
import { libelleRole } from '../core/models';
import { construireMenu, espaceDeUrl } from './menu';
import { NotificationsService } from '../core/notifications.service';
import { PushService } from '../core/push.service';
import { ClocheNotificationsComponent } from '../shared/cloche-notifications.component';

import { VersionComponent } from '../shared/version.component';
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [NgTemplateOutlet, RouterOutlet, RouterLink, RouterLinkActive, PanelMenuModule, DrawerModule, ButtonModule, AvatarModule, MenuModule, ClocheNotificationsComponent, VersionComponent],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly titre = inject(Title);

  readonly notifs = inject(NotificationsService);
  private readonly push = inject(PushService);
  readonly moi = this.auth.moi;
  /** URL courante (barre du bas et en-tête coloré sur téléphone). */
  readonly url = signal(this.router.url);
  readonly surAccueil = computed(() => this.url().startsWith('/accueil') || this.url() === '/');
  readonly espace = computed(() => espaceDeUrl(this.url()));
  readonly menu = computed(() => construireMenu(this.auth.roles(), this.auth.moi()?.delegationsRecues ?? []));
  readonly rolesLibelles = computed(() => this.auth.roles().map(libelleRole).join(' · '));
  readonly initiales = computed(() => {
    const m = this.moi();
    return m ? `${m.prenom.charAt(0)}${m.nom.charAt(0)}`.toUpperCase() || '?' : '?';
  });
  readonly tiroirOuvert = signal(false);
  readonly titrePage = signal('');
  readonly sombre = signal(document.documentElement.classList.contains('app-dark'));

  readonly menuCompte: MenuItem[] = [
    { label: 'Mon compte', icon: 'pi pi-user', routerLink: ['/mon-compte'] },
    { label: 'Thème clair / sombre', icon: 'pi pi-moon', command: () => this.basculerTheme() },
    { separator: true },
    { label: 'Se déconnecter', icon: 'pi pi-sign-out', command: () => this.auth.deconnexion() },
  ];

  constructor() {
    // Notifications push : rattache l'abonnement existant de l'appareil au compte connecté
    this.push.actualiser().catch(() => undefined);
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      this.titrePage.set(this.titre.getTitle());
      this.tiroirOuvert.set(false);
      this.url.set(this.router.url);
    });
  }

  /** Retour (en-tête sur téléphone) : page précédente, sinon l'accueil. */
  retour(): void {
    if (history.length > 1) history.back();
    else this.router.navigateByUrl('/accueil');
  }

  deconnexion(): void { this.auth.deconnexion(); }

  basculerTheme(): void {
    document.documentElement.classList.toggle('app-dark');
    this.sombre.set(document.documentElement.classList.contains('app-dark'));
  }
}
