import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';

/**
 * Passage d'un niveau d'études à un autre (spécifications § 2.3) : l'étudiant demande le changement,
 * le référent de la formation cible le valide. Le niveau courant ne change qu'à la validation.
 */

type Client = Prisma.TransactionClient | typeof prisma;

/**
 * Raison empêchant le changement de niveau, ou null : un sujet dans une campagne en cours
 * (soumission ouverte jusqu'à la validation des tuteurs clôturée, statuts 1 à 5).
 */
export async function blocageChangementNiveau(idEtudiant: string, client: Client = prisma): Promise<string | null> {
  const l = await client.$queryRaw<{ titre: string }[]>`
    select c.titre from public.sujet_etudiant se
    join public.campagne_stage c on c.id_campagne = se.id_campagne
    where se.id_etudiant = ${idEtudiant}::uuid and c.statut between 1 and 5
    order by c.date_ouverture_soumission desc limit 1`;
  return l.length
    ? `Vous avez un sujet dans la campagne « ${l[0].titre} », qui n’est pas encore terminée : le changement de niveau sera possible après sa validation finale.`
    : null;
}

/** Référents actifs aujourd'hui de la formation d'un niveau. */
export async function referentsDuNiveau(idNiveauFormation: number, client: Client = prisma): Promise<string[]> {
  const l = await client.$queryRaw<{ id_enseignant: string }[]>`
    select r.id_enseignant from public.referent_formation r
    join public.niveau_formation n on n.id_formation = r.id_formation
    where n.id_niveau_formation = ${idNiveauFormation}::int
      and r.date_debut <= current_date and (r.date_fin is null or r.date_fin >= current_date)`;
  return l.map((x) => x.id_enseignant);
}
