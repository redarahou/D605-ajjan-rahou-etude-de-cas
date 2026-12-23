import { prisma } from './prisma';
import { HttpError } from './http';

export const STATUTS_CAMPAGNE = [
  'Initialisation',
  'Soumission ouverte',
  'Soumission clôturée',
  'Affectation lancée',
  'Validation des tuteurs ouverte',
  'Validation des tuteurs clôturée',
  'Validation finale',
  'Annulée',
] as const;

export const STATUT_ANNULEE = 7;

/** Refuse toute action de gestion sur une campagne annulée. */
export function exigerNonAnnulee(statut: number): void {
  if (statut === STATUT_ANNULEE) throw new HttpError(409, 'Cette campagne est annulée : aucune action n’est plus possible.');
}

/**
 * Charge une campagne du responsable connecté. Un responsable n'accède jamais aux campagnes
 * d'un autre responsable (spécifications § 4.1 et § 2.5.4).
 */
export async function campagneDuResponsable(idCampagne: number, idResponsable: string) {
  const c = await prisma.campagneStage.findUnique({ where: { idCampagne } });
  if (!c) throw new HttpError(404, 'Campagne introuvable.');
  if (c.idResponsable !== idResponsable) throw new HttpError(403, "Cette campagne est gérée par un autre responsable.");
  return c;
}

export function exigerStatut(statut: number, attendus: number[], action: string): void {
  if (!attendus.includes(statut)) {
    const lib = attendus.map((s) => `« ${STATUTS_CAMPAGNE[s]} »`).join(' ou ');
    throw new HttpError(409, `${action} : la campagne doit être à l'état ${lib} (actuellement « ${STATUTS_CAMPAGNE[statut]} »).`);
  }
}

/** Ajoute aux règles d'une campagne les critères actifs qui n'y figurent pas encore (poids par défaut). */
export async function synchroniserRegles(idCampagne: number): Promise<void> {
  await prisma.$executeRaw`
    insert into public.regle_affectation (id_campagne, id_critere, code_regle, poids, est_actif)
    select ${idCampagne}, c.id_critere, c.code, c.poids_par_defaut, true
    from public.critere_preference c
    where c.est_actif
      and not exists (select 1 from public.regle_affectation r where r.id_campagne = ${idCampagne} and r.id_critere = c.id_critere)`;
}
