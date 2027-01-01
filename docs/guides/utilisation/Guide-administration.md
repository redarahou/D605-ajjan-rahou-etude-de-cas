## Présentation

Ce guide s'adresse à l'**administrateur applicatif** de la plate-forme d'attribution des tuteurs de stage. L'administrateur :

- gère les comptes utilisateurs et leurs rôles ;
- importe les enseignants ;
- gère seul les formations, leurs niveaux et les enseignants référents ;
- paramètre l'envoi des e-mails et consulte le journal d'audit.

Il n'intervient pas dans le déroulement des campagnes de stage, qui relève des responsables de stage.

{{COMMUN}}

## Menu Administration

![Menu de l'administrateur](images/menu_admin.jpg)

| Écran | Usage |
|---|---|
| Utilisateurs et rôles | créer, modifier, désactiver les comptes ; attribuer les rôles |
| Import des enseignants | créer ou mettre à jour des enseignants à partir d'un fichier CSV |
| Formations et référents | formations, niveaux, référents et liens d'inscription |
| Journal d'audit | consultation de toutes les actions tracées |
| Paramètres | envoi des e-mails (SMTP), modèles d'e-mails, sécurité |

## Premiers pas après l'installation

Ordre conseillé lors de la mise en service :

1. **Paramètres › Serveur d'envoi des e-mails** : configurer et tester le SMTP (sans lui, aucune invitation n'est envoyée).
2. **Formations et référents** : vérifier les formations et leurs niveaux, puis nommer un référent par formation.
3. **Import des enseignants** : importer la liste des enseignants avec le rôle Enseignant tuteur et l'envoi des invitations.
4. **Utilisateurs et rôles** : attribuer le rôle **Responsable de stage** aux enseignants concernés.
5. Communiquer aux référents leur **lien d'inscription** à transmettre aux étudiants.

## Utilisateurs et rôles

### Rechercher un utilisateur

La liste présente tous les comptes : nom, e-mail, rôles, statut et dernière connexion. La recherche et les filtres **rôle** (« Tous les rôles », Administrateur, Responsable de stage, Enseignant tuteur, Référent de formation, Étudiant) et **statut** (« Actifs », « Inactifs », « Tous les statuts ») restreignent la liste. Un clic sur une ligne ouvre le panneau de modification.

### Créer un utilisateur

1. Cliquez sur **« Nouvel utilisateur »**.
2. Renseignez **Prénom**, **Nom**, **E-mail** (obligatoires), puis téléphone, département et bureau si besoin.
3. Cochez les **rôles** : un utilisateur peut en cumuler plusieurs (par exemple Enseignant tuteur et Responsable de stage).
4. Enregistrez, puis cliquez sur **« Envoyer un lien pour définir le mot de passe »** : l'utilisateur reçoit l'e-mail d'invitation.

> L'administrateur ne choisit jamais le mot de passe d'un utilisateur : chacun définit le sien depuis le lien reçu.

Les étudiants ne sont normalement pas créés ici : ils déposent une **demande d'inscription** par le lien de leur formation, validée par le référent.

### Modifier, désactiver, réactiver

- Le panneau permet de modifier l'identité, les coordonnées et les rôles.
- La case **« Compte actif »** désactive le compte : l'utilisateur ne peut plus se connecter, ses données et son historique sont conservés. Recochez-la pour le réactiver.
- Pour un référent, la rubrique **« Référent de »** affiche les formations dont il est référent, avec la date de début ; la nomination se fait dans **Formations et référents**.

## Import des enseignants

L'assistant crée ou met à jour des enseignants à partir d'un fichier CSV. Il est accessible depuis le menu, ou par le bouton **« Importer des enseignants »** de l'écran Utilisateurs et rôles.

1. **Fichier** : déposez le fichier CSV, choisissez le séparateur et l'encodage, indiquez si la première ligne est une ligne d'en-tête. Un modèle de fichier est téléchargeable.
2. **Correspondance des colonnes** : chaque champ (nom, prénom, e-mail obligatoires ; département et bureau facultatifs) est associé automatiquement à une colonne, avec un exemple de valeur ; corrigez l'association si nécessaire.
3. **Vérification** : nombre d'enseignants à créer, déjà existants (même e-mail) et lignes rejetées (e-mail invalide, doublon), avec le détail par ligne. Options :
   - attribuer le rôle **Enseignant tuteur** ;
   - **envoyer l'e-mail d'invitation** pour définir le mot de passe ;
   - **mettre à jour** les enseignants existants.
4. **Résultat** : synthèse (créés, mis à jour, ignorés, rejetés), téléchargement des lignes rejetées pour correction, historique des imports.

Un compte existant n'est jamais dupliqué. Les préférences ne sont pas importées : chaque tuteur se positionne lui-même sur les campagnes.

## Formations et référents

L'administrateur est **seul** à gérer les formations et les référents.

### Formations et niveaux

1. **« Nouvelle formation »** : code et libellé (ex. MIAGE).
2. **« Ajouter un niveau »** : un niveau par année (ex. M1, M2). Les campagnes de stage portent sur un ou plusieurs couples formation – niveau.
3. **« Modifier »** permet de corriger le libellé ; un niveau ou une formation peut être désactivé (colonne État).

### Nommer un référent

1. Ouvrez la formation, cliquez sur **« Nommer un référent »**.
2. Choisissez l'**enseignant** et la **date de début de la période** ; validez par **« Nommer »**. Le rôle Référent de formation lui est attribué.
3. **« Mettre fin »** clôt la fonction (colonne « Jusqu'au »). L'historique des référents est conservé.

Le référent en fonction valide les demandes d'inscription et de changement de niveau des étudiants de sa formation.

### Liens d'inscription des étudiants

La rubrique **« Lien d'inscription des étudiants »** donne, pour chaque formation, le lien du formulaire public d'inscription (formation présélectionnée), ainsi qu'un **lien général** sans formation. Les référents disposent des mêmes liens dans leur espace.

![Liens d'inscription](images/lien_inscription.jpg)

## Journal d'audit

Consultation, en lecture seule, de toutes les actions tracées : date, utilisateur, action (« Création », « Modification », « Suppression »), entité concernée et détail. Les filtres **action**, **entité**, **utilisateur** et **campagne** restreignent la liste.

Le journal permet notamment de retrouver :

- les changements de statut des campagnes (manuels ou automatiques) ;
- les affectations manuelles, dérogations et ajouts exceptionnels ;
- les actions réalisées par un délégataire, au nom de sa délégation ;
- les décisions des référents sur les inscriptions.

## Paramètres

### Serveur d'envoi des e-mails (SMTP)

![Paramètres d'envoi des e-mails](images/parametres_email.jpg)

1. Choisissez un **modèle** prérempli (« Serveur SMTP de la faculté », « Microsoft 365 / Outlook », « Gmail / Google Workspace », Brevo, Resend) puis complétez les valeurs :
   - **Hôte** et **Port** ;
   - **Sécurité** : « STARTTLS (port 587, recommandé) », « SSL/TLS (port 465) » ou « Aucune (déconseillé, réseau interne uniquement) » ;
   - **Identifiant** et **Mot de passe / clé SMTP** (stocké chiffré, jamais réaffiché) ;
   - **Adresse d'expédition**, nom d'expéditeur et adresse de réponse.
2. Cochez **« Utiliser ce serveur pour les e-mails de l'application »** et cliquez sur **« Enregistrer »** (l'état passe à « Actif »).
3. Saisissez une adresse dans « Envoyer un e-mail de test à » et cliquez sur **« Tester »** ; vérifiez la réception.

Sans serveur actif, les invitations passent par le service de test de Supabase, limité à quelques envois par heure : la configuration SMTP est donc indispensable en production.

### Modèles d'e-mails

Trois modèles sont personnalisables : **Invitation**, **Réinitialisation du mot de passe** et **Refus d'inscription**. Pour chacun : objet, titre, texte, libellé du bouton et variables insérables (prénom, lien, motif…).

- **« Aperçu »** affiche le rendu ;
- **« Envoyer un exemple »** l'envoie à votre adresse ;
- **« Revenir au modèle par défaut »** annule la personnalisation ;
- **« Enregistrer »** applique le modèle aux prochains envois.

### Sécurité et environnement

La rubrique **Sécurité** rappelle la **politique de mot de passe** et l'**URL de redirection** utilisée dans les liens envoyés par e-mail ; la rubrique **Environnement** indique la configuration en cours. Ces valeurs sont fixées lors de l'installation (voir le guide de déploiement).

## Questions fréquentes

| Situation | Que faire |
|---|---|
| Un utilisateur n'a pas reçu son invitation | vérifier ses courriers indésirables, tester le SMTP, puis « Envoyer un lien pour définir le mot de passe » |
| Un enseignant doit devenir responsable de stage | Utilisateurs et rôles › cocher Responsable de stage |
| Un référent change | Formations et référents › « Mettre fin » à l'ancien, « Nommer un référent » pour le nouveau |
| Un étudiant ne trouve pas sa formation dans le formulaire | vérifier que la formation et le niveau sont actifs |
| Un départ de l'établissement | décocher « Compte actif » (l'historique est conservé) |
| Savoir qui a modifié une campagne | Journal d'audit, filtre campagne |
