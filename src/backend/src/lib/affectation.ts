import { prisma } from './prisma';

/**
 * Moteur d'affectation (spécifications § 4.2.4, § 4.2.5 et § 2.4.8).
 *
 * 1. Filtrage : un couple (sujet, tuteur) est écarté si le sujet a une valeur exclue (N), s'il n'a aucune
 *    des valeurs « Uniquement » (I) du tuteur pour un critère, ou si le stage sort de sa disponibilité.
 * 2. Score : pour chaque critère actif de la campagne, poids × coefficient du meilleur rang satisfait
 *    (1er 100 %, 2e 70 %, 3e 40 %, sans rang 30 % ; 100 % si le critère n'autorise pas le classement).
 *    Domaine : la préférence la plus précise l'emporte ; une correspondance par le domaine parent
 *    (et non le sous-domaine exact) est notée à 85 %.
 * 3. Affectation : flot à coût minimal = maximise le nombre de sujets affectés, puis le score total,
 *    puis l'équilibre de charge, sans dépasser la capacité déclarée.
 */

const COEF_RANG: Record<number, number> = { 1: 1, 2: 0.7, 3: 0.4 };
const COEF_SANS_RANG = 0.3;
const COEF_DOMAINE_PARENT = 0.85;

export function normaliser(t: string | null | undefined): string {
  return (t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
}

interface CritereRegle {
  idCritere: number;
  code: string;
  libelle: string;
  typeValeur: string;
  modeComparaison: string;
  autoriseRang: boolean;
  poids: number;
}

interface ValeurSujet {
  valeurRef: number | null;
  valeurTexte: string | null;
  valeurNum: number | null;
  pays: string | null;
  departement: string | null;
  codePostal: string | null;
}

interface Pref {
  idCritere: number;
  type: 'S' | 'I' | 'N';
  rang: number | null;
  valeurRef: number | null;
  valeurTexte: string | null;
  niveauZone: string | null;
  min: number | null;
  max: number | null;
}

export interface Tuteur {
  idEnseignant: string;
  nom: string;
  capacite: number;
  debutDispo: Date | null;
  finDispo: Date | null;
  prefs: Map<number, Pref[]>;
}

export interface Sujet {
  idSujet: number;
  codeSujet: string;
  titre: string;
  debut: Date;
  fin: Date;
  valeurs: Map<number, ValeurSujet[]>;
}

export interface Evaluation {
  eligible: boolean;
  motif?: string;
  score: number;
  rang: number | null;
}

export interface Contexte {
  criteres: CritereRegle[];
  sujets: Sujet[];
  tuteurs: Tuteur[];
  parents: Map<number, number | null>;
}

/** Charge tout ce qu'il faut pour évaluer les couples (sujet, tuteur) d'une campagne. */
export async function chargerContexte(idCampagne: number, statutsSujets: number[] = [2, 3]): Promise<Contexte> {
  const criteres = await prisma.$queryRaw<{ id_critere: number; code: string; libelle: string; type_valeur: string; mode_comparaison: string; autorise_rang: boolean; poids: string }[]>`
    select c.id_critere, c.code, c.libelle, c.type_valeur, c.mode_comparaison, c.autorise_rang, r.poids::text as poids
    from public.regle_affectation r
    join public.critere_preference c on c.id_critere = r.id_critere
    where r.id_campagne = ${idCampagne} and r.est_actif and c.est_actif`;

  const sujetsDb = await prisma.sujetStage.findMany({
    where: { idCampagne, statut: { in: statutsSujets } },
    orderBy: { idSujet: 'asc' },
  });
  const valeurs = await prisma.$queryRaw<{ id_sujet: number; id_critere: number; valeur_ref: number | null; valeur_texte: string | null; valeur_num: string | null; pays: string | null; departement: string | null; code_postal: string | null }[]>`
    select id_sujet, id_critere, valeur_ref, valeur_texte, valeur_num::text as valeur_num, pays, departement, code_postal
    from public.v_sujet_critere where id_campagne = ${idCampagne}`;

  const sujets: Sujet[] = sujetsDb.map((s) => ({
    idSujet: s.idSujet,
    codeSujet: s.codeSujet,
    titre: s.titre,
    debut: s.dateDebutStage,
    fin: s.dateFinStage,
    valeurs: new Map(),
  }));
  const parId = new Map(sujets.map((s) => [s.idSujet, s]));
  for (const v of valeurs) {
    const s = parId.get(v.id_sujet);
    if (!s) continue;
    const liste = s.valeurs.get(v.id_critere) ?? [];
    liste.push({
      valeurRef: v.valeur_ref,
      valeurTexte: v.valeur_texte,
      valeurNum: v.valeur_num === null ? null : Number(v.valeur_num),
      pays: v.pays,
      departement: v.departement,
      codePostal: v.code_postal,
    });
    s.valeurs.set(v.id_critere, liste);
  }

  const jeux = await prisma.$queryRaw<{ id_jeu_preferences: number; id_enseignant: string; nom: string; nombre_max_sujets: number; date_debut_disponibilite: Date | null; date_fin_disponibilite: Date | null }[]>`
    select j.id_jeu_preferences, j.id_enseignant, u.prenom || ' ' || u.nom as nom, j.nombre_max_sujets,
           j.date_debut_disponibilite, j.date_fin_disponibilite
    from public.jeu_preferences_tuteur j
    join public.utilisateur u on u.id_utilisateur = j.id_enseignant
    where j.id_campagne = ${idCampagne} and j.date_validation is not null and j.date_retrait is null and u.est_actif
    order by u.nom, u.prenom`;
  const prefsDb = jeux.length
    ? await prisma.preferenceTuteur.findMany({ where: { idJeuPreferences: { in: jeux.map((j) => j.id_jeu_preferences) } } })
    : [];
  const tuteurs: Tuteur[] = jeux.map((j) => {
    const prefs = new Map<number, Pref[]>();
    for (const p of prefsDb.filter((x) => x.idJeuPreferences === j.id_jeu_preferences)) {
      const l = prefs.get(p.idCritere) ?? [];
      l.push({
        idCritere: p.idCritere,
        type: p.typePreference as Pref['type'],
        rang: p.rangPreference,
        valeurRef: p.valeurRef,
        valeurTexte: p.valeurTexte,
        niveauZone: p.niveauZone,
        min: p.valeurMin === null ? null : Number(p.valeurMin),
        max: p.valeurMax === null ? null : Number(p.valeurMax),
      });
      prefs.set(p.idCritere, l);
    }
    return {
      idEnseignant: j.id_enseignant,
      nom: j.nom,
      capacite: j.nombre_max_sujets,
      debutDispo: j.date_debut_disponibilite,
      finDispo: j.date_fin_disponibilite,
      prefs,
    };
  });

  const domaines = await prisma.domaineSujet.findMany({ select: { idDomaineSujet: true, idDomaineParent: true } });
  return {
    criteres: criteres.map((c) => ({
      idCritere: c.id_critere,
      code: c.code,
      libelle: c.libelle,
      typeValeur: c.type_valeur,
      modeComparaison: c.mode_comparaison,
      autoriseRang: c.autorise_rang,
      poids: Number(c.poids),
    })),
    sujets,
    tuteurs,
    parents: new Map(domaines.map((d) => [d.idDomaineSujet, d.idDomaineParent])),
  };
}

/** Niveau de correspondance d'une préférence avec une valeur du sujet : 0 aucune, 1 par le domaine parent, 2 exacte. */
function correspondance(c: CritereRegle, p: Pref, v: ValeurSujet, parents: Map<number, number | null>): number {
  switch (c.typeValeur) {
    case 'REFERENTIEL':
      if (p.valeurRef === null || v.valeurRef === null) return 0;
      if (p.valeurRef === v.valeurRef) return 2;
      if (c.modeComparaison === 'HIERARCHIE' && parents.get(v.valeurRef) === p.valeurRef) return 1;
      return 0;
    case 'NOMBRE': {
      if (v.valeurNum === null) return 0;
      const min = p.min ?? -Infinity;
      const max = p.max ?? Infinity;
      return v.valeurNum >= min && v.valeurNum <= max ? 2 : 0;
    }
    case 'TEXTE':
      return v.valeurTexte && normaliser(p.valeurTexte) === normaliser(v.valeurTexte) ? 2 : 0;
    case 'ZONE': {
      const cible = p.niveauZone === 'PAYS' ? v.pays : p.niveauZone === 'DEPARTEMENT' ? v.departement : v.codePostal;
      return cible && normaliser(cible) === normaliser(p.valeurTexte) ? 2 : 0;
    }
    default:
      return 0;
  }
}

function coefficient(c: CritereRegle, p: Pref): number {
  // « Uniquement » : seule valeur acceptée pour le critère, sans rang — elle compte comme un 1er choix
  if (p.type === 'I') return 1;
  if (p.rang) return COEF_RANG[p.rang] ?? COEF_SANS_RANG;
  return c.autoriseRang ? COEF_SANS_RANG : 1;
}

/** Éligibilité et score d'un couple (sujet, tuteur). */
export function evaluer(ctx: Contexte, s: Sujet, t: Tuteur): Evaluation {
  if (t.debutDispo && s.debut < t.debutDispo) return { eligible: false, motif: 'Stage hors de la disponibilité du tuteur', score: 0, rang: null };
  if (t.finDispo && s.fin > t.finDispo) return { eligible: false, motif: 'Stage hors de la disponibilité du tuteur', score: 0, rang: null };

  let score = 0;
  let rang: number | null = null;
  for (const c of ctx.criteres) {
    const prefs = t.prefs.get(c.idCritere) ?? [];
    if (!prefs.length) continue; // indifférent
    const valeurs = s.valeurs.get(c.idCritere) ?? [];

    // Préférences correspondantes au niveau le plus précis
    let niveauMax = 0;
    const niveaux = prefs.map((p) => {
      const n = Math.max(0, ...valeurs.map((v) => correspondance(c, p, v, ctx.parents)));
      niveauMax = Math.max(niveauMax, n);
      return n;
    });
    const retenues = niveauMax > 0 ? prefs.filter((_, i) => niveaux[i] === niveauMax) : [];

    if (retenues.some((p) => p.type === 'N')) {
      return { eligible: false, motif: `${c.libelle} : valeur exclue par le tuteur`, score: 0, rang: null };
    }
    if (prefs.some((p) => p.type === 'I') && !retenues.some((p) => p.type === 'I')) {
      return { eligible: false, motif: `${c.libelle} : hors des valeurs « Uniquement » du tuteur`, score: 0, rang: null };
    }
    const positives = retenues.filter((p) => p.type !== 'N');
    if (!positives.length) continue;
    const facteur = niveauMax === 1 ? COEF_DOMAINE_PARENT : 1;
    const meilleur = Math.max(...positives.map((p) => coefficient(c, p)));
    score += c.poids * meilleur * facteur;
    if (c.poids > 0) {
      const r = positives.map((p) => p.rang).filter((x): x is number => !!x);
      if (r.length) rang = Math.min(rang ?? 99, ...r);
    }
  }
  return { eligible: true, score: Math.round(score * 100) / 100, rang };
}

export interface Proposition {
  idSujet: number;
  idEnseignant: string;
  score: number;
  rang: number | null;
}

export interface ResultatCalcul {
  propositions: Proposition[];
  nonAffectes: { idSujet: number; motif: string }[];
  indicateurs: { nombreSujets: number; nombreAffectes: number; nombrePremierChoix: number; nombreChoix1a3: number; nombreDepassementsCapacite: number };
}

/** Flot à coût minimal (plus courts chemins successifs, Bellman-Ford / SPFA). */
class Flot {
  private readonly vers: number[] = [];
  private readonly cap: number[] = [];
  private readonly cout: number[] = [];
  private readonly suivant: number[] = [];
  private readonly tete: number[];

  constructor(private readonly n: number) {
    this.tete = new Array(n).fill(-1);
  }

  arc(u: number, v: number, capacite: number, cout: number): number {
    const id = this.vers.length;
    this.vers.push(v, u);
    this.cap.push(capacite, 0);
    this.cout.push(cout, -cout);
    this.suivant.push(this.tete[u], this.tete[v]);
    this.tete[u] = id;
    this.tete[v] = id + 1;
    return id;
  }

  flux(id: number): number {
    return this.cap[id + 1];
  }

  calculer(source: number, puits: number): void {
    for (;;) {
      const dist = new Array(this.n).fill(Infinity);
      const dansFile = new Array(this.n).fill(false);
      const arcPrec = new Array(this.n).fill(-1);
      dist[source] = 0;
      const file = [source];
      dansFile[source] = true;
      while (file.length) {
        const u = file.shift()!;
        dansFile[u] = false;
        for (let e = this.tete[u]; e !== -1; e = this.suivant[e]) {
          const v = this.vers[e];
          if (this.cap[e] > 0 && dist[u] + this.cout[e] < dist[v]) {
            dist[v] = dist[u] + this.cout[e];
            arcPrec[v] = e;
            if (!dansFile[v]) {
              dansFile[v] = true;
              file.push(v);
            }
          }
        }
      }
      if (dist[puits] === Infinity) return;
      for (let v = puits; v !== source; v = this.vers[arcPrec[v] ^ 1]) {
        this.cap[arcPrec[v]] -= 1;
        this.cap[arcPrec[v] ^ 1] += 1;
      }
    }
  }
}

/** Calcule une proposition d'affectation pour tous les sujets du contexte. */
export function calculer(ctx: Contexte): ResultatCalcul {
  const S = ctx.sujets.length;
  const T = ctx.tuteurs.length;
  const source = 0;
  const puits = S + T + 1;
  const flot = new Flot(S + T + 2);
  const GRAND = 100_000; // le score prime toujours sur l'équilibre de charge

  const arcs: { e: number; s: number; t: number; ev: Evaluation }[] = [];
  const motifs = new Map<number, string>();
  ctx.sujets.forEach((s, i) => {
    flot.arc(source, 1 + i, 1, 0);
    let aucun = true;
    ctx.tuteurs.forEach((t, j) => {
      const ev = evaluer(ctx, s, t);
      if (!ev.eligible) {
        if (!motifs.has(s.idSujet)) motifs.set(s.idSujet, ev.motif ?? 'Non éligible');
        return;
      }
      aucun = false;
      arcs.push({ e: flot.arc(1 + i, 1 + S + j, 1, -Math.round(ev.score * 100) * GRAND), s: i, t: j, ev });
    });
    if (aucun) motifs.set(s.idSujet, T ? `Aucun tuteur éligible (${motifs.get(s.idSujet) ?? 'préférences'})` : 'Aucun tuteur validé sur la campagne');
  });
  ctx.tuteurs.forEach((t, j) => {
    // Une « place » par sujet encadrable : coût croissant pour équilibrer la charge
    for (let k = 0; k < t.capacite; k++) flot.arc(1 + S + j, puits, 1, k);
  });
  flot.calculer(source, puits);

  const propositions: Proposition[] = [];
  for (const a of arcs) {
    if (flot.flux(a.e) > 0) {
      propositions.push({
        idSujet: ctx.sujets[a.s].idSujet,
        idEnseignant: ctx.tuteurs[a.t].idEnseignant,
        score: a.ev.score,
        rang: a.ev.rang,
      });
    }
  }
  const affectes = new Set(propositions.map((p) => p.idSujet));
  return {
    propositions,
    nonAffectes: ctx.sujets
      .filter((s) => !affectes.has(s.idSujet))
      .map((s) => ({ idSujet: s.idSujet, motif: motifs.get(s.idSujet) ?? 'Capacité des tuteurs éligibles atteinte' })),
    indicateurs: {
      nombreSujets: S,
      nombreAffectes: propositions.length,
      nombrePremierChoix: propositions.filter((p) => p.rang === 1).length,
      nombreChoix1a3: propositions.filter((p) => p.rang !== null && p.rang <= 3).length,
      nombreDepassementsCapacite: 0,
    },
  };
}
