# localreui

[![Build](https://github.com/nivekalara237/localreui/actions/workflows/build.yml/badge.svg?branch=main)](https://github.com/nivekalara237/localreui/actions/workflows/build.yml)
[![CodeQL](https://github.com/nivekalara237/localreui/actions/workflows/codeql.yml/badge.svg?branch=main)](https://github.com/nivekalara237/localreui/actions/workflows/codeql.yml)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![Node 26 LTS](https://img.shields.io/badge/node-26%20LTS-339933.svg?logo=node.js&logoColor=white)](.nvmrc)

L'interface web de [Local Registry](https://github.com/nivekalara237/local-registry), le registre interne où les équipes publient les versions de leurs produits.

Elle permet de :

- **trouver un produit** dans le catalogue, avec une recherche et des filtres (mots-clés, labels, propriétaire, licence…) ;
- **choisir la bonne version** : la dernière version est mise en avant, et les pré-versions et versions dépréciées sont signalées ;
- **télécharger le bon fichier** : celui qui correspond à votre système est proposé en premier, avec son empreinte et les commandes pour le vérifier ;
- **lire les notes de version et les instructions d'installation**.

L'interface est disponible en français et en anglais, en thème clair ou sombre.

## Prérequis

- **Node.js 26 LTS** (version indiquée dans `.nvmrc`)
- **Un serveur Local Registry** joignable, par exemple sur `http://localhost:8077`. Pour essayer sans serveur, un mode démonstration fournit des données fictives.
- **Docker**, seulement pour lancer l'image prête à l'emploi.

## Installation et utilisation

### En local

```bash
nvm use        # Node 26
npm install
cp .env.example .env
npm run dev
```

Ouvrez ensuite http://localhost:5173/ui/.

Pour essayer sans serveur, mettez `VITE_USE_MOCK=true` dans `.env`.

### Avec Docker

```bash
docker build -t localreui .
docker run -p 8080:8080 -e REGISTRY_URL=http://local-registry:8077 localreui
```

Ouvrez ensuite http://localhost:8080/ui/.

## Connexion au serveur

L'interface ne parle jamais directement au registre : elle passe par l'adresse `/api`, qui redirige vers lui. L'interface et le registre partagent ainsi la même adresse, et le registre n'a besoin d'aucune configuration supplémentaire.

Il suffit d'indiquer où se trouve le registre, avec la variable `REGISTRY_URL` :

| Où | Comment |
| --- | --- |
| En local | dans `.env` : `REGISTRY_URL=http://localhost:8077` |
| Avec Docker | à l'exécution : `-e REGISTRY_URL=http://mon-registre:8077` |

Les autres réglages utiles, tous facultatifs :

| Variable | Rôle | Par défaut |
| --- | --- | --- |
| `VITE_USE_MOCK` | `true` pour utiliser des données fictives, sans serveur | `false` |
| `VITE_BASE_PATH` | Préfixe des adresses de l'interface | `ui` |
| `VITE_ENABLE_PUBLISH` | `true` pour afficher l'assistant « Publier une version » (aperçu : rien n'est encore envoyé au registre) | `false` |

La consultation ne demande aucun compte : le registre n'exige un token que pour publier.

## Licence

Distribué sous [licence Apache 2.0](LICENSE). Voir aussi le fichier [NOTICE](NOTICE).
