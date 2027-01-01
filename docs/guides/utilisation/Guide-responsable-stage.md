## Présentation

Ce guide s'adresse au **responsable de stage**, qui pilote les campagnes de stage de bout en bout :

- il crée les campagnes et fait avancer leurs phases ;
- il gère les sujets, les tuteurs et les référentiels ;
- il lance l'affectation automatique, traite les demandes des tuteurs et prononce la validation finale ;
- il peut déléguer temporairement la gestion de ses campagnes.

Un responsable n'accède qu'à ses propres campagnes (et à celles qui lui sont déléguées). Les référents de formation sont nommés par l'administrateur, pas par le responsable.

{{COMMUN}}

## Menu Pilotage

![Menu du responsable de stage](images/menu_rs.jpg)

| Écran | Usage |
|---|---|
| Campagnes de stage | créer les campagnes, faire avancer les phases, modifier les dates |
| Sujets de la campagne | consulter et gérer les sujets, clôturer la soumission, ajout pour force majeure |
| Tuteurs positionnés | positionnements, préférences, retrait et réintégration d'un tuteur |
| Affectation et calcul | poids des critères, calcul, ajustements manuels |
| Demandes de modification | arbitrer les contestations et propositions d'encadrement |
| Validation finale | contrôle global et publication des résultats |
| Étudiants et enseignants | consultation avec filtres |
| Référentiels | secteurs, types, domaines, périodes, critères de préférence |
| Gestion des délégations | déléguer la gestion de ses campagnes |
| Bilans et indicateurs | indicateurs et charge des tuteurs, export CSV |
| Import des enseignants | création des enseignants par fichier CSV |

## Vue d'ensemble d'une campagne

| Statut | Phase | Action du responsable pour passer à la suite |
|---|---|---|
| 0 | Initialisation | **« Ouvrir la soumission des sujets »** |
| 1 | Soumission des sujets ouverte | **« Clôturer la soumission maintenant »** (ou clôture automatique à l'échéance) |
| 2 | Soumission clôturée | **« Lancer le calcul »** (écran Affectation et calcul) |
| 3 | Affectation lancée | **« Ouvrir la validation des tuteurs »** |
| 4 | Validation des tuteurs ouverte | **« Clôturer la validation maintenant »** (ou clôture automatique) |
| 5 | Validation clôturée | **« Valider et publier les résultats »** (écran Validation finale) |
| 6 | Validation finale | résultats visibles des étudiants et des tuteurs |
| 7 | Annulée | campagne conservée en consultation |

Les dates de clôture sont **prévisionnelles** : les clôtures se font automatiquement le lendemain de l'échéance (heure de Paris), et une prolongation rouvre la phase (voir § Dates et prolongations). Les ouvertures de phase restent toujours une action du responsable. Chaque changement de statut est notifié aux personnes concernées et tracé.

Préparation conseillée avant une première campagne :

1. **Référentiels** : vérifier secteurs, types de stage, domaines, périodes académiques et critères de préférence.
2. **Import des enseignants** : s'assurer que les tuteurs ont un compte.
3. S'assurer auprès de l'administrateur que les formations et les référents sont en place (inscription des étudiants).

## Campagnes de stage

La liste présente vos campagnes : statut, nombre de sujets, tuteurs validés et taux d'affectation. Le **cycle de vie** de la campagne sélectionnée est affiché sous forme d'étapes, avec la prochaine clôture automatique prévue.

![Campagnes de stage](images/campagnes.jpg)

### Créer une campagne

1. **« Nouvelle campagne »**.
2. Titre, un ou plusieurs couples **formation – niveau** (choix multiple, par exemple MIAGE M1 et M2), **période académique**.
3. Dates prévisionnelles de clôture de la **soumission** et de la **validation des tuteurs**.
4. Enregistrez : la campagne est à l'état Initialisation. Les tuteurs peuvent déjà s'y positionner.

![Formulaire de campagne](images/campagne_form.jpg)

### Actions sur une campagne

| Bouton | Disponible | Effet |
|---|---|---|
| « Modifier » | jusqu'à la validation finale | dates prévisionnelles (et prolongations) |
| « Supprimer » | Initialisation (0) | suppression définitive (journal conservé) |
| « Annuler la campagne » | statuts 1 à 5 | motif obligatoire ; étudiants et tuteurs notifiés ; définitif |
| bouton de la phase suivante | selon le statut | voir le tableau précédent |
| « Rouvrir la validation (prolongation) » | statut 5 | nouvelle date de clôture, la validation est rouverte |

### Dates et prolongations

- **Prolonger la soumission** (via « Modifier ») alors qu'elle est clôturée : la campagne revient en soumission ouverte, les sujets figés redeviennent modifiables, les étudiants sont notifiés. Possible **uniquement avant le calcul** : une fois le calcul lancé, la soumission est verrouillée.
- **Prolonger la validation des tuteurs** : bouton « Rouvrir la validation (prolongation) » ou report de la date via « Modifier », tant que la validation finale n'est pas prononcée ; les tuteurs affectés sont notifiés.
- **Avancer** une date de clôture à un jour passé, phase ouverte : la phase est clôturée immédiatement.
- Aucune date n'est modifiable après la validation finale ou l'annulation.

![Rouvrir la validation des tuteurs](images/prolongation_validation.jpg)

## Sujets de la campagne

Liste des sujets déposés par les étudiants : numéro, titre, stagiaires, type et domaine, lieu, statut (brouillon, soumis, figé, en cours d'attribution, validé). **« Export CSV »** exporte la liste.

- **« Clôturer la soumission »** : les sujets soumis sont figés ; les brouillons (par exemple un binôme non confirmé) sont exclus du calcul.
- Icône **« Coordonnées de l'entreprise »** : entreprise (adresse, e-mail, téléphone), référent dans l'entreprise et lieu du stage.
- **« Modifier »** un sujet : formulaire complet (case « Même lieu que l'adresse de l'entreprise »).

### Ajouter un sujet pour force majeure

De la clôture de la soumission à la validation finale, **« Ajouter un sujet (force majeure) »** permet de saisir un sujet pour un ou deux stagiaires n'ayant pas soumis de sujet :

1. stagiaire(s), **motif** (obligatoire) ;
2. données du sujet (sujet, entreprise, lieu et dates) ;
3. après le calcul, le **tuteur** (obligatoire après la validation finale).

Le sujet porte la mention « Ajout exceptionnel » et est compté à part dans les bilans.

![Ajout exceptionnel d'un sujet](images/ajout_exceptionnel.jpg)

## Tuteurs positionnés

Liste des enseignants positionnés : capacité, nombre de critères traités, état du positionnement (brouillon, validé, figé). **Seuls les positionnements validés entrent dans le calcul.** Un rappel automatique est envoyé aux tuteurs dont le positionnement n'est pas validé.

- Un clic sur un tuteur (ou « Voir les préférences ») ouvre ses préférences en consultation : capacité, disponibilité et, critère par critère, Souhaité (avec rang), Uniquement, Exclu ou Indifférent.

![Préférences d'un tuteur](images/preferences_tuteur.jpg)

### Retirer un tuteur (absence)

Lorsqu'une absence empêche un tuteur d'encadrer (statuts 0 à 5) :

1. icône **« Retirer de la campagne »**, motif obligatoire ;
2. choisissez de **confier ses sujets en une fois** à un remplaçant (positionné ou non ; motif de dérogation si sa capacité est dépassée) ou de les **laisser sans tuteur** (les autres tuteurs sont prévenus et peuvent se proposer).

Le tuteur apparaît « Retiré par le responsable » avec la date et le motif ; ses demandes en attente sont refusées. Une icône permet de le **réintégrer** avant la validation finale (les sujets déjà confiés à un autre tuteur ne reviennent pas).

![Retrait d'un tuteur](images/retrait_tuteur.jpg)

## Affectation et calcul

### Poids des critères

Chaque critère actif du catalogue a un **poids** pour la campagne (initialisé avec le poids par défaut des Référentiels). Ajustez-les puis **« Enregistrer les poids »**. Un poids de 0 fait du critère un simple filtre.

### Lancer le calcul

**« Lancer le calcul »** (statut 2) fige les positionnements et produit une proposition d'affectation. La soumission ne pourra plus être rouverte : un avertissement le rappelle.

La légende **« Méthode de calcul »** résume l'algorithme :

1. **filtrage** des couples sujet / tuteur (valeurs Exclu, Uniquement, disponibilité) ;
2. **score pondéré** : poids du critère × coefficient du choix (1er 100 %, 2e 70 %, 3e 40 %, sans rang 30 %, Uniquement 100 %, × 85 % pour une correspondance par le domaine parent) ;
3. **affectation optimale** : maximum de sujets affectés, meilleur score, équilibre de la charge, capacité respectée.

![Affectation et calcul](images/affectation.jpg)

### Lire le résultat

- **Indicateurs** : sujets affectés, 1ers choix satisfaits, choix 1 à 3, dépassements de capacité.
- **Tableau des affectations proposées** avec le rang satisfait et le score ; **Charge des tuteurs** par rapport à leur capacité.

### Ajuster manuellement (statuts 3 à 5)

Sur une ligne, **« Affecter »** permet de changer le tuteur proposé ou d'affecter un sujet resté sans tuteur. Vous pouvez désigner un tuteur positionné ou, exceptionnellement, un enseignant non positionné (il ne devient tuteur que de ce sujet). Un dépassement de capacité exige un **motif de dérogation** ; le tuteur est notifié.

Puis cliquez sur **« Ouvrir la validation des tuteurs »** depuis Campagnes de stage : les tuteurs consultent leurs sujets et peuvent réagir jusqu'à la date de clôture.

## Demandes de modification

Pendant la validation, les tuteurs peuvent **contester** une affectation (retrait, préférence pour un autre sujet) ou **proposer d'encadrer** un sujet sans tuteur. Chaque demande vous est notifiée.

1. Cliquez sur **« Traiter »** (ou « Voir » pour une demande traitée) : tuteur, sujet, type et motif.
2. L'algorithme simule des solutions avec leur impact sur les indicateurs, en trois groupes :
   - **Solutions recommandées** (échange direct, réaffectation… meilleur score, moins de dépassements) ;
   - **Autres tuteurs positionnés** (dérogation tracée si nécessaire) ;
   - **Laisser le sujet sans tuteur**.
3. **« Accepter la solution »** choisie, ou **« Refuser »** avec un commentaire. Le ou les tuteurs concernés sont notifiés.

![Traitement d'une contestation](images/traitement_contestation.jpg)

Une demande en attente bloque l'affectation manuelle du sujet et la validation finale : traitez toutes les demandes avant de publier.

## Validation finale

L'écran **Contrôle global** vérifie que chaque sujet a un tuteur, qu'aucune demande n'est en attente et que les dérogations de capacité sont motivées.

- **« Valider et publier les résultats »** : les étudiants voient leur tuteur, les tuteurs leurs stagiaires. Action **irréversible** et journalisée ; tous sont notifiés.
- **« Rouvrir la validation des tuteurs »** : renvoie vers Campagnes de stage pour prolonger la validation, tant que la validation finale n'est pas prononcée.

**Après la validation finale**, en cas de force majeure (arrêt maladie, départ…), l'icône de la ligne dans Affectation et calcul permet de **changer de tuteur** : motif obligatoire, affectation validée immédiatement, mention « Exceptionnel » ; l'étudiant, l'ancien et le nouveau tuteur sont notifiés.

## Étudiants et enseignants

Consultation avec filtres mémorisés sur l'appareil (**« Effacer les filtres »** pour les réinitialiser) :

- **Étudiants** : période académique, formation, niveau actuel, référent, tuteur, recherche ; colonnes formation, niveau, sujet et tuteur.
- **Enseignants** : période (positionné comme tuteur), rôle, formation dont il est référent, recherche. Un bouton mène à l'import des enseignants.

![Étudiants et enseignants](images/personnes_filtres.jpg)

## Import des enseignants

Assistant en quatre étapes — **fichier**, **correspondance des colonnes**, **vérification** (options : rôle Enseignant tuteur, envoi de l'invitation, mise à jour des existants), **résultat** (téléchargement des lignes rejetées). Un compte existant n'est jamais dupliqué ; les préférences ne sont pas importées.

## Référentiels

Onglets de gestion des valeurs proposées aux étudiants et aux tuteurs :

- **Secteurs d'activité** et **types de stage** : ajout, nombre de sujets qui utilisent la valeur, désactivation / réactivation (une valeur utilisée n'est pas supprimée, elle est désactivée) ;
- **Domaines et sous-domaines** (deux niveaux) ;
- **Périodes académiques** : libellé, dates, nombre de campagnes.

### Critères de préférence

L'onglet présente le tableau des critères : libellé, code, source (sujet, campagne, étudiant), mode de comparaison (égalité, hiérarchie, zone, intervalle), choix autorisés, poids par défaut et statut. Un clic ouvre le paramétrage :

- libellé affiché au tuteur, source et valeur comparée, référentiel associé, mode de comparaison ;
- choix autorisés (Souhaité toujours ; Uniquement et Exclu activables ; classement par rang optionnel) ;
- poids par défaut (0 à 100), nombre maximal de choix, activation ;
- **« Aperçu des valeurs proposées »** : rendu en direct dans le formulaire du tuteur.

**« Nouveau critère »** crée un critère inactif à paramétrer. Modifier un critère s'applique aux prochains positionnements ; le poids par défaut est repris dans chaque nouvelle campagne.

## Gestion des délégations

Pour partager ou confier temporairement la gestion de vos campagnes (absence, co-pilotage) :

1. **« Nouvelle délégation »** ;
2. **délégataire** : un responsable de stage, un référent ou un tuteur au compte actif ;
3. **campagnes** concernées et **période** (début, fin) ;
4. **droits** : consultation (toujours), gérer la campagne, gérer les sujets, affectation, demandes, validation finale — raccourcis « Consultation seule » et « Tous les droits » ;
5. motif, puis enregistrez. Le délégataire est notifié.

![Nouvelle délégation](images/delegation_form.jpg)

La liste filtre les délégations **actives, à venir, suspendues, expirées, révoquées** (avec compteurs). Les icônes de chaque ligne permettent de **modifier**, **suspendre / réactiver**, **révoquer** et consulter le **journal des actions** du délégataire.

![Délégations](images/delegations.jpg)

Un délégataire ne peut ni créer, supprimer ou annuler une campagne, ni déléguer à son tour, ni gérer les référentiels ou les comptes. Vous restez responsable des campagnes déléguées.

## Bilans et indicateurs

Indicateurs de la campagne (taux d'affectation, 1ers choix satisfaits, tuteurs validés, dérogations, affectations exceptionnelles) et **charge de chaque tuteur** par rapport à sa capacité ; **« Export CSV »**.

## Notifications et rappels reçus

| Événement | Notification |
|---|---|
| Clôture automatique d'une phase | avertissement de la clôture |
| Nouvelle demande de modification | à traiter dans Demandes de modification |
| Récapitulatif quotidien | demandes en attente, positionnements non validés, échéances proches |
| Alerte 48 h | échéance de soumission ou de validation dans 48 h |

## Questions fréquentes

| Question | Réponse |
|---|---|
| Je ne peux plus prolonger la soumission | le calcul a été lancé : la soumission est verrouillée |
| Le bouton d'ouverture d'une phase est refusé | l'échéance est déjà passée : prolongez d'abord la date via « Modifier » |
| Un tuteur n'apparaît pas dans le calcul | son positionnement n'est pas validé, ou il a été retiré |
| La validation finale est bloquée | un sujet sans tuteur, une demande en attente ou une dérogation non motivée |
| Un étudiant n'a pas de sujet après la clôture | « Ajouter un sujet (force majeure) » |
| Un tuteur tombe malade après la publication | changement de tuteur pour force majeure (Affectation et calcul) |
| Je pars en congé | Gestion des délégations, période et droits adaptés |
