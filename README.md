# Slopstagram

**Your Instagram story feed, archived and analysed on your own machine.**

Instagram stories vanish after 24 hours. Slopstagram collects the stories of the accounts you
follow into a rolling feed you can browse by day. It caches their images and music, reads them
with local vision models, and lets you explore the places and people they tag, or ask an
Assistant about them. No cloud AI: OCR runs on Apple Vision, every model runs in Ollama, and
everything lives in a local SQLite database.

[![Check](https://github.com/adrienZ/slopstagram/actions/workflows/check.yml/badge.svg)](https://github.com/adrienZ/slopstagram/actions/workflows/check.yml)
[![SonarQube Cloud Quality Gate](https://sonarcloud.io/api/project_badges/measure?project=adrienZ_slopstagram&metric=alert_status)](https://sonarcloud.io/summary/overall?id=adrienZ_slopstagram)
![Node.js 26+](https://img.shields.io/badge/node-%E2%89%A526-339933?logo=nodedotjs&logoColor=white)
![Local AI with Ollama](https://img.shields.io/badge/AI-local%20with%20Ollama-000000?logo=ollama&logoColor=white)

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Story feed</strong><br />
      <img width="1440" height="900" alt="The story feed, browsable day by day" src="https://github.com/user-attachments/assets/0ac3e45c-ac81-4c1e-ae41-fecf802dfbea" />
    </td>
    <td width="50%" valign="top">
      <strong>Story details</strong><br />
      <img width="1440" height="900" alt="A story with its stickers, OCR and vision analysis" src="https://github.com/user-attachments/assets/63341a52-00f5-45c6-a274-6130e75884d1" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Account timeline</strong><br />
      <img width="1440" height="900" alt="An account timeline with its stickers" src="https://github.com/user-attachments/assets/081e3b6e-c2cb-4a03-aeca-b75796e62785" />
    </td>
    <td width="50%" valign="top">
      <strong>Chat Assistant</strong><br />
      <img width="1440" height="900" alt="The chat Assistant answering with a tool call" src="https://github.com/user-attachments/assets/6bca49ea-ab26-434f-9578-59780a0f4278" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Places map</strong><br />
      <img width="1440" height="900" alt="Tagged places on a map" src="https://github.com/user-attachments/assets/9d43e67f-6f9a-4c9b-85e6-7c78daf0c5c3" />
    </td>
    <td width="50%" valign="top">
      <strong>Mention graph</strong><br />
      <img width="1440" height="900" alt="Who mentions whom" src="https://github.com/user-attachments/assets/889961d0-aec0-4810-8b8e-13aa8daf3dd9" />
    </td>
  </tr>
</table>

## Features

- 📅 **Story feed**: every story, grouped by account, browsable day by day.
- 🎵 **Stickers decoded**: mentions, hashtags, links, places and playable music.
- 👤 **Account timelines**: all the stories an account has posted.
- 🗺️ **Places map**: every tagged place on a map, with its stories.
- 🕸️ **Mention graph**: who mentions whom, filterable by account.
- 👁️ **Local vision**: OCR, image analysis and a daily summary per account.
- 💬 **Chat Assistant**: ask about your feed, answered by a local model with tools.
- ⏰ **Hourly refresh**: new stories fetched while the app runs.
- 👥 **Several accounts**: one Instagram account per data folder, each with its own database, media, queue and login.

The interface is in French.

## How it works

Each fetch run, started by `npm run create:report` or by the hourly job, runs the report
pipeline. The TanStack Start server renders every page from SQLite and the local media store.
On startup, its Nitro plugin launches the bunqueue server and schedules the hourly job that
runs the report pipeline again.

```mermaid
flowchart TD
    cli["npm run create:report"] --> pipeline
    bunqueue["bunqueue server<br/>hourly warm-cache job"] --> pipeline
    instagram[("Instagram")] <-->|"authenticated Playwright session"| pipeline

    subgraph pipeline["Report pipeline"]
        direction TB
        stories["Fetch story metadata"] --> places["Look up tagged places"]
        places --> audio["Cache music audio and artwork"]
        audio --> images["Cache story images"]
        images --> ocr["Apple OCR<br/>(macOS only)"]
        ocr --> vision["Vision analysis<br/>(Ollama)"]
        vision --> summaries["User summaries<br/>(Ollama)"]
    end

    pipeline --> sqlite[("SQLite")]
    pipeline --> media[("Media store<br/>images, audio, avatars")]
    sqlite --> start["TanStack Start<br/>on Nitro"]
    media --> start
    start -.->|"starts the server and<br/>schedules the job"| bunqueue

    start --> report["/report<br/>story feed"]
    start --> users["/users/$username<br/>account timeline"]
    start --> mapPage["/map<br/>tagged places"]
    start --> graphPage["/graph<br/>mention graph"]
    start --> chat["/chat<br/>Assistant"]
    chat --> api["/api/chat"]
    start --> mcp["/api/mcp<br/>MCP server"]
    api --> tools["Assistant tools<br/>(read-only)"]
    mcp --> tools
```

## Privacy and disclaimer

Slopstagram is a personal project, not affiliated with Instagram or Meta. It reads the
stories your own logged-in account can see, through a browser session you open yourself.
Automated access may break Instagram's terms of use: use it at your own risk, on your own
account.

Everything it collects stays in `./data`: the SQLite database, cached media and the browser
profile. Story images and text go only to Apple Vision and Ollama, both running on your
machine. Tests and evals use synthetic data only, and a test fails if the name of an account
you follow appears in the source.

## Prerequisites

Install [Node.js](https://nodejs.org/) 26 or newer. The application runs on Node.js,
but its standalone [bunqueue](https://bunqueue.dev/) server still requires
[Bun](https://bun.sh/) 1.4.4 or newer.

Install [Ollama](https://ollama.com/).

Install the Chromium build used by Playwright:

```bash
npx playwright install chromium
```

Install the vision model on every platform:

```bash
ollama pull minicpm-v4.6:latest
```

Then install the user-summary model for your platform.

On an Apple Silicon Mac:

```bash
ollama pull qwen3.5:0.8b-mlx
```

On Windows, Linux, or an Intel Mac:

```bash
ollama pull qwen3.5:0.8b
```

The application selects the matching model automatically. The MLX variant is optimized for
Apple Silicon and is not available on Windows; the standard variant is the portable fallback.

## Setup

```bash
npm install
```

Authenticate in a persistent Playwright session:

```bash
npm run auth
```

Complete the Instagram login in the opened browser, then close the browser.

## Usage

Create report:

```bash
npm run create:report
```

View reports:

```bash
npm run dev
```

Open <http://localhost:5173/>. While the server runs, it fetches new stories every hour.

### Several accounts

Everything an account owns lives in one data folder: its database, cached media, bunqueue queue,
backups and Playwright login. `SLOPSTAGRAM_DATA_DIR` picks the folder, `data/default` when unset.
Set it on every command to work on another account:

```bash
SLOPSTAGRAM_DATA_DIR=data/work npm run auth
SLOPSTAGRAM_DATA_DIR=data/work npm run create:report
SLOPSTAGRAM_DATA_DIR=data/work npm run dev
```

The first run creates the folder. Accounts never share stories, media or logins.

## MCP server

The tools the chat Assistant reads your data with are also served over
[MCP](https://modelcontextprotocol.io) at `http://localhost:5173/api/mcp`.

With the dev server running, add it to Claude Code:

```bash
claude mcp add --transport http slopstagram http://localhost:5173/api/mcp
```

| Tool                     | Reads                                                         |
| ------------------------ | ------------------------------------------------------------- |
| `listAccounts`           | Every account whose stories are collected                     |
| `searchAccounts`         | Accounts whose username or full name contains a query         |
| `getFeedUserSummaries`   | The summary of what accounts published in the last 24 hours   |
| `listMentionConnections` | Who mentioned whom in stories, of one person or of everyone   |
| `getMentionConnection`   | The mentions between two people, with their source stories    |
| `searchMentionPeople`    | People at either end of a mention whose name contains a query |
| `listTaggedPlaces`       | The places accounts tagged on their stories                   |
| `searchTaggedPlaces`     | Places whose name, address or category contains a query       |
| `getTaggedPlace`         | One place with its owners and latest stories                  |

## Development

Cached media, the SQLite database, the queue, and the Playwright profile are stored in
`./data/default`, or in the folder `SLOPSTAGRAM_DATA_DIR` names.
Database migrations are applied automatically when the Nitro server starts; scripts expect
an initialized database. After changing an entity schema, generate a migration with:

```bash
npm run db:generate
```

Validate a change (lint, typecheck, deadcode, tests):

```bash
npm run check
```

Run the assistant evals:

```bash
npm run eval
```

### Matt Pocock's engineering skills

This repository is configured for Matt Pocock's engineering skills, pinned in
`skills-lock.json` and installed by `npm install`. The
[agent instructions](./AGENTS.md#agent-skills) point to the repository conventions:

- [Issue tracker](./docs/agents/issue-tracker.md): GitHub Issues in `adrienZ/slopstagram`.
- [Triage labels](./docs/agents/triage-labels.md): `needs-triage`, `needs-info`,
  `ready-for-agent`, `ready-for-human`, and `wontfix`.
- [Domain docs](./docs/agents/domain.md): a root `GLOSSARY.md` and `docs/adr/`, created
  as terminology and decisions are resolved.

Edit `docs/agents/*.md` directly to update these conventions. Re-running
`/setup-matt-pocock-skills` is only needed to switch issue trackers or restart setup.

## Runtime rationale

The Nitro application and scripts run on Node.js. Bun is retained only for the
standalone bunqueue server. See [RATIONALE.md](./RATIONALE.md) for details.
