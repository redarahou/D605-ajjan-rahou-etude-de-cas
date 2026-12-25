import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { HttpError } from './http';

/** Données d'un sujet de stage : validation et conversion, communes à l'étudiant et au responsable de stage. */
export const sujetSchema = z.object({
  titre: z.string().trim().min(3).max(200),
  description: z.string().trim().min(10).max(4000),
  idTypeStage: z.number().int().positive(),
  idDomaine: z.number().int().positive(),
  idSousDomaine: z.number().int().positive().nullable().optional(),
  nomEntreprise: z.string().trim().min(1).max(200),
  idSecteurActivite: z.number().int().positive().nullable().optional(),
  autreSecteur: z.string().trim().max(200).nullable().optional(),
  emailEntreprise: z.string().trim().email().max(255),
  telephoneEntreprise: z.string().trim().min(6).max(20),
  adresseEntreprise: z.string().trim().max(500).nullable().optional(),
  codePostalEntreprise: z.string().trim().max(10).nullable().optional(),
  villeEntreprise: z.string().trim().max(100).nullable().optional(),
  codePaysEntreprise: z.string().trim().length(2).toUpperCase().nullable().optional(),
  lieuAdresse: z.string().trim().min(1).max(255),
  lieuCodePostal: z.string().trim().min(2).max(10),
  lieuDepartement: z.string().trim().max(10).nullable().optional(),
  lieuVille: z.string().trim().min(1).max(100),
  lieuCodePays: z.string().trim().length(2).toUpperCase(),
  nomReferentEntreprise: z.string().trim().max(150).nullable().optional(),
  emailReferentEntreprise: z.string().trim().email().max(255).nullable().optional().or(z.literal('')),
  telephoneReferentEntreprise: z.string().trim().max(20).nullable().optional(),
  dateDebutStage: z.coerce.date(),
  dateFinStage: z.coerce.date(),
  nombreStagiaires: z.union([z.literal(1), z.literal(2)]),
});

/** « Autre activité » : un secteur absent du référentiel est ajouté (§ 4.1 et § 4.3). */
export async function resoudreSecteur(tx: Prisma.TransactionClient, d: z.infer<typeof sujetSchema>, auteur: string): Promise<number> {
  if (d.autreSecteur) {
    const existant = await tx.secteurActivite.findFirst({ where: { libelle: { equals: d.autreSecteur, mode: 'insensitive' } } });
    if (existant) return existant.idSecteurActivite;
    const cree = await tx.secteurActivite.create({ data: { libelle: d.autreSecteur, idUtilisateurCreation: auteur } });
    return cree.idSecteurActivite;
  }
  if (!d.idSecteurActivite) throw new HttpError(400, 'Choisissez un secteur d’activité ou renseignez « Autre activité ».');
  return d.idSecteurActivite;
}

export function donneesSujet(d: z.infer<typeof sujetSchema>, idSecteurActivite: number) {
  if (d.dateFinStage <= d.dateDebutStage) throw new HttpError(400, 'La date de fin doit suivre la date de début.');
  return {
    titre: d.titre,
    description: d.description,
    idTypeStage: d.idTypeStage,
    idDomaine: d.idDomaine,
    idSousDomaine: d.idSousDomaine ?? null,
    nomEntreprise: d.nomEntreprise,
    idSecteurActivite,
    emailEntreprise: d.emailEntreprise,
    telephoneEntreprise: d.telephoneEntreprise,
    adresseEntreprise: d.adresseEntreprise || null,
    codePostalEntreprise: d.codePostalEntreprise || null,
    villeEntreprise: d.villeEntreprise || null,
    codePaysEntreprise: d.codePaysEntreprise || null,
    lieuAdresse: d.lieuAdresse,
    lieuCodePostal: d.lieuCodePostal,
    lieuDepartement: d.lieuDepartement || null,
    lieuVille: d.lieuVille,
    lieuCodePays: d.lieuCodePays,
    nomReferentEntreprise: d.nomReferentEntreprise || null,
    emailReferentEntreprise: d.emailReferentEntreprise || null,
    telephoneReferentEntreprise: d.telephoneReferentEntreprise || null,
    dateDebutStage: d.dateDebutStage,
    dateFinStage: d.dateFinStage,
    nombreStagiaires: d.nombreStagiaires,
  };
}
