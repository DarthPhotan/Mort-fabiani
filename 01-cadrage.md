# Mort à Fabiani : note de cadrage

Version 0.3, 23 décembre 2026. Validé ; première version développée (voir [03-notice-v1.md](03-notice-v1.md)).

## 1. Ma compréhension du projet

Une application qui aide votre troupe à mémoriser ses textes, utilisée surtout sur téléphone.

| Priorité | Exigence |
|---|---|
| Must | Aucune dépense |
| Must | Tout est réalisé avec Claude Code |
| Must | Import d'un PDF choisi par l'utilisateur |
| Must | Découpage automatique en scènes et en répliques par personnage |
| Must | Choix de son personnage dans une liste déroulante |
| Must | Case à cocher pour masquer ou afficher ses répliques |
| Must | Utilisation locale, sans compte ni authentification |
| Should | Lecture à voix haute des répliques des autres |
| Should | Fonctionnement sur mobile |
| Should | Mémoire du texte travaillé et des activités précédentes |
| Won't | Aucune collecte de données |

## 2. Solution technique proposée

- **Application web installable (PWA)** : une icône sur l'écran d'accueil, iPhone et Android, hors connexion après la première ouverture. Une application sur les stores coûterait de l'argent (compte développeur Apple payant chaque année, frais d'inscription Google).
- **Hébergement statique gratuit** (GitHub Pages par exemple) : il ne sert que le code de l'application. Aucun serveur ne reçoit de texte.
- **Tout se passe sur le téléphone** : lecture du PDF (PDF.js), analyse, stockage (IndexedDB).
- **Voix** : synthèse vocale intégrée au téléphone. Seules les voix locales seront utilisées, car certaines voix de navigateur envoient le texte à un serveur.

### Limites à connaître

- La détection des scènes et personnages dépend de la mise en page du PDF. Un écran de correction manuelle sera nécessaire.
- Un PDF scanné (image) exige une reconnaissance de caractères : faisable gratuitement, mais moins fiable.
- La qualité des voix varie d'un téléphone à l'autre.
- Le navigateur peut effacer les données locales, en particulier sur iPhone si l'application n'est pas installée sur l'écran d'accueil. D'où l'intérêt d'un export de sauvegarde.
- L'hébergeur voit les connexions (adresse IP), même si l'application ne collecte rien.

## 3. Applications concurrentes

Informations déclarées par les éditeurs, non testées.

| Application | Prix | Points forts | Limites pour vous |
|---|---|---|---|
| [Réplique](https://www.replique.pro/) | Gratuit | Import PDF, personnages détectés, voix, masquage progressif, répétition espacée, hors ligne | Progression synchronisée entre appareils ; mobile en bêta sur invitation |
| [Imparato](https://apps.apple.com/fr/app/imparato-th%C3%A9%C3%A2tre/id1401333278) | Gratuit avec achats intégrés | Masquage, voix, notes, partage en troupe, écran verrouillé | Payant au-delà du gratuit ; données liées à l'identité (e-mail) |
| [Repeto](https://repeto.fr/comediens) | Formule gratuite, limites non précisées | Import PDF, masquage partiel ou total, mode mains libres, historique | Comptes proposés |
| [MasteringTheatre](https://www.masteringtheatre.com/comparatif-application-repetition-theatre/) | Gratuit limité, puis 2,99 à 4,99 € par mois | Écoute la réplique et note la justesse | Pas d'import PDF annoncé |

Fonctionnalités récurrentes : masquage progressif, italienne avec voix, vitesse réglable, annotations, boucle sur une scène, suivi de progression.

**Réplique couvre déjà une bonne partie du besoin.** Il vaut la peine de l'essayer avant de développer. Notre différence : aucun compte, aucune synchronisation, et une application adaptée à votre troupe.

## 4. Décisions

| Sujet | Décision |
|---|---|
| Pièce de référence (must) | *Marie Tudor*, d'après Victor Hugo, adaptation en huit personnages |
| Autres pièces (should) | L'application doit accepter n'importe quel texte |
| Titre de la pièce | Reconnu dans le PDF, sinon saisi par l'utilisateur |
| Téléphones | iPhone et Android |
| Distribution | Application web installable, données sur chaque téléphone |
| Hébergement | GitHub Pages, géré par vous (voir [02-guide-github.md](02-guide-github.md)) |
| Réplique masquée | Bandeau ; un appui la révèle |
| Didascalies | Affichées, non lues |
| Mode lecture | Défilement du texte avec ses répliques masquées |
| Mode vocal | Lecture jusqu'à votre réplique, puis bouton « Reprendre » |
| Mémoire | Pièces, personnage, annotations, modifications du texte, surlignages |
| Langue | Français |

### Analyse du PDF Marie Tudor

- 25 pages de texte sélectionnable : aucune reconnaissance de caractères nécessaire.
- 3 journées et 22 scènes (9, 7 et 6).
- 460 répliques, au format `NOM, didascalie. — Texte`, avec un style de caractères propre aux débuts de réplique.

| Personnage dans le texte | Répliques |
|---|---|
| La Reine (Marie) | 99 |
| Gilbert | 93 |
| Fabiani | 77 |
| Jane | 49 |
| Simon Renard | 44 |
| Joshua | 32 |
| Melchior | 30 |
| Chandos | 22 |
| Le Chancelier | 13 |
| Voix (hors scène) | 1 |

La distribution indique que le comédien de Melchior joue aussi le Chancelier.

### Points restant à confirmer

1. **Affichage** : je propose d'afficher le texte du PDF remis en page pour le téléphone, plutôt que l'image des pages. C'est plus lisible, et nécessaire pour le modifier. *Défaut : oui.*
2. **Melchior et le Chancelier** : un seul choix dans la liste, qui masque les deux ? *Défaut : oui pour cette pièce, avec possibilité de regrouper des rôles à la main.*
3. Date de représentation ?

## 5. Suggestions

Toutes sont réalisables sans dépense.

**Pour la première version**
1. Écran de correction après import : renommer ou fusionner des personnages, déplacer une coupure de scène.
2. Masquage progressif : texte entier, première lettre de chaque mot, puis rien.
3. Mode « Mes scènes » : uniquement les scènes où le personnage intervient.
4. Mise en évidence de la réplique qui précède la sienne (la « réplique d'appui »).
5. Export et import d'un fichier de sauvegarde.

**Ensuite**

6. Marquage « su / à revoir » et séance consacrée aux répliques difficiles.
7. Vitesse de lecture et voix différente par personnage.
8. Mode italienne mains libres, avec un silence proportionnel à la longueur de la réplique.
9. Barre de progression par scène et compte à rebours avant la représentation.
10. Fichier « pièce préparée » : une seule personne corrige le découpage, puis l'envoie à la troupe.
11. Notes personnelles, surlignage et modification du texte (retenus pour la première version).
12. Enregistrement de sa propre voix ou de celle d'un partenaire à la place de la synthèse.
13. Mode sombre et taille du texte réglable.
