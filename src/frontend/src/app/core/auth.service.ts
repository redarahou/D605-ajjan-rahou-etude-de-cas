import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { Session } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';
import { supabase } from './supabase';
import { CodeRole, Moi } from './models';
import { PushService } from './push.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly injecteur = inject(Injector);

  private readonly session = signal<Session | null>(null);
  readonly moi = signal<Moi | null>(null);
  readonly roles = computed<CodeRole[]>(() => this.moi()?.roles ?? []);
  readonly connecte = computed(() => !!this.moi());

  private chargement: Promise<Moi | null> | null = null;

  constructor() {
    supabase.auth.onAuthStateChange((evenement, session) => {
      this.session.set(session);
      if (evenement === 'SIGNED_OUT') {
        this.moi.set(null);
        this.chargement = null;
      }
    });
  }

  /** Jeton d'accès courant (rafraîchi automatiquement par supabase-js). */
  async jeton(): Promise<string | null> {
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }

  /** Charge (une fois) le profil applicatif et les rôles depuis l'API. */
  chargerMoi(): Promise<Moi | null> {
    this.chargement ??= (async () => {
      const { data } = await supabase.auth.getSession();
      if (!data.session) return null;
      this.session.set(data.session);
      try {
        const moi = await firstValueFrom(this.http.get<Moi>(`${environment.apiUrl}/me`));
        this.moi.set(moi);
        return moi;
      } catch {
        this.chargement = null;
        return null;
      }
    })();
    return this.chargement;
  }

  /** Met à jour le profil affiché après une modification (écran Mon compte). */
  majMoi(moi: Moi): void {
    this.moi.set(moi);
  }

  aRole(...roles: CodeRole[]): boolean {
    return roles.some((r) => this.roles().includes(r));
  }

  async connexion(email: string, motDePasse: string): Promise<void> {
    const { error } = await supabase.auth.signInWithPassword({ email, password: motDePasse });
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'E-mail ou mot de passe incorrect.' : error.message);
    this.chargement = null;
    const moi = await this.chargerMoi();
    if (!moi) {
      await supabase.auth.signOut();
      throw new Error("Votre compte n'est pas actif sur la plate-forme.");
    }
  }

  async definirMotDePasse(motDePasse: string): Promise<void> {
    const { error } = await supabase.auth.updateUser({ password: motDePasse });
    if (error) throw new Error(error.message);
  }

  async deconnexion(): Promise<void> {
    await this.injecteur.get(PushService).detacher().catch(() => undefined);
    await supabase.auth.signOut();
    this.moi.set(null);
    this.chargement = null;
    await this.router.navigateByUrl('/connexion');
  }
}
