import { Injectable, signal } from '@angular/core';

/** Campagne sélectionnée dans les écrans de pilotage (mémorisée dans le navigateur). */
@Injectable({ providedIn: 'root' })
export class CampagneActiveService {
  private static readonly CLE = 'pilotage.campagne';
  readonly id = signal<number | null>(CampagneActiveService.lire());

  choisir(id: number | null): void {
    this.id.set(id);
    try {
      if (id === null) localStorage.removeItem(CampagneActiveService.CLE);
      else localStorage.setItem(CampagneActiveService.CLE, String(id));
    } catch {
      /* stockage indisponible : la sélection reste en mémoire */
    }
  }

  private static lire(): number | null {
    try {
      const v = localStorage.getItem(CampagneActiveService.CLE);
      return v ? Number(v) : null;
    } catch {
      return null;
    }
  }
}
