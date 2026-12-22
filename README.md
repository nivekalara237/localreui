# localreui

[![Build](https://github.com/nivekalara237/localreui/actions/workflows/build.yml/badge.svg?branch=master)](https://github.com/nivekalara237/localreui/actions/workflows/build.yml)
[![CodeQL](https://github.com/nivekalara237/localreui/actions/workflows/codeql.yml/badge.svg?branch=master)](https://github.com/nivekalara237/localreui/actions/workflows/codeql.yml)
[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![Node 26 LTS](https://img.shields.io/badge/node-26%20LTS-339933.svg?logo=node.js&logoColor=white)](.nvmrc)

The web interface of [Local Registry](https://github.com/nivekalara237/local-registry), the internal registry where teams publish the versions of their products.

With it you can:

- **find a product** in the catalog, with a search and filters (keywords, labels, owner, license…);
- **pick the right version**: the latest version is highlighted, and pre-releases and deprecated versions are flagged;
- **download the right file**: the one that matches your system comes first, with its checksum and the commands to verify it;
- **read the release notes and the installation instructions**.

The interface is available in English and French, with a light and a dark theme.

## Requirements

- **Node.js 26 LTS** (the version set in `.nvmrc`)
- **A Local Registry server** you can reach, for example at `http://localhost:8077`. To try the interface without a server, a demo mode provides sample data.
- **Docker**, only to run the ready-made image.

## Install and use

### Locally

```bash
nvm use        # Node 26
npm install
cp .env.example .env
npm run dev
```

Then open http://localhost:5173/ui/.

To try it without a server, set `VITE_USE_MOCK=true` in `.env`.

### With Docker

```bash
docker build -t localreui .
docker run -p 8080:8080 -e REGISTRY_URL=http://local-registry:8077 localreui
```

Then open http://localhost:8080/ui/.

## Connecting to the server

The interface never talks to the registry directly: it goes through the `/api` address, which forwards to it. The interface and the registry thus share the same address, and the registry needs no extra setup.

You only need to say where the registry is, with the `REGISTRY_URL` variable:

| Where       | How                                                    |
|-------------|--------------------------------------------------------|
| Locally     | in `.env`: `REGISTRY_URL=http://localhost:8077`        |
| With Docker | at run time: `-e REGISTRY_URL=http://my-registry:8077` |

Other useful settings, all optional:

| Variable         | Purpose                                     | Default |
|------------------|---------------------------------------------|---------|
| `VITE_USE_MOCK`  | `true` to use sample data, without a server | `false` |
| `VITE_BASE_PATH` | Prefix of the interface addresses           | `ui`    |

By default, browsing needs no account: the registry asks for credentials only to publish.

### Protected reads

When the registry runs with `--anonymous-read=false`, every read needs credentials. The interface notices it on the first refused read (401) and asks you to sign in, with a user and password (Basic) or a token (Bearer), as the registry announces. The credentials are checked with `GET /whoami` before being kept. A user and password are kept in the tab's `sessionStorage`, so reloading the page keeps you signed in; closing the tab or signing out forgets them. A token stays in memory only (it is usually the upload token, which never goes to the browser storage): reloading the page asks for it again. Credentials never go in a cookie or a URL.

Downloads then go through the browser with your credentials. Files above 512 MB are too large for that: the interface shows a `curl` command instead, which asks for your password itself.

Use `https` when the registry is on another machine: over `http`, the password crosses the network in clear text, and the sign-in screen warns about it.

To try it without a server, set `VITE_USE_MOCK=true` and, in the browser console, `localStorage.setItem('lr-simulate', 'auth')`, then sign in as `alice` / `password` or with the token `demo-token`.

Unit tests: `npm test`.

### Embedded in Local Registry

Local Registry can serve this interface itself, on its own port (`3000` by default), next to the API. The interface is then served at the root, and reads the address of the API from `/config.json` when it starts. Nothing to set up on this side.


> [!NOTE]
> **Transparency: this project was largely developed by an AI.** Much of the code, configuration and documentation was written by an AI assistant ([Claude Code](https://claude.com/claude-code), by Anthropic). The author defined the needs and the business rules, steered the work and approved each step. If you find a mistake, please open an issue.

## License

Distributed under the [Apache License 2.0](LICENSE). See also the [NOTICE](NOTICE) file.
