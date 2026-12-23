import { prisma } from './prisma';
import { HttpError } from './http';
import { definirDelegation } from './contexte';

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

export type DroitDelegue = 'CONSULTER' | 'GERER_CAMPAGNE' | 'GERER_SUJETS' | 'AFFECTATION' | 'DEMANDES' | 'VALIDATION_FINALE';
/** PROPRIETAIRE : action réservée au responsable de la campagne (suppression, annulation, délégation). */
export type DroitRequis = DroitDelegue | 'PROPRIETAIRE';

export const LIBELLES_DROITS: Record<DroitDelegue, string> = {
  CONSULTER: 'Consulter la campagne et ses données',
  GERER_CAMPAGNE: 'Modifier la campagne et changer de phase',
  GERER_SUJETS: 'Modifier les sujets déposés',
  AFFECTATION: 'Régler les poids, lancer le calcul, ajuster les affectations',
  DEMANDES: 'Traiter les demandes de modification des tuteurs',
  VALIDATION_FINALE: 'Prononcer la validation finale',
};

/** Date du jour à Paris (AAAA-MM-JJ) pour comparer aux périodes de délégation (colonnes date). */
export function aujourdhui(): Date {
  return new Date(new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }) + 'T00:00:00Z');
}

/** Délégation en vigueur aujourd'hui donnant à l'utilisateur accès à la campagne, ou null. */
export async function delegationActive(idCampagne: number, idUtilisateur: string) {
  const jour = aujourdhui();
  return prisma.delegation.findFirst({
    where: {
      idDelegataire: idUtilisateur, statut: 'ACTIVE', dateDebut: { lte: jour }, dateFin: { gte: jour },
      campagnes: { some: { idCampagne } },
    },
    orderBy: { dateFin: 'desc' },
  });
}

/**
 * Charge une campagne accessible à l'utilisateur connecté pour l'action demandée :
 * son responsable, ou un délégataire dont la délégation est en vigueur et comporte le droit requis.
 * Un responsable n'accède jamais aux campagnes d'un autre responsable sans délégation (§ 4.1 et § 2.5.4).
 * Une action faite par délégation est rattachée à la délégation dans le journal d'audit.
 */
export async function campagneDuResponsable(idCampagne: number, idUtilisateur: string, droit: DroitRequis = 'CONSULTER') {
  const c = await prisma.campagneStage.findUnique({ where: { idCampagne } });
  if (!c) throw new HttpError(404, 'Campagne introuvable.');
  if (c.idResponsable === idUtilisateur) {
    definirDelegation(null);
    return c;
  }
  const d = await delegationActive(idCampagne, idUtilisateur);
  if (!d) throw new HttpError(403, 'Cette campagne est gérée par un autre responsable.');
  if (droit === 'PROPRIETAIRE') throw new HttpError(403, 'Action réservée au responsable de la campagne (non délégable).');
  if (droit !== 'CONSULTER' && !d.droits.includes(droit)) {
    throw new HttpError(403, `Votre délégation ne comprend pas ce droit : « ${LIBELLES_DROITS[droit]} ».`);
  }
  definirDelegation(d.idDelegation);
  return c;
}

/** Routes de pilotage réservées au rôle « responsable de stage » (non accessibles par délégation). */
export function exigerResponsableStage(req: { utilisateur?: { roles: string[] } }): void {
  if (!req.utilisateur?.roles.includes('RESPONSABLE_STAGE')) {
    throw new HttpError(403, 'Action réservée aux responsables de stage (non accessible par délégation).');
  }
}

/** L'utilisateur a-t-il au moins une délégation en vigueur aujourd'hui ? */
export async function aDelegationEnVigueur(idUtilisateur: string): Promise<boolean> {
  const jour = aujourdhui();
  return !!(await prisma.delegation.findFirst({
    where: { idDelegataire: idUtilisateur, statut: 'ACTIVE', dateDebut: { lte: jour }, dateFin: { gte: jour } },
    select: { idDelegation: true },
  }));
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
