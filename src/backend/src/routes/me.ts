import { Router } from 'express';
import { z } from 'zod';
import { prisma, enTantQue } from '../lib/prisma';
import { asyncHandler } from '../lib/http';

/** Profil de l'utilisateur connecté (construction du menu, écran « Mon compte »). */
export const meRouter = Router();

async function profil(id: string, roles: string[]) {
  const u = await prisma.utilisateur.findUniqueOrThrow({
    where: { idUtilisateur: id },
    include: {
      enseignant: true,
      etudiant: { include: { formation: true, dernierNiveau: true } },
    },
  });
  return {
    id: u.idUtilisateur,
    email: u.email,
    prenom: u.prenom,
    nom: u.nom,
    telephone: u.telephone,
    roles,
    departement: u.enseignant?.departement ?? null,
    bureau: u.enseignant?.bureau ?? null,
    etudiant: u.etudiant
      ? {
          numeroEtudiant: u.etudiant.numeroEtudiant,
          formation: u.etudiant.formation.libelle,
          dernierNiveau: u.etudiant.dernierNiveau?.libelle ?? null,
        }
      : null,
  };
}

/** GET /api/me */
meRouter.get('/me', asyncHandler(async (req, res) => {
  const moi = req.utilisateur!;
  const u = await prisma.utilisateur.findUniqueOrThrow({ where: { idUtilisateur: moi.id } });
  // Date de dernière connexion (au plus une fois par heure)
  if (!u.dateDerniereConnexion || Date.now() - u.dateDerniereConnexion.getTime() > 3_600_000) {
    await prisma.utilisateur.update({ where: { idUtilisateur: u.idUtilisateur }, data: { dateDerniereConnexion: new Date() } });
  }
  res.json({ ...(await profil(moi.id, moi.roles)), delegationsRecues: await delegationsRecues(moi.id) });
}));

/** Délégations en vigueur reçues par l'utilisateur (accès au pilotage des campagnes déléguées). */
async function delegationsRecues(id: string) {
  const l = await prisma.$queryRaw<{ idDelegation: number; delegant: string; dateFin: Date; droits: string[]; campagnes: string[] }[]>`
    select d.id_delegation as "idDelegation", u.prenom || ' ' || u.nom as delegant, d.date_fin as "dateFin", d.droits,
           array_agg(c.titre order by c.titre) as campagnes
    from public.delegation d
    join public.utilisateur u on u.id_utilisateur = d.id_delegant
    join public.delegation_campagne dc on dc.id_delegation = d.id_delegation
    join public.campagne_stage c on c.id_campagne = dc.id_campagne
    where d.id_delegataire = ${id}::uuid and d.statut = 'ACTIVE'
      and d.date_debut <= (now() at time zone 'Europe/Paris')::date and d.date_fin >= (now() at time zone 'Europe/Paris')::date
    group by d.id_delegation, u.prenom, u.nom
    order by d.date_fin`;
  return l;
}

/** PATCH /api/me : prénom, nom, téléphone (l'e-mail sert d'identifiant et n'est pas modifiable ici) */
meRouter.patch('/me', asyncHandler(async (req, res) => {
  const d = z.object({
    prenom: z.string().trim().min(1).max(100),
    nom: z.string().trim().min(1).max(100),
    telephone: z.string().trim().max(20).nullable().optional(),
  }).parse(req.body);
  const moi = req.utilisateur!;
  await enTantQue(moi.id, (tx) => tx.utilisateur.update({
    where: { idUtilisateur: moi.id },
    data: { prenom: d.prenom, nom: d.nom, telephone: d.telephone || null },
  }));
  res.json(await profil(moi.id, moi.roles));
}));

/**
 * GET /api/me/tableau-de-bord : données de l'accueil (menu en tuiles sur téléphone).
 * Compteurs d'actions en attente par espace et campagne la plus pertinente pour l'utilisateur.
 */
meRouter.get('/me/tableau-de-bord', asyncHandler(async (req, res) => {
  const moi = req.utilisateur!;
  const a = (r: string) => (moi.roles as string[]).includes(r);
  const compteurs: Record<string, number> = {};
  const nb = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;

  if (a('TUTEUR')) {
    // Affectations proposées à valider pendant la validation des tuteurs
    compteurs['tuteur.sujets'] = await nb(prisma.$queryRaw`
      select count(*)::int as n from public.affectation af
      join public.sujet_stage s on s.id_sujet = af.id_sujet
      join public.campagne_stage c on c.id_campagne = s.id_campagne
      where af.id_enseignant = ${moi.id}::uuid and af.est_courante and af.statut = 0 and c.statut = 4`);
    compteurs['tuteur.demandes'] = await nb(prisma.$queryRaw`
      select count(*)::int as n from public.demande_modification where id_enseignant_demandeur = ${moi.id}::uuid and statut = 0`);
  }
  if (a('REFERENT_FORMATION')) {
    compteurs['referent.demandes'] = await nb(prisma.$queryRaw`
      select count(*)::int as n from public.demande_inscription d
      join public.niveau_formation n on n.id_niveau_formation = d.id_niveau_formation
      join public.referent_formation r on r.id_formation = n.id_formation and r.id_enseignant = ${moi.id}::uuid
        and r.date_debut <= current_date and (r.date_fin is null or r.date_fin >= current_date)
      where d.statut = 0`);
  }
  if (a('RESPONSABLE_STAGE')) {
    compteurs['pilotage.demandes'] = await nb(prisma.$queryRaw`
      select count(*)::int as n from public.demande_modification dm
      left join public.affectation af using (id_affectation)
      join public.sujet_stage s on s.id_sujet = coalesce(af.id_sujet, dm.id_sujet_demande)
      join public.campagne_stage c on c.id_campagne = s.id_campagne
      where dm.statut = 0 and c.id_responsable = ${moi.id}::uuid and c.statut <> 7`);
  }

  // Campagne mise en avant : celle de l'étudiant, sinon une campagne en cours du responsable ou du tuteur
  type C = { idCampagne: number; titre: string; statut: number; echeance: Date | null; lien: string; statutSujet: number | null; tuteur: string | null };
  const echeance = `case c.statut when 0 then c.date_ouverture_soumission when 1 then c.date_cloture_soumission
                      when 4 then c.date_cloture_validation_tuteurs else null end`;
  let campagne: C | null = null;
  if (a('ETUDIANT')) {
    const l = await prisma.$queryRawUnsafe<C[]>(`
      select c.id_campagne as "idCampagne", c.titre, c.statut, ${echeance} as echeance, '/etudiant/ma-campagne' as lien,
             s.statut as "statutSujet",
             (select u.prenom || ' ' || u.nom from public.affectation af join public.utilisateur u on u.id_utilisateur = af.id_enseignant
               where af.id_sujet = s.id_sujet and af.est_courante and c.statut >= 6 limit 1) as tuteur
      from public.campagne_stage c
      left join public.sujet_etudiant se on se.id_campagne = c.id_campagne and se.id_etudiant = $1::uuid
      left join public.sujet_stage s on s.id_sujet = se.id_sujet
      where c.statut between 1 and 6 and public.campagne_ouverte_a_etudiant(c.id_campagne, $1::uuid)
      order by (c.statut >= 6), c.date_ouverture_soumission desc limit 1`, moi.id);
    campagne = l[0] ?? null;
  }
  if (!campagne && a('RESPONSABLE_STAGE')) {
    const l = await prisma.$queryRawUnsafe<C[]>(`
      select c.id_campagne as "idCampagne", c.titre, c.statut, ${echeance} as echeance, '/pilotage/campagnes' as lien, null as "statutSujet", null as tuteur
      from public.campagne_stage c where c.id_responsable = $1::uuid and c.statut between 0 and 5
      order by c.statut desc, c.date_ouverture_soumission desc limit 1`, moi.id);
    campagne = l[0] ?? null;
  }
  if (!campagne && a('TUTEUR')) {
    const l = await prisma.$queryRawUnsafe<C[]>(`
      select c.id_campagne as "idCampagne", c.titre, c.statut, ${echeance} as echeance, '/tuteur/mes-sujets' as lien, null as "statutSujet", null as tuteur
      from public.campagne_stage c join public.jeu_preferences_tuteur j on j.id_campagne = c.id_campagne
      where j.id_enseignant = $1::uuid and j.date_retrait is null and c.statut between 1 and 5
      order by c.statut desc, c.date_ouverture_soumission desc limit 1`, moi.id);
    campagne = l[0] ?? null;
  }
  res.json({ compteurs, campagne });
}));
