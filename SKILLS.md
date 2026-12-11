---
name: local-registry-ui
description: Business rules for building the local-registry web interface (catalogue, product, version, downloads). Use it for any screen that shows products, versions or files of a local-registry server. It covers the domain, not the components.
---

# Interface web de local-registry

Brouillon à valider. Ce skill décrit **le métier** : ce que l'interface montre, avec quels mots, et quelles règles elle respecte. Il ne choisit ni le framework, ni la bibliothèque de composants, ni la structure du code : ces choix se font avec l'agent qui écrit le frontend.

## 1. Le produit en une phrase

local-registry est un registre interne de livraisons : des équipes y **publient** les versions de leurs produits (binaires, archives, paquets, scripts SQL, modèles…), et d'autres personnes ou des machines les **trouvent**, les **vérifient** et les **téléchargent**.

L'interface sert d'abord à **trouver et télécharger la bonne version en confiance**.

## 2. Pour qui

| Utilisateur | Ce qu'il veut faire | Niveau technique |
| --- | --- | --- |
| Consommateur | Trouver un produit, prendre la dernière version pour son système, la télécharger, vérifier son empreinte | Varié : du développeur au chef de projet |
| Exploitant / ops | Savoir ce qui est publié, quand et par quel token, ce qui est déprécié ou corrige une faille | Technique |
| Publieur | Vérifier que sa version est bien en ligne et correcte | Développeur |

Règle : un non-développeur doit comprendre chaque écran sans connaître l'API. Les termes techniques (sha256, prerelease…) sont accompagnés d'une explication courte.

## 3. Vocabulaire

On utilise ces mots, toujours les mêmes, à l'écran comme dans le code :

| Terme affiché | Sens | Source |
| --- | --- | --- |
| **Produit** | Ce qu'une équipe livre et versionne (`bridge`) | `product`, `displayName` |
| **Version** | Une livraison publiée, **immuable** (`v1.4.2`) | `version`, `tag` |
| **Dernière version** | La version désignée comme courante par le publieur | `latest` |
| **Fichier** / **artefact** | Un fichier téléchargeable d'une version | `artifacts[]` |
| **Empreinte (sha256)** | Le code qui prouve que le fichier n'a pas été modifié | `sha256` |
| **Notes de version** | La liste des changements, par type | `changes[]` |
| **Fiche produit** | Nom, description, propriétaires, liens, licence | `registry.yaml` → `index.json` |
| **Pré-version** | Version de test, pas pour la production | `prerelease` |
| **Dépréciée** | Version à ne plus utiliser | `deprecated` |
| **Correctif de sécurité** | La version corrige au moins une faille | `securityUpdates` |

Le glossaire complet est dans `website/docs/glossary.md`. On ne montre jamais les mots internes du serveur (staging, session, layout, purge) aux consommateurs.

## 4. Écrans attendus (périmètre de base)

### 4.1 Catalogue

- Liste des produits : nom affiché, description, dernière version, date de mise à jour.
- Recherche et filtres : texte libre, mot-clé, label `clé=valeur`, propriétaire, licence, déprécié, pré-version, publié depuis, tri. On utilise `GET /products/search` avec **pagination par curseur** (`next`) ; il n'y a pas de numéro de page.
- Registre vide : un message clair, pas une erreur.

### 4.2 Page produit

- La fiche : description, propriétaires, liens, licence, mots-clés, labels, instructions d'installation (`install`, à afficher comme du texte copiable, **jamais exécuté ni interprété en HTML**).
- La dernière version en évidence, ou « aucune version désignée » si `latest` vaut `null`.
- La liste des versions, avec leurs badges : dernière, pré-version, dépréciée, correctif de sécurité.
- Source : `GET /{product}/index`.

### 4.3 Page version

- En-tête : version, date de publication, commit, tag précédent, badges.
- Notes de version, groupées par type : ajouté, modifié, déprécié, retiré, corrigé, sécurité. Le type sécurité est mis en avant.
- Fichiers : nom, type (archive, binaire, paquet, fichier, source), système et architecture quand ils existent, taille lisible, empreinte copiable, lien de téléchargement.
- Pièces jointes de chaque fichier (SBOM, signature, certificat) et fichier de sommes de contrôle, quand ils existent.
- Source : `GET /{product}/releases/{version}`.

### 4.4 Choisir le bon fichier

- Proposer en premier le fichier qui correspond au système de l'utilisateur quand c'est possible, sans cacher les autres.
- Les fichiers sans système ni architecture (SQL, documents, modèles) sont listés normalement.

## 5. Règles métier à respecter

1. **Une version publiée ne change jamais.** Pas d'action « modifier » ou « supprimer » sur une version.
2. **La dernière version est un choix du publieur, pas un calcul.** Ne jamais la déduire du plus grand numéro. Afficher `latest` tel que le serveur le donne.
3. **Les téléchargements visent une version exacte.** `latest` n'est pas accepté dans l'URL d'un fichier : on résout d'abord la dernière version via `release.json`, puis on utilise les `url` qu'il fournit.
4. **Les URL de téléchargement viennent du serveur.** On utilise le champ `url` des documents, qui peut être relatif ou absolu (`--public-url`). On ne reconstruit pas les URL à la main.
5. **Une pré-version ou une version dépréciée ne doit jamais être présentée comme le choix par défaut** sans un avertissement visible.
6. **Lecture sans compte.** Les routes de lecture n'ont pas besoin de token. L'interface de base n'en demande aucun.
7. **Le token d'envoi n'apparaît jamais** dans l'interface, les URL, les logs ou le stockage du navigateur. `publishedBy` est un identifiant de token (12 caractères), pas un nom de personne : on l'affiche comme tel.
8. **Gros fichiers.** Les téléchargements acceptent les plages (`Range`). Pour un très gros fichier, on laisse le navigateur télécharger (lien direct) et on recommande `localrectl` dans l'aide.
9. **Données fraîches.** Le serveur ne met rien en cache : une version publiée est visible aussitôt. L'interface ne garde pas de cache plus long que nécessaire.
10. **Contenu non fiable.** Descriptions, notes de version, liens et instructions d'installation sont écrits par les publieurs : on les affiche comme du texte, et on n'ouvre que des liens `http`/`https`.

## 6. Erreurs, en langage clair

| Réponse serveur | Message pour l'utilisateur |
| --- | --- |
| `404` produit ou version | « Ce produit (ou cette version) n'existe pas, ou n'a pas encore été publié. » |
| `404` sur `latest` | « Aucune version n'est désignée comme dernière pour ce produit. » |
| `400` recherche | Montrer le champ en cause : le message du serveur liste les paramètres invalides. |
| `500` | « Le registre ne répond pas correctement. Réessayez plus tard. » Le serveur ne donne pas de détail, et on n'en invente pas. |
| Réseau coupé | « Impossible de joindre le registre. » avec un bouton pour réessayer. |

Le corps d'erreur JSON est `{"error": "…"}`. La liste complète est dans `website/docs/reference/errors.md`.

## 7. Langues et formats

- Interface en anglais et en français, comme la documentation.
- Dates affichées dans le fuseau et la langue de l'utilisateur ; le serveur les envoie en UTC (RFC 3339).
- Tailles en unités lisibles (Ko, Mo, Go), avec le nombre exact d'octets au survol ou dans le détail.
- Empreintes : affichage tronqué, copie de la valeur complète.

## 8. Hors périmètre de cette base

À décider plus tard, avec l'utilisateur :

- publier ou envoyer des fichiers depuis l'interface (cela demande le token) ;
- changer la dernière version (il n'y a pas d'API pour cela aujourd'hui) ;
- l'administration : quotas, audit log, purge ;
- les versions anciennes sans `release.json`, visibles uniquement par les routes legacy.

## 9. Points à trancher avec l'agent frontend

- **Hébergement** : le serveur n'envoie pas d'en-têtes CORS. L'interface doit donc être servie depuis la même origine que l'API (par le serveur ou derrière le même reverse proxy), ou il faudra ajouter CORS au serveur. Cette décision revient à l'utilisateur.
- Framework, composants, style, tests : à définir.

## 10. Références dans le dépôt

- Routes : `website/docs/reference/api/index.md`, `products.md`, `artifacts.md`, `downloads.md`
- Documents : `website/docs/reference/release-json.md`, `index-json.md`
- Concepts : `website/docs/concepts/latest.md`, `products-and-versions.md`, `integrity.md`
- Spécification : `SPEC.md`
- Erreurs : `website/docs/reference/errors.md`
