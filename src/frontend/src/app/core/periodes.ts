import { Injectable, computed, signal } from '@angular/core';

/** Champs utiles au filtrage d'une campagne, quelle que soit sa liste d'origine (étudiant, tuteur, pilotage). */
export interface CampagnePeriode {
  idCampagne: number;
  statut: number;
  titre?: string;
  periode?: string;
  idPeriodeAcademique?: number;
  periodeDebut?: string | null;
  periodeFin?: string | null;
  dateOuvertureSoumission?: string | null;
}

/** 0 : toutes les périodes. */
export const TOUTES_PERIODES = 0;

/** État affiché : les campagnes annulées sont masquées par défaut (dépriorisées). */
export type EtatFiltre = 'ACTIVES' | 'EN_COURS' | 'TERMINEES' | 'ANNULEES' | 'TOUTES';
export const ETATS_FILTRE: { value: EtatFiltre; label: string }[] = [
  { value: 'ACTIVES', label: 'En cours et terminées' },
  { value: 'EN_COURS', label: 'En cours' },
  { value: 'TERMINEES', label: 'Terminées (validées)' },
  { value: 'ANNULEES', label: 'Annulées' },
  { value: 'TOUTES', label: 'Toutes' },
];

export interface PeriodeOption { id: number; libelle: string; debut: string | null; nb: number }

/** Périodes présentes dans la liste, de la plus récente à la plus ancienne. */
export function periodesDe(l: CampagnePeriode[]): PeriodeOption[] {
  const m = new Map<number, PeriodeOption>();
  for (const c of l) {
    const id = c.idPeriodeAcademique ?? -1;
    const p = m.get(id) ?? { id, libelle: c.periode ?? 'Sans période', debut: c.periodeDebut ?? null, nb: 0 };
    p.nb++;
    m.set(id, p);
  }
  return [...m.values()].sort((a, b) => (b.debut ?? '').localeCompare(a.debut ?? '') || b.libelle.localeCompare(a.libelle));
}

/** Ordre d'affichage : en cours, puis initialisation, puis validées, puis annulées ; les plus récentes d'abord. */
export function rangStatut(statut: number): number {
  if (statut >= 1 && statut <= 5) return 0;
  if (statut === 0) return 1;
  if (statut === 6) return 2;
  return 3;
}
export function trierCampagnes<T extends CampagnePeriode>(l: T[]): T[] {
  return [...l].sort((a, b) => rangStatut(a.statut) - rangStatut(b.statut)
    || (b.dateOuvertureSoumission ?? '').localeCompare(a.dateOuvertureSoumission ?? '') || b.idCampagne - a.idCampagne);
}

export function correspondEtat(statut: number, etat: EtatFiltre): boolean {
  switch (etat) {
    case 'ACTIVES': return statut !== 7;
    case 'EN_COURS': return statut <= 5;
    case 'TERMINEES': return statut === 6;
    case 'ANNULEES': return statut === 7;
    default: return true;
  }
}

/** Liste filtrée (période, état) et triée. */
export function filtrerCampagnes<T extends CampagnePeriode>(l: T[], idPeriode: number | null, etat: EtatFiltre): T[] {
  return trierCampagnes(l.filter((c) => (!idPeriode || (c.idPeriodeAcademique ?? -1) === idPeriode) && correspondEtat(c.statut, etat)));
}

/** Campagne présélectionnée : la première en cours de la liste filtrée, à défaut la plus récente. */
export function campagneParDefaut<T>(l: T[], preferer?: (c: T) => boolean): T | null {
  return (preferer ? l.find(preferer) : undefined) ?? l.find((c) => rangStatut((c as unknown as CampagnePeriode).statut) === 0) ?? l[0] ?? null;
}

/**
 * Dernière période choisie, mémorisée sur l'appareil et partagée par tous les écrans.
 * À défaut : la période qui contient la date du jour, sinon la plus récente.
 */
@Injectable({ providedIn: 'root' })
export class PeriodeFiltreService {
  private static readonly CLE = 'filtre.periode';
  readonly choisie = signal<number | null>(PeriodeFiltreService.lire());

  choisir(id: number | null): void {
    this.choisie.set(id);
    try {
      if (id === null) localStorage.removeItem(PeriodeFiltreService.CLE);
      else localStorage.setItem(PeriodeFiltreService.CLE, String(id));
    } catch {
      /* stockage indisponible */
    }
  }

  /** Période à utiliser pour une liste donnée. */
  resoudre(l: CampagnePeriode[]): number {
    const periodes = periodesDe(l);
    const c = this.choisie();
    if (c === TOUTES_PERIODES) return TOUTES_PERIODES;
    if (c !== null && periodes.some((p) => p.id === c)) return c;
    const jour = new Date().toISOString().slice(0, 10);
    const enCours = l.find((x) => x.periodeDebut && x.periodeDebut.slice(0, 10) <= jour && (!x.periodeFin || x.periodeFin.slice(0, 10) >= jour));
    return enCours?.idPeriodeAcademique ?? periodes[0]?.id ?? TOUTES_PERIODES;
  }

  private static lire(): number | null {
    try {
      const v = localStorage.getItem(PeriodeFiltreService.CLE);
      return v === null ? null : Number(v);
    } catch {
      return null;
    }
  }
}

/** État de filtrage d'une liste de campagnes dans un écran (à instancier par composant). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export class FiltreListe<T = any> {
  readonly toutes = signal<T[]>([]);
  readonly periode = signal<number>(TOUTES_PERIODES);
  readonly etat = signal<EtatFiltre>('ACTIVES');
  readonly recherche = signal('');
  readonly liste = computed(() => {
    const q = this.recherche().trim().toLowerCase();
    const l = filtrerCampagnes(this.toutes() as unknown as CampagnePeriode[], this.periode(), this.etat())
      .filter((c) => !q || (c.titre ?? '').toLowerCase().includes(q));
    return l as unknown as T[];
  });

  constructor(private readonly svc: PeriodeFiltreService) {}

  /** Rend visible une campagne précise (par exemple celle qui vient d'être choisie ou créée). */
  montrer(idCampagne: number | null): void {
    if (idCampagne === null) return;
    const c = (this.toutes() as unknown as CampagnePeriode[]).find((x) => x.idCampagne === idCampagne);
    if (!c || (this.liste() as unknown as CampagnePeriode[]).some((x) => x.idCampagne === idCampagne)) return;
    this.periode.set(c.idPeriodeAcademique ?? TOUTES_PERIODES);
    if (!correspondEtat(c.statut, this.etat())) this.etat.set('TOUTES');
  }

  /** Nouvelle liste reçue du serveur : période par défaut (mémorisée, en cours ou plus récente). */
  alimenter(l: T[]): void {
    this.toutes.set(l);
    this.periode.set(this.svc.resoudre(l as unknown as CampagnePeriode[]));
    // Seules des campagnes annulées dans la période : on les montre plutôt qu'une liste vide
    if (l.length && !this.liste().length && this.etat() === 'ACTIVES') this.etat.set('TOUTES');
  }
}
