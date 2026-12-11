# Local Registry — interface web

React 19 · TypeScript · Vite · Tailwind 4 · react-router 6.

## Démarrage

```bash
npm install
npm run dev        # http://localhost:5173
npm run typecheck
npm run build
```

## Configuration

| Variable | Rôle | Défaut |
|---|---|---|
| `VITE_USE_MOCK` | `true` : données fictives, sans serveur | `true` (`.env`) |
| `VITE_REGISTRY_URL` | Base de l'API côté navigateur | `/api` |
| `VITE_PUBLIC_URL` | Base des URL absolues dans les commandes CURL | origine courante |
| `REGISTRY_URL` | Cible du proxy de dev (`/api` → registre) | `http://localhost:8077` |

Pour utiliser le vrai registre : `VITE_USE_MOCK=false` et `REGISTRY_URL=http://hôte:port npm run dev`.
En production, servir l'interface et l'API sur la même origine, ou activer CORS côté registre.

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
    molecules/  CopyButton, CodeBlock, SearchInput, MarkdownViewer, VersionItem, NoteItem,
                ArtifactItem, ProductCard, TabNav, Panel, EmptyState, StatePanel
    organisms/  AppHeader, ProductHeader, VersionList, ReleaseNotes, ArtifactTable,
                ProductAside, ErrorState, Async, Loading
  layouts/      RootLayout, ProductLayout (charge l'index, fournit `useProduct()`)
  pages/        Catalog, Overview, Notes, Artifacts, NotFound, Unavailable
  hooks/        useAsync, useClipboard, useTheme
  lib/          format, commands (génération des commandes CURL)
  styles/       tokens de couleur (clair / sombre) et Tailwind
```

## Conventions

- Puces : deux variantes uniquement, `outline` (contour noir) et `solid` (plein), angles droits, aucune couleur.
- Couleurs via des variables sémantiques (`bg-surface`, `text-muted`, `border-line`…) ; le thème sombre est piloté par la classe `dark` sur `<html>`.
- Police : IBM Plex Sans (interface) et IBM Plex Mono (code, versions, empreintes), servies localement via `@fontsource`.
- Un état de chargement, d'erreur (404 ou indisponible) et de vide existe pour chaque écran de données (`Async`, `EmptyState`).

## Correspondance avec l'API

| Écran | Appel |
|---|---|
| Catalogue | `GET /products` |
| Produit (aperçu, versions) | `GET /{product}/index` |
| Notes / Artefacts | `GET /{product}/releases/{version}` |

Limites connues du registre : `/products` ne renvoie pas encore plateformes, mots-clés ni statut obsolète ; pas de README ni de logo ; URL d'artefacts relatives sans `--public-url`.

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

Le contenu fourni par le registre (descriptions, README, notes de version) n'est pas traduit par l'interface.
