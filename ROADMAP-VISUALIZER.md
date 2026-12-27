# Roadmap: a visualizer in the desktop app

LazyStack Pocket has a **Build** page. It shows your stack as parts and links on a canvas, lets you change it there, and tells you how much it can carry, how quickly it answers and what it costs. This is the plan to bring that page to the desktop app.

**Status:** Phases 1 to 6 implemented on `planner-shared-engine`. The roadmap for everything else is [docs/ROADMAP.md](docs/ROADMAP.md).

## The result

A new page, **Canvas**, in the Build group of the sidebar:

```text
+-------------+--------------------------------------------+-------------------+
| Start       |   REST + Socket.IO                         | API (Express)     |
| Build       |   Users, Manila              146/s         |                   |
|   Apps      |     |                                      | 18% busy          |
|   Databases |   Cloudflare                 keeps 20%     | 4.2K connections  |
|   Gateway   |     |                                      |                   |
|   Structure |   API                        18% busy      | Copies      - 1 + |
|   Canvas    |     |          \                           | Cores       - 1 + |
| Review      |   PostgreSQL   Redis                       | Runs on   Hetzner |
|   ...       +--------------------------------------------+ City    Singapore |
|             | 824/s  p50 78 ms  p95 149 ms  p99 195 ms   | Links ...         |
+-------------+--------------------------------------------+-------------------+
```

- Your apps, databases and gateway, with the load on each.
- Around them, what Pocket has: your own groups of users with their protocols, networks, conditions such as a sale day, CDNs and other services, hosts and cities.
- p50, p95 and p99, every step of a request, cost, uptime and tips.
- A change on the canvas changes the project, and the other way round.

The **Diagram** page stays. It shows ports, networks and how Docker connects things. The canvas shows load and time.

## What is there today

| | Pocket, in `mobile/src` | Desktop app, in `src` |
| --- | --- | --- |
| Calculations | `engine`, `spread`, `journey`, `analysis`, `outlook` and their data. They need no browser and compile with the desktop app's settings as they are. | None |
| Canvas | `builder/Canvas.tsx`: move, zoom, link, keyboard | `components/diagram/`: a drawing you cannot change |
| The stack | `Stack`: parts, links, traffic and hosts | `ProjectSettings`: folders, ports and variables, saved as `lazystack.json` |
| Undo and saving | `builder/store.ts` | `state/useStack.ts` |
| Hosting | 90 hosts with prices and cities | 11 kinds of hosting, as advice |
| Languages | English | English and Simplified Chinese |

## Rules

1. **One engine for both apps.** The same files, so the phone and the desktop never show different numbers for the same stack.
2. **The project is the only source.** Turning a project into a Pocket stack and back loses folder names and route prefixes every time, and often ports and connections (tried with all 8 presets). So the canvas edits the project itself and never a copy of it.
3. **Everything else goes into an optional `plan`.** Users, hosts, cities, positions and goals are saved as `plan` in `lazystack.json`. It holds no passwords or variable values, and it changes no other generated file.
4. **Nothing to set up.** No server, no account, no `.env`. It works offline.
5. **Estimates say that they are estimates**, with the same labels as in Pocket: Measured, Published, Borrowed, Assumed.
6. **Black, white and grey**, with amber for busy and red for full.

## Phase 1: one engine

- [x] Move `engine`, `spread`, `journey`, `analysis`, `outlook` and `format` to `src/planner/`, with the data they read: `bench.json`, `databases`, `environment`, `frameworks`, `hosts`, `places`, `planning`, `protocols`, `runtimes` and `services`. Histories, guides and starters stay in Pocket.
- [x] Split `mobile/src/builder/store.ts`. What takes a stack and gives one back (`check`, `autoLink`, `arrange`, adding a part, networks, numbers of users) becomes `src/planner/model.ts`. The current stack, undo, notices and saving stay in Pocket.
- [x] Point Pocket's imports and `mobile/scripts/bench.mjs` to the new folder.

**Done when** Pocket looks and works as before, and `npm run mobile:test` passes with only its imports changed.

## Phase 2: see the project

- [x] `src/planner/fromProject.ts` makes the parts and links from `ProjectSettings`. A part has the id of its app or database, so it keeps its place when it gets another name. Give databases from old blueprints an id when they are opened.
- [x] Links between apps come from `connections`, and links to databases from `getAppDatabases()`, with cloud databases and SQLite included. In a centralized layout every app may use every database, so draw only those from backends at first.
- [x] Free the canvas from Pocket's store. It gets a stack and a function for changes, and both apps use the same component, with its styles in a file of their own.
- [x] `arrange()` puts three parts in a row, because a phone is narrow. Let it take the width.
- [x] Use the 175 logos of Pocket (0.8 MB) in the desktop app too. Its framework icons are loaded from the internet today.
- [x] Add the page to `src/navigation.ts` and `src/App.tsx`, after Structure. The Alt+number shortcuts of later pages move by one.
- [x] Traffic and the main numbers below the canvas, details of the chosen part on the right.

**Done when** each preset shows the same parts and numbers as in Pocket, looking at the page changes nothing in `lazystack.json`, and it works in both themes in the smallest window (1080 x 700).

## Phase 3: plan around it

- [x] Add `plan` to `ProjectSettings` and to the `Stack` of `useStack()`, so that autosave, undo and My stacks cover it.
- [x] A `plan` already survives generating a project and opening it again. Two places still drop it: `toStack()` and `decodeStack()`. Clean it with `check()` there, because share codes come from other people.
- [x] Take the contents of Pocket's sheets (users, protocols, services, hosts, estimate) into shared components. Pocket shows them from the bottom, the desktop app on the right.
- [x] Choosing a host also sets the app's `hosting`, so that the Hosting page and `docs/hosting.md` agree with the canvas.

**Done when** a plan is still there after a restart, after undo and redo, and in a share code, and a project with a plan gets the same files as one without, apart from `lazystack.json`.

## Phase 4: build on it

- [x] A list of parts with a search. Drag one onto the canvas, or click it. It goes through `createApps()` and `createDatabase()`, so folder names and ports are free ones, as on the Apps page.
- [x] `src/planner/toProject.ts` compares the stack before and after a change and updates the project: parts, connections with their variable names, the scope of a database, the gateway.
- [x] One change on the canvas is one undo step.
- [x] Say what a project cannot hold instead of dropping it: a database for some apps but not all, or a second gateway.
- [x] Mouse and keyboard: Delete removes, arrows move, L links, plus and minus zoom.

**Done when** a change on the canvas shows on the Apps, Databases and Gateway pages and the other way round. For every preset, adding a part and undoing it leaves the same `lazystack.json`.

## Phase 5: phone, files and CLI

- [x] Share codes carry the plan, so a stack planned on the phone opens on the laptop with its users, hosts and cities. A full plan makes a code grow from about 340 to 1,120 characters. Older versions ignore it.
- [x] Save the report, the picture and the k6 load test, as in Pocket.
- [x] `lazystack estimate` prints what a blueprint can carry, p50, p95, p99, cost and uptime, with `--json` for scripts.

**Done when** a code from Pocket shows the same numbers in the desktop app and in the CLI.

## Phase 6: ready to release

- [x] Chinese for the interface: about 310 short texts. Descriptions of hosts and services can follow later.
- [x] Large projects. 142 parts took 0.06 seconds to work out, but the likely ranges took 1.2 seconds, so do those only while the estimate is open. Raise Pocket's limit of 40 parts.
- [x] Add the planner to `npm run verify:browser`, and the way from project to canvas and back to `npm run test:unit`.
- [x] README, Chinese README, changelog, `docs/ROADMAP.md` and new screenshots for the showcase.

## Later

- Show `lazystack dev` on the canvas: which part is starting, healthy or failed.
- Read the result of a load test, so that measured numbers replace the estimates.
- Put the variables of chosen services, such as `RESEND_API_KEY`, into `.env.example`.

## Risks

| Risk | What to do about it |
| --- | --- |
| The canvas and the other pages disagree | The project is kept in one place only. Test the way there and back for every preset. |
| Pocket breaks while files move | Phase 1 gets a pull request of its own that only moves and splits files. |
| Saved Pocket stacks stop opening | `check()` keeps reading the old form. Its tests stay. |

## Decide before starting

1. **The name of the page.** Suggested: Canvas, because Build is the name of the group already.
2. **What goes into the first release.** Suggested: phases 1 to 3. They are useful by themselves and cannot damage a project.
3. **Whether share codes always carry the plan.** It holds no secrets, but it does hold traffic and goals. Suggested: a tick box, on at first.

## Checks for every phase

```bash
npx tsc --noEmit
npm run test:unit && npm run verify:templates && npm run verify:browser
npm run mobile:test && npm run mobile:build
npm run build && npm start
```
