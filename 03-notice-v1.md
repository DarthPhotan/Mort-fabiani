# Version 1 : notice et vérifications

## Utilisation

1. **Importer un PDF**, puis ouvrir la pièce.
2. Choisir son **Rôle** et activer **Masquer** (bouton avec un œil).
3. Sur une réplique masquée : toucher le rideau pour tout voir, ou **💡 Indice** (premier mot, puis premières lettres). Les indices se désactivent dans les réglages.
4. Une fois la réplique révélée : **✓ Su** ou **↻ À revoir**. Sans masquage, ces boutons sont dans le menu ⋯. Le filtre « À revoir » n’affiche que les difficiles, avec leur signal.
5. **⋯** : surligner en quatre couleurs, lire à partir d'ici, modifier ou annoter.
6. **🔍** : chercher un mot (sans se soucier des accents).
7. **Lecture vocale** lit les autres rôles et s'arrête à votre tour ; **Reprendre** continue. **⏭ Passer** saute la réplique en cours de lecture.
8. Onglet **Objectifs** : date de représentation, objectif de la semaine, progression.
9. **⚙️** : taille du texte, indices, voix, personnages et sauvegarde.

La **sauvegarde** (⚙️ → Sauvegarder dans un fichier) contient le texte, vos notes et votre progression : gardez-la pour vous et ne la mettez pas sur GitHub.

## Voix

Le ton suit la ponctuation et les indications de jeu (bas, avec colère, en pleurant…). Cela reste une voix de synthèse. Par défaut, tous les personnages utilisent la voix Amélie (avec de légères différences de hauteur), si l'appareil la possède. Dans **⚙️**, choisissez et écoutez une autre voix pour chaque personnage.

De meilleures voix gratuites peuvent se télécharger (noms des menus susceptibles de varier) :

- **Mac** : Réglages Système → Accessibilité → Contenu énoncé → Voix du système → Gérer les voix → Français.
- **iPhone** : Réglages → Accessibilité → Contenu énoncé → Voix → Français.
- **Android** : Réglages → Synthèse vocale → installer les données vocales françaises.

Selon le navigateur, une voix téléchargée peut ne pas apparaître dans la liste.

## Essayer sur votre Mac

**Double-cliquez sur `Lancer.command`** : l'application s'ouvre dans votre navigateur. Laissez la fenêtre du Terminal ouverte, et fermez-la pour arrêter. N'ouvrez pas `index.html` directement : l'import ne fonctionnerait pas.

Équivalent en ligne de commande, **depuis le dossier `Mort à Fabiani`**, puis ouvrir http://localhost:8000 :

```bash
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Pour essayer sur les téléphones, publiez avec [02-guide-github.md](02-guide-github.md).

## Vérifié (dans un navigateur sur Mac, au format mobile)

- Marie Tudor : titre, 3 journées, 22 scènes, 460 répliques, Melchior regroupé avec le Chancelier.
- Masquage (bandeau et premières lettres), Mes scènes, arrêt de la lecture sur votre réplique, note, import, ouverture hors connexion.
- Test automatique du découpage : `node tests/test-parser.mjs`.

## Pas encore vérifié

- Sur un vrai iPhone et un vrai Android, en particulier l'installation et **les voix**.
- Le son lui-même : je ne peux pas l'entendre.
- Une autre pièce que Marie Tudor. Les PDF scannés ne sont pas pris en charge.

## Pas dans cette version

Marquage « su / à revoir », barre de progression, mode mains libres, enregistrement de voix réelles.
