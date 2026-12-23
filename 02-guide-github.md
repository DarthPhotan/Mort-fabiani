# Guide GitHub pour le projet « Mort à Fabiani »

Ce guide vous permet de publier l'application vous-même. Les noms des boutons sont en anglais, comme dans GitHub ; ils peuvent avoir légèrement changé.

## 1. Les notions de base

| Terme | Signification |
|---|---|
| **Git** | Un outil sur votre Mac qui garde l'historique des versions d'un dossier |
| **GitHub** | Un site qui héberge une copie de ce dossier en ligne |
| **Dépôt** (*repository*) | Le dossier du projet suivi par Git |
| **Commit** | Une photo du projet à un instant donné, avec un message |
| **Push** | Envoyer vos commits du Mac vers GitHub |
| **Pull** | Récupérer depuis GitHub ce qui a changé |
| **Branche** | Une ligne de travail parallèle. Vous n'avez besoin que de `main` |
| **GitHub Pages** | Le service gratuit qui transforme des fichiers du dépôt en site web |

Le cycle à retenir : **modifier → commit → push**. Un commit reste sur votre Mac tant que vous n'avez pas fait push.

## 2. Deux règles avant de commencer

1. **Avec l'offre gratuite, GitHub Pages demande un dépôt public.** Tout ce que vous envoyez est visible par tout le monde.
2. **N'envoyez jamais le texte de la pièce.** Le drame de Victor Hugo est dans le domaine public, mais votre PDF est une *adaptation*, qui peut appartenir à son auteur. Le fichier `.gitignore` de ce dossier exclut déjà les PDF et les sauvegardes. Ne le supprimez pas, et ne copiez pas le texte dans un autre fichier du dépôt.

Un fichier envoyé puis supprimé **reste dans l'historique**. En cas d'erreur, le plus simple est de supprimer le dépôt sur GitHub et de le recréer.

## 3. Créer votre compte

1. Allez sur https://github.com et cliquez sur **Sign up**.
2. Choisissez un nom d'utilisateur : il apparaîtra dans l'adresse de l'application.
3. Activez la double authentification (**Settings → Password and authentication**).
4. Dans **Settings → Emails**, cochez **Keep my email addresses private** et **Block command line pushes that expose my email**. Cela évite de publier votre adresse dans l'historique.

## 4. Installer GitHub Desktop

C'est l'application gratuite officielle, qui évite les lignes de commande.

1. Téléchargez-la sur https://desktop.github.com et glissez-la dans **Applications**.
2. Ouvrez-la et connectez-vous avec **Sign in to GitHub.com**.
3. Dans **Settings → Git**, choisissez l'adresse qui se termine par `@users.noreply.github.com`.

## 5. Transformer le dossier en dépôt

1. Fermez la fenêtre de création si elle est ouverte (**Cancel**).
2. Dans le Finder, renommez le dossier `Mort à Fabiani` en `mort-a-fabiani` (les noms de dépôts évitent les espaces et les accents).
3. Vérifiez dans **GitHub Desktop → Settings → Accounts** que votre compte est connecté.
4. **File → New Repository** :
   - **Name** : `mort-a-fabiani`
   - **Local Path** : cliquez sur **Choose…** et prenez le dossier `Claude Code` (le dossier *parent*).
   - **Initialize with a README** : décoché. **Git Ignore** et **License** : *None*.
5. **Avant de valider**, lisez la ligne du bas. Elle doit finir par `Claude Code/mort-a-fabiani`, avec ce nom une seule fois.
6. **Create Repository**.

## 6. Premier commit et premier push

1. Dans l'onglet **Changes**, vérifiez la liste des fichiers. **Aucun PDF ne doit apparaître.**
2. En bas à gauche, écrivez un message, par exemple `Documents de cadrage`.
3. Cliquez sur **Commit to main**.
4. Cliquez sur **Publish repository**, indiquez le nom `mort-a-fabiani`, **décochez** *Keep this code private*, puis validez.

## 7. Activer GitHub Pages

L'application est dans le sous-dossier `docs/` du projet. Ce nom est imposé par GitHub Pages : ce sera le code de l'application, pas vos documents.

1. Sur github.com, ouvrez le dépôt, puis **Settings → Pages**.
2. **Source** : *Deploy from a branch*.
3. **Branch** : `main`, dossier `/docs`, puis **Save**.
4. Après une à quelques minutes, l'adresse s'affiche : `https://VOTRE-NOM.github.io/mort-a-fabiani/`.

## 8. Publier une mise à jour

1. Claude Code modifie les fichiers.
2. Vous relisez la liste dans **Changes**.
3. Vous écrivez un message, puis **Commit to main**.
4. Vous cliquez sur **Push origin**.
5. Attendez quelques minutes, puis fermez et rouvrez l'application, avec du réseau.

## 9. Installer l'application sur les téléphones

Envoyez l'adresse à la troupe.

- **iPhone** : ouvrez le lien dans Safari, **Partager → Sur l'écran d'accueil**.
- **Android** : ouvrez le lien dans Chrome, menu **⋮ → Installer l'application** (ou *Ajouter à l'écran d'accueil*).

Envoyez ensuite le PDF à vos partenaires en privé. Chacun l'importe dans son application.

## 10. Revenir en arrière

- **Annuler une modification pas encore commitée** : clic droit sur le fichier → **Discard changes** (elle est perdue).
- **Annuler un commit déjà envoyé** : onglet **History**, clic droit → **Revert changes in commit**, puis **Push origin**.

## 11. En cas de problème

| Symptôme | Piste |
|---|---|
| Page « 404 » | Attendre ; vérifier la branche `main`, le dossier `/docs` et la présence de `docs/index.html` |
| L'ancienne version s'affiche | Fermer complètement l'application et la rouvrir |
| Un PDF apparaît dans **Changes** | Ne pas commiter ; vérifier que `.gitignore` est présent |
| Push refusé à cause de l'e-mail | Choisir l'adresse `noreply` (étape 4.3) puis refaire le commit |

## 12. Pour aller plus loin

- https://docs.github.com/fr/get-started
- https://docs.github.com/fr/desktop
- https://docs.github.com/fr/pages

Les équivalents en ligne de commande, pour information :

```bash
git status
git add -A
git commit -m "Mon message"
git push
```
