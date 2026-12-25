import { Router } from 'express';
import { z } from 'zod';
import { prisma, enTantQue } from '../../lib/prisma';
import { HttpError, asyncHandler, jsonSafe } from '../../lib/http';
import { notifier } from '../../lib/notifications';
import { LIBELLES_DROITS, aujourdhui, type DroitDelegue } from '../../lib/campagnes';

/**
 * Gestion des délégations (responsable de stage) : délégation temporaire de la gestion de ses campagnes
 * à un autre responsable de stage, un enseignant référent ou un tuteur (continuité en cas d'absence).
 */
export const delegationsRouter = Router();

const moi = (req: { utilisateur?: { id: string } }) => req.utilisateur!.id;
const idParam = z.coerce.number().int().positive();
const DROITS = Object.keys(LIBELLES_DROITS) as DroitDelegue[];
const ROLES_ELIGIBLES = ['RESPONSABLE_STAGE', 'REFERENT_FORMATION', 'TUTEUR'];

const saisie = z.object({
  idDelegataire: z.string().uuid(),
  campagnes: z.array(z.coerce.number().int().positive()).min(1, 'Sélectionnez au moins une campagne.'),
  dateDebut: z.coerce.date(),
  dateFin: z.coerce.date(),
  droits: z.array(z.enum(DROITS as [DroitDelegue, ...DroitDelegue[]])).default([]),
  motif: z.string().trim().max(500).optional().nullable().transform((v) => v || null),
});

/** Date « jour » (colonne date) à partir d'une date saisie à l'heure de Paris. */
const jourDe = (d: Date) => new Date(d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }) + 'T00:00:00Z');

function etat(d: { statut: string; dateDebut: Date; dateFin: Date }): 'ACTIVE' | 'A_VENIR' | 'EXPIREE' | 'SUSPENDUE' | 'REVOQUEE' {
  if (d.statut === 'REVOQUEE') return 'REVOQUEE';
  const j = aujourdhui();
  if (d.dateFin < j) return 'EXPIREE';
  if (d.statut === 'SUSPENDUE') return 'SUSPENDUE';
  return d.dateDebut > j ? 'A_VENIR' : 'ACTIVE';
}

async function controler(idDelegant: string, d: z.infer<typeof saisie>, idDelegation?: number) {
  if (d.idDelegataire === idDelegant) throw new HttpError(400, 'Vous ne pouvez pas vous déléguer vos propres campagnes.');
  const u = await prisma.utilisateur.findUnique({ where: { idUtilisateur: d.idDelegataire }, include: { roles: { include: { role: true } } } });
  if (!u || !u.estActif) throw new HttpError(400, 'Délégataire introuvable ou compte inactif.');
  if (!u.roles.some((r) => ROLES_ELIGIBLES.includes(r.role.code))) {
    throw new HttpError(400, 'Le délégataire doit être responsable de stage, enseignant référent ou tuteur.');
  }
  const debut = jourDe(d.dateDebut);
  const fin = jourDe(d.dateFin);
  if (fin < debut) throw new HttpError(400, 'La date de fin doit être postérieure ou égale à la date de début.');
  if (!idDelegation && fin < aujourdhui()) throw new HttpError(400, 'La période de délégation est déjà terminée.');
  const campagnes = await prisma.campagneStage.findMany({ where: { idCampagne: { in: d.campagnes } } });
  if (campagnes.length !== new Set(d.campagnes).size || campagnes.some((c) => c.idResponsable !== idDelegant)) {
    throw new HttpError(403, 'Vous ne pouvez déléguer que vos propres campagnes.');
  }
  if (campagnes.some((c) => c.statut === 7)) throw new HttpError(400, 'Une campagne annulée ne peut pas être déléguée.');
  return { debut, fin, droits: ['CONSULTER', ...d.droits.filter((x) => x !== 'CONSULTER')] };
}

/** GET /api/delegations/droits : droits délégables (libellés) */
delegationsRouter.get('/droits', (_req, res) => {
  res.json(DROITS.map((code) => ({ code, libelle: LIBELLES_DROITS[code], obligatoire: code === 'CONSULTER' })));
});

/** GET /api/delegations/eligibles : utilisateurs pouvant recevoir une délégation */
delegationsRouter.get('/eligibles', asyncHandler(async (req, res) => {
  const l = await prisma.utilisateur.findMany({
    where: { estActif: true, idUtilisateur: { not: moi(req) }, roles: { some: { role: { code: { in: ROLES_ELIGIBLES } } } } },
    include: { roles: { include: { role: true } } },
    orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
  });
  res.json(l.map((u) => ({
    id: u.idUtilisateur, nom: `${u.prenom} ${u.nom}`, email: u.email,
    roles: u.roles.map((r) => r.role.code).filter((c) => ROLES_ELIGIBLES.includes(c)),
  })));
}));

/** GET /api/delegations : délégations accordées par le responsable connecté */
delegationsRouter.get('/', asyncHandler(async (req, res) => {
  const l = await prisma.delegation.findMany({
    where: { idDelegant: moi(req) },
    include: { campagnes: true },
    orderBy: [{ dateDebut: 'desc' }],
  });
  const ids = [...new Set(l.map((d) => d.idDelegataire))];
  const idsCampagnes = [...new Set(l.flatMap((d) => d.campagnes.map((c) => c.idCampagne)))];
  const [users, campagnes, actions] = await Promise.all([
    prisma.utilisateur.findMany({ where: { idUtilisateur: { in: ids } } }),
    prisma.campagneStage.findMany({ where: { idCampagne: { in: idsCampagnes } }, select: { idCampagne: true, titre: true, statut: true } }),
    prisma.journalAudit.groupBy({ by: ['idDelegation'], where: { idDelegation: { in: l.map((d) => d.idDelegation) } }, _count: true }),
  ]);
  res.json(l.map((d) => {
    const u = users.find((x) => x.idUtilisateur === d.idDelegataire);
    return {
      idDelegation: d.idDelegation, idDelegataire: d.idDelegataire,
      delegataire: u ? `${u.prenom} ${u.nom}` : '?', emailDelegataire: u?.email ?? '',
      dateDebut: d.dateDebut, dateFin: d.dateFin, droits: d.droits, statut: d.statut, etat: etat(d), motif: d.motif,
      dateCreation: d.dateCreation, dateRevocation: d.dateRevocation,
      campagnes: d.campagnes.map((c) => campagnes.find((x) => x.idCampagne === c.idCampagne)).filter(Boolean),
      nbActions: actions.find((a) => a.idDelegation === d.idDelegation)?._count ?? 0,
    };
  }));
}));

async function maDelegation(id: number, idDelegant: string) {
  const d = await prisma.delegation.findUnique({ where: { idDelegation: id }, include: { campagnes: true } });
  if (!d || d.idDelegant !== idDelegant) throw new HttpError(404, 'Délégation introuvable.');
  return d;
}

function resume(campagnes: { titre: string }[], debut: Date, fin: Date): string {
  const f = (x: Date) => x.toLocaleDateString('fr-FR', { timeZone: 'UTC' });
  return `${campagnes.map((c) => `« ${c.titre} »`).join(', ')} du ${f(debut)} au ${f(fin)}`;
}

/** POST /api/delegations : nouvelle délégation */
delegationsRouter.post('/', asyncHandler(async (req, res) => {
  const d = saisie.parse(req.body);
  const v = await controler(moi(req), d);
  const cree = await enTantQue(moi(req), async (tx) => {
    const r = await tx.delegation.create({
      data: {
        idDelegant: moi(req), idDelegataire: d.idDelegataire, dateDebut: v.debut, dateFin: v.fin, droits: v.droits, motif: d.motif,
        campagnes: { create: [...new Set(d.campagnes)].map((idCampagne) => ({ idCampagne })) },
      },
    });
    const campagnes = await tx.campagneStage.findMany({ where: { idCampagne: { in: d.campagnes } }, select: { titre: true } });
    await notifier(tx, [d.idDelegataire], 'DELEGATION_RECUE', 'Délégation de gestion reçue',
      `Vous êtes délégataire pour ${resume(campagnes, v.debut, v.fin)}. Accès depuis le menu Pilotage.`, null);
    return r;
  });
  res.status(201).json({ idDelegation: cree.idDelegation });
}));

/** PUT /api/delegations/:id : modification (période, campagnes, droits, délégataire) */
delegationsRouter.put('/:id', asyncHandler(async (req, res) => {
  const ancienne = await maDelegation(idParam.parse(req.params.id), moi(req));
  if (ancienne.statut === 'REVOQUEE') throw new HttpError(409, 'Une délégation révoquée ne peut plus être modifiée.');
  const d = saisie.parse(req.body);
  const v = await controler(moi(req), d, ancienne.idDelegation);
  await enTantQue(moi(req), async (tx) => {
    await tx.delegationCampagne.deleteMany({ where: { idDelegation: ancienne.idDelegation } });
    await tx.delegation.update({
      where: { idDelegation: ancienne.idDelegation },
      data: {
        idDelegataire: d.idDelegataire, dateDebut: v.debut, dateFin: v.fin, droits: v.droits, motif: d.motif, dateModification: new Date(),
        campagnes: { create: [...new Set(d.campagnes)].map((idCampagne) => ({ idCampagne })) },
      },
    });
    const campagnes = await tx.campagneStage.findMany({ where: { idCampagne: { in: d.campagnes } }, select: { titre: true } });
    if (ancienne.idDelegataire !== d.idDelegataire) {
      await notifier(tx, [ancienne.idDelegataire], 'DELEGATION_RETIREE', 'Délégation retirée', 'Une délégation de gestion qui vous était accordée vous a été retirée.', null);
      await notifier(tx, [d.idDelegataire], 'DELEGATION_RECUE', 'Délégation de gestion reçue',
        `Vous êtes délégataire pour ${resume(campagnes, v.debut, v.fin)}. Accès depuis le menu Pilotage.`, null);
    } else {
      await notifier(tx, [d.idDelegataire], 'DELEGATION_MODIFIEE', 'Délégation modifiée', `Votre délégation a été modifiée : ${resume(campagnes, v.debut, v.fin)}.`, null);
    }
  });
  res.json({ message: 'Délégation modifiée.' });
}));

async function changerStatut(req: { params: Record<string, string>; utilisateur?: { id: string } }, statut: 'ACTIVE' | 'SUSPENDUE' | 'REVOQUEE') {
  const d = await maDelegation(idParam.parse(req.params['id']), moi(req));
  if (d.statut === 'REVOQUEE') throw new HttpError(409, 'Cette délégation est déjà révoquée.');
  if (statut === 'ACTIVE' && d.statut !== 'SUSPENDUE') throw new HttpError(409, 'Seule une délégation suspendue peut être réactivée.');
  if (statut === 'SUSPENDUE' && d.statut !== 'ACTIVE') throw new HttpError(409, 'Seule une délégation active peut être suspendue.');
  const libelles = { ACTIVE: ['réactivée', 'DELEGATION_REACTIVEE'], SUSPENDUE: ['suspendue', 'DELEGATION_SUSPENDUE'], REVOQUEE: ['révoquée', 'DELEGATION_REVOQUEE'] } as const;
  await enTantQue(moi(req), async (tx) => {
    await tx.delegation.update({
      where: { idDelegation: d.idDelegation },
      data: { statut, dateModification: new Date(), ...(statut === 'REVOQUEE' ? { dateRevocation: new Date() } : {}) },
    });
    await notifier(tx, [d.idDelegataire], libelles[statut][1], `Délégation ${libelles[statut][0]}`,
      `La délégation de gestion qui vous a été accordée a été ${libelles[statut][0]} par le responsable de stage.`, null);
  });
  return `Délégation ${libelles[statut][0]}.`;
}

delegationsRouter.post('/:id/suspendre', asyncHandler(async (req, res) => { res.json({ message: await changerStatut(req, 'SUSPENDUE') }); }));
delegationsRouter.post('/:id/reactiver', asyncHandler(async (req, res) => { res.json({ message: await changerStatut(req, 'ACTIVE') }); }));
delegationsRouter.post('/:id/revoquer', asyncHandler(async (req, res) => { res.json({ message: await changerStatut(req, 'REVOQUEE') }); }));

/** GET /api/delegations/:id/journal : actions réalisées par le délégataire au titre de la délégation */
delegationsRouter.get('/:id/journal', asyncHandler(async (req, res) => {
  const d = await maDelegation(idParam.parse(req.params.id), moi(req));
  const l = await prisma.$queryRaw`
    select j.id_journal as "idJournal", j.date_action as "dateAction", j.code_action as "codeAction", j.nom_entite as "nomEntite",
           j.id_entite as "idEntite", c.titre as campagne, u.prenom || ' ' || u.nom as auteur,
           j.anciennes_valeurs as "anciennesValeurs", j.nouvelles_valeurs as "nouvellesValeurs"
    from public.journal_audit j
    left join public.campagne_stage c on c.id_campagne = j.id_campagne
    left join public.utilisateur u on u.id_utilisateur = j.id_utilisateur
    where j.id_delegation = ${d.idDelegation}
    order by j.date_action desc
    limit 500`;
  res.json(jsonSafe(l));
}));
