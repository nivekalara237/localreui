# Local Registry — interface web

React 19 · TypeScript · Vite · Tailwind 4 · react-router 6.

## Démarrage

```bash
nvm use            # Node 26 LTS (.nvmrc)
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run build
npm run lint           # ESLint, zéro avertissement toléré
npm run format:check   # Prettier (npm run format pour corriger)
```

## Configuration

Copier `.env.example` en `.env`.

| Variable | Rôle | Défaut |
|---|---|---|
| `VITE_USE_MOCK` | `true` : données fictives, sans serveur | `false` |
| `REGISTRY_URL` | Serveur de dev uniquement : cible du proxy `/api` → registre. Jamais exposée au navigateur. | `http://localhost:8077` |
| `VITE_API_BASE` | Base de l'API côté navigateur | `/api` |
| `VITE_PUBLIC_URL` | Origine publique du registre, pour les URL absolues des commandes copiées | origine courante + `VITE_API_BASE` |
| `VITE_ENABLE_PUBLISH` | `true` : affiche l'assistant de publication (`/publish`) et le bouton « Publier » de l'en-tête | `false` |
| `VITE_BASE_PATH` | Préfixe de l'interface : pages, fichiers et liens sont servis sous `/<préfixe>/` (`/` pour la racine) | `ui` |

Exemple : `REGISTRY_URL=http://hôte:port npm run dev`.

**Préfixe `/ui/`.** L'interface vit sous `/ui/` (`http://localhost:5173/ui/products/bridge`) ; l'API reste sous `/api`. En production, le serveur web doit renvoyer `dist/index.html` pour toute adresse sous `/ui/` (application monopage) et servir `dist/assets/` sous `/ui/assets/`. Exemple nginx :

```nginx
location /ui/ {
  alias /srv/localreui/dist/;
  try_files $uri $uri/ /ui/index.html;
}
```

Le registre n'envoie pas d'en-têtes CORS : le navigateur passe toujours par `/api`. En production, servir l'interface et l'API sur la même origine (reverse proxy qui retire le préfixe `/api`), ou activer CORS côté registre et mettre l'origine du registre dans `VITE_API_BASE`.

**URL des fichiers.** Sans `--public-url`, le serveur renvoie des chemins depuis sa racine (`/bridge/artifacts/v1.4.2/files/…`). `resolveUrl()` (`src/config.ts`) les préfixe par `VITE_API_BASE` pour les liens, et `absoluteUrl()` en fait des URL absolues pour les commandes. Les URL absolues du serveur sont gardées telles quelles.

## Simuler une panne

```js
localStorage.setItem('lr-simulate', 'down')   // registre indisponible
localStorage.removeItem('lr-simulate')
```

Routes d'aperçu : `/unavailable` (écran 503) et toute URL inconnue (écran 404).

## Structure

```
src/
  api/          types, client HTTP, mock, erreurs typées
  components/
    atoms/      Button, Chip, Icon, OsIcon, ProductLogo, Checkbox, Select, List, Skeleton
    molecules/  CopyButton, CodeBlock, SearchInput, VersionItem, NoteItem,
                ArtifactItem, ProductCard, TabNav, Panel, EmptyState, StatePanel
    organisms/  AppHeader, ProductHeader, VersionList, ReleaseNotes, ArtifactTable,
                ProductAside, ErrorState, Async, Loading
  layouts/      RootLayout, ProductLayout (charge l'index, fournit `useProduct()`)
  pages/        Catalog, Overview, Version, Notes, Artifacts, NotFound, Unavailable
  hooks/        useAsync, useClipboard, useTheme
  lib/          format, commands (génération des commandes CURL), platform (système de l'utilisateur, fichier recommandé)
  styles/       tokens de couleur (clair / sombre) et Tailwind
```

## Conventions

- Puces : deux variantes uniquement, `outline` (contour noir) et `solid` (plein), angles droits, aucune couleur.
- Couleurs via des variables sémantiques (`bg-surface`, `text-muted`, `border-line`…) ; le thème sombre est piloté par la classe `dark` sur `<html>`.
- Police : IBM Plex Sans (interface) et IBM Plex Mono (code, versions, empreintes), servies localement via `@fontsource`.
- Un état de chargement, d'erreur (404 ou indisponible) et de vide existe pour chaque écran de données (`Async`, `EmptyState`).
- Erreurs (SKILLS.md §6) : 404 → message propre au produit ou à la version (`Async notFound=…`) ; réponse 5xx → « Le registre ne répond pas correctement » ; pas de réponse → « Impossible de joindre le registre », avec « Réessayer ». Le statut et l'adresse appelée sont repliés dans « Détails techniques ».
- Accessibilité : lien « Aller au contenu », un titre d'onglet par page (`useDocumentTitle`), contraste AA du texte secondaire et de l'anneau de focus (`--c-subtle`, `--c-focus`) dans les deux thèmes.
- Contenu des publieurs (règle 10) : liens `http`/`https` uniquement, e-mails simples (`src/lib/links.ts`) ; instructions d'installation affichées en texte.

## Correspondance avec l'API

| Écran | Appel |
|---|---|
| Catalogue (recherche, filtres, tri, « charger plus ») | `GET /products/search` : les critères sont dans l'URL du catalogue, avec les mêmes noms que l'API (`?q=…&keyword=…&label=clé=valeur&sort=-updatedAt`) ; pagination par curseur (`next`) |
| Produit (aperçu, versions) | `GET /{product}/index` |
| Page version (`/products/:slug/versions/:version`), Notes, Artefacts | `GET /{product}/releases/{version}` : toujours une version exacte ; `versions/latest` est résolu depuis l'index |

Limites connues du registre : `/products` ne renvoie ni plateformes, ni mots-clés, ni statut déprécié (`/products/search` renvoie mots-clés, labels, licence et déprécié) ; pas de README ni de logo.

## Langues (i18n)

Langues disponibles : `en`, `fr`. Sélecteur EN/FR dans l'en-tête ; choix mémorisé dans `localStorage['lr-lang']`, sinon langue du navigateur (anglais par défaut).

```
src/i18n/
  messages/en.ts   dictionnaire de référence (définit les clés)
  messages/fr.ts   typé sur en.ts : une clé manquante casse le typecheck
  I18nProvider.tsx contexte, interpolation {var}, pluriels, formats date/taille
  useI18n.ts       const { t, plural, formatDate, formatSize, osLabel } = useI18n()
```

Ajouter une langue : créer `messages/xx.ts` (type `Messages`), l'ajouter à `locales` dans `I18nProvider.tsx`, et ses unités dans `lib/format.ts`.

Le contenu fourni par le registre (descriptions, notes de version, instructions d’installation) n'est pas traduit par l'interface.

## Publication (interfaces seulement)

`/publish` (avec `VITE_ENABLE_PUBLISH=true`) : assistant en 4 étapes — produit et version, fiche produit (`registry.yaml` généré depuis un formulaire ou fichier fourni), fichiers, relecture. **Aucune requête d'écriture n'est envoyée** : l'envoi et la publication sont simulés (`src/publish/simulation.ts`), et la relecture affiche les requêtes qu'une vraie publication enverrait.

- Les contrôles du serveur sont refaits avant l'envoi : noms (`[A-Za-z0-9._-]`), fichiers réservés, version déjà publiée, limites de `registry.yaml`, un seul fichier de sommes de contrôle et son contenu comparé aux sha256 calculés dans le navigateur (jusqu'à 512 Mio par fichier).
- Le token d'envoi est gardé dans un état React (`src/publish/token.tsx`) : jamais dans l'URL, le stockage du navigateur ni les journaux ; recharger la page l'oublie.
- Code métier : `src/publish/` (noms, fichiers, `registryYaml`, empreintes) ; écrans : `src/components/publish/`, `src/pages/PublishPage.tsx`.

## Image Docker

```bash
docker build -t localreui .
docker run -p 8080:8080 -e REGISTRY_URL=http://local-registry:8077 localreui
# http://localhost:8080/ui/
```

nginx non privilégié (utilisateur 101, port 8080) : l'interface sous `/ui/`, l'API du registre sous `/api/` (proxy vers `REGISTRY_URL`, sans limite de taille pour les envois), `/healthz` pour les sondes. En-têtes de sécurité, dont une CSP sans script en ligne (le thème est appliqué par `public/theme.js`). Arguments de build : `VITE_BASE_PATH` (défaut `ui`), `VITE_ENABLE_PUBLISH` (défaut `false`).

## CI (GitHub Actions)

| Workflow | Déclencheur | Jobs |
|---|---|---|
| `ci.yml` | push et pull request sur `main`, manuel | Build (`tsc` + Vite), Lint (ESLint), Format check (Prettier), Trivy SCA (dépendances, secrets, mauvaises configurations du dépôt), Trivy image |
| `codeql.yml` | chaque lundi à 06:00 UTC, manuel ; sur `main` uniquement | CodeQL `javascript-typescript` et `actions`, requêtes `security-extended` |

Les scans Trivy échouent sur une faille HIGH ou CRITICAL corrigée en amont, et publient leurs résultats dans l'onglet *Security › Code scanning*. Pour reproduire en local :

```bash
trivy fs --scanners vuln,secret,misconfig --severity HIGH,CRITICAL --ignore-unfixed --skip-dirs node_modules,dist .
docker build --pull -t localreui:ci . && trivy image --scanners vuln,secret --severity HIGH,CRITICAL --ignore-unfixed localreui:ci
```


## Licence

[Apache License 2.0](LICENSE) — voir aussi [NOTICE](NOTICE). L'image Docker embarque `LICENSE`, `NOTICE` et `THIRD-PARTY-LICENSES` (licences de toutes les dépendances de production, générées au build par `scripts/third-party-licenses.mjs`) dans `/usr/share/licenses/localreui/`.
