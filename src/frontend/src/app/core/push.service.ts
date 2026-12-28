import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { silencieux } from './chargement';

export type EtatPush = 'INDISPONIBLE' | 'INSTALLER' | 'REFUSE' | 'INACTIF' | 'ACTIF';

/**
 * Notifications push de l'appareil (Web Push) : abonnement du navigateur ou de l'application installée (PWA).
 * Sur iPhone et iPad, le push n'est possible que depuis l'application ajoutée à l'écran d'accueil (iOS 16.4+).
 */
@Injectable({ providedIn: 'root' })
export class PushService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/notifications/push`;
  readonly etat = signal<EtatPush>('INACTIF');
  readonly enCours = signal(false);

  private get supporte(): boolean {
    return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  }

  /** iPhone / iPad ouverts dans Safari (pas depuis l'écran d'accueil) : installation nécessaire. */
  private get iosNonInstalle(): boolean {
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const installe = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    return ios && !installe;
  }

  /** Met à jour l'état affiché (sans rien demander à l'utilisateur). */
  async actualiser(): Promise<void> {
    if (!this.supporte) { this.etat.set(this.iosNonInstalle ? 'INSTALLER' : 'INDISPONIBLE'); return; }
    if (Notification.permission === 'denied') { this.etat.set('REFUSE'); return; }
    const reg = await navigator.serviceWorker.getRegistration();
    const abo = await reg?.pushManager.getSubscription();
    this.etat.set(abo && Notification.permission === 'granted' ? 'ACTIF' : 'INACTIF');
    // Abonnement existant : on le (re)rattache au compte connecté
    if (abo && Notification.permission === 'granted') await this.enregistrer(abo).catch(() => undefined);
  }

  /** Demande l'autorisation, abonne l'appareil et l'enregistre pour le compte connecté. */
  async activer(): Promise<void> {
    if (!this.supporte) return;
    this.enCours.set(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') { this.etat.set(permission === 'denied' ? 'REFUSE' : 'INACTIF'); return; }
      const reg = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      const { clePublique } = await firstValueFrom(this.http.get<{ clePublique: string }>(`${this.api}/cle`, { context: silencieux() }));
      const abo = (await reg.pushManager.getSubscription())
        ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: versOctets(clePublique) }));
      await this.enregistrer(abo);
      this.etat.set('ACTIF');
    } finally {
      this.enCours.set(false);
    }
  }

  /** Désabonne l'appareil (aussi appelé à la déconnexion). */
  async desactiver(): Promise<void> {
    if (!this.supporte) return;
    this.enCours.set(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const abo = await reg?.pushManager.getSubscription();
      if (abo) {
        await firstValueFrom(this.http.post(`${this.api}/desabonnement`, { endpoint: abo.endpoint }, { context: silencieux() })).catch(() => undefined);
        await abo.unsubscribe();
      }
      this.etat.set(Notification.permission === 'denied' ? 'REFUSE' : 'INACTIF');
    } finally {
      this.enCours.set(false);
    }
  }

  /** Déconnexion : l'appareil n'est plus rattaché au compte (l'abonnement du navigateur est gardé et rattaché au prochain compte connecté). */
  async detacher(): Promise<void> {
    if (!this.supporte) return;
    const reg = await navigator.serviceWorker.getRegistration().catch(() => undefined);
    const abo = await reg?.pushManager.getSubscription().catch(() => null);
    if (abo) await firstValueFrom(this.http.post(`${this.api}/desabonnement`, { endpoint: abo.endpoint }, { context: silencieux() })).catch(() => undefined);
  }

  /** Catégories reçues en push (les notifications restent toutes visibles dans l'application). */
  preferences(): Promise<{ categories: { code: string; libelle: string; description: string }[]; desactivees: string[] }> {
    return firstValueFrom(this.http.get<{ categories: { code: string; libelle: string; description: string }[]; desactivees: string[] }>(`${this.api}/preferences`, { context: silencieux() }));
  }

  enregistrerPreferences(desactivees: string[]): Promise<unknown> {
    return firstValueFrom(this.http.put(`${this.api}/preferences`, { desactivees }, { context: silencieux() }));
  }

  tester(): Promise<unknown> {
    return firstValueFrom(this.http.post(`${this.api}/test`, {}));
  }

  private enregistrer(abo: PushSubscription): Promise<unknown> {
    const j = abo.toJSON();
    return firstValueFrom(this.http.post(`${this.api}/abonnement`,
      { endpoint: j.endpoint, keys: j.keys, appareil: navigator.userAgent.slice(0, 200) }, { context: silencieux() }));
  }
}

/** Clé publique VAPID (base64url) → octets attendus par pushManager.subscribe. */
function versOctets(base64url: string): Uint8Array {
  const b64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  const brut = atob(b64);
  const o = new Uint8Array(brut.length);
  for (let i = 0; i < brut.length; i++) o[i] = brut.charCodeAt(i);
  return o;
}
