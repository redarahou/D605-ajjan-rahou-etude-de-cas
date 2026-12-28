import { Prisma } from '@prisma/client';
import { transactionAvecPush } from './prisma';

/**
 * Rappels et récapitulatifs quotidiens (tâche planifiée du matin), envoyés aussi en push.
 * Chaque règle n'écrit qu'une notification par destinataire, type et campagne et par jour :
 * relancer la tâche le même jour ne crée pas de doublon.
 */
const J = Prisma.sql`(now() at time zone 'Europe/Paris')::date`;
const jour = (col: string) => Prisma.raw(`(${col} at time zone 'Europe/Paris')::date`);

/** Insère les notifications (dest, titre, message, id_campagne) produites par la requête, sauf doublon du jour. */
async function inserer(tx: Prisma.TransactionClient, type: string, requete: Prisma.Sql): Promise<number> {
  return tx.$executeRaw`
    insert into public.notification (id_destinataire, type_notification, titre, message, id_campagne)
    select distinct r.dest, ${type}::varchar, left(r.titre, 200), left(r.message, 2000), r.id_campagne
    from (${requete}) r (dest, titre, message, id_campagne)
    where r.dest is not null and not exists (
      select 1 from public.notification n where n.id_destinataire = r.dest and n.type_notification = ${type}::varchar
        and n.id_campagne is not distinct from r.id_campagne and ${jour('n.date_creation')} = ${J})`;
}

/** Échéance « ce soir » ou « demain » (date de clôture de la campagne). */
const quand = (col: string) => Prisma.raw(`case when (${col} at time zone 'Europe/Paris')::date = (now() at time zone 'Europe/Paris')::date then 'ce soir' else 'demain' end`);

export async function executerRappels(): Promise<Record<string, number>> {
  return transactionAvecPush(async (tx) => {
    const r: Record<string, number> = {};

    // 1. Étudiants : sujet encore en brouillon la veille et le jour de la clôture de la soumission
    r['RAPPEL_SUJET_BROUILLON'] = await inserer(tx, 'RAPPEL_SUJET_BROUILLON', Prisma.sql`
      select se.id_etudiant, 'Rappel : sujet à soumettre',
        format('La soumission de « %s » se clôture %s : votre sujet « %s » est encore en brouillon.', c.titre, ${quand('c.date_cloture_soumission')}, s.titre),
        c.id_campagne
      from public.campagne_stage c join public.sujet_stage s on s.id_campagne = c.id_campagne and s.statut = 0
      join public.sujet_etudiant se on se.id_sujet = s.id_sujet
      where c.statut = 1 and ${jour('c.date_cloture_soumission')} in (${J}, ${J} + 1)`);

    // 2. Tuteurs : positionnement non validé (veille et jour de la clôture de la soumission, puis chaque jour avant le calcul)
    r['RAPPEL_POSITIONNEMENT'] = await inserer(tx, 'RAPPEL_POSITIONNEMENT', Prisma.sql`
      select j.id_enseignant, 'Rappel : positionnement à valider',
        format('Votre positionnement sur « %s » n’est pas validé : il ne sera pas pris en compte dans le calcul des affectations.', c.titre),
        c.id_campagne
      from public.jeu_preferences_tuteur j join public.campagne_stage c on c.id_campagne = j.id_campagne
      where j.date_validation is null and j.date_retrait is null
        and (c.statut = 2 or (c.statut = 1 and ${jour('c.date_cloture_soumission')} in (${J}, ${J} + 1)))`);

    // 3. Tuteurs : affectations proposées sans réponse, veille et jour de la clôture de la validation
    r['RAPPEL_VALIDATION'] = await inserer(tx, 'RAPPEL_VALIDATION', Prisma.sql`
      select a.id_enseignant, 'Rappel : validation des tuteurs',
        format('La validation de « %s » se clôture %s : %s sujet(s) proposé(s) sans réponse. Sans contestation, la proposition sera retenue.',
          c.titre, ${quand('c.date_cloture_validation_tuteurs')}, count(*)),
        c.id_campagne
      from public.affectation a join public.sujet_stage s on s.id_sujet = a.id_sujet
      join public.campagne_stage c on c.id_campagne = s.id_campagne
      where a.est_courante and a.statut = 0 and c.statut = 4
        and ${jour('c.date_cloture_validation_tuteurs')} in (${J}, ${J} + 1)
      group by a.id_enseignant, c.id_campagne, c.titre, c.date_cloture_validation_tuteurs`);

    // 4. Responsable de stage : récapitulatif quotidien par campagne en cours (seulement s'il y a du nouveau ou du travail en attente)
    r['RECAP_QUOTIDIEN'] = await inserer(tx, 'RECAP_QUOTIDIEN', Prisma.sql`
      select x.id_responsable, 'Récapitulatif du jour', format('« %s » : %s.', x.titre, concat_ws(' · ',
          case when x.soumis > 0 then x.soumis || ' sujet(s) soumis depuis hier' end,
          case when x.demandes > 0 then x.demandes || ' demande(s) de modification en attente' end,
          case when x.non_valides > 0 then x.non_valides || ' tuteur(s) au positionnement non validé' end)),
        x.id_campagne
      from (
        select c.id_campagne, c.titre, c.id_responsable,
          (select count(*) from public.sujet_stage s where s.id_campagne = c.id_campagne and s.statut = 1
             and coalesce(s.date_modification, s.date_creation) >= now() - interval '24 hours') as soumis,
          (select count(*) from public.demande_modification dm left join public.affectation a using (id_affectation)
             join public.sujet_stage s on s.id_sujet = coalesce(a.id_sujet, dm.id_sujet_demande)
             where s.id_campagne = c.id_campagne and dm.statut = 0) as demandes,
          case when c.statut < 3 then (select count(*) from public.jeu_preferences_tuteur j
             where j.id_campagne = c.id_campagne and j.date_validation is null and j.date_retrait is null) else 0 end as non_valides
        from public.campagne_stage c where c.statut between 1 and 5) x
      where x.soumis + x.demandes + x.non_valides > 0`);

    // 5. Responsable (et délégataires actifs) : demandes de modification en attente depuis plus de 48 h (alerte unique)
    r['ALERTE_DEMANDE_48H'] = await inserer(tx, 'ALERTE_DEMANDE_48H', Prisma.sql`
      select p.dest, 'Demande de modification en attente',
        format('« %s » : %s demande(s) de modification attend(ent) une réponse depuis plus de 48 h.', c.titre, count(distinct dm.id_demande_modification)),
        c.id_campagne
      from public.demande_modification dm left join public.affectation a using (id_affectation)
      join public.sujet_stage s on s.id_sujet = coalesce(a.id_sujet, dm.id_sujet_demande)
      join public.campagne_stage c on c.id_campagne = s.id_campagne
      cross join lateral (
        select c.id_responsable as dest
        union select d.id_delegataire from public.delegation d join public.delegation_campagne dc using (id_delegation)
          where dc.id_campagne = c.id_campagne and d.statut = 'ACTIVE' and ${J} between d.date_debut and d.date_fin) p
      where dm.statut = 0 and dm.date_demande <= now() - interval '48 hours' and dm.date_demande > now() - interval '72 hours'
      group by p.dest, c.id_campagne, c.titre`);

    // 6. Référent : demandes d'inscription ou de changement de niveau en attente depuis 3 jours (puis tous les 3 jours)
    r['RAPPEL_DEMANDE_INSCRIPTION'] = await inserer(tx, 'RAPPEL_DEMANDE_INSCRIPTION', Prisma.sql`
      select rf.id_enseignant, 'Demandes d’inscription en attente',
        format('%s demande(s) d’inscription ou de changement de niveau attend(ent) votre réponse depuis au moins 3 jours (%s).',
          count(distinct d.id_demande_inscription), string_agg(distinct f.libelle, ', ')),
        null::int
      from public.demande_inscription d
      join public.niveau_formation n on n.id_niveau_formation = d.id_niveau_formation
      join public.formation f on f.id_formation = n.id_formation
      join public.referent_formation rf on rf.id_formation = n.id_formation
        and rf.date_debut <= current_date and (rf.date_fin is null or rf.date_fin >= current_date)
      where d.statut = 0 and ${J} - ${jour('d.date_soumission')} >= 3 and (${J} - ${jour('d.date_soumission')}) % 3 = 0
      group by rf.id_enseignant`);

    // 7. Délégations : la veille de la fin, le délégataire et le délégant sont prévenus
    r['DELEGATION_FIN'] = await inserer(tx, 'DELEGATION_FIN', Prisma.sql`
      select x.dest, 'Délégation : fin demain', x.message, null::int
      from public.delegation d
      join public.utilisateur ud on ud.id_utilisateur = d.id_delegataire
      join public.utilisateur ug on ug.id_utilisateur = d.id_delegant
      cross join lateral (values
        (d.id_delegataire, format('La délégation de gestion que vous a accordée %s %s prend fin demain.', ug.prenom, ug.nom)),
        (d.id_delegant, format('La délégation accordée à %s %s prend fin demain.', ud.prenom, ud.nom))) x (dest, message)
      where d.statut = 'ACTIVE' and d.date_fin = ${J} + 1`);

    return r;
  });
}
