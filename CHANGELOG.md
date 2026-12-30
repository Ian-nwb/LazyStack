# Changelog

All notable changes to LazyStack will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [5.8.0] - 2026-12-30

### Added
- **Goose (Plod)** (`goose-plod`): REST framework for Goose (`kaitk/plod@v0.7.1`) on `goose-http` (`v0.10.0`), with native starter (`src/main.goose`), Dockerfile, run/dev commands, planner notes with WebSocket support, and Pocket story/release metadata.
- **React (Create React App)** (`react-cra`): classic Webpack / `react-scripts@5.0.1` React SPA (without Vite) with TypeScript and JavaScript flavors, Jest + React Testing Library test, Nginx multi-stage Dockerfile, `react-scripts` importer detection, planner notes, and Pocket story/release metadata.
- **Catalog & Showcase**: updated desktop app, CLI, LazyStack Pocket mobile app, and showcase site to **208 frameworks** across **43 languages** (promoting Goose to its own 3-framework row in the showcase catalog).

## [5.7.1] - 2026-12-29

### Added
- **Android APK release workflow**: added a `Build Android APK` job to `.github/workflows/release.yml` that builds and attaches `LazyStack-Pocket-<version>.apk` (including Blood, Rattle, and Sails.js) to every tagged GitHub release, and updated showcase and README download links to `5.7.1`.

## [5.7.0] - 2026-12-29

### Added
- **Blood** (`blood-app`): Anomaly's memory-safe systems programming language (`package.blood`, `src/main.blood`, inline tests, `blood check`/`blood test`/`blood run`, manual setup guide, importer detection, planner notes, and Pocket story/release metadata).
- **Rattle** (`rattle-app`): Anthropic's formally verified Rust-like systems language (`BUILD.bazel`, `src/lib.rt` with `requires`/`ensures` contracts, `specs/` and `proofs/` AnTT folders, manual setup guide, importer detection, planner notes, and Pocket story/release metadata).
- **Sails.js** (`node-sails`): Rails-style realtime MVC framework for Node.js (`app.js`, `.sailsrc`, `config/routes.js`, `api/controllers/StatusController.js`, `node:test` test, Dockerfile, importer detection, planner notes with built-in Socket.io, and Pocket story/release metadata).
- **Catalog & Showcase**: updated desktop app, LazyStack Pocket mobile app, and showcase site to **206 frameworks** across **43 languages** with custom offline SVG icons for Blood, Rattle, and Sails.js.

## [5.6.0] - 2026-12-27

### Added
- **Neon sleep/wake cold-start modeling**: `coldStart()` in `src/planner/engine.ts` now models scale-to-zero wake delays (`500 ms`, higher chance at low traffic and tapering off under steady load) for sleeping serverless databases (`neon`), feeding both `solve()` tail percentiles (`p50`/`p95`/`p99`) and `journey.ts` Step-by-step totals consistently.
- **Incompatible host warnings in Canvas**: warns directly in the node inspector and **Estimate** panel when a database, cache, or queue lands on an incompatible host (such as inheriting `aws-lambda` from the project default host), with Simplified Chinese translations.

### Fixed
- **Project default city inheritance**: `placeOf()` in `src/planner/engine.ts` now falls back to `scenario.place` when a node has its own host that offers that city, preventing browser→API distance from silently dropping to `0 ms`.
- **Project default host picker**: excludes `serverless` hosts from the **Stack hosting** default dropdown (unless already selected) so databases and caches do not accidentally inherit serverless hosting and pricing (e.g., `aws-lambda` `$0–$120` on Valkey).

## [5.3.4] - 2026-12-27

### Added
- **Canvas PNG export**: added **Picture (PNG)** download and **Copy image (PNG)** (writes PNG directly to the clipboard with transient user activation preserved) to the Canvas **Export** menu, rendered at up to 2× scale on a light background (`#fafafa`), with Simplified Chinese translations.

### Fixed
- **Empty-canvas SVG export**: guarded `diagram()` in `src/planner/export.ts` when `stack.nodes` is empty so it emits a valid `400×120` SVG instead of `Infinity`/`NaN` dimensions.

## [5.3.3] - 2026-12-27

### Added
- **Canvas Add part category filter**: added category filter chips with counts (`All`, `Apps`, `Databases`, `Gateways`, `Services`, `Users`, `Networks`, `Conditions`) alongside search, removed the 80-item cap so non-framework parts are always discoverable, and added an empty state with a `Clear filter` button.
- **Canvas Estimate breakdown**: added per-group `p50 / p95 / p99` timings and a **First visit** vs **Repeat request** breakdown in **Step by step** so first-visit DNS/TCP/TLS overhead is clearly visible.

### Fixed
- **Managed database network hop latency**: updated `homeOf()` in `src/planner/engine.ts` so provider-managed catalog databases (`neon`, `supabase`, `firebase`, `convex`, `planetscale`, `turso`, `upstash`) are treated as external providers — adding `OTHER_HOST_MS` (24 ms) when their city is unset and `OTHER_PROVIDER_MS` (1.5 ms) when sharing a city with another host instead of pretending calls stay on the same machine (`0.5 ms`).
- **Canvas client app inspector**: hid server-only `Copies`, `Cores`, `req/s per core`, and `Work (ms)` controls for browser/client apps (such as React/Vite) and showed a clear note that they run on the user's device.
- **Canvas Export menu ref**: removed a duplicate `ref={exportRef}` accidentally placed on the **Add part** search wrapper so outside-click dismissal always targets the **Export** menu.

## [5.3.2] - 2026-12-27

### Fixed
- **Dropdowns closing immediately on click**: replaced all native `<select>` elements across the desktop app (Canvas, Apps, Databases, Gateway/Options, Structure, Hosting, Tech Picker, and Run screens) with a custom DOM-based `Select` component (`src/components/Select.tsx`). It avoids Electron/Linux native popup focus bugs, stays above modal `<dialog>` backdrops, flips to fit the viewport, handles `Escape`, `Tab`, arrow keys, `Home`/`End`, and type-ahead, and respects wrapping `<label>` clicks.
- **Canvas planner host & city filtering**: excluded managed database hosts from `tech`/`proxy` **Runs on** options and **Stack hosting**, excluded serverless hosts from databases/proxies, showed provider-managed databases and native client apps correctly, and fixed the **Stack hosting** city dropdown so it hides on edge hosts (e.g. Cloudflare Workers) and supports custom servers via `ownHost()`.
- **Canvas planner bugs**: added outside-click and `Escape` dismissal for the **Export** menu, guarded the **Link** inspector against deleted endpoints, clamped invalid/`NaN` numeric inputs (`perCore`, `work`, and goal limits), used a ref for final drag coordinates in `Canvas.tsx`, and synced `app.hosting` in `toProject.ts` when resetting a part to **Project default** or changing **Stack hosting**.

## [5.3.1] - 2026-12-27

### Fixed
- **Desktop Canvas blank area**: added `width: 100%; height: 100%;` to `.canvas` in `src/planner/canvas.css` so the planner canvas fills its container instead of collapsing to `0px` height in the desktop app.

## [5.3.0] - 2026-12-27

### Added
- **Desktop Canvas planner**: a new **Canvas** page in the Build group brings LazyStack Pocket's interactive stack planner to the desktop app. It reads directly from `ProjectSettings` without mutating it, keeps app/database/proxy IDs stable, shows live load, capacity, bottleneck, `p50`/`p95`/`p99` response time, monthly cost, and uptime, and edits the project with undo/redo.
- **Shared planner engine, canvas and exports**: moved Pocket's calculation engine, model, canvas component/styles, and report/SVG/k6 export helpers to `src/planner/` so desktop, mobile, and CLI share one implementation.
- **Offline framework logos**: bundled Pocket's 175 brand logos in `public/logos/` so desktop framework icons load offline before falling back to Devicon CDN.
- **Plan persistence and share codes**: optional `plan` overlay saved in `lazystack.json` (no secrets or variable values, no changes to other generated files) and carried in share codes by default (toggleable in the `⋯` menu). Untrusted plans are sanitized with `checkPlan()`.
- **Host-to-hosting sync**: picking a host on the Canvas updates the app's `hosting` type so the Hosting page and `docs/hosting.md` stay in sync.
- **CLI `lazystack estimate`**: estimates capacity, bottleneck, `p50`/`p95`/`p99`, monthly cost, uptime, and build effort from `--config`, `--preset`, or `--code`, with `--rps` and `--json`.
- **Large project support**: raised the desktop plan limit to 200 parts and computes likely ranges (`ranges()`) lazily only while the Estimate panel is open.
- **Chinese README**: updated `docs/README.zh-CN.md` to match the full English `README.md`, and added Simplified Chinese UI labels for the Canvas page.
- **Tests**: added planner checks to `npm run verify:browser` and five planner round-trip unit tests to `npm run test:unit`.

### Changed
- `mobile/src/builder/Canvas.tsx` and `mobile/src/builder/export.ts` are now thin wrappers around `src/planner/Canvas.tsx` and `src/planner/export.ts`.
- Desktop builds and the CLI on npm advance to `5.3.0`; the Android companion APK stays at `5.2.0`.

## [5.2.0] - 2026-12-24

This release is only for the mobile app. The desktop app stays at 5.1.0 and the CLI on npm at 5.0.1, because nothing in them has changed.

### Added
- LazyStack Pocket: **the history of every framework, database and proxy**: who made it, when and why, and what it is good and bad at. Library pages are numbered, with stats, a rank and relatives, and can be sorted by number, year or speed.
- LazyStack Pocket: **custom servers** with your own cores, memory and price, more than 80 hosts, managed databases, a check whether a stack is ready for production, and complete setups at five providers.
- LazyStack Pocket: **cities** for users and servers, with the delay between them.
- LazyStack Pocket: **groups of users** you can describe, with their city, network and device, and conditions such as power cuts or a sale day.
- LazyStack Pocket: **protocols** such as REST, GraphQL, gRPC, WebSocket, Socket.IO, Server-Sent Events and MQTT, with what your stack needs for each.
- LazyStack Pocket: **61 services**, such as CDNs, load balancers, storage, sign-in, e-mail, payments, search and monitoring, with a price and a city.
- LazyStack Pocket: **p50, p95 and p99** for each group of users, every step of a request with its time, and a k6 load test for your own stack.
- LazyStack Pocket: **Clear all** in the builder. Undo brings everything back.
- LazyStack Pocket: a guide to live updates, and longer guides on response time and load testing.

### Fixed
- LazyStack Pocket: an overloaded stack no longer shows Infinity%, and advice no longer repeats itself.
- LazyStack Pocket: long words wrap, and a custom server keeps its price when it takes the advised size.

## [5.1.0] - 2026-12-23

This release is about the mobile app. The desktop app gets the same version number, and the CLI on npm stays at 5.0.1 because the files it writes have not changed.

### Added
- LazyStack Pocket: **type an exact number of users a day** or requests per second beside the slider. Users are turned into requests from actions, requests per action and the busiest time.
- LazyStack Pocket: **hosting** with 29 choices, for the whole stack or for each part: VPS, app platform, serverless, cluster, bare metal and self-hosted. It estimates monthly cost, servers, the right server size, memory, cold starts and uptime.
- LazyStack Pocket: likely ranges, the slowest 1%, a grade, where the time goes, how busy each part is, **Auto-size**, first-view time on Wi-Fi to 3G, goals, build time, advice, comparing saved stacks and the working behind each number.
- LazyStack Pocket: save a report, a diagram, a Docker Compose file or a project file.
- LazyStack Pocket: a **How this app works** page, opened with the question mark in Build and Library.
- LazyStack Pocket: your own names for parts, and logos for Goose, Gleam, V, Groovy and 16 databases and services.

### Changed
- LazyStack Pocket: the Speed page is now **Performance**. It ranks by capacity, response time, concurrency, scaling, work per core or parallel requests, and covers databases and proxies.
- LazyStack Pocket: an **Add part** button with a filter by kind replaces the row of parts that scrolled sideways.

### Fixed
- LazyStack Pocket: Android's Back button closes an open sheet instead of leaving the page.
- LazyStack Pocket: a tap that opened a part could also press a button inside it.
- Projects record the version of the CLI that writes the same files, so `upgrade` always finds it on npm.

## [5.0.1] - 2026-12-23

### Added
- **LazyStack Pocket**, a companion app for Android 7 or newer (`LazyStack-Pocket-5.0.1.apk`): a wiki for every framework, database, proxy, layout and testing tool, measured speeds for 65 frameworks, guides, and a drag-and-drop stack builder that estimates capacity and response time. It works offline and asks for no permissions. It also runs as a website: see `mobile/`.

### Fixed
- Google Apps Script starters: the README's `clasp create` command shows the app's name instead of `${folderName}`.
- CLI: unified workspaces always list plain HTML/CSS/JS, HTMX, Elysia, Egg.js, AssemblyScript and Google Apps Script apps in the root workspace. The 5.0.0 desktop apps already had this fix; the 5.0.0 package on npm did not.

## [5.0.0] - 2026-12-23

A new interface with the same colours and fonts. Projects and blueprints from 4.x open and upgrade as before.

### Added
- **Files**: every file the generator will write, with its content and a search, before anything is written.
- **Run**: start and stop a project in Docker or dev mode, follow its logs, open its pages, install packages, open it in your editor or a terminal, and update it to the current LazyStack version. Works for any project you generate or open.
- **Ready check**: missing tools, busy ports (with a button to use free ones) and the steps only you can do.
- **Framework picker**: filters for type and language, favourites, adding several at once, and a look inside each starter.
- **Undo and redo** for every change, and **autosave**: the stack is still there after a restart.
- **Command palette** (Ctrl+K) for every page, framework, database and action, plus keyboard shortcuts for pages, undo and generating.
- **My stacks** and **recent projects** on the Start page.
- **Share codes**: copy a stack as a code or a command. `lazystack export --code` prints one and `lazystack scaffold --code` uses it. Codes leave out folder paths, passwords and variable values.
- **Your variables**: your own environment variables per app. Values go to `.env` only.

### Changed
- One sidebar replaces the 5 tabs and 11 Blueprint tabs, and the project name and folder sit in one top bar.
- Larger text, visible keyboard focus everywhere, line icons instead of emoji, and logos that stay visible on dark.
- The light theme is one palette instead of 500 lines of overrides, and the remaining English dialogs are translated into Chinese.
- The desktop app runs on Electron 45 (was 35).

### Fixed
- Links to running services did nothing in the desktop app.
- Updating a project from the app no longer freezes the window.
- Unified workspace: plain HTML/CSS/JS, HTMX, Elysia, Egg.js, AssemblyScript and Google Apps Script apps are always listed in the root workspace. They were left out when no other JavaScript app shared their folder, which is common in layouts that split apps by role.

## [4.4.0] - 2026-12-23

The last release with the classic interface. 5.0 replaces it; blueprints and projects made with 4.4 open in 5.0.

### Added
- **Jetzig** (`zig-jetzig`), an experimental full-stack Zig framework: file-based routes, Zmpl templates and a smoke check that runs in the Docker build. It pins Zig 0.15.2, the version Jetzig supports.
- **Haskell (Servant)** (`haskell-servant`): a type-safe API with an in-process hspec test (203 frameworks in total).

### Changed
- "Haskell (Scotty / Servant)" is split in two. The id `haskell-scotty` stays with Scotty, so existing blueprints keep working. Its starter is now a full Cabal project with `/health`, `PORT` support and a test.
- The importer tells Scotty, Servant, Jetzig and plain Zig projects apart.

### Fixed
- **Install packages** now also installs Node apps that a unified workspace doesn't list, such as the plain HTML/CSS/JS starter. It used to skip them, so `npm run dev` failed with "serve: command not found".
- The README's feature list states the real totals; `npm run docs:catalog` keeps them up to date.

## [4.3.1] - 2026-12-23

### Fixed
- **Seven starters that could not be installed or built** work again:
  - **Egg.js** (`node-egg`) and **MidwayJS** (`ts-midway`) pinned versions that were never published. Egg.js now installs its test helper too, and its TypeScript variant is compiled before it starts in production. MidwayJS uses the official `mwtsc` and Jest setup.
  - **Laravel (Go)** (`laravel-go`) is rewritten for the real `go.laravel.com` 0.5 API (`bootstrap/app.go`, `routes/`, feature tests) and builds on Go 1.27.
  - **Kitex** (`go-kitex`) moves to 0.16, because 0.12 does not compile on current Go.
  - **Roda** (`ruby-roda`) installs a compiler in its image for Puma's native extension.
  - **Lynx** (`lynx-app`) pinned a plugin version that does not exist; it now installs, type-checks and builds.
  - **Zig** (`zig-http`) is rewritten for the `std.Io` API of Zig 0.16, with keep-alive, `/health`, a `run` step and tests.
- The startup screen shows the version that is running instead of "4.0".

### Changed
- "Zig (HTTP / Zap)" is now called **Zig (std.http)**: it never used Zap. Its id is still `zig-http`, so blueprints keep working.
- The weekly build of every starter opens (and later closes) one GitHub issue listing what failed, and retries when a package registry rate-limits it.

## [4.3.0] - 2026-12-15

### Added
- **Crow** C++ microframework (`cpp-crow`, 201 frameworks in total): a CMake project that fetches Crow 1.3 with FetchContent, keeps routes in `src/routes.cpp`, and ships an in-process request test that runs under `ctest` and in the Docker build.
- Importer detects CMake projects that use Crow; the version watch tracks Crow releases.

## [4.2.0] - 2026-12-15

### Added
- **5 new frameworks** (200 frameworks in total):
  - **Groovy**: **Spring Boot** (`groovy-springboot`), **Micronaut** (`groovy-micronaut`) and Apache **Grails 8** (`groovy-grails`), all on Gradle 9 and based on the official start.spring.io, launch.micronaut.io and Grails forge layouts
  - **Visual Basic**: ASP.NET Core minimal API (`vb-aspnet`, .NET 10)
  - **Object Pascal**: Free Pascal fpWeb HTTP service (`pascal-fpweb`)
- Environment audit checks `fpc`.
- Chinese descriptions for all 200 frameworks in the framework picker (search matches them too).

### Fixed
- Chinese UI: the remaining Electron views (app options, databases, structure, ports map, diagrams, hosting planner, host auditor) are now translated.
- Light mode: pale accent text and the Host Auditor icons are readable; the showcase's code panels, table hovers and hosting tiers follow the theme, and the showcase is fully translated.

## [4.1.1] - 2026-12-15

### Fixed
- Rune starter (`rust-rune`): the server now reads the request headers before responding, so clients no longer get a connection reset, and 500 error bodies stay valid JSON.
- `import`: Taichi is checked after the Python web frameworks, so a FastAPI or Django app that also uses Taichi is no longer detected as a Taichi project.

### Added
- Manual-setup guides (post-generate popup and README) for Cangjie / CJoy / Spire (SDK and stdx), MoonBit, Taichi, Android (Jetpack Compose), ArkUI, Hippy and Lynx.

## [4.1.0] - 2026-12-15

### Added
- **6 new frameworks** (195 frameworks in total):
  - **Rust**: **Rune** scripting (`rust-rune`): an HTTP service whose handler is a hot-reloaded `.rn` script
  - **Cangjie (仓颉, host-only)**: stdx **net.http** (`cangjie-http`), **CJoy** (`cangjie-cjoy`), **Spire 天擎** (`cangjie-spire`). They need the Cangjie SDK plus stdx (`CANGJIE_STDX_PATH`)
  - **MoonBit** (`moonbit-app`, host-only), **Taichi** GPU compute for Python (`python-taichi`, host-only)
- Environment audit checks `moon`, `cjc` and `cjpm`, and adds `~/.moon/bin` and the Cangjie SDK (`$CANGJIE_HOME` or `~/cangjie`) to PATH. `moon` can be installed in one click on Linux and macOS
- `import` recognizes Rune, Cangjie / CJoy / Spire (`cjpm.toml`), MoonBit (`moon.mod.json`) and Taichi projects
- Updated the showcase site for v4.1.0 and 195 frameworks

## [4.0.0] - 2026-12-12 (The Chinese Update)

### Added
- **13 new frameworks** (189 frameworks in total):
  - **Go**: ByteDance **Hertz** (`go-hertz`), ByteDance **Kitex** (`go-kitex`), Bilibili **Kratos** (`go-kratos`)
  - **Java**: **Apache Dubbo** on Spring Boot (`java-dubbo`)
  - **Frontend / Fullstack**: ByteDance **Modern.js** (`modernjs`), Ant Group **UmiJS** (`umijs`)
  - **Node.js**: Alibaba **Egg.js** (`node-egg`, TypeScript & JavaScript flavors), Alibaba **MidwayJS** (`ts-midway`)
  - **Mobile / Cross-platform (host-only)**: Tencent **Hippy** (`hippy-app`), HarmonyOS **ArkUI** (`arkui-app`, ArkTS), ByteDance **Lynx** (`lynx-app`, ReactLynx)
  - **Laravel**: **Laravel (Go)** (`laravel-go`), **Laravel (Rust)** (`laravel-rust`)
- **Simplified Chinese UI localization** in the Electron desktop app (starts in English, with an `EN / 中文` toggle in the header).
- **Chinese README** ([`README.zh-CN.md`](docs/README.zh-CN.md)) linked from [`README.md`](README.md).
- Updated the showcase site (`showcase/index.html`) for v4.0.0 and 189 frameworks.

## [3.0.4] - 2026-12-12

### Added
- **LoopBack 4, Encore.ts, Phalcon and Robyn**, 176 frameworks in total. LoopBack 4 is a booted `RestApplication` with a decorated controller and a testlab acceptance test. Phalcon is a `Micro` app with a PHPUnit test; its image is the official `phalconphp/cphalcon` one, which has the C extension built in. Robyn is an async Python service on Robyn's Rust runtime, with a test that boots the server and `python -m robyn app.py --dev` for live reload. Encore.ts is an Encore 2 app with one TypeScript service on Bun and `@encore.dev/sdk`: `encore exec` runs it locally, and its image is built with `encore build dist` and runs with a generated self-hosted `infra.config.json`. The Encore CLI needs glibc 2.38 or newer on Linux. `lazystack import` recognizes all four.
- **Laravel + Go and Laravel + Rust stack presets** (`laravel-go`, `laravel-rust`): Laravel at `/`, a Gin or Axum service at `/api`, Postgres and Nginx. Laravel gets `GO_SERVICE_URL` / `RUST_SERVICE_URL` and a `GET /api/services` route that calls each connected service's `/health`. Preset connections now name their target by folder name.
- **Local Supabase (Supabase CLI).** A Self-hosted option that writes `supabase/config.toml` and `seed.sql` at the project root. The dev orchestrator runs `npx supabase start` after the Compose services. Apps get `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and `SUPABASE_DB_URL`. Containers reach the stack through `host.docker.internal`. Browser apps get only the URL and anon key, also under their bundler's public prefix (`VITE_`, `NEXT_PUBLIC_`, ...). `lazystack import` detects `supabase/config.toml`.
- **Firebase Emulator Suite.** A Compose service built from `infra/firebase` (Auth, Firestore, Storage and the Emulator UI on :4000) under an offline `demo-` project. Data is exported to a volume on shutdown and imported on the next start. Apps get `FIRESTORE_EMULATOR_HOST`, `FIREBASE_AUTH_EMULATOR_HOST` and `FIREBASE_STORAGE_EMULATOR_HOST`, which the Firebase Admin SDKs pick up.

### Changed
- Python (Falcon) is now listed as Python (Falcon ASGI); the starter already used `falcon.asgi`.
- Laravel apps (the plain starter and Livewire) call connected services from the server, so their connection variables now hold the in-network address (`http://go-service:8080`) without a browser prefix, like a backend's.

### Fixed
- The Laravel starter could not be installed: Composer blocks every Laravel 11 release over security advisories. It now uses Laravel 12.
- The Laravel Docker image never ran `composer install`, so the container exited on start. It now installs dependencies in a Composer stage, includes the Postgres and MySQL PDO drivers, and stops on Ctrl+C like a terminal.
- The Vike starter could not install: vike-react 0.6.34 and later require Vike 0.5, while the starter uses Vike 0.4. It now pins vike-react 0.6.33, the last release for Vike 0.4, with Vike ^0.4.271.
- Laravel's `routes/web.php` was written but not registered, so `/` returned 404. Generated `.env` files now carry a random `APP_KEY` and use file sessions and cache, which need no database tables.

## [3.0.3] - 2026-12-06

### Fixed
- The CLI is published to npm again. 3.0.2 reached GitHub Releases and GitHub Packages, but its npm publish failed after the release workflow picked up npm 12; the workflow now pins npm 11 and can also use an `NPM_TOKEN` secret. The app is the same as 3.0.2.

## [3.0.2] - 2026-12-06

### Added
- **Buffalo (Go)** and **Topcoat (Rust)**, 172 frameworks in total. Topcoat is the full-stack Rust framework from the Tokio team: server-rendered `view!` pages with browser reactivity and no WebAssembly. It is early-stage, so it is marked experimental and needs Rust 1.99 or newer. `lazystack import` recognizes both.
- **Busy ports can be moved for you.** After **Check ports**, the desktop app offers **Use free ports**; the CLI has `lazystack ports --fix` (rewrites the blueprint) and `lazystack scaffold --fix-ports`. Each busy port moves to the next port that is free both in the blueprint and on the machine; a privileged proxy port moves to 8080 and up.

### Fixed
- Port 80 and other ports below 1024 were reported as in use on Linux whenever the app ran as a normal user, because the check could not bind them. It now asks whether anything is actually listening.

### Security
- The packaged desktop app has a Content-Security-Policy (its own scripts only, inline styles, icons from the Devicon CDN), blocks navigation away from the app and new windows, and refuses permission requests such as camera or notifications.

## [3.0.1] - 2026-11-28

### Changed
- **The framework picker has a Mobile filter.** Flutter, React Native (Expo), Ionic, Capacitor, .NET MAUI, SwiftUI and Android (Jetpack Compose) now sit under Mobile, apart from Frontend, Backend and the rest. The old Client filter is now Desktop and lists desktop apps, the Bevy game engine and the WXT browser extension.

## [3.0.0] - 2026-11-27

LazyStack 3.0 adds 28 frameworks, real JavaScript variants, a startup screen and a black-and-white look across the app, and fixes starters that crashed in JavaScript.

### Added
- **28 frameworks (170 total)**, each built with its real toolchain and booted before release:
  - **Headless CMS:** Strapi 5, Payload 3 (on Next.js), Directus.
  - **PHP:** Laravel + Inertia (React), Laravel + Livewire, CodeIgniter 4, CakePHP 5. Their official application skeletons are installed with Composer and copied in, so projects get the full framework layout; the routes and controllers LazyStack writes are kept.
  - **JVM:** Jakarta EE 10 on WildFly, Vaadin Flow on Spring Boot, Eclipse Vert.x.
  - **Mobile and desktop:** Android with Jetpack Compose, Compose Multiplatform for desktop.
  - **JVM, continued:** Spring Boot in Kotlin (Gradle Kotlin DSL).
  - **Node:** Nitro, hapi, Feathers 5, Ember.js. **Python:** Quart, Falcon, aiohttp, Bottle. **Go:** Beego, Iris. **Rust:** Loco, Warp, Salvo. **Ruby:** Hanami 2, Roda.
  - `lazystack import` recognizes all of them.
- **Real JavaScript variants** for Express, Fastify, Hono, Elysia, Deno, Next.js, Nuxt, Remix and Qwik City (plus Nitro, hapi and Feathers). Choosing JavaScript used to be ignored for them; they now generate `.js`/`.jsx` sources without TypeScript tooling. NestJS, Angular and Fresh stay TypeScript-only, as the frameworks themselves are.
- **A startup screen**: the mark draws itself over the module grid with "LazyStack 3.0" and the live framework count while the app loads.
- Every generated app README now has a **Run locally** section (prerequisites and the exact commands) when its starter didn't already show one; 36 frameworks gained it, including Haskell, C, C++, Zig, .NET, Rails, Phoenix, Laravel, Flutter and Deno.
- `lazystack dev` creates each Python app's `.venv` and installs `requirements.txt` on first run, so a fresh project starts without manual setup.
- `lazystack dev` also installs JavaScript (npm, pnpm, yarn or bun), PHP (Composer), Ruby (Bundler), Elixir (Mix) and Dart/Flutter dependencies the first time an app runs, before migrations.

### Changed
- **The app matches the showcase**: neutral blacks instead of blue-tinted greys, a paper-and-ink light theme instead of the cream one, the self-hosted Archivo typeface and the system monospace font. The app no longer loads fonts from Google, so it looks the same offline.
- **The TypeScript / JavaScript choice is only offered where it changes the output.** A unit test keeps every framework that offers JavaScript free of TypeScript source.
- Python instructions use one cross-platform virtualenv snippet (`python3 -m venv .venv`, with the Windows `py` and `.venv\Scripts\activate` forms inline); `vanilla-python` now uses a venv too.
- The project README gives a concrete local command for all 170 frameworks; none fall back to "see the app-local README" any more.

### Fixed
- **JavaScript projects with React + Vite, React + MUI, SolidJS or Inferno crashed on start**: their `.jsx` entry files kept TypeScript-only syntax (`document.getElementById('root')!`, `} as const`), which is a syntax error in JavaScript. This hit the MERN preset's client when JavaScript was chosen. A unit test now parses every JavaScript-flavor file as plain JavaScript.
- **`lazystack dev` ran `npm run dev` for apps without that script**: JavaFX, Swing, Kotlin/JS, SwiftUI, AssemblyScript, Google Apps Script and SQL migrations now start with the command from their own README (`mvn javafx:run`, `mvn compile exec:java`, `gradle jsBrowserDevelopmentRun --continuous`, `npm run asbuild && npm start`, `npm run push`, ...).
- **The Kotlin/JS README said `./gradlew`**, but the starter has no Gradle wrapper; it now uses `gradle` and explains how to add a wrapper.
- **The Deno Dockerfile hardcoded `main.ts`**; it now starts through `deno task start`, so it works for both dialects.
- The SwiftUI client starter wrote its view to a folder literally named `Sources/${folderName}`.

## [2.1.0] - 2026-11-25

### Added
- **`lazystack dev` dashboard.** In a terminal, the dev orchestrator shows one row per service with its health (waiting, starting, healthy, unhealthy, failed), a log pane for all apps or one app with filtering, one-key restart, and which environment variable points to which service. `--plain` (and CI or piped output) keeps the prefixed logs.
- **Dependency-ordered start.** Apps start after the apps they connect to answer their health check (the HTTP path from the app's health check, or its port accepting connections); databases and services start first with `docker compose up --wait`. An app whose dependency never becomes healthy starts after 120 seconds with a warning.
- **`lazystack upgrade`** pulls template fixes from a newer LazyStack into a project you already generated, with a three-way merge like Copier and cruft. The base is your blueprint rendered by the version that generated the project (from npm), the target is the same blueprint rendered by this version: files you never changed are updated, your edits are kept, changes on both sides are merged with `git merge-file`, and overlapping edits get standard conflict markers. `.env` files only gain missing keys, changed files are backed up to `.lazystack/backup/`, `--dry-run` previews, and it refuses to run on uncommitted changes unless `--allow-dirty`. `lazystack.json` now records `$generator` (the LazyStack version); projects made before 2.1.0 pass `--from <version>`.
- **User guide** in the README, covering the whole workflow from install to upgrade.
- **Hosting planner.** Suggests what kind of hosting each app needs: static/CDN, serverless, BaaS, PaaS, self-hosted PaaS, managed containers, Kubernetes, cloud VM, VPS or bare metal. The suggestion comes from the app's role, framework and connections (a Vite SPA → static, an API with a database → PaaS, a Kafka consumer → an always-on process), with reasons, alternatives, example services and the LazyStack files that apply. It's advice only and never changes the generated deploy files.
  - Apps are **local only** (running on your machine) until you choose a type. The choice is saved as `hosting` on the app in the blueprint; blueprints without it stay valid, and unknown values are rejected.
  - Shown in a new Blueprint **Hosting** tab, printed by `lazystack hosting` (`--types` compares every type, `--json` for scripts), and written to `docs/hosting.md` in generated projects, which `apply` and `add` refresh.
  - Based on Flavio Copes's [Where to host your app](https://flaviocopes.com/where-to-host/).

### Fixed
- **`npm run dev` started every app twice**: `docker compose up -d` also started the app containers (and the gateway), and the orchestrator then started the same apps on the host on the same ports. It now starts only the databases and other infrastructure in Docker.

### Changed
- **Apps started by the dev orchestrator run in their own process group**, so stopping or restarting one also stops what it spawned (npm, Vite, nodemon...).
- **New logo and app icon**: two stack chevrons under a 2×2 plan grid, black and white only, in the app header, the desktop icon and the showcase.

## [2.0.1] - 2026-11-24

### Fixed
- **Docker builds succeeded while the app inside was broken.** The shared Node Dockerfile ran `npm run build || true`, and the Ruby on Rails and Symfony Dockerfiles ran `bundle install || true` and `composer install ... || true`, so a failed build or dependency install still produced an image that crashed at runtime. These steps now fail the build (`npm run build --if-present` keeps starters without a build script working). Verified by building all 35 affected starters on GitHub's runners.
- **Ruby on Rails image** could not install native gems (`bigdecimal`, `psych`) on `ruby:3.3-slim`; it now installs `build-essential` and `libyaml-dev`.
- **Symfony image**: Composer refused to install because the `symfony/runtime` plugin was not allowed in `composer.json`; the starter now allows `symfony/runtime` and `symfony/flex`, like the Symfony skeleton.

## [2.0.0] - 2026-11-24

LazyStack 2.0 adds 24 frameworks, 13 developer services, reproducible toolchains and real deploy targets, and fixes images that had stopped working.

### Fixed
- **MinIO projects failed at `docker compose up`**: `minio/minio` was removed from Docker Hub. MinIO now uses the maintained Chainguard build (`cgr.dev/chainguard/minio`, same API and variables) with a healthcheck that needs only bash. SeaweedFS is available as an Apache-2.0 alternative.
- **R (Plumber) Docker image never built**: `r-base:4.4-alpine` doesn't exist. It now uses `rocker/r-ver:4.4` with libsodium, and the build fails if plumber doesn't install (the old image would have started and crashed).
- **.NET 9 reached end of support on 2026-11-10**: ASP.NET Core, Blazor and MAUI starters, their Docker images and the installer use .NET 10 LTS. A project named `app` no longer breaks Blazor (its `App` namespace collided with the `App` component).
- **Yew and Leptos images**: `cargo install trunk` pulled trunk 0.22, which needs rustc 1.96, and the Leptos image pinned Rust 1.88 while its dependencies now need 1.89. trunk is pinned to 0.21.14 and both build on current stable Rust.
- **Blitz image never built**: Prisma's postinstall (`prisma generate --schema db/schema.prisma`) ran before the sources were copied. Blitz now installs dependencies after `COPY`.
- **Apps that built a Docker image without building the app**: the shared Node Dockerfile runs `npm run build || true`, so a broken build still produced an image. Running every starter's build directly found four:
  - **Qwik City** had no `src/root.tsx`, SSR or preview entries and no `build.client` script; it now builds with `qwik build preview` and `npm start` serves the server-rendered app.
  - **Inferno** imported `createElement` from `inferno` (it lives in `inferno-create-element`).
  - **Lit** ran `tsc` without a `tsconfig.json`; it now has one with the decorator settings Lit needs.
  - **RedwoodJS** installed dependencies before its `api/` and `web/` workspaces were copied, so `@redwoodjs/vite` was missing; it has its own Dockerfile and the build fails loudly.
- **Qwik, Inferno and Kotlin/JS starters never built** (none were in the per-PR CI): Qwik listed `@builder.io/qwik/optimizer` (a subpath, not a package) as a dependency, Inferno pinned `^8.2.5` (8.x ends at 8.2.3), and Kotlin/JS forbade the project repository its plugin uses to download Node.js and ran on Alpine, where that Node.js build can't start.
- **Crystal (Kemal) image never built**: `shards install --production` requires a `shard.lock` the starter doesn't ship, and the build wrote to a `bin/` folder that didn't exist.
- **Javalin starter**: `/health` returned 500 because no JSON mapper was on the classpath; Jackson is now a dependency.
- **Compose variables for hyphenated names**: service names like `my-api_postgres` produced `${MY-API_POSTGRES_PORT}`, which Compose reads as a default-value expression. Service names now use only letters, digits and `_`.
- The importer no longer mistakes the Kafka UI image for a Kafka broker. Go images use Go 1.27; Kafka UI uses the maintained `kafbat/kafka-ui`.

### Added: frameworks (118 to 142)
- **New languages:** F# (Giraffe), Elm (Browser.element + Vite), Perl (Mojolicious).
- **Java:** Quarkus, Micronaut, Javalin. **Go:** templ + HTMX. **Rust:** Rocket. **Swift:** Hummingbird 2. **Dart:** Dart Frog. **R:** Shiny.
- **Python:** Django Ninja, Plotly Dash, FastHTML, MkDocs Material. **PHP:** Slim 4, WordPress (official image, starter theme, `WORDPRESS_DB_*` variables from the project's MySQL/MariaDB). **Ruby:** Sinatra. **.NET:** Razor Pages.
- **JavaScript/TypeScript:** React + Tailwind CSS v4 + shadcn/ui (`components.json` ready for `npx shadcn add`), Alpine.js, Astro Starlight, Cloudflare Workers with Hono (`wrangler dev` runs workerd locally), and WXT browser extensions (Chrome, Edge, Firefox, Safari; host only).
- Every new starter builds in Docker; the Go, Perl, Dart Frog and Workers images run their tests during the build. The importer recognizes all of them, and the Host Auditor checks Perl and cpanm.

### Added: services (32 to 45)
- **Keycloak**: imports a realm named after the project with one public OIDC client per app and a `dev`/`dev` user; apps get `OIDC_ISSUER_URL`, `OIDC_DISCOVERY_URL` and `OIDC_CLIENT_ID`.
- **Mailpit** (SMTP + web inbox on :8025), **LocalStack** and **DynamoDB Local** (AWS, with `AWS_ENDPOINT_URL` and test credentials), **Grafana LGTM** (OpenTelemetry collector, Grafana on :3300, Loki, Tempo, Prometheus; apps get `OTEL_EXPORTER_OTLP_ENDPOINT` and `OTEL_SERVICE_NAME`), **Ollama**, **Typesense**, **Elasticsearch 9**, **SeaweedFS**, **Temporal** (UI on :8233).
- **TimescaleDB** and **pgvector** (Postgres-compatible: same credentials, `DATABASE_URL`, Adminer/pgAdmin) and **Dragonfly** (Redis-compatible: `REDIS_URL`, Redis client examples, Redis Commander).
- Verified: every service reaches healthy under `docker compose up --wait`, Keycloak issues tokens for the dev user, SeaweedFS stores and returns objects.

### Added: generated projects
- `mise.toml` pinning every toolchain the project needs, and `.devcontainer/devcontainer.json` (official features per ecosystem, Docker outside of Docker, mise).
- Deploy targets: the GitHub deploy workflow now deploys over SSH with Docker Compose when the `DEPLOY_HOST` variable is set (it used to print a placeholder), a `fly.toml` in each Docker app, a Render Blueprint (`render.yaml`, with managed Postgres when the stack uses Postgres) and `.gitlab-ci.yml`.
- `.editorconfig`, `lefthook.yml` (each toolchain's built-in formatter, scoped to the app that uses it) and `renovate.json`.

### Added: release engineering
- `lazystack list --json` prints the catalog. `scripts/build-starter.sh <tech>` scaffolds one framework and builds its Dockerfile.
- Weekly workflow `starters.yml` builds every starter and checks that every referenced image still exists (`npm run check:images`), so removed images and dependency drift show up within a week.
- Tag-triggered `release.yml` builds the Linux AppImage and Windows portable EXE on GitHub's runners, publishes the GitHub release from this changelog, and publishes the CLI to npm with provenance.
- Unit tests (`npm run test:unit`) for installer helpers, PATH parsing and generator invariants (every framework and preset scaffolds, every Compose variable is valid), and a Windows CI job that scaffolds, runs `doctor` and reads the registry PATH. CI runs on Node 22.
- The app shows "vX available" in the header when a newer GitHub release exists (no auto-install; it opens the release page).

### Changed
- Node.js 22+ is required to build LazyStack from source (Node 20 reached end of life).
- Windows downloads are named `LazyStack.<version>.exe`.

### Not verified
- The npm trusted-publishing path in `release.yml` is not set up yet (2.0.0 was published to npm by hand).
- Ollama was only checked for image availability (its image is several GB); its healthcheck uses the bundled `ollama` CLI.

## [1.5.2] - 2026-11-24

### Fixed
- **Auto-install failed on Linux for every apt, dnf and pacman package.** The installer ran `sudo` without a terminal, so it stopped with "a terminal is required to read the password" (or, under `npm run dev`, waited for a password in the dev server's terminal). It now runs as root if it already is, uses passwordless or cached `sudo -n`, otherwise asks for the password with the desktop's `pkexec` prompt. With none of those available it shows the exact command to run in a terminal.
- **Package manager detection depended on `which`**, which some distros (e.g. `archlinux:base`) don't ship, so the result was "unknown". It now looks up `apt-get`, `dnf` and `pacman` on PATH directly.
- **apt installs failed on fresh systems** ("Unable to locate package"): `apt-get update` runs first, with `DEBIAN_FRONTEND=noninteractive`. Pacman syncs its database when none exists yet.
- **Install commands could hang until the timeout** when a tool asked a question. Commands now run with stdin closed and a 15-minute limit; `curl … | sh` installers fail when the download fails instead of reporting success.
- **Package names that don't exist in the distro repos**, found by checking every recipe against Ubuntu 22.04/24.04, Debian 12/13, Fedora 45 and Arch:
  - Docker Compose: `docker-compose-v2`, or `docker-compose` on Debian (was `docker-compose-plugin`); Fedora uses `moby-engine` and `nodejs-npm`.
  - Java falls back from JDK 17 to 21 (Debian 13) or the latest OpenJDK (Fedora 45).
  - .NET installs SDK 9 (the templates target `net9.0`; it was SDK 8), through Microsoft's `dotnet-install.sh` into `~/.dotnet` on apt and dnf systems, and `dotnet-sdk-9.0` on Arch.
  - Dart (apt/dnf), sbt, Gradle (Ubuntu ships Gradle 4.4), Gleam (Fedora), Flutter (Arch), V, Nim and Julia get user-level fallback installers when the package manager can't install them.
  - Arch Rust installs `rust` instead of a bare `rustup` with no toolchain; Fedora gets `swift-lang`, `clojure` and `julia` recipes.
- **Windows: winget waited for its agreement prompt** on machines where it had never run. Installs now use `winget install --id <Id> -e --accept-source-agreements --accept-package-agreements --silent`. A missing winget is reported with a pointer to App Installer instead of a generic error.
- **Windows: wrong or non-existent winget IDs** (checked against the winget-pkgs repository): Elixir is `Elixir.Elixir`, Nim `nim.nim`, Cabal `haskell.cabal`, Swift `Swift.Toolchain`, Julia `Julialang.Julia`, .NET `Microsoft.DotNet.SDK.9`. Maven, Gradle, Composer, GHC, Flutter and V have no winget package, so they now link to their install pages.
- **Windows: adding a directory to PATH could truncate the user's PATH.** `setx PATH "%PATH%;dir"` copied the combined system and user PATH into the user PATH and cut it at 1024 characters. LazyStack now appends only to `HKCU\Environment\Path`, keeping `%VAR%` entries, and notifies running programs.
- **Windows: successful installs were reported as "not found in PATH"** because the running app never saw the PATH that winget installers write to the registry. The auditor now reads the machine and user PATH from the registry, and the hint says to restart LazyStack instead of `source ~/.bashrc`.
- Linux `curl | sh` recipes no longer run on Windows. A tool that installs but fails its version check (e.g. .NET without libicu, Gradle without Java) now reports that error instead of "Successfully installed". A tool with no recipe for your package manager (e.g. Goose on apt) says so and links its install page, instead of suggesting your package manager wasn't detected.

### Not verified
- The Windows changes (winget flags, registry PATH read/write) were not run on Windows. The PowerShell PATH script was parse-checked, and the winget IDs were checked against the winget-pkgs repository. The Linux installer was tested end to end in Ubuntu 24.04, Debian 13, Fedora 45 and Arch containers, as root and as a user without sudo. The `pkexec` prompt was not exercised.

## [1.5.1] - 2026-11-23

### Fixed
- **Host Auditor showed installed tools as missing until "Re-Audit Host" was pressed.** On load, the App Stack and Host Auditor tabs each started an audit, so 104 version checks ran at once on cold caches and fast tools like npm, Go and Cargo missed the 4-second limit. Now concurrent callers share one audit, at most 8 checks run at a time, the default timeout is 10 seconds, and a tool found on PATH whose version check only timed out counts as installed. The first audit on a cold start went from 14 to 31 of 52 found on the release machine, in 7 seconds instead of 22.

## [1.5.0] - 2026-11-23

### Fixed
- **Host auditor said Flutter and Dart were missing when they were installed.** Desktop launches don't read the shell profile, so SDKs added to PATH in `/etc/profile.d` or `~/.zshrc` (such as `/opt/flutter/bin`) were invisible. The auditor now reads the login shell's PATH once and also checks common Flutter/Dart locations (`/opt/flutter`, `~/flutter`, `~/development/flutter`, snap, fvm, `~/.pub-cache/bin`, `/usr/lib/dart`). `flutter --version` can take over 4 seconds, so Flutter now has a 30-second probe timeout. Dart was never audited, so "Dart SDK" always showed as missing on Dart frameworks.
- **Installer ran user-level installers under sudo.** Only `apt-get`, `pacman`, `dnf` and `snap` commands get `sudo` now; `dart pub global activate`, `cargo install`, `npm install -g`, `gem install` and `curl | sh` installers run as the user.

### Added
- **Goose language** ([aardappel/goose](https://aardappel.github.io/goose/)): **Goose (Vanilla)**, a host-only program (`src/main.goose`, `goose run` / `goose build`), and **Goose (HTTP)**, a JSON service (experimental). Goose has no networking module yet, so the HTTP starter carries a small POSIX socket layer in C (`src/http.c`, added to the build by the `src/main.build` sidecar) that `extern fn` binds; routing and responses are Goose. Its Dockerfile downloads the Goose v2026.4 release and builds with gcc.
- **Dart Jaspr**: Flutter-style components rendered on the server and served through Shelf, so it runs with plain `dart run` (`/health` plus server-rendered pages, `jaspr_test` server test, `dart compile exe` Docker image). Verified: `dart analyze` and `dart test` pass, the Docker image builds and `/health` answers.
- **Host auditor covers every toolchain the catalog requires**: added Goose, Jaspr CLI, Serverpod CLI, Dart, G++, CMake, Bash, rustc, Trunk, Dioxus CLI, Ruby, RubyGems, Bundler, Erlang/OTP, Elixir, Gleam, Cabal, Stack, OPAM, Gradle, R, LuaJIT, V, Hugo, Meteor and clasp, with install commands. `lazystack doctor` uses the same PATH lookup and version flags.
- Importer recognizes Jaspr (`pubspec.yaml`) and Goose (`src/main.goose`) projects, and Goose apps get their own goose icon in the framework picker.

### Not verified
- The Goose starters were not compiled on the release machine (running the downloaded Goose binary was not permitted there). `src/http.c` compiles cleanly with `gcc -Wall -Wextra`; the Goose code follows the v2026.4 reference and bundled samples.

## [1.4.0] - 2026-11-12

### Fixed
- **Gleam (Wisp) starter did not build**: dependency ranges resolved to a newer `gleam_stdlib` than the Docker image's compiler, and Wisp 2 / Mist 6 renamed APIs. The starter now targets Wisp 2, Mist 6 and Gleam 1.14 (verified: `gleam test` passes, the Docker image builds and `/health` answers).
- **V (veb) Dockerfile used an image without the V compiler**; it now builds from `thevlang/vlang:alpine` (verified).
- **Blitz starter failed `blitz build`**: removed an invalid `blitz.config.ts`, render the index page on the server (it reads data through an RPC query) and run `prisma generate` with an explicit schema path (verified: build passes).
- **Kafka was unreachable from Docker apps**: the broker only advertised `localhost`. It now has an in-network listener (`<service>:29092`, used by Docker apps and `KAFKA_BROKERS`) and the host listener (`localhost:<port>`). Verified live with kafkajs.

### Added
- **6 databases and services (26 to 32):** Memcached, Eclipse Mosquitto (MQTT), Redpanda (Kafka API), CockroachDB, OpenSearch and InfluxDB 2. Each has a Compose service with a healthcheck, an env variable in app `.env` files (`MEMCACHED_URL`, `MQTT_URL`, `KAFKA_BROKERS`, `DATABASE_URL`, ...), importer detection and port-check coverage (Mosquitto WebSockets 9001, Redpanda admin 9644, CockroachDB console 8180). Memcached is a cache; Mosquitto and Redpanda appear under Messaging & caching.
- **NATS NUI** dashboard admin UI for NATS, and Kafka UI for Redpanda as well as Kafka.
- **Broker examples for Rust and ASP.NET services** (Redis, RabbitMQ, Kafka, NATS), on top of Node, Python and Go. Verified: `cargo check` and `dotnet build` pass.
- **Per-language broker examples**: Node, Python and Go services get a connect/publish/subscribe module for each Redis, Valkey, RabbitMQ, Kafka or NATS they use, and the client library is added to `package.json`, `requirements.txt` or `go.mod`. Other ecosystems still get the connection variable in `.env`.
- **Kafka UI** admin UI option for Kafka.
- **Dev orchestrator waits for brokers**: when a cache or broker is in the stack, `docker compose up` runs with `--wait` so host apps start after their healthchecks pass.
- **CI**: a `new_frameworks_matrix` job scaffolds, builds and tests each of the 1.3.0 frameworks (Node build, Python pytest, or Docker build).

### Changed
- **The desktop UI adapts to screen size**: header, tab bar, section headers, filter tabs and the footer wrap or scroll on narrow windows, paddings shrink, and the app fills the dynamic viewport height.

### Still not included
- Broker examples for JVM services (Spring Boot, Ktor, Play, Ring): they only get the connection variable in `.env`.
- Meteor starter has not been run (the Meteor toolchain is not installed on the release machine).

## [1.3.0] - 2026-11-12

### Added
- **28 frameworks** (87 to 115). JS/TS frontends and fullstack: Quasar (Vite), Svelte + Vite, Preact + Vite, Gatsby, Vike, RedwoodJS, Blitz.js, Meteor (host only), Next.js + tRPC. Node backends: AdonisJS, Koa, Bun (`Bun.serve`). Python: Litestar, Sanic, Starlette, Tornado, Pyramid, Streamlit, Gradio. Static site generators: Hugo, Jekyll, Eleventy, Docusaurus, VitePress. Other languages: Gleam (Wisp), V (veb), Dart Shelf, Serverpod (host only).
- **`static-site` app role.** Static site generators use it; it lands in the frontend folder of every architecture layout unless a layout sets its own. Their Dockerfiles build the site, then serve it with nginx on the app port.
- **Port-conflict check.** Ports must be unique across apps, databases, the fixed extra ports some databases publish (RabbitMQ management 15672, MinIO console 9001, ClickHouse 9000, Neo4j bolt 7687, Qdrant gRPC 6334, NATS monitoring 8222), database admin UIs and the proxy; duplicates block scaffolding and name every owner with a suggested free port. Privileged and commonly OS-owned ports produce warnings. The footer banner shows conflicts live with an **Auto-fix ports** button and a **Check ports** button that probes this machine (IPC `check-ports`, Vite `/api/ports`). New `lazystack ports --config <file>`; `scaffold` runs the machine probe unless `--skip-port-check` is passed.
- **NATS (JetStream)** as a database/service, and a **Messaging & caching** group in the database picker. Redis and Valkey are now the `cache` category. Importer recognizes the `nats` image.

### Changed
- App `.env` files give caches and brokers their own variable (`REDIS_URL`, `RABBITMQ_URL`, `KAFKA_BROKERS`, `NATS_URL`). `DATABASE_URL` now always belongs to the first data store rather than the first service of any kind.
- The importer detects the new frameworks, including Next.js + tRPC before plain Next.js, Quasar before Vue, and Streamlit/Gradio before generic Python.

### Not included
- Per-language broker client snippets, Kafka UI / NATS dashboard admin UIs, and dev-orchestrator wait-for-readiness for brokers from the 1.3.0 plan are not part of this release.

## [1.2.2] - 2026-11-10

### Fixed
- **The desktop app's Directory Contract tab and the "Resulting layout" preview showed "process is not defined"** instead of the project tree (1.2.0 and 1.2.1). The generator chose a dev command from the host OS with Node's `process.platform`, which does not exist in the renderer. The Service diagram, Network topology and generated projects were not affected, and the CLI was not affected.

### Added
- `npm run verify:browser` (run in CI) bundles the Blueprint planner and diagram code for the browser and runs it with no Node globals for every framework, database, proxy and architecture layout.

## [1.2.1] - 2026-11-10

### Changed
- **Stack presets reduced to the five most common**: T3 Next.js, FastAPI + React, Modern MERN, Go Echo + Vue 3 and Rust Axum. Supabase + Next.js, Firebase + React, Turso + SvelteKit, .NET Core Enterprise, AI Agent & LLM, Clean Architecture Go and Event-Driven Kafka were removed from the preset row and from `lazystack presets`. The same stacks can still be built by hand.
- **Architecture layouts: 15 are offered.** 1.2.0 cut the layouts from 16 to 7 by mistake; Domain-Driven, Hexagonal, Clean Architecture, CQRS, Data Platform, AI/ML Platform, JAMstack and Edge, and Mobile and Cross-Platform are back. Only **CLI and Tooling Monorepo** stays removed. A blueprint that names a removed layout still scaffolds with its folders unchanged and opens as Custom.

## [1.2.0] - 2026-11-10

### Added
- **Architecture layouts and diagrams are computed from the generator.** The Blueprint tree, the README's directory tree and `lazystack plan` list exactly the files LazyStack will write. The architecture picker shows where each app role is placed and a live "Resulting layout" for your cart; Custom mode can edit the folder for each role.
- **Service diagram and Network topology were redrawn.** The service diagram shows gateway routes, call depth, connection variables and per-service data scope. The network topology separates the host machine, the named Docker network (`<project>_lazystack_net`) and managed external services, and shows each container as `service:port` with the port it is published on, including traffic through `host.docker.internal`.
- Generated `docs/architecture.md` now contains the same two diagrams (Mermaid) plus published ports, services and databases, and the Blueprint "Export Markdown" button produces the same document.
- Presets with extra root folders (for example Microservices `shared/contracts/`) create each folder with a short `README.md`, so git keeps them.
- `npm run verify:layout` (run in CI) checks that preset descriptions only name folders the generator creates, that the planned files equal the dry-run changes, and that the topology matches the generated Compose file.

### Changed
- **The architecture picker offers 7 layouts instead of 16**: Standard Monorepo, Microservices, Modular Monolith, Polyglot, Event-Driven, Serverless and Custom. Domain-Driven, Hexagonal, Clean Architecture, CQRS, Data Platform, AI/ML Platform, JAMstack and Edge, Mobile and Cross-Platform, and CLI and Tooling were removed. Existing blueprints and `lazystack.json` files that name a removed layout still scaffold with their folders unchanged and open as Custom; only the extra README-marked folders of that layout are no longer created.
- Preset descriptions only promise root-level folders; the layout inside each app is always the framework's own. Microservices creates `shared/contracts/`.
- **Serverless & Cloud-Native** places frontend and full-stack apps in `web/` (they previously went into `functions/`).
- The **Hybrid** database isolation mode now does what it says: data stores are scoped per service, while caches and message brokers (Redis, Valkey, RabbitMQ, Kafka) stay shared. It is used by Modular Monolith.

### Fixed
- The Swagger UI and a database admin UI could be published on the same host port (8088), so `docker compose up` failed. Admin UI ports are now reserved first.
- A disabled or managed-cloud database listed before an unnamed one made Compose name the container differently from the hostname in the apps' `.env` (for example `redis` versus `redis_2`). Compose and the apps now use the same name.
- In **Open Existing Project**, a dry run of an update appended cloud-service variables to the real `.env` and did not list the change. Those variables are now merged by the writer and reported.

## [1.1.3] - 2026-11-10

### Fixed
- **Reverse proxy gateways did not work.** Nginx (the default) exited on start because Compose mounted the main `nginx.conf` into `conf.d/`; Apache refused to start without `mod_unixd`; Traefik's routes file was invalid YAML. Nginx, Caddy and Traefik also forwarded the route prefix, so `/api/health` reached the API as `/api/health` instead of `/health`. All four now start and strip the prefix (Apache lists longer prefixes first), and the gateway waits for the app containers.
- Every generated project used the Compose project name `infra`, so starting one project replaced another project's containers. Compose files now set `name:` from the project name.

### Changed
- CI boots the generated FastAPI + React stack and requests `/` and `/api/health` through Nginx, Apache, Caddy and Traefik.

## [1.1.2] - 2026-11-10

### Added
- **Capacitor** (`capacitor-app`): a plain Vite web app (TypeScript or JavaScript, no UI kit) wrapped in native Android and iOS shells with Capacitor 8. It includes an `@capacitor/app` plugin example and a Vitest test. The web build runs in Docker; native builds use `npx cap add` / `npm run android`.
- **.NET MAUI** (`csharp-maui`): a .NET 10 app following the `dotnet new maui` single-project layout (`Platforms/`, `Resources/`, Shell, a view model) with an xUnit test project. It always runs on the host; the dev orchestrator runs the Android target on Linux, Mac Catalyst on macOS and Windows on Windows. Linux can only build Android.
- Both are recognized by **Open Existing Project** / `lazystack import` (`@capacitor/core` without Ionic; `<UseMaui>true</UseMaui>`), and both appear in the manual-setup popup.

### Fixed
- **Install Packages** did nothing useful in many setups:
  - package managers installed through nvm, volta, rustup, Go or .NET were not found when the app was launched from the desktop (missing user `PATH` entries);
  - every failure was swallowed and the button reported success;
  - commands with more than 1 MB of output were killed;
  - apps deeper than two folders (e.g. `backend/services/<app>`) were skipped;
  - the button did nothing in the browser dev build.
- Package metadata `author` is now Ian-nwb (https://github.com/Ian-nwb).
- `lazystack validate`/`scaffold` rejected blueprints with cloud databases (Supabase, Firebase, Neon, ...) because they have no local port.
- The dev orchestrator started Tauri with `npm run tauri dev`, a script the starter does not define; it now runs `npm run dev`.
- **Start/Stop Stack** always used `infra/docker-compose.yml`, so projects using the Polyglot layout (`deploy/`) or a custom infrastructure folder could not start. The stack now uses the folder recorded in `lazystack.json` (falling back to `infra/`, `deploy/`, `infrastructure/`, `docker/` or the root), only passes `--env-file .env` when it exists, and reports a clear error when Docker or the Compose file is missing.

### Changed
- After scaffolding (or applying changes to an existing project), a popup reminds you to read the READMEs. When the stack includes something that needs a step LazyStack can't do for you, the popup switches to a **manual setup** view that lists each one with numbered steps and docs links, and it always shows for those stacks. This covers 25 frameworks plus every cloud database:
  - **SDKs, CLIs and accounts:** Flutter platform folders, Google Apps Script (clasp login and script id), Anvil, Expo, Ionic native shells, Dioxus, Yew/Leptos (Trunk), SwiftUI.
  - **System libraries and toolchains:** Tauri, GPUI, Bevy, Slint, OCaml/Dream, Drogon, libmicrohttpd, NASM, Haskell, Nim, R, Lapis.
  - **Secrets and schema:** Laravel `APP_KEY`, Symfony `APP_SECRET`, the FastAPI API-service profile, SQL migrations.
  - **Cloud databases:** provider credentials.
  The same steps are written to a "Manual setup required" section in the generated root README.
- Installing packages now shows live progress: a spinner and step counter on the button, plus a panel with the current step, elapsed time, a progress bar and streaming output. When it finishes, the panel lists every step as installed, skipped (tool not installed, with the command to run) or failed (with its output).
- Node workspaces are installed once from the root; Rust uses `cargo fetch`, Go uses `go mod tidy`, and Maven, Deno and Elixir (Hex) projects are covered.
- **Expo** now uses a native starter matching `create-expo-app` on **SDK 58** (React Native 0.88, React 19.3, Expo Router tabs, `eas.json`, a jest-expo test), replacing the SDK 51 template. Expo is now host-only, so it no longer gets a Docker service.
- Service connections from Expo, Capacitor and Ionic apps now use the bundler's public prefix (`EXPO_PUBLIC_…`, `VITE_…`) and a host-reachable URL (`localhost` or the proxy) instead of a Docker service name. Expo and Capacitor apps also get `EXPO_PUBLIC_API_URL` / `VITE_API_URL` pointing at their first connection, which the starters read.

## [1.1.1] - 2026-11-08

### Added
- **New frameworks**: Dioxus (Rust, web/desktop/mobile via `dx`), Slint (Rust desktop), Bevy (Rust game engine), JavaFX (modular FXML app) and Java Swing (Maven, UI/model split with JUnit tests). Desktop frameworks run on the host and never get a Docker service.
- **Framework-native project folders for every framework**: starters now mirror each framework's own initializer (`ng new`, `nest new`, `django-admin startproject` + `startapp`, `mix phx.new --no-html`, `dx new`, `javafx-archetype-fxml`, start.spring.io, start.ktor.io, `play-scala-seed`, `rebar3 new release`, `lapis new`, `dune init project`, `crystal init`, `deno init`, Fresh, Vapor, `dotnet new web` / `blazorwasm`, and more), including test folders with a passing test, an ecosystem `.gitignore`, and a README with run, test and build commands. Starters live in `electron/scaffolding/templates/native/`.
- **Open Existing Project**: open any folder in the desktop app (or `lazystack import --dir`) to view it as a Blueprint diagram. Projects generated by LazyStack round-trip through the new embedded `lazystack.json`; other repositories are detected from manifests (`package.json`, `Cargo.toml`, `go.mod`, `pom.xml`, `requirements.txt`, `composer.json`, `*.csproj`, ...), Compose files (databases and ports) and proxy config. Add apps, databases or a proxy, review a change preview, and apply. Existing app folders are never modified, `.env` files only gain missing keys, and regenerated infrastructure files are backed up to `.lazystack/backup/<timestamp>/`.
- **CLI**: `lazystack import`, `lazystack add --tech <id>` and `lazystack apply --config <file>` for existing projects, all with `--dry-run`.
- Generated projects now include `lazystack.json`, and `.lazystack/` is git-ignored.
- `npm run verify:templates` (run in CI) checks every catalog framework against its starter files and Dockerfile.

### Fixed
- 14 frameworks (Play, Vapor, Poem, Clojure, Crystal, Erlang, Julia, Lapis, Nim, OCaml, R, TanStack Start, SolidStart, Lit) generated a generic Node.js stub instead of their own project: their templates were unreachable behind the TypeScript fallback.
- Go Gin, Echo, Fiber and Chi starters never imported their framework and ignored `PORT`.
- Vite single-page apps (React, Vue, Solid, Inferno, MUI, Lit, Qwik), Nuxt, SvelteKit and Astro had no `start` script, so their containers exited on boot.
- SvelteKit used `adapter-auto` (no runnable Docker output) and was missing `src/app.html`; it now uses `adapter-node`.
- Angular, Ionic, NestJS and Hono starters could not build (missing `index.html`, tsconfig, `nest-cli.json`, compiler packages or build/start scripts).
- The Deno Fresh starter did not use Fresh; Phoenix was a bare Plug app; the Erlang starter referenced modules that did not exist.
- Dockerfiles: .NET ran `dotnet run` in the SDK-less runtime image (now `dotnet publish`, Blazor served by Nginx); Zig built the wrong path; Julia's `CMD` was invalid JSON; Clojure, OCaml, Erlang, Swift and Play copied files the starters did not create; Elysia used a Node image without Bun; Rust images now build a release binary on `rust:1-alpine` instead of running `cargo run`; Go runs `go mod tidy` before building.
- OCaml Dream images lacked the `pkg-config`, `libev` and OpenSSL system packages, and the builder's glibc did not match the runtime image; Lapis images used an OpenResty variant without LuaRocks.
- `docker-compose.yml` was invalid when every app ran on the host (`services` must be a mapping), and no longer emits the obsolete `version` key.
- Host-only apps were inconsistently excluded: GPUI could appear in Compose, and Kubernetes, Terraform and deploy workflows included desktop apps. Electron, Tauri, Flutter and Apps Script are now host-only too; older blueprints that set them to Docker are normalized instead of failing.
- Dev orchestrator: Clojure launched with `lein` instead of the Clojure CLI, OCaml pointed at the wrong executable, Go skipped `go mod tidy`, and Yew/Leptos ran `cargo run` instead of `trunk serve`.
- The Electron starter enabled `nodeIntegration` without context isolation; it now uses a preload bridge.
- ASP.NET Core hard-coded port 5000; it now honours `PORT`.
- Blueprint previews are derived from the files the generator writes, so they no longer list paths that are never created.
- CI's PHP syntax check pointed at a file the starter does not generate.

## [1.1.0] - 2026-11-07

### Added
- Rust GPUI desktop starter and Yew and Leptos WebAssembly starters (built with Trunk).
- Framework-native paths for catalog entries and per-runtime environment defaults (`RAILS_ENV`, `SPRING_PROFILES_ACTIVE`, `MIX_ENV`, `RUST_LOG`, ...) instead of `NODE_ENV` everywhere.
- Native layout previews in the Blueprint tree.
- Caddy and Traefik reverse proxy generation alongside Nginx and Apache.

### Changed
- Plain PHP uses a `public/` web root.
- Hosted and native desktop/mobile apps (GPUI, Anvil, SwiftUI) run on the host without Docker templates.

## [1.0.9] - 2026-10-31

### Added
- **Universal 75+ Framework Out-of-the-Box Runtime**: Dev orchestrator now maps native launch commands for all 75+ supported technologies (Python, Go, Rust, C#, PHP, Ruby, Elixir, Zig, C, C++, Java, Kotlin, Scala, Clojure, OCaml, Julia, Lua, R, Erlang, Nim, Crystal, Swift, Dart, Bun, Deno).
- **Automated Python Virtualenv & First-Boot Migrations**: Scaffolding and runtime automatically build a local `.venv`, install `requirements.txt` via isolated pip, and run database migrations on initial startup (Django, FastAPI Alembic, Flask) to eliminate PEP 668 errors.
- **PHP Symfony 7 & Go Goravel Starters**: Added Symfony 7 and Go Goravel backends with complete directory scaffolding (`app/http/controllers`, `routes`, `config`), Dockerfiles, and dev server orchestration.
- **Multi-Language Dependency Installer**: Automated package management across all project candidate folders (`npm`, `pip`, `composer`, `bundle`, `mix`, `cargo`, `go mod`, `dotnet`, `flutter`, `shards`, `rebar3`, `julia`).

## [1.0.8] - 2026-10-31

### Added
- **6 New Architecture & Directory Layout Presets**:
  - **AI / ML & LLM Platform**: Tailored for modern AI products with `models/` (weights & prompts), `agents/workers/` (autonomous loops), `services/inference/` (FastAPI/Triton serving), `pipelines/eval/` (benchmarking), and `prompts/` (versioned DSPy/LangChain schemas).
  - **Clean Architecture / Onion**: Strict concentric boundaries decoupling business logic with `domain/` (entities), `usecases/` (application workflows), `adapters/` (controllers & presenters), and `services/` (delivery implementations).
  - **CQRS & Event Sourcing**: Separated write-side command processors (`services/commands/`) from read-side query projections (`services/projections/`) with append-only event contracts (`events/`).
  - **JAMstack & Edge Platform**: Globally distributed edge architecture with `sites/` (SSR/SSG storefronts), `edge/workers/` (Cloudflare Workers / Edge runtime), and `edge/schedulers/`.
  - **Mobile & Cross-Platform Monorepo**: Unified codebase for `apps/mobile/` (React Native/Expo/Flutter), `apps/web/` (Next.js/Vite), `apps/desktop/` (Tauri/Electron), and shared `packages/ui/` design system.
  - **Developer Tooling & CLI Monorepo**: Multi-package engine for tool builders with `packages/cli/`, `packages/core/`, `plugins/`, and `build-infra/`.
- **Signature Directory Scaffolding**: Core generator ensures signature directories for all 16 architecture presets are physically scaffolded on disk.
- **New 1-Click Production Stack Presets**:
  - `ai-agent-platform`: FastAPI Agent backend + React Vite dashboard + Redis Streams + Qdrant vector DB.
  - `clean-go-onion`: Go Echo Clean Architecture backend + Vue 3 client + PostgreSQL.
  - `event-driven-kafka`: NestJS producer API + Python consumer worker + Apache Kafka + PostgreSQL.
- **CLI Ecosystem Listing**: `lazystack list` now outputs all 16 architecture and directory structure presets with their IDs and taglines.

### Fixed
- **Production Preload Script & Host Auditor**: Configured CommonJS format for the Electron preload bundle in `vite.config.ts` so `window.electronAPI` initializes cleanly in production packages (AppImage and Windows portable `.exe`), eliminating the `Failed to fetch` error on `/api/audit`.
- **Concurrent Host Diagnostics & Enhanced PATH Discovery**: Optimized binary auditing to run in parallel via `Promise.all`, dropping latency to under 1 second, and added automatic PATH resolution for common Windows (`WinGet`, `scoop`, `%LOCALAPPDATA%`, `Program Files`) and Linux developer paths.

## [1.0.7] - 2026-10-31

### Added
- **Terraform / OpenTofu Export**:
  - Auto-generates `infra/terraform/main.tf` with provider blocks for AWS, GCP, and DigitalOcean (multi-provider, one to activate).
  - Per-app `infra/terraform/services/<service>.tf` with AWS ECS Fargate task definition and service, plus commented GCP Cloud Run and DigitalOcean App Platform alternatives.
  - Shared `cluster.tf` (ECS cluster + security group) and `outputs.tf`.
- **Kubernetes / Helm Charts**:
  - Per-app `infra/k8s/<service>.yaml` — Deployment with resource requests/limits and liveness probe + ClusterIP Service.
  - Shared `infra/k8s/configmap.yaml`, `infra/k8s/secret.yaml`, and `infra/k8s/ingress.yaml` (Nginx Ingress, generated when a proxy is configured).
  - Helm chart skeleton under `infra/helm/<project>/` with `Chart.yaml` and a structured `values.yaml` with per-service image, port, and resource overrides.
- **CI/CD Deploy Workflow**:
  - `.github/workflows/deploy.yml` generated in every scaffolded project.
  - Matrix build strategy — one container image build+push job per service.
  - Publishes to GitHub Container Registry (GHCR) with `latest` and commit SHA tags.
  - Layer caching via `type=gha` for fast incremental builds.
  - Separate `deploy` job triggered after build-push completes on `main`.
- **Generated project README** updated to document all cloud deployment paths, manifest locations, and usage commands.

## [1.0.6] - 2026-10-30

### Added
- **Unified Dev Orchestrator (`lazystack dev` / `npm run dev`)**:
  - Automatically spins up required background databases, caches, and message brokers via `docker compose --env-file .env -f infra/docker-compose.yml up -d` without needing to containerize host frontend or backend applications.
  - Concurrently runs all host applications with live, line-buffered ANSI color prefixes (`[client]`, `[api]`, `[worker]`, `[docs]`).
  - Injects mutual environment variables dynamically from the generated `.env` into each child process.
  - Zero-dependency Node.js ES module runner generated at `scripts/dev-orchestrator.mjs`.
  - Added CLI `lazystack dev` command with `--dir` and `--docker` options.
  - Updated `scripts/dev.sh` and `scripts/dev.ps1` to prefer the orchestrator when Node.js is present on the host.
  - Added `dev:all`, `dev:docker`, `dev:sh`, and `dev:ps1` scripts to generated monorepo workspace `package.json`.
- **Event-Driven Message Brokers & Worker Wiring**:
  - Added Apache Kafka (KRaft mode, zero-ZooKeeper) container orchestration on port 9092 using `apache/kafka:3.7.0`.
  - Automatically scaffolds shared typed contracts in `packages/events/` (`@<scope>/events`) whenever RabbitMQ, Kafka, Redis Streams, or worker services are present.
  - Strongly typed `BaseEvent<T>` envelope with UUIDs, correlation IDs, timestamps, and retry counts.
  - Domain event schemas: `UserRegisteredPayload`, `OrderCreatedPayload`, `TaskQueuedPayload`, `TaskCompletedPayload`, and `DeadLetterPayload`.
  - Dead-letter queue pipeline (`events.dead_letter`) with exponential backoff and retry policy configuration (`DEFAULT_RETRY_POLICY`).
  - Polyglot publisher and consumer harnesses:
    - TypeScript/Node: `packages/events/src/publisher.ts` and `packages/events/src/consumer.ts`.
    - Python: `packages/events/examples/worker.py`.
    - Go: `packages/events/examples/worker.go`.
  - Broker configuration exported in `.env` (`EVENT_BROKER_TYPE`, `EVENT_RETRY_LIMIT`, `EVENT_BACKOFF_MS`, `EVENT_DLQ_TOPIC`).

## [1.0.5] - 2026-10-30

### Added
- **Google Apps Script Starter**:
  - Added to the `scripting` catalog category with Google Workspace automation support.
  - Powered by `@google/clasp`, with `.clasp.json`, `appsscript.json`, and `.claspignore`.
  - Supports both TypeScript and JavaScript flavors with sample `onOpen`, `runSample`, and `doGet` handlers.
- **React Native (Expo) Starter**:
  - Added to the `mobile-desktop` catalog category with file-based routing via Expo Router (`expo-router`).
  - Cross-platform targeting for iOS, Android, and Web with TypeScript and JavaScript options.
  - Includes tab navigation, theme integration, vector icons, and safe area context.
- **Inferno.js Starter**:
  - Added to the `frontend` catalog category for blazing-fast, React-compatible DOM rendering with minimal bundle overhead.
  - Configured with Vite, `@vitejs/plugin-react` (aliasing `inferno`), and JSX support.
  - Supports both TypeScript and JavaScript flavors with interactive state demonstration.
- **AssemblyScript (WebAssembly) Starter**:
  - Added to the `scripting` catalog category for high-performance WebAssembly compilation.
  - Strict TypeScript code compiled directly to `.wasm` binaries via AssemblyScript compiler (`asc`).
  - Pre-configured with `asconfig.json`, `assembly/tsconfig.json`, Node.js Wasm executor, and unit test suite.
- **Icon Overrides**:
  - Added icon mappings in `src/utils/techIcons.ts` for Google Apps Script, AssemblyScript (Wasm), React Native Expo, and Inferno.js.
- **Standalone CLI Package (v1.0.5)**:
  - Independent npm package distribution in `packages/cli` (`lazystack`).
  - Added interactive and flag-driven `init` for preset-based blueprint creation.
  - Added `search` across frameworks, databases, presets, and testing tools with JSON support.
  - Added `validate` and `plan` commands for blueprint analysis without scaffolding.
  - Added `doctor` diagnostic checks for toolchains and Docker prerequisites.
  - Added dry-run mode and `--force` confirmation before writing into non-empty directories.
- **Desktop Application Release**:
  - Built Linux AppImage (`LazyStack-1.0.5.AppImage`) and Windows portable executable (`LazyStack 1.0.5.exe`).

## [1.0.4] - 2026-10-26

### Added
- Native project generation with optional unified monorepo workspace.
- FastAPI API-service profile with complete OpenAPI specification integration.
- Typed TypeScript client generation connected to OpenAPI contracts.
- Service and network architecture diagrams with SVG and Markdown export.
- Expanded scaffold and boot CI matrix covering JavaScript/TypeScript, Python, Go, Rust, Java, Kotlin, and PHP.

## [1.0.3] - 2026-10-26

### Added
- Expanded stack catalog with additional backend, database, and devops templates.
- Hotfix for database tooling and connection string generation.

## [1.0.2] - 2026-10-26

### Added
- UI polish and preset selection enhancements.
- Template generation bug fixes and reliability improvements.

## [1.0.0] - 2026-10-24

### Added
- Initial production release of LazyStack.
- Interactive Electron desktop builder with tech stack cart and monorepo scaffolding.
- Docker Compose orchestration generation for microservices and polyglot stacks.
- CLI scaffolding tool with configuration export and blueprint import.
- 1-click curated stack presets.
