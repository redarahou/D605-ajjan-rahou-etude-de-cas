-- Plate-forme d’attribution des tuteurs de stage — script DDL (SQL Server)
-- Généré à partir du modèle draw.io (mêmes tables / colonnes, nommage en français)
SET NOCOUNT ON;
GO

CREATE TABLE dbo.Role (
    IdRole TINYINT NOT NULL,
    Code NVARCHAR(30) NOT NULL,
    Libelle NVARCHAR(100) NOT NULL,
    CONSTRAINT PK_Role PRIMARY KEY (IdRole),
    CONSTRAINT UQ_Role_Code UNIQUE (Code)
);
GO

CREATE TABLE dbo.UtilisateurRole (
    IdUtilisateur INT NOT NULL,
    IdRole TINYINT NOT NULL,
    DateAttribution DATETIME2 NOT NULL,
    IdUtilisateurAttribution INT NULL,
    CONSTRAINT PK_UtilisateurRole PRIMARY KEY (IdUtilisateur, IdRole)
);
GO

CREATE TABLE dbo.Utilisateur (
    IdUtilisateur INT IDENTITY(1,1) NOT NULL,
    Email NVARCHAR(255) NOT NULL,
    HashMotDePasse NVARCHAR(255) NOT NULL,
    Prenom NVARCHAR(100) NOT NULL,
    Nom NVARCHAR(100) NOT NULL,
    Telephone NVARCHAR(20) NULL,
    EstActif BIT NOT NULL,
    DateCreation DATETIME2 NOT NULL,
    DateDerniereConnexion DATETIME2 NULL,
    CONSTRAINT PK_Utilisateur PRIMARY KEY (IdUtilisateur),
    CONSTRAINT UQ_Utilisateur_Email UNIQUE (Email)
);
GO

CREATE TABLE dbo.Enseignant (
    IdEnseignant INT NOT NULL,
    Departement NVARCHAR(150) NULL,
    Bureau NVARCHAR(50) NULL,
    DateImport DATETIME2 NULL,
    CONSTRAINT PK_Enseignant PRIMARY KEY (IdEnseignant)
);
GO

CREATE TABLE dbo.Etudiant (
    IdEtudiant INT NOT NULL,
    NumeroEtudiant NVARCHAR(30) NOT NULL,
    IdFormation INT NOT NULL,
    IdDernierNiveauFormation INT NULL,
    CONSTRAINT PK_Etudiant PRIMARY KEY (IdEtudiant),
    CONSTRAINT UQ_Etudiant_NumeroEtudiant UNIQUE (NumeroEtudiant)
);
GO

CREATE TABLE dbo.DemandeInscription (
    IdDemandeInscription INT IDENTITY(1,1) NOT NULL,
    Email NVARCHAR(255) NOT NULL,
    Prenom NVARCHAR(100) NOT NULL,
    Nom NVARCHAR(100) NOT NULL,
    NumeroEtudiant NVARCHAR(30) NOT NULL,
    IdNiveauFormation INT NOT NULL,
    Statut TINYINT NOT NULL,
    DateSoumission DATETIME2 NOT NULL,
    IdEnseignantValideur INT NULL,
    DateTraitement DATETIME2 NULL,
    MotifRefus NVARCHAR(500) NULL,
    IdUtilisateurCree INT NULL,
    CONSTRAINT PK_DemandeInscription PRIMARY KEY (IdDemandeInscription)
);
GO

CREATE TABLE dbo.Formation (
    IdFormation INT IDENTITY(1,1) NOT NULL,
    Code NVARCHAR(20) NOT NULL,
    Libelle NVARCHAR(150) NOT NULL,
    CONSTRAINT PK_Formation PRIMARY KEY (IdFormation),
    CONSTRAINT UQ_Formation_Code UNIQUE (Code)
);
GO

CREATE TABLE dbo.NiveauFormation (
    IdNiveauFormation INT IDENTITY(1,1) NOT NULL,
    IdFormation INT NOT NULL,
    Code NVARCHAR(20) NOT NULL,
    Libelle NVARCHAR(150) NOT NULL,
    CONSTRAINT PK_NiveauFormation PRIMARY KEY (IdNiveauFormation)
);
GO

CREATE TABLE dbo.ReferentFormation (
    IdFormation INT NOT NULL,
    IdEnseignant INT NOT NULL,
    DateDebut DATE NOT NULL,
    DateFin DATE NULL,
    IdUtilisateurAttribution INT NOT NULL,
    CONSTRAINT PK_ReferentFormation PRIMARY KEY (IdFormation, IdEnseignant)
);
GO

CREATE TABLE dbo.PeriodeAcademique (
    IdPeriodeAcademique INT IDENTITY(1,1) NOT NULL,
    Code NVARCHAR(30) NOT NULL,
    Libelle NVARCHAR(100) NOT NULL,
    DateDebut DATE NULL,
    DateFin DATE NULL,
    CONSTRAINT PK_PeriodeAcademique PRIMARY KEY (IdPeriodeAcademique),
    CONSTRAINT UQ_PeriodeAcademique_Code UNIQUE (Code)
);
GO

CREATE TABLE dbo.SecteurActivite (
    IdSecteurActivite INT IDENTITY(1,1) NOT NULL,
    Libelle NVARCHAR(200) NOT NULL,
    EstActif BIT NOT NULL,
    IdUtilisateurCreation INT NOT NULL,
    CONSTRAINT PK_SecteurActivite PRIMARY KEY (IdSecteurActivite)
);
GO

CREATE TABLE dbo.TypeStage (
    IdTypeStage INT IDENTITY(1,1) NOT NULL,
    Code NVARCHAR(30) NOT NULL,
    Libelle NVARCHAR(100) NOT NULL,
    EstActif BIT NOT NULL,
    CONSTRAINT PK_TypeStage PRIMARY KEY (IdTypeStage),
    CONSTRAINT UQ_TypeStage_Code UNIQUE (Code)
);
GO

CREATE TABLE dbo.DomaineSujet (
    IdDomaineSujet INT IDENTITY(1,1) NOT NULL,
    IdDomaineParent INT NULL,
    Code NVARCHAR(30) NOT NULL,
    Libelle NVARCHAR(150) NOT NULL,
    EstActif BIT NOT NULL,
    CONSTRAINT PK_DomaineSujet PRIMARY KEY (IdDomaineSujet),
    CONSTRAINT UQ_DomaineSujet_Code UNIQUE (Code)
);
GO

CREATE TABLE dbo.CampagneStage (
    IdCampagne INT IDENTITY(1,1) NOT NULL,
    Titre NVARCHAR(200) NOT NULL,
    IdNiveauFormation INT NOT NULL,
    IdPeriodeAcademique INT NOT NULL,
    IdResponsable INT NOT NULL,
    DateDebut DATETIME2 NOT NULL,
    DateFin DATETIME2 NULL,
    DateOuvertureSoumission DATETIME2 NOT NULL,
    DateClotureSoumission DATETIME2 NOT NULL,
    DateLancementAffectation DATETIME2 NULL,
    DateOuvertureValidationTuteurs DATETIME2 NULL,
    DateClotureValidationTuteurs DATETIME2 NULL,
    DateValidationFinale DATETIME2 NULL,
    Statut TINYINT NOT NULL,
    DateCreation DATETIME2 NOT NULL,
    IdUtilisateurCreation INT NOT NULL,
    DateModification DATETIME2 NULL,
    IdUtilisateurModification INT NULL,
    CONSTRAINT PK_CampagneStage PRIMARY KEY (IdCampagne)
);
GO

CREATE TABLE dbo.SujetEtudiant (
    IdSujet INT NOT NULL,
    IdEtudiant INT NOT NULL,
    IdCampagne INT NOT NULL,
    NumeroStagiaire TINYINT NOT NULL,
    DateConfirmation DATETIME2 NULL,
    CONSTRAINT PK_SujetEtudiant PRIMARY KEY (IdSujet, IdEtudiant)
);
GO

CREATE TABLE dbo.SujetStage (
    IdSujet INT IDENTITY(1,1) NOT NULL,
    CodeSujet NVARCHAR(20) NOT NULL,
    IdCampagne INT NOT NULL,
    Titre NVARCHAR(200) NOT NULL,
    Description NVARCHAR(4000) NOT NULL,
    NomEntreprise NVARCHAR(200) NOT NULL,
    EmailEntreprise NVARCHAR(255) NOT NULL,
    TelephoneEntreprise NVARCHAR(20) NOT NULL,
    AdresseEntreprise NVARCHAR(500) NULL,
    CodePostalEntreprise NVARCHAR(10) NULL,
    VilleEntreprise NVARCHAR(100) NULL,
    CodePaysEntreprise CHAR(2) NULL,
    IdSecteurActivite INT NOT NULL,
    IdTypeStage INT NOT NULL,
    IdDomaine INT NOT NULL,
    IdSousDomaine INT NULL,
    LieuAdresse NVARCHAR(255) NOT NULL,
    LieuCodePostal NVARCHAR(10) NOT NULL,
    LieuDepartement NVARCHAR(10) NULL,
    LieuVille NVARCHAR(100) NOT NULL,
    LieuCodePays CHAR(2) NOT NULL,
    NomReferentEntreprise NVARCHAR(150) NULL,
    EmailReferentEntreprise NVARCHAR(255) NULL,
    TelephoneReferentEntreprise NVARCHAR(20) NULL,
    DateDebutStage DATE NOT NULL,
    DateFinStage DATE NOT NULL,
    NombreStagiaires TINYINT NOT NULL,
    Statut TINYINT NOT NULL,
    DateCreation DATETIME2 NOT NULL,
    IdUtilisateurCreation INT NOT NULL,
    DateModification DATETIME2 NULL,
    IdUtilisateurModification INT NULL,
    CONSTRAINT PK_SujetStage PRIMARY KEY (IdSujet),
    CONSTRAINT UQ_SujetStage_CodeSujet UNIQUE (CodeSujet)
);
GO

CREATE TABLE dbo.RegleAffectation (
    IdRegle INT IDENTITY(1,1) NOT NULL,
    IdCampagne INT NOT NULL,
    IdCritere INT NULL,
    CodeRegle NVARCHAR(50) NOT NULL,
    Poids DECIMAL(5,2) NOT NULL,
    EstActif BIT NOT NULL,
    Parametres NVARCHAR(MAX) NULL,
    CONSTRAINT PK_RegleAffectation PRIMARY KEY (IdRegle)
);
GO

CREATE TABLE dbo.Affectation (
    IdAffectation INT IDENTITY(1,1) NOT NULL,
    IdSujet INT NOT NULL,
    IdEnseignant INT NOT NULL,
    IdExecution INT NULL,
    Origine TINYINT NOT NULL,
    RangPreferenceSatisfaite TINYINT NULL,
    Score DECIMAL(9,4) NULL,
    EstCourante BIT NOT NULL,
    Statut TINYINT NOT NULL,
    EstDerogationCapacite BIT NOT NULL,
    MotifDerogation NVARCHAR(500) NULL,
    DateCreation DATETIME2 NOT NULL,
    IdUtilisateurCreation INT NULL,
    DateValidation DATETIME2 NULL,
    IdUtilisateurValidation INT NULL,
    CONSTRAINT PK_Affectation PRIMARY KEY (IdAffectation)
);
GO

CREATE TABLE dbo.ExecutionAffectation (
    IdExecution INT IDENTITY(1,1) NOT NULL,
    IdCampagne INT NOT NULL,
    DateLancement DATETIME2 NOT NULL,
    IdUtilisateurLancement INT NOT NULL,
    Statut TINYINT NOT NULL,
    NombreSujets INT NULL,
    NombreAffectes INT NULL,
    NombrePremierChoix INT NULL,
    NombreChoix1a3 INT NULL,
    NombreDepassementsCapacite INT NULL,
    DureeMs INT NULL,
    ParametresUtilises NVARCHAR(MAX) NULL,
    CONSTRAINT PK_ExecutionAffectation PRIMARY KEY (IdExecution)
);
GO

CREATE TABLE dbo.DemandeModification (
    IdDemandeModification INT IDENTITY(1,1) NOT NULL,
    IdAffectation INT NOT NULL,
    IdEnseignantDemandeur INT NOT NULL,
    TypeDemande TINYINT NOT NULL,
    IdSujetDemande INT NULL,
    Motif NVARCHAR(1000) NOT NULL,
    Statut TINYINT NOT NULL,
    DateDemande DATETIME2 NOT NULL,
    IdUtilisateurValideur INT NULL,
    DateTraitement DATETIME2 NULL,
    CommentaireTraitement NVARCHAR(1000) NULL,
    IdAffectationResultante INT NULL,
    CONSTRAINT PK_DemandeModification PRIMARY KEY (IdDemandeModification)
);
GO

CREATE TABLE dbo.JeuPreferencesTuteur (
    IdJeuPreferences INT IDENTITY(1,1) NOT NULL,
    IdEnseignant INT NOT NULL,
    IdCampagne INT NOT NULL,
    NombreMaxSujets TINYINT NOT NULL,
    DateDebutDisponibilite DATE NULL,
    DateFinDisponibilite DATE NULL,
    DateValidation DATETIME2 NULL,
    DateFigeage DATETIME2 NULL,
    DateCreation DATETIME2 NOT NULL,
    DateModification DATETIME2 NULL,
    CONSTRAINT PK_JeuPreferencesTuteur PRIMARY KEY (IdJeuPreferences)
);
GO

CREATE TABLE dbo.PreferenceTuteur (
    IdPreference INT IDENTITY(1,1) NOT NULL,
    IdJeuPreferences INT NOT NULL,
    IdCritere INT NOT NULL,
    TypePreference CHAR(1) NOT NULL,
    RangPreference TINYINT NULL,
    ValeurRef INT NULL,
    ValeurTexte NVARCHAR(200) NULL,
    NiveauZone NVARCHAR(12) NULL,
    ValeurMin DECIMAL(12,2) NULL,
    ValeurMax DECIMAL(12,2) NULL,
    CONSTRAINT PK_PreferenceTuteur PRIMARY KEY (IdPreference)
);
GO

CREATE TABLE dbo.CriterePreference (
    IdCritere INT IDENTITY(1,1) NOT NULL,
    Code NVARCHAR(30) NOT NULL,
    Libelle NVARCHAR(150) NOT NULL,
    Source NVARCHAR(20) NOT NULL,
    TypeValeur NVARCHAR(20) NOT NULL,
    Referentiel NVARCHAR(60) NULL,
    ModeComparaison NVARCHAR(20) NOT NULL,
    AutoriseInclusion BIT NOT NULL,
    AutoriseExclusion BIT NOT NULL,
    AutoriseRang BIT NOT NULL,
    NombreMaxChoix TINYINT NULL,
    PoidsParDefaut DECIMAL(5,2) NOT NULL,
    EstActif BIT NOT NULL,
    CONSTRAINT PK_CriterePreference PRIMARY KEY (IdCritere),
    CONSTRAINT UQ_CriterePreference_Code UNIQUE (Code)
);
GO

CREATE TABLE dbo.Notification (
    IdNotification BIGINT IDENTITY(1,1) NOT NULL,
    IdDestinataire INT NOT NULL,
    TypeNotification NVARCHAR(50) NOT NULL,
    Titre NVARCHAR(200) NOT NULL,
    Message NVARCHAR(2000) NOT NULL,
    IdCampagne INT NULL,
    DateCreation DATETIME2 NOT NULL,
    DateLecture DATETIME2 NULL,
    CONSTRAINT PK_Notification PRIMARY KEY (IdNotification)
);
GO

CREATE TABLE dbo.JournalAudit (
    IdJournal BIGINT IDENTITY(1,1) NOT NULL,
    DateAction DATETIME2 NOT NULL,
    IdUtilisateur INT NULL,
    CodeAction NVARCHAR(50) NOT NULL,
    NomEntite NVARCHAR(100) NOT NULL,
    IdEntite NVARCHAR(50) NOT NULL,
    IdCampagne INT NULL,
    AnciennesValeurs NVARCHAR(MAX) NULL,
    NouvellesValeurs NVARCHAR(MAX) NULL,
    AdresseIP NVARCHAR(45) NULL,
    CONSTRAINT PK_JournalAudit PRIMARY KEY (IdJournal)
);
GO

ALTER TABLE dbo.UtilisateurRole ADD CONSTRAINT FK_UtilisateurRole_IdUtilisateur FOREIGN KEY (IdUtilisateur) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.UtilisateurRole ADD CONSTRAINT FK_UtilisateurRole_IdRole FOREIGN KEY (IdRole) REFERENCES dbo.Role(IdRole);
ALTER TABLE dbo.UtilisateurRole ADD CONSTRAINT FK_UtilisateurRole_IdUtilisateurAttribution FOREIGN KEY (IdUtilisateurAttribution) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.Enseignant ADD CONSTRAINT FK_Enseignant_IdEnseignant FOREIGN KEY (IdEnseignant) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.Etudiant ADD CONSTRAINT FK_Etudiant_IdEtudiant FOREIGN KEY (IdEtudiant) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.Etudiant ADD CONSTRAINT FK_Etudiant_IdFormation FOREIGN KEY (IdFormation) REFERENCES dbo.Formation(IdFormation);
ALTER TABLE dbo.Etudiant ADD CONSTRAINT FK_Etudiant_IdDernierNiveauFormation FOREIGN KEY (IdDernierNiveauFormation) REFERENCES dbo.NiveauFormation(IdNiveauFormation);
ALTER TABLE dbo.DemandeInscription ADD CONSTRAINT FK_DemandeInscription_IdNiveauFormation FOREIGN KEY (IdNiveauFormation) REFERENCES dbo.NiveauFormation(IdNiveauFormation);
ALTER TABLE dbo.DemandeInscription ADD CONSTRAINT FK_DemandeInscription_IdEnseignantValideur FOREIGN KEY (IdEnseignantValideur) REFERENCES dbo.Enseignant(IdEnseignant);
ALTER TABLE dbo.DemandeInscription ADD CONSTRAINT FK_DemandeInscription_IdUtilisateurCree FOREIGN KEY (IdUtilisateurCree) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.NiveauFormation ADD CONSTRAINT FK_NiveauFormation_IdFormation FOREIGN KEY (IdFormation) REFERENCES dbo.Formation(IdFormation);
ALTER TABLE dbo.ReferentFormation ADD CONSTRAINT FK_ReferentFormation_IdFormation FOREIGN KEY (IdFormation) REFERENCES dbo.Formation(IdFormation);
ALTER TABLE dbo.ReferentFormation ADD CONSTRAINT FK_ReferentFormation_IdEnseignant FOREIGN KEY (IdEnseignant) REFERENCES dbo.Enseignant(IdEnseignant);
ALTER TABLE dbo.ReferentFormation ADD CONSTRAINT FK_ReferentFormation_IdUtilisateurAttribution FOREIGN KEY (IdUtilisateurAttribution) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.SecteurActivite ADD CONSTRAINT FK_SecteurActivite_IdUtilisateurCreation FOREIGN KEY (IdUtilisateurCreation) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.DomaineSujet ADD CONSTRAINT FK_DomaineSujet_IdDomaineParent FOREIGN KEY (IdDomaineParent) REFERENCES dbo.DomaineSujet(IdDomaineSujet);
ALTER TABLE dbo.CampagneStage ADD CONSTRAINT FK_CampagneStage_IdNiveauFormation FOREIGN KEY (IdNiveauFormation) REFERENCES dbo.NiveauFormation(IdNiveauFormation);
ALTER TABLE dbo.CampagneStage ADD CONSTRAINT FK_CampagneStage_IdPeriodeAcademique FOREIGN KEY (IdPeriodeAcademique) REFERENCES dbo.PeriodeAcademique(IdPeriodeAcademique);
ALTER TABLE dbo.CampagneStage ADD CONSTRAINT FK_CampagneStage_IdResponsable FOREIGN KEY (IdResponsable) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.CampagneStage ADD CONSTRAINT FK_CampagneStage_IdUtilisateurCreation FOREIGN KEY (IdUtilisateurCreation) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.CampagneStage ADD CONSTRAINT FK_CampagneStage_IdUtilisateurModification FOREIGN KEY (IdUtilisateurModification) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.SujetEtudiant ADD CONSTRAINT FK_SujetEtudiant_IdSujet FOREIGN KEY (IdSujet) REFERENCES dbo.SujetStage(IdSujet);
ALTER TABLE dbo.SujetEtudiant ADD CONSTRAINT FK_SujetEtudiant_IdEtudiant FOREIGN KEY (IdEtudiant) REFERENCES dbo.Etudiant(IdEtudiant);
ALTER TABLE dbo.SujetEtudiant ADD CONSTRAINT FK_SujetEtudiant_IdCampagne FOREIGN KEY (IdCampagne) REFERENCES dbo.CampagneStage(IdCampagne);
ALTER TABLE dbo.SujetStage ADD CONSTRAINT FK_SujetStage_IdCampagne FOREIGN KEY (IdCampagne) REFERENCES dbo.CampagneStage(IdCampagne);
ALTER TABLE dbo.SujetStage ADD CONSTRAINT FK_SujetStage_IdSecteurActivite FOREIGN KEY (IdSecteurActivite) REFERENCES dbo.SecteurActivite(IdSecteurActivite);
ALTER TABLE dbo.SujetStage ADD CONSTRAINT FK_SujetStage_IdTypeStage FOREIGN KEY (IdTypeStage) REFERENCES dbo.TypeStage(IdTypeStage);
ALTER TABLE dbo.SujetStage ADD CONSTRAINT FK_SujetStage_IdDomaine FOREIGN KEY (IdDomaine) REFERENCES dbo.DomaineSujet(IdDomaineSujet);
ALTER TABLE dbo.SujetStage ADD CONSTRAINT FK_SujetStage_IdSousDomaine FOREIGN KEY (IdSousDomaine) REFERENCES dbo.DomaineSujet(IdDomaineSujet);
ALTER TABLE dbo.SujetStage ADD CONSTRAINT FK_SujetStage_IdUtilisateurCreation FOREIGN KEY (IdUtilisateurCreation) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.SujetStage ADD CONSTRAINT FK_SujetStage_IdUtilisateurModification FOREIGN KEY (IdUtilisateurModification) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.RegleAffectation ADD CONSTRAINT FK_RegleAffectation_IdCampagne FOREIGN KEY (IdCampagne) REFERENCES dbo.CampagneStage(IdCampagne);
ALTER TABLE dbo.RegleAffectation ADD CONSTRAINT FK_RegleAffectation_IdCritere FOREIGN KEY (IdCritere) REFERENCES dbo.CriterePreference(IdCritere);
ALTER TABLE dbo.Affectation ADD CONSTRAINT FK_Affectation_IdSujet FOREIGN KEY (IdSujet) REFERENCES dbo.SujetStage(IdSujet);
ALTER TABLE dbo.Affectation ADD CONSTRAINT FK_Affectation_IdEnseignant FOREIGN KEY (IdEnseignant) REFERENCES dbo.Enseignant(IdEnseignant);
ALTER TABLE dbo.Affectation ADD CONSTRAINT FK_Affectation_IdExecution FOREIGN KEY (IdExecution) REFERENCES dbo.ExecutionAffectation(IdExecution);
ALTER TABLE dbo.Affectation ADD CONSTRAINT FK_Affectation_IdUtilisateurCreation FOREIGN KEY (IdUtilisateurCreation) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.Affectation ADD CONSTRAINT FK_Affectation_IdUtilisateurValidation FOREIGN KEY (IdUtilisateurValidation) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.ExecutionAffectation ADD CONSTRAINT FK_ExecutionAffectation_IdCampagne FOREIGN KEY (IdCampagne) REFERENCES dbo.CampagneStage(IdCampagne);
ALTER TABLE dbo.ExecutionAffectation ADD CONSTRAINT FK_ExecutionAffectation_IdUtilisateurLancement FOREIGN KEY (IdUtilisateurLancement) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.DemandeModification ADD CONSTRAINT FK_DemandeModification_IdAffectation FOREIGN KEY (IdAffectation) REFERENCES dbo.Affectation(IdAffectation);
ALTER TABLE dbo.DemandeModification ADD CONSTRAINT FK_DemandeModification_IdEnseignantDemandeur FOREIGN KEY (IdEnseignantDemandeur) REFERENCES dbo.Enseignant(IdEnseignant);
ALTER TABLE dbo.DemandeModification ADD CONSTRAINT FK_DemandeModification_IdSujetDemande FOREIGN KEY (IdSujetDemande) REFERENCES dbo.SujetStage(IdSujet);
ALTER TABLE dbo.DemandeModification ADD CONSTRAINT FK_DemandeModification_IdUtilisateurValideur FOREIGN KEY (IdUtilisateurValideur) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.DemandeModification ADD CONSTRAINT FK_DemandeModification_IdAffectationResultante FOREIGN KEY (IdAffectationResultante) REFERENCES dbo.Affectation(IdAffectation);
ALTER TABLE dbo.JeuPreferencesTuteur ADD CONSTRAINT FK_JeuPreferencesTuteur_IdEnseignant FOREIGN KEY (IdEnseignant) REFERENCES dbo.Enseignant(IdEnseignant);
ALTER TABLE dbo.JeuPreferencesTuteur ADD CONSTRAINT FK_JeuPreferencesTuteur_IdCampagne FOREIGN KEY (IdCampagne) REFERENCES dbo.CampagneStage(IdCampagne);
ALTER TABLE dbo.PreferenceTuteur ADD CONSTRAINT FK_PreferenceTuteur_IdJeuPreferences FOREIGN KEY (IdJeuPreferences) REFERENCES dbo.JeuPreferencesTuteur(IdJeuPreferences);
ALTER TABLE dbo.PreferenceTuteur ADD CONSTRAINT FK_PreferenceTuteur_IdCritere FOREIGN KEY (IdCritere) REFERENCES dbo.CriterePreference(IdCritere);
ALTER TABLE dbo.Notification ADD CONSTRAINT FK_Notification_IdDestinataire FOREIGN KEY (IdDestinataire) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.Notification ADD CONSTRAINT FK_Notification_IdCampagne FOREIGN KEY (IdCampagne) REFERENCES dbo.CampagneStage(IdCampagne);
ALTER TABLE dbo.JournalAudit ADD CONSTRAINT FK_JournalAudit_IdUtilisateur FOREIGN KEY (IdUtilisateur) REFERENCES dbo.Utilisateur(IdUtilisateur);
ALTER TABLE dbo.JournalAudit ADD CONSTRAINT FK_JournalAudit_IdCampagne FOREIGN KEY (IdCampagne) REFERENCES dbo.CampagneStage(IdCampagne);
GO

/* =========================================================================
   Règles de gestion traduites en contraintes
   ========================================================================= */

-- Valeurs par défaut
ALTER TABLE dbo.Utilisateur   ADD CONSTRAINT DF_Utilisateur_EstActif    DEFAULT (1) FOR EstActif;
ALTER TABLE dbo.Utilisateur   ADD CONSTRAINT DF_Utilisateur_DateCreation DEFAULT (SYSUTCDATETIME()) FOR DateCreation;
ALTER TABLE dbo.CampagneStage ADD CONSTRAINT DF_Campagne_Statut         DEFAULT (0) FOR Statut;
ALTER TABLE dbo.CampagneStage ADD CONSTRAINT DF_Campagne_DateCreation   DEFAULT (SYSUTCDATETIME()) FOR DateCreation;
ALTER TABLE dbo.SujetStage    ADD CONSTRAINT DF_Sujet_DateCreation      DEFAULT (SYSUTCDATETIME()) FOR DateCreation;
ALTER TABLE dbo.Affectation   ADD CONSTRAINT DF_Affectation_Derogation  DEFAULT (0) FOR EstDerogationCapacite;
ALTER TABLE dbo.JournalAudit  ADD CONSTRAINT DF_Journal_DateAction      DEFAULT (SYSUTCDATETIME()) FOR DateAction;
GO

-- Statut campagne : 0 Initialisation, 1 Soumission ouverte, 2 Soumission clôturée,
-- 3 Affectation automatique lancée, 4 Validation tuteurs ouverte,
-- 5 Validation tuteurs clôturée, 6 Validation finale
ALTER TABLE dbo.CampagneStage ADD CONSTRAINT CK_Campagne_Statut CHECK (Statut BETWEEN 0 AND 6);
ALTER TABLE dbo.CampagneStage ADD CONSTRAINT CK_Campagne_DatesSoumission CHECK (DateClotureSoumission > DateOuvertureSoumission);
ALTER TABLE dbo.CampagneStage ADD CONSTRAINT CK_Campagne_DatesValidation
    CHECK (DateClotureValidationTuteurs IS NULL OR DateOuvertureValidationTuteurs IS NULL
           OR DateClotureValidationTuteurs > DateOuvertureValidationTuteurs);

-- Sujet : 1 ou 2 stagiaires, période cohérente
-- Statut sujet : 0 Brouillon, 1 Soumis, 2 Figé, 3 Affecté, 4 Validé
ALTER TABLE dbo.SujetStage ADD CONSTRAINT CK_Sujet_NombreStagiaires CHECK (NombreStagiaires IN (1, 2));
ALTER TABLE dbo.SujetStage ADD CONSTRAINT CK_Sujet_Dates CHECK (DateFinStage > DateDebutStage);

-- Un étudiant ne figure que sur un seul sujet par campagne
ALTER TABLE dbo.SujetStage ADD CONSTRAINT UQ_Sujet_Id_Campagne UNIQUE (IdSujet, IdCampagne);
ALTER TABLE dbo.SujetEtudiant ADD CONSTRAINT FK_SujetEtudiant_SujetCampagne
    FOREIGN KEY (IdSujet, IdCampagne) REFERENCES dbo.SujetStage (IdSujet, IdCampagne);
CREATE UNIQUE INDEX UX_SujetEtudiant_Campagne_Etudiant ON dbo.SujetEtudiant (IdCampagne, IdEtudiant);

-- Préférences : pas de jeu par défaut ; un seul positionnement par enseignant et par campagne,
-- saisi entièrement à chaque campagne et validé explicitement (DateValidation) pour être pris en compte
ALTER TABLE dbo.JeuPreferencesTuteur ADD CONSTRAINT UQ_JeuPref_Campagne UNIQUE (IdEnseignant, IdCampagne);
-- Nombre maximal de sujets obligatoire pour un positionnement sur une campagne
ALTER TABLE dbo.JeuPreferencesTuteur ADD CONSTRAINT CK_JeuPref_NombreMaxSujets CHECK (NombreMaxSujets > 0);
ALTER TABLE dbo.JeuPreferencesTuteur ADD CONSTRAINT CK_JeuPref_Disponibilite
    CHECK (DateFinDisponibilite IS NULL OR DateDebutDisponibilite IS NULL OR DateFinDisponibilite >= DateDebutDisponibilite);

-- Lieu du stage obligatoire : c’est lui qui est comparé aux préférences géographiques des tuteurs.
-- L’adresse de l’entreprise est facultative (information de contact).

-- Affectation : Origine 1 Automatique, 2 Manuelle, 3 Suite à une demande de modification
-- Statut 0 Proposée, 1 Contestée, 2 Validée, 3 Remplacée
ALTER TABLE dbo.Affectation ADD CONSTRAINT CK_Affectation_Origine CHECK (Origine IN (1, 2, 3));
ALTER TABLE dbo.Affectation ADD CONSTRAINT CK_Affectation_Statut  CHECK (Statut BETWEEN 0 AND 3);
ALTER TABLE dbo.Affectation ADD CONSTRAINT CK_Affectation_Derogation
    CHECK (EstDerogationCapacite = 0 OR MotifDerogation IS NOT NULL);   -- dérogation de capacité toujours justifiée
-- Un seul tuteur courant par sujet ; l'historique des propositions est conservé
CREATE UNIQUE INDEX UX_Affectation_SujetCourant ON dbo.Affectation (IdSujet) WHERE EstCourante = 1;

-- Demande de modification : Type 1 Retrait, 2 Préférence pour un autre sujet
-- Statut 0 En attente, 1 Acceptée, 2 Refusée
ALTER TABLE dbo.DemandeModification ADD CONSTRAINT CK_DemandeModif_Type   CHECK (TypeDemande IN (1, 2));
ALTER TABLE dbo.DemandeModification ADD CONSTRAINT CK_DemandeModif_Statut CHECK (Statut IN (0, 1, 2));
ALTER TABLE dbo.DemandeModification ADD CONSTRAINT CK_DemandeModif_Cible  CHECK (TypeDemande <> 2 OR IdSujetDemande IS NOT NULL);

-- Inscription : 0 En attente, 1 Validée, 2 Refusée
ALTER TABLE dbo.DemandeInscription ADD CONSTRAINT CK_Inscription_Statut CHECK (Statut IN (0, 1, 2));
GO

-- Référent de formation : période cohérente
ALTER TABLE dbo.ReferentFormation ADD CONSTRAINT CK_Referent_Dates CHECK (DateFin IS NULL OR DateFin >= DateDebut);
GO

-- Une demande d'inscription ne peut être validée ou refusée que par un référent
-- de la formation demandée (via NiveauFormation -> Formation), actif à la date de traitement
CREATE TRIGGER dbo.TR_DemandeInscription_Referent
ON dbo.DemandeInscription
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (
        SELECT 1
        FROM inserted i
        JOIN dbo.NiveauFormation n ON n.IdNiveauFormation = i.IdNiveauFormation
        WHERE i.IdEnseignantValideur IS NOT NULL
          AND NOT EXISTS (
              SELECT 1
              FROM dbo.ReferentFormation r
              WHERE r.IdFormation  = n.IdFormation
                AND r.IdEnseignant = i.IdEnseignantValideur
                AND r.DateDebut   <= CAST(COALESCE(i.DateTraitement, SYSUTCDATETIME()) AS DATE)
                AND (r.DateFin IS NULL OR r.DateFin >= CAST(COALESCE(i.DateTraitement, SYSUTCDATETIME()) AS DATE))
          )
    )
        THROW 50001, N'Seul un enseignant référent de la formation peut traiter cette demande d''inscription.', 1;
END;
GO

-- Type de stage et domaine du sujet
ALTER TABLE dbo.TypeStage ADD CONSTRAINT DF_TypeStage_EstActif DEFAULT (1) FOR EstActif;
ALTER TABLE dbo.DomaineSujet ADD CONSTRAINT DF_DomaineSujet_EstActif DEFAULT (1) FOR EstActif;
-- Deux niveaux : domaine (IdDomaineParent NULL) et sous-domaine (rattaché à un domaine)
ALTER TABLE dbo.DomaineSujet ADD CONSTRAINT CK_DomaineSujet_PasSoiMeme CHECK (IdDomaineParent IS NULL OR IdDomaineParent <> IdDomaineSujet);
ALTER TABLE dbo.DomaineSujet ADD CONSTRAINT UQ_DomaineSujet_Parent UNIQUE (IdDomaineSujet, IdDomaineParent);
-- Le sous-domaine (facultatif) du sujet doit appartenir à son domaine
ALTER TABLE dbo.SujetStage ADD CONSTRAINT FK_Sujet_SousDomaine_DuDomaine
    FOREIGN KEY (IdSousDomaine, IdDomaine) REFERENCES dbo.DomaineSujet (IdDomaineSujet, IdDomaineParent);
-- Le domaine d'un sujet est un domaine de niveau 1, et un sous-domaine n'a pas lui-même de sous-domaine :
-- contrôlés par trigger dans la version Supabase, par l'application ici.

-- Binôme : stagiaire 1 (déposant) et stagiaire 2 (rattaché par le numéro du sujet)
-- Le sujet passe à « 1 - Soumis » quand tous les stagiaires prévus sont rattachés et ont confirmé (logique applicative).
ALTER TABLE dbo.SujetStage ADD CONSTRAINT DF_Sujet_CodeSujet DEFAULT (LEFT(REPLACE(CONVERT(varchar(36), NEWID()), '-', ''), 8)) FOR CodeSujet;
ALTER TABLE dbo.SujetEtudiant ADD CONSTRAINT CK_SujetEtudiant_Numero CHECK (NumeroStagiaire IN (1, 2));
ALTER TABLE dbo.SujetEtudiant ADD CONSTRAINT UQ_SujetEtudiant_Numero UNIQUE (IdSujet, NumeroStagiaire);
GO

-- Préférences dynamiques : catalogue des critères + préférences génériques à choix multiples
ALTER TABLE dbo.CriterePreference ADD CONSTRAINT CK_Critere_Source CHECK (Source IN ('SUJET', 'CAMPAGNE', 'ETUDIANT'));
ALTER TABLE dbo.CriterePreference ADD CONSTRAINT CK_Critere_TypeValeur CHECK (TypeValeur IN ('REFERENTIEL', 'TEXTE', 'NOMBRE', 'ZONE'));
ALTER TABLE dbo.CriterePreference ADD CONSTRAINT CK_Critere_Mode CHECK (ModeComparaison IN ('EGAL', 'HIERARCHIE', 'ZONE', 'INTERVALLE', 'TEXTE_NORMALISE'));
ALTER TABLE dbo.CriterePreference ADD CONSTRAINT CK_Critere_Referentiel CHECK (TypeValeur <> 'REFERENTIEL' OR Referentiel IS NOT NULL);
ALTER TABLE dbo.CriterePreference ADD CONSTRAINT DF_Critere_EstActif DEFAULT (1) FOR EstActif;
-- Plusieurs valeurs par critère (choix multiples) : une ligne par valeur
-- TypePreference : S = souhaité (bonus de score), I = inclusion (seules ces valeurs sont acceptées), N = exclusion
ALTER TABLE dbo.PreferenceTuteur ADD CONSTRAINT CK_PrefTuteur_Type CHECK (TypePreference IN ('S', 'I', 'N'));
ALTER TABLE dbo.PreferenceTuteur ADD CONSTRAINT CK_PrefTuteur_Rang CHECK (RangPreference IS NULL OR (TypePreference IN ('S', 'I') AND RangPreference BETWEEN 1 AND 3));
ALTER TABLE dbo.PreferenceTuteur ADD CONSTRAINT CK_PrefTuteur_Valeur
    CHECK (ValeurRef IS NOT NULL OR ValeurTexte IS NOT NULL OR ValeurMin IS NOT NULL OR ValeurMax IS NOT NULL);
ALTER TABLE dbo.PreferenceTuteur ADD CONSTRAINT CK_PrefTuteur_Zone CHECK (NiveauZone IS NULL OR NiveauZone IN ('PAYS', 'DEPARTEMENT', 'CODE_POSTAL'));
CREATE UNIQUE INDEX UX_PrefTuteur_Rang ON dbo.PreferenceTuteur (IdJeuPreferences, IdCritere, RangPreference) WHERE RangPreference IS NOT NULL;
CREATE UNIQUE INDEX UX_Regle_Campagne_Critere ON dbo.RegleAffectation (IdCampagne, IdCritere) WHERE IdCritere IS NOT NULL;
-- Cohérence valeur / type du critère, existence dans le référentiel, nombre maximal de choix :
-- contrôlés par trigger dans la version Supabase, par l'application ici.
GO

-- Index de recherche courants
CREATE INDEX IX_Campagne_Responsable   ON dbo.CampagneStage (IdResponsable, Statut);
CREATE INDEX IX_Sujet_Campagne         ON dbo.SujetStage (IdCampagne, Statut);
CREATE INDEX IX_Affectation_Enseignant ON dbo.Affectation (IdEnseignant) WHERE EstCourante = 1;
CREATE INDEX IX_Journal_Entite         ON dbo.JournalAudit (NomEntite, IdEntite, DateAction);
CREATE INDEX IX_Referent_Enseignant     ON dbo.ReferentFormation (IdEnseignant);
CREATE INDEX IX_Notification_Destinataire ON dbo.Notification (IdDestinataire, DateLecture);
GO

-- Données de référence
INSERT INTO dbo.Role (IdRole, Code, Libelle) VALUES
 (1, 'ADMIN',              N'Administrateur'),
 (2, 'RESPONSABLE_STAGE',  N'Responsable de stage'),
 (3, 'TUTEUR',             N'Enseignant tuteur'),
 (4, 'REFERENT_FORMATION', N'Enseignant référent de formation'),
 (5, 'ETUDIANT',           N'Étudiant / Stagiaire');
INSERT INTO dbo.TypeStage (Code, Libelle) VALUES
 ('INITIATION', N'Stage d''initiation'), ('APPLICATION', N'Stage d''application'), ('PROFESSIONNEL', N'Stage professionnel'),
 ('PFE', N'Projet de fin d''études'), ('PRE_EMBAUCHE', N'Stage de pré-embauche'), ('ALTERNANCE', N'Alternance');
GO
INSERT INTO dbo.CriterePreference (Code, Libelle, Source, TypeValeur, Referentiel, ModeComparaison, AutoriseInclusion, AutoriseExclusion, AutoriseRang, NombreMaxChoix, PoidsParDefaut) VALUES
 ('TYPE_STAGE', N'Type de stage',                'SUJET',    'REFERENTIEL', 'TypeStage',       'EGAL',            1, 1, 0, NULL, 15),
 ('DOMAINE',    N'Domaine / sous-domaine',       'SUJET',    'REFERENTIEL', 'DomaineSujet',    'HIERARCHIE',      1, 1, 1, NULL, 35),
 ('SECTEUR',    N'Secteur d''activité',           'SUJET',    'REFERENTIEL', 'SecteurActivite', 'EGAL',            1, 1, 1, NULL, 20),
 ('LIEU',       N'Lieu du stage',                'SUJET',    'ZONE',        NULL,              'ZONE',            1, 0, 1, NULL, 15),
 ('NIVEAU',     N'Niveau de formation',          'CAMPAGNE', 'REFERENTIEL', 'NiveauFormation', 'EGAL',            1, 1, 0, NULL, 5),
 ('FORMATION',  N'Formation (spécialité)',       'CAMPAGNE', 'REFERENTIEL', 'Formation',       'EGAL',            1, 1, 0, NULL, 5),
 ('ENTREPRISE', N'Entreprise d''accueil',        'SUJET',    'TEXTE',       NULL,              'TEXTE_NORMALISE', 1, 1, 0, NULL, 0),
 ('DUREE',      N'Durée du stage (mois)',        'SUJET',    'NOMBRE',      NULL,              'INTERVALLE',      1, 0, 0, 1,    0);
-- Domaines : voir le script Supabase pour un jeu d'exemple.
GO

