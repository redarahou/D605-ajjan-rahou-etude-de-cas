import { prisma } from './prisma';
import { HttpError } from './http';

/**
 * Données de l'entreprise d'accueil d'un sujet (coordonnées, référent, lieu du stage), en consultation pour le
 * responsable de stage et pour le tuteur du sujet (spécifications § 6.2).
 */
export async function ficheEntreprise(idSujet: number) {
  const s = await prisma.sujetStage.findUnique({ where: { idSujet } });
  if (!s) throw new HttpError(404, 'Sujet introuvable.');
  return {
    idSujet: s.idSujet,
    codeSujet: s.codeSujet,
    titre: s.titre,
    entreprise: {
      nom: s.nomEntreprise, adresse: s.adresseEntreprise, codePostal: s.codePostalEntreprise, ville: s.villeEntreprise,
      pays: s.codePaysEntreprise, email: s.emailEntreprise, telephone: s.telephoneEntreprise,
    },
    referent: { nom: s.nomReferentEntreprise, email: s.emailReferentEntreprise, telephone: s.telephoneReferentEntreprise },
    lieu: { adresse: s.lieuAdresse, codePostal: s.lieuCodePostal, ville: s.lieuVille, pays: s.lieuCodePays },
    dateDebutStage: s.dateDebutStage,
    dateFinStage: s.dateFinStage,
  };
}
