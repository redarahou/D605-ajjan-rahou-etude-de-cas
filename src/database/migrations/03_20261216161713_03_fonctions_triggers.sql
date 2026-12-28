-- Migration 20261216161713 : 03_fonctions_triggers
-- Extraite de supabase_migrations.schema_migrations (projet D605)

create or replace function public.a_role(p_code text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.utilisateur_role ur
    join public.role r on r.id_role = ur.id_role
    where ur.id_utilisateur = (select auth.uid()) and r.code = p_code
  );
$$;

create or replace function public.est_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.a_role('ADMIN');
$$;

create or replace function public.statut_campagne(p_id_campagne integer)
returns smallint language sql stable security definer set search_path = '' as $$
  select statut from public.campagne_stage where id_campagne = p_id_campagne;
$$;

create or replace function public.est_responsable_campagne(p_id_campagne integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.campagne_stage
                 where id_campagne = p_id_campagne and id_responsable = (select auth.uid()));
$$;

create or replace function public.est_referent_niveau(p_id_niveau_formation integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.niveau_formation n
    join public.referent_formation r on r.id_formation = n.id_formation
    where n.id_niveau_formation = p_id_niveau_formation
      and r.id_enseignant = (select auth.uid())
      and r.date_debut <= current_date
      and (r.date_fin is null or r.date_fin >= current_date)
  );
$$;

create or replace function public.est_referent_formation(p_id_formation integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.referent_formation r
    where r.id_formation = p_id_formation
      and r.id_enseignant = (select auth.uid())
      and r.date_debut <= current_date
      and (r.date_fin is null or r.date_fin >= current_date)
  );
$$;

create or replace function public.est_campagne_de_ma_formation(p_id_campagne integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.campagne_stage c
    join public.niveau_formation n on n.id_niveau_formation = c.id_niveau_formation
    join public.etudiant e on e.id_formation = n.id_formation
    where c.id_campagne = p_id_campagne and e.id_etudiant = (select auth.uid())
  );
$$;

create or replace function public.est_etudiant_du_sujet(p_id_sujet integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sujet_etudiant
                 where id_sujet = p_id_sujet and id_etudiant = (select auth.uid()))
      or exists (select 1 from public.sujet_stage
                 where id_sujet = p_id_sujet and id_utilisateur_creation = (select auth.uid()));
$$;

create or replace function public.est_tuteur_positionne(p_id_campagne integer)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.jeu_preferences_tuteur
                 where id_campagne = p_id_campagne and id_enseignant = (select auth.uid()));
$$;

create or replace function public.campagne_du_sujet(p_id_sujet integer)
returns integer language sql stable security definer set search_path = '' as $$
  select id_campagne from public.sujet_stage where id_sujet = p_id_sujet;
$$;

create or replace function public.campagne_de_affectation(p_id_affectation integer)
returns integer language sql stable security definer set search_path = '' as $$
  select s.id_campagne from public.affectation a
  join public.sujet_stage s on s.id_sujet = a.id_sujet
  where a.id_affectation = p_id_affectation;
$$;

create or replace function public.creer_profil_utilisateur()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.utilisateur (id_utilisateur, email, prenom, nom)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data ->> 'prenom', ''),
          coalesce(new.raw_user_meta_data ->> 'nom', ''));
  return new;
end;
$$;
create trigger tr_auth_creer_profil
  after insert on auth.users
  for each row execute function public.creer_profil_utilisateur();

create or replace function public.maj_modification()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.date_modification := now();
  if to_jsonb(new) ? 'id_utilisateur_modification' then
    new := jsonb_populate_record(new, jsonb_build_object('id_utilisateur_modification', auth.uid()));
  end if;
  return new;
end;
$$;
create trigger tr_campagne_maj before update on public.campagne_stage for each row execute function public.maj_modification();
create trigger tr_sujet_maj before update on public.sujet_stage for each row execute function public.maj_modification();
create trigger tr_jeu_pref_maj before update on public.jeu_preferences_tuteur for each row execute function public.maj_modification();

create or replace function public.controler_referent_inscription()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_date date := coalesce(new.date_traitement, now())::date;
begin
  if new.id_enseignant_valideur is not null and not exists (
       select 1 from public.niveau_formation n
       join public.referent_formation r on r.id_formation = n.id_formation
       where n.id_niveau_formation = new.id_niveau_formation
         and r.id_enseignant = new.id_enseignant_valideur
         and r.date_debut <= v_date
         and (r.date_fin is null or r.date_fin >= v_date)) then
    raise exception 'Seul un enseignant référent de la formation peut traiter cette demande d''inscription.'
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger tr_inscription_referent
  before insert or update on public.demande_inscription
  for each row execute function public.controler_referent_inscription();

create or replace function public.journaliser()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
begin
  insert into public.journal_audit (id_utilisateur, code_action, nom_entite, id_entite, id_campagne, anciennes_valeurs, nouvelles_valeurs)
  values (auth.uid(), tg_op, tg_table_name, v_row ->> tg_argv[0],
          case when tg_table_name = 'campagne_stage' or v_row ? 'id_campagne' then (v_row ->> 'id_campagne')::integer end,
          v_old, v_new);
  return coalesce(new, old);
end;
$$;
create trigger tr_audit_campagne     after insert or update or delete on public.campagne_stage         for each row execute function public.journaliser('id_campagne');
create trigger tr_audit_sujet        after insert or update or delete on public.sujet_stage            for each row execute function public.journaliser('id_sujet');
create trigger tr_audit_affectation  after insert or update or delete on public.affectation            for each row execute function public.journaliser('id_affectation');
create trigger tr_audit_demande_mod  after insert or update or delete on public.demande_modification   for each row execute function public.journaliser('id_demande_modification');
create trigger tr_audit_inscription  after insert or update or delete on public.demande_inscription    for each row execute function public.journaliser('id_demande_inscription');
create trigger tr_audit_jeu_pref     after insert or update or delete on public.jeu_preferences_tuteur for each row execute function public.journaliser('id_jeu_preferences');
create trigger tr_audit_role         after insert or update or delete on public.utilisateur_role       for each row execute function public.journaliser('id_utilisateur');

create or replace function public.rafraichir_dernier_niveau(p_id_etudiant uuid)
returns void language sql security definer set search_path = '' as $$
  update public.etudiant e
     set id_dernier_niveau_formation = (
           select c.id_niveau_formation
           from public.sujet_etudiant se
           join public.sujet_stage s on s.id_sujet = se.id_sujet
           join public.campagne_stage c on c.id_campagne = s.id_campagne
           where se.id_etudiant = e.id_etudiant and s.statut >= 1
           order by c.date_ouverture_soumission desc, c.id_campagne desc
           limit 1)
   where e.id_etudiant = p_id_etudiant;
$$;

create or replace function public.tr_dernier_niveau_sujet()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_etu uuid;
begin
  for v_etu in select id_etudiant from public.sujet_etudiant where id_sujet = new.id_sujet loop
    perform public.rafraichir_dernier_niveau(v_etu);
  end loop;
  return new;
end;
$$;
create trigger tr_sujet_dernier_niveau
  after update of statut on public.sujet_stage
  for each row when (old.statut is distinct from new.statut)
  execute function public.tr_dernier_niveau_sujet();

create or replace function public.tr_dernier_niveau_lien()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.rafraichir_dernier_niveau(coalesce(new.id_etudiant, old.id_etudiant));
  return coalesce(new, old);
end;
$$;
create trigger tr_sujet_etudiant_dernier_niveau
  after insert or delete on public.sujet_etudiant
  for each row execute function public.tr_dernier_niveau_lien();

create or replace function public.tr_controler_niveau_domaine()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.id_domaine_parent is not null then
    if exists (select 1 from public.domaine_sujet where id_domaine_sujet = new.id_domaine_parent and id_domaine_parent is not null) then
      raise exception 'Un sous-domaine doit être rattaché à un domaine de premier niveau.';
    end if;
    if exists (select 1 from public.domaine_sujet where id_domaine_parent = new.id_domaine_sujet) then
      raise exception 'Ce domaine a des sous-domaines : il ne peut pas devenir lui-même un sous-domaine.';
    end if;
  end if;
  return new;
end;
$$;
create trigger tr_domaine_sujet_niveau before insert or update of id_domaine_parent on public.domaine_sujet
  for each row execute function public.tr_controler_niveau_domaine();

create or replace function public.tr_controler_domaine_sujet()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.domaine_sujet where id_domaine_sujet = new.id_domaine and id_domaine_parent is not null) then
    raise exception 'Choisissez un domaine de premier niveau ; le sous-domaine se renseigne à part.';
  end if;
  return new;
end;
$$;
create trigger tr_sujet_domaine before insert or update of id_domaine on public.sujet_stage
  for each row execute function public.tr_controler_domaine_sujet();

create or replace function public.recalculer_statut_sujet(p_id_sujet integer)
returns smallint language plpgsql security definer set search_path = '' as $$
declare v_nb smallint; v_statut smallint; v_total integer; v_conf integer; v_new smallint;
begin
  select nombre_stagiaires, statut into v_nb, v_statut from public.sujet_stage where id_sujet = p_id_sujet;
  if not found or v_statut not in (0, 1) then return v_statut; end if;
  select count(*), count(date_confirmation) into v_total, v_conf
    from public.sujet_etudiant where id_sujet = p_id_sujet;
  v_new := case when v_total = v_nb and v_conf = v_nb then 1 else 0 end;
  if v_new <> v_statut then
    update public.sujet_stage set statut = v_new where id_sujet = p_id_sujet;
  end if;
  return v_new;
end;
$$;

create or replace function public.tr_rattacher_deposant()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.etudiant where id_etudiant = auth.uid()) then
    insert into public.sujet_etudiant (id_sujet, id_etudiant, id_campagne, numero_stagiaire)
    values (new.id_sujet, auth.uid(), new.id_campagne, 1);
  end if;
  return new;
end;
$$;
create trigger tr_sujet_deposant after insert on public.sujet_stage
  for each row execute function public.tr_rattacher_deposant();

create or replace function public.rattacher_sujet(p_code_sujet text)
returns integer language plpgsql security definer set search_path = '' as $$
declare v_sujet public.sujet_stage%rowtype; v_uid uuid := auth.uid();
begin
  if not public.a_role('ETUDIANT') then
    raise exception 'Fonction réservée aux étudiants.';
  end if;
  select * into v_sujet from public.sujet_stage where code_sujet = upper(trim(p_code_sujet));
  if not found then
    raise exception 'Aucun sujet ne correspond à ce numéro.';
  end if;
  if public.statut_campagne(v_sujet.id_campagne) <> 1 then
    raise exception 'La soumission des sujets est fermée pour cette campagne.';
  end if;
  if not public.est_campagne_de_ma_formation(v_sujet.id_campagne) then
    raise exception 'Ce sujet ne concerne pas votre formation.';
  end if;
  if v_sujet.nombre_stagiaires < 2 then
    raise exception 'Ce sujet n''est pas prévu en binôme.';
  end if;
  if exists (select 1 from public.sujet_etudiant where id_campagne = v_sujet.id_campagne and id_etudiant = v_uid) then
    raise exception 'Vous êtes déjà rattaché à un sujet de cette campagne.';
  end if;
  if exists (select 1 from public.sujet_etudiant where id_sujet = v_sujet.id_sujet and numero_stagiaire = 2) then
    raise exception 'Le binôme de ce sujet est déjà complet.';
  end if;
  insert into public.sujet_etudiant (id_sujet, id_etudiant, id_campagne, numero_stagiaire)
  values (v_sujet.id_sujet, v_uid, v_sujet.id_campagne, 2);
  return v_sujet.id_sujet;
end;
$$;

create or replace function public.soumettre_sujet(p_id_sujet integer)
returns smallint language plpgsql security definer set search_path = '' as $$
begin
  if public.statut_campagne(public.campagne_du_sujet(p_id_sujet)) is distinct from 1 then
    raise exception 'La soumission des sujets est fermée pour cette campagne.';
  end if;
  update public.sujet_etudiant set date_confirmation = now()
   where id_sujet = p_id_sujet and id_etudiant = auth.uid();
  if not found then
    raise exception 'Vous n''êtes pas rattaché à ce sujet.';
  end if;
  return public.recalculer_statut_sujet(p_id_sujet);
end;
$$;

create or replace function public.tr_recalculer_apres_retrait()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.recalculer_statut_sujet(old.id_sujet);
  return old;
end;
$$;
create trigger tr_sujet_etudiant_retrait after delete on public.sujet_etudiant
  for each row execute function public.tr_recalculer_apres_retrait();

create or replace function public.tr_controler_nombre_stagiaires()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.nombre_stagiaires < (select count(*) from public.sujet_etudiant where id_sujet = new.id_sujet) then
    raise exception 'Retirez d''abord le stagiaire 2 avant de passer le sujet à un seul stagiaire.';
  end if;
  return new;
end;
$$;
create trigger tr_sujet_nombre_stagiaires before update of nombre_stagiaires on public.sujet_stage
  for each row execute function public.tr_controler_nombre_stagiaires();

create or replace function public.tr_recalculer_apres_nombre()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.recalculer_statut_sujet(new.id_sujet);
  return new;
end;
$$;
create trigger tr_sujet_nombre_recalcul after update of nombre_stagiaires on public.sujet_stage
  for each row when (old.nombre_stagiaires is distinct from new.nombre_stagiaires)
  execute function public.tr_recalculer_apres_nombre();

revoke insert, update on public.sujet_etudiant from anon, authenticated;
do $$
declare v_cols text;
begin
  select string_agg(quote_ident(column_name), ', ' order by ordinal_position) into v_cols
  from information_schema.columns
  where table_schema = 'public' and table_name = 'sujet_stage'
    and column_name not in ('id_sujet', 'code_sujet', 'id_campagne', 'statut', 'id_utilisateur_creation', 'date_creation');
  execute 'revoke update on public.sujet_stage from anon, authenticated';
  execute format('grant update (%s) on public.sujet_stage to authenticated', v_cols);
end $$;

create or replace function public.normaliser_nom(p_nom text)
returns text language sql immutable set search_path = '' as $$
  select regexp_replace(lower(translate(coalesce(p_nom, ''),
    'ÀÁÂÃÄÅàáâãäåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÕÖòóôõöÙÚÛÜùúûüÝýÿ',
    'AAAAAAaaaaaaCcEEEEeeeeIIIIiiiiNnOOOOOoooooUUUUuuuuYyy')), '[^a-z0-9]+', '', 'g');
$$;

create or replace function public.tr_controler_preference()
returns trigger language plpgsql security definer set search_path = '' as $$
declare c public.critere_preference%rowtype; v_ok boolean; v_nb integer;
begin
  select * into c from public.critere_preference where id_critere = new.id_critere;
  if not c.est_actif then
    raise exception 'Le critère « % » n''est pas actif.', c.libelle;
  end if;
  if new.type_preference = 'I' and not c.autorise_inclusion then
    raise exception 'Le critère « % » ne permet pas de restreindre à une liste de valeurs.', c.libelle;
  end if;
  if new.type_preference = 'N' and not c.autorise_exclusion then
    raise exception 'Le critère « % » ne permet pas d''exclure une valeur.', c.libelle;
  end if;
  if new.rang_preference is not null and not c.autorise_rang then
    raise exception 'Le critère « % » ne se classe pas par rang.', c.libelle;
  end if;
  if c.type_valeur = 'REFERENTIEL' then
    if new.valeur_ref is null then
      raise exception 'Choisissez une valeur pour « % ».', c.libelle;
    end if;
    execute format('select exists (select 1 from public.%I where %I = $1)', c.referentiel, 'id_' || c.referentiel)
      into v_ok using new.valeur_ref;
    if not v_ok then
      raise exception 'Valeur inconnue pour « % ».', c.libelle;
    end if;
  elsif c.type_valeur = 'TEXTE' and coalesce(trim(new.valeur_texte), '') = '' then
    raise exception 'Saisissez une valeur pour « % ».', c.libelle;
  elsif c.type_valeur = 'ZONE' and (new.valeur_texte is null or new.niveau_zone is null) then
    raise exception 'Indiquez le niveau (pays, département, code postal) et la valeur de la zone.';
  elsif c.type_valeur = 'NOMBRE' then
    if new.valeur_min is null and new.valeur_max is null then
      raise exception 'Indiquez au moins un minimum ou un maximum pour « % ».', c.libelle;
    end if;
    if new.valeur_min > new.valeur_max then
      raise exception 'Le minimum dépasse le maximum pour « % ».', c.libelle;
    end if;
  end if;
  if c.nombre_max_choix is not null then
    select count(*) into v_nb from public.preference_tuteur
     where id_jeu_preferences = new.id_jeu_preferences and id_critere = new.id_critere
       and id_preference <> new.id_preference;
    if v_nb >= c.nombre_max_choix then
      raise exception 'Au plus % choix pour « % ».', c.nombre_max_choix, c.libelle;
    end if;
  end if;
  return new;
end;
$$;
create trigger tr_preference_controle before insert or update on public.preference_tuteur
  for each row execute function public.tr_controler_preference();

create or replace view public.v_sujet_critere with (security_invoker = true) as
select s.id_sujet, s.id_campagne, c.id_critere, c.code,
       x.valeur_ref, x.valeur_texte, x.valeur_num, x.pays, x.departement, x.code_postal, x.libelle
from public.sujet_stage s
join public.campagne_stage cp on cp.id_campagne = s.id_campagne
join public.niveau_formation nf on nf.id_niveau_formation = cp.id_niveau_formation
cross join lateral (values
  ('TYPE_STAGE', s.id_type_stage, null::text, null::numeric, null::text, null::text, null::text, null::text),
  ('DOMAINE',    coalesce(s.id_sous_domaine, s.id_domaine), null, null, null, null, null, null),
  ('SECTEUR',    s.id_secteur_activite, null, null, null, null, null, null),
  ('LIEU',       null, null, null, s.lieu_code_pays::text,
                 coalesce(s.lieu_departement, case when s.lieu_code_pays = 'FR' then
                   case when s.lieu_code_postal like '97%' then left(s.lieu_code_postal, 3) else left(s.lieu_code_postal, 2) end end),
                 s.lieu_code_postal, s.lieu_ville),
  ('NIVEAU',     cp.id_niveau_formation, null, null, null, null, null, null),
  ('FORMATION',  nf.id_formation, null, null, null, null, null, null),
  ('ENTREPRISE', null, public.normaliser_nom(s.nom_entreprise), null, null, null, null, s.nom_entreprise),
  ('DUREE',      null, null, round(((s.date_fin_stage - s.date_debut_stage) / 30.44)::numeric, 1), null, null, null, null)
) as x(code, valeur_ref, valeur_texte, valeur_num, pays, departement, code_postal, libelle)
join public.critere_preference c on c.code = x.code and c.est_actif;

create or replace function public.valeurs_critere(p_id_critere integer)
returns table (valeur_ref integer, valeur_texte text, niveau_zone text, libelle text, nb_sujets bigint)
language plpgsql stable security definer set search_path = '' as $$
declare c public.critere_preference%rowtype;
begin
  select * into c from public.critere_preference where id_critere = p_id_critere and est_actif;
  if not found then
    return;
  end if;
  if c.type_valeur = 'REFERENTIEL' and c.referentiel = 'domaine_sujet' then
    return query
      select d.id_domaine_sujet, null::text, null::text,
             (case when p.libelle is null then d.libelle else p.libelle || ' › ' || d.libelle end)::text,
             (select count(*) from public.v_sujet_critere v where v.id_critere = p_id_critere and v.valeur_ref = d.id_domaine_sujet)
      from public.domaine_sujet d left join public.domaine_sujet p on p.id_domaine_sujet = d.id_domaine_parent
      where d.est_actif
      order by coalesce(p.libelle, d.libelle), p.libelle nulls first, d.libelle;
  elsif c.type_valeur = 'REFERENTIEL' then
    return query execute format(
      'select r.%1$I::integer, null::text, null::text, r.libelle::text,
              (select count(*) from public.v_sujet_critere v where v.id_critere = $1 and v.valeur_ref = r.%1$I)
       from public.%2$I r order by r.libelle', 'id_' || c.referentiel, c.referentiel)
      using p_id_critere;
  elsif c.type_valeur = 'ZONE' then
    return query
      select null::integer, z.valeur, z.niveau, z.lib, count(*)
      from (select 'PAYS'::text as niveau, v.pays as valeur, v.pays as lib from public.v_sujet_critere v where v.id_critere = p_id_critere
            union all
            select 'DEPARTEMENT', v.departement, 'Département ' || v.departement from public.v_sujet_critere v where v.id_critere = p_id_critere and v.departement is not null
            union all
            select 'CODE_POSTAL', v.code_postal, v.code_postal || ' ' || coalesce(v.libelle, '') from public.v_sujet_critere v where v.id_critere = p_id_critere) z
      group by z.niveau, z.valeur, z.lib
      order by z.niveau, count(*) desc;
  elsif c.type_valeur = 'TEXTE' then
    return query
      select null::integer, v.valeur_texte, null::text, max(v.libelle)::text, count(*)
      from public.v_sujet_critere v where v.id_critere = p_id_critere and v.valeur_texte <> ''
      group by v.valeur_texte order by count(*) desc, max(v.libelle);
  end if;
end;
$$;
