import type { Prisma } from '@prisma/client';
import { prisma } from './prisma';
import { notifier } from './notifications';

/**
 * Gestion dynamique du calendrier des campagnes (spécification § 4.4.5).
 *
 * Les dates de clôture (soumission, validation des tuteurs) sont prévisionnelles :
 *  - une phase ouverte se clôture automatiquement une fois son jour de clôture passé (heure de Paris) ;
 *  - une clôture manuelle remplace la date prévisionnelle par la date réelle de l'action ;
 *  - prolonger la clôture d'une phase déjà clôturée la rouvre automatiquement.
 */

/** Jour calendaire AAAA-MM-JJ à Paris. */
export function jourParis(d: Date): string {
  return d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
}
export function frParis(d: Date): string {
  return d.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
}
/** L'échéance est dépassée : le jour de clôture (inclus) est terminé. */
export function echeanceDepassee(cloture: Date | null | undefined, maintenant = new Date()): boolean {
  return !!cloture && jourParis(cloture) < jourParis(maintenant);
}

type Campagne = { idCampagne: number; titre: string; idNiveauFormation: number; idResponsable: string };

async function etudiantsDeLaFormation(tx: Prisma.TransactionClient, idNiveauFormation: number): Promise<string[]> {
  const n = await tx.niveauFormation.findUniqueOrThrow({ where: { idNiveauFormation } });
  const e = await tx.etudiant.findMany({ where: { idFormation: n.idFormation }, select: { idEtudiant: true } });
  return e.map((x) => x.idEtudiant);
}

async function tuteursAffectes(tx: Prisma.TransactionClient, idCampagne: number): Promise<string[]> {
  const l = await tx.$queryRaw<{ id_enseignant: string }[]>`
    select distinct a.id_enseignant from public.affectation a join public.sujet_stage s using (id_sujet)
    where s.id_campagne = ${idCampagne} and a.est_courante`;
  return l.map((x) => x.id_enseignant);
}

/** Clôture de la soumission (1 → 2) : sujets soumis figés. Sans effet si la campagne n'est plus au statut 1. */
export async function cloturerSoumission(tx: Prisma.TransactionClient, c: Campagne, dateReelle: Date | null, automatique: boolean): Promise<boolean> {
  const data: Prisma.CampagneStageUpdateManyMutationInput = { statut: 2 };
  if (dateReelle) data.dateClotureSoumission = dateReelle;
  const r = await tx.campagneStage.updateMany({ where: { idCampagne: c.idCampagne, statut: 1 }, data });
  if (!r.count) return false;
  await tx.sujetStage.updateMany({ where: { idCampagne: c.idCampagne, statut: 1 }, data: { statut: 2 } });
  await notifier(tx, await etudiantsDeLaFormation(tx, c.idNiveauFormation), 'SOUMISSION_CLOTUREE',
    'Soumission des sujets clôturée', `Les sujets de « ${c.titre} » sont figés.`, c.idCampagne);
  if (automatique) {
    await notifier(tx, [c.idResponsable], 'SOUMISSION_CLOTUREE',
      'Soumission clôturée automatiquement', `L’échéance de soumission de « ${c.titre} » est passée : la soumission a été clôturée et les sujets sont figés.`, c.idCampagne);
  }
  return true;
}

/** Réouverture de la soumission (2 → 1) après prolongation : les sujets figés redeviennent modifiables. */
export async function rouvrirSoumission(tx: Prisma.TransactionClient, c: Campagne, nouvelleCloture: Date): Promise<boolean> {
  const r = await tx.campagneStage.updateMany({ where: { idCampagne: c.idCampagne, statut: 2 }, data: { statut: 1 } });
  if (!r.count) return false;
  await tx.sujetStage.updateMany({ where: { idCampagne: c.idCampagne, statut: 2 }, data: { statut: 1 } });
  await notifier(tx, await etudiantsDeLaFormation(tx, c.idNiveauFormation), 'SOUMISSION_OUVERTE',
    'Soumission des sujets rouverte', `La soumission de « ${c.titre} » est prolongée jusqu’au ${frParis(nouvelleCloture)} inclus.`, c.idCampagne);
  return true;
}

/** Clôture de la validation des tuteurs (4 → 5). */
export async function cloturerValidation(tx: Prisma.TransactionClient, c: Campagne, dateReelle: Date | null, automatique: boolean): Promise<boolean> {
  const data: Prisma.CampagneStageUpdateManyMutationInput = { statut: 5 };
  if (dateReelle) data.dateClotureValidationTuteurs = dateReelle;
  const r = await tx.campagneStage.updateMany({ where: { idCampagne: c.idCampagne, statut: 4 }, data });
  if (!r.count) return false;
  if (automatique) {
    await notifier(tx, [c.idResponsable], 'VALIDATION_CLOTUREE',
      'Validation des tuteurs clôturée automatiquement', `L’échéance de validation de « ${c.titre} » est passée : sans retour d’un tuteur, la proposition fait foi.`, c.idCampagne);
  }
  return true;
}

/** Réouverture de la validation des tuteurs (5 → 4) après prolongation. */
export async function rouvrirValidation(tx: Prisma.TransactionClient, c: Campagne, nouvelleCloture: Date): Promise<boolean> {
  const r = await tx.campagneStage.updateMany({ where: { idCampagne: c.idCampagne, statut: 5 }, data: { statut: 4 } });
  if (!r.count) return false;
  await notifier(tx, await tuteursAffectes(tx, c.idCampagne), 'VALIDATION_OUVERTE', 'Validation des tuteurs rouverte',
    `La validation de « ${c.titre} » est prolongée jusqu’au ${frParis(nouvelleCloture)} inclus : vous pouvez encore contester vos sujets affectés.`, c.idCampagne);
  return true;
}

/**
 * Fait avancer les campagnes dont une échéance est dépassée. Idempotent et sûr en concurrence
 * (chaque transition est conditionnée au statut attendu). Retourne le nombre de transitions.
 */
export async function synchroniserCalendrier(idCampagne?: number): Promise<number> {
  const echues = await prisma.$queryRaw<{ id_campagne: number }[]>`
    select id_campagne from public.campagne_stage
    where (${idCampagne ?? null}::int is null or id_campagne = ${idCampagne ?? null}::int)
      and ((statut = 1 and (date_cloture_soumission at time zone 'Europe/Paris')::date < (now() at time zone 'Europe/Paris')::date)
        or (statut = 4 and date_cloture_validation_tuteurs is not null
            and (date_cloture_validation_tuteurs at time zone 'Europe/Paris')::date < (now() at time zone 'Europe/Paris')::date))`;
  let n = 0;
  for (const { id_campagne } of echues) {
    try {
      await prisma.$transaction(async (tx) => {
        const c = await tx.campagneStage.findUniqueOrThrow({ where: { idCampagne: id_campagne } });
        if (c.statut === 1 && echeanceDepassee(c.dateClotureSoumission)) {
          if (await cloturerSoumission(tx, c, null, true)) n++;
        } else if (c.statut === 4 && echeanceDepassee(c.dateClotureValidationTuteurs)) {
          if (await cloturerValidation(tx, c, null, true)) n++;
        }
      });
    } catch (e) {
      console.error('synchroniserCalendrier', id_campagne, (e as Error).message);
    }
  }
  return n;
}

let derniereSynchro = 0;
/** Synchronisation paresseuse : au plus une fois par minute et par instance. */
export async function synchroniserSiNecessaire(): Promise<void> {
  const maintenant = Date.now();
  if (maintenant - derniereSynchro < 60_000) return;
  derniereSynchro = maintenant;
  try {
    await synchroniserCalendrier();
  } catch (e) {
    console.error('synchroniserCalendrier', (e as Error).message);
  }
}
