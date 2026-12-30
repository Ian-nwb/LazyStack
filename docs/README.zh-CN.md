<p align="center">
  <img src="../build/icon.png" alt="" width="88" height="88">
</p>

<h1 align="center">LazyStack</h1>

<p align="center">
  选择你的框架、数据库与目录架构，LazyStack 自动生成完整项目：<br>
  原生应用目录、Docker Compose、<code>.env</code>、反向代理，以及一条命令启动全栈。
</p>

<p align="center">
  <a href="https://github.com/Ian-nwb/LazyStack/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/Ian-nwb/LazyStack?label=release&color=111"></a>
  <a href="https://github.com/Ian-nwb/LazyStack/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Ian-nwb/LazyStack/ci.yml?branch=main&label=CI"></a>
  <a href="https://www.npmjs.com/package/lazystack"><img alt="npm" src="https://img.shields.io/npm/v/lazystack?label=cli&color=111"></a>
  <a href="../LICENSE"><img alt="MIT License" src="https://img.shields.io/github/license/Ian-nwb/LazyStack?color=111"></a>
</p>

<p align="center">
  <a href="https://github.com/Ian-nwb/LazyStack/releases/latest"><b>下载</b></a> ·
  <a href="https://lazystack-showcase.vercel.app">官网</a> ·
  <a href="../README.md">English</a> ·
  <a href="#使用指南">使用指南</a> ·
  <a href="#cli">CLI</a> ·
  <a href="../CHANGELOG.md">更新日志</a> ·
  <a href="../.github/CONTRIBUTING.md">参与贡献</a>
</p>

![LazyStack 应用栈界面](../showcase/assets/screens/v5/stack.webp)

LazyStack 是一款用于快速启动多语言全栈项目的桌面应用与命令行工具。你可以将 React 前端、FastAPI 服务、Go 微服务、Expo 移动应用与 PostgreSQL、Redis 自由组合，选择一种架构布局，即可生成遵循各框架原生规范的项目树，并通过 `npm run dev` 一键启动整个技术栈。

**当前版本：5.8.0。** 新增 **Goose (Plod)** 与 **React (Create React App)**（共 43 种语言、208 个框架），同步更新桌面应用、CLI、LazyStack Pocket 移动应用与展示页。5.8.0 在桌面应用、LazyStack Pocket 移动应用与展示页中新增 **Blood**、**Rattle** 与 **Sails.js**（共 43 种语言、208 个框架），附原生起始模板、Docker/启动命令、项目导入识别、画布规划器说明与离线图标。桌面应用、CLI 与 Android 配套 APK 均为 **5.8.0**。5.6.0 提升画布估算准确度：为 Neon 补充休眠唤醒冷启动估算（同步反映在 `p50`/`p95`/`p99` 与逐步耗时中），当节点自带托管商支持项目默认城市时自动继承默认城市，在项目默认托管下拉框中排除 `serverless` 托管商，并在组件落入不兼容托管方式时显示警告。5.3.4 为画布 **导出** 菜单新增 **图片（PNG）** 下载与 **复制图片（PNG）** 功能，并修复空画布调用 `diagram()` 时的尺寸异常。5.3.3 为画布 **添加组件** 新增分类筛选标签并移除 80 条上限，修复 `src/planner/engine.ts` 中托管数据库跨提供商延迟估算，为客户端应用隐藏仅服务端适用的配置项，在 **估算** 面板显示各用户群 `p50`/`p95`/`p99` 与首次访问耗时，并修复导出菜单引用冲突。5.3.2 将桌面应用内全部原生 `<select>` 下拉框替换为自定义 DOM `Select` 组件（修复 Linux/Electron 下点击下拉框立即关闭的问题），并修复画布规划器托管/城市筛选、导出菜单关闭、数值输入校验、拖拽坐标与托管同步问题。5.3.1 修复画布区域因缺少宽高而折叠为 `0px` 的问题。5.3.0 将 LazyStack Pocket 的交互式 **画布（Canvas）** 规划器带到桌面应用（实时负载、承载能力、`p50` 至 `p99`、成本、可用性、拖拽编辑、报告/SVG/k6 导出、离线图标，以及在 `lazystack.json` 与分享码中保存 `plan`），并在 CLI 中新增 `lazystack estimate`（支持 `--json`）。5.2.0（仅限移动应用）为 Pocket 新增自定义服务器、城市、可编辑的用户群、通信协议、CDN 等服务、p50 至 p99 响应时间，以及每个框架、数据库和代理的历史。5.1.0 为 Pocket 新增托管、成本与流量规划以及性能排名。5.0.1 新增了 LazyStack Pocket。5.0.0 带来全新界面：用一个侧边栏取代标签页，并新增页面，可在写入前查看每个文件、检查本机是否就绪、运行项目并查看实时日志。还新增撤销与重做、自动保存、命令面板（Ctrl+K）、保存方案、分享码以及每个应用的自定义环境变量。详见[更新日志](../CHANGELOG.md)。4.4.0 是采用经典界面的最后一个版本，[仍可下载](https://github.com/Ian-nwb/LazyStack/releases/tag/v4.4.0)。4.4.0 新增 Jetzig（Zig，实验性），并将 Haskell 拆分为独立的 Scotty 与 Servant 模板（总计 203 个框架）。4.3.1 修复了 7 个无法安装或构建的起始模板：Egg.js、MidwayJS、Kitex、Laravel (Go)、Roda、Lynx 与 Zig。4.3.0 新增 C++ 微框架 Crow（总计 201 个框架）。4.2.0 框架总数达到 200：新增 Groovy（Spring Boot、Micronaut、Grails）、Visual Basic（ASP.NET Core）与 Object Pascal（Free Pascal），并完成中文界面（含全部框架描述）。4.1.0 新增 6 个框架（总计 195 个框架）：Rust 上的 Rune 脚本、华为仓颉（stdx net.http）及 CJoy、Spire（天擎）Web 框架、MoonBit，以及 Python Taichi GPU 计算；环境检测新增 MoonBit 与仓颉工具链。4.0.0（中文生态更新）新增 Hertz、Kitex、Kratos、Apache Dubbo、Modern.js、UmiJS、Egg.js、MidwayJS、Hippy、ArkUI、Lynx 与 Laravel (Go/Rust)，并加入简体中文界面。详见[更新日志](../CHANGELOG.md)。

## 下载

| 平台 | 安装包 |
| --- | --- |
| Linux x64 | [`LazyStack-5.8.0.AppImage`](https://github.com/Ian-nwb/LazyStack/releases/download/v5.8.0/LazyStack-5.8.0.AppImage) |
| Windows x64 | [`LazyStack.5.8.0.exe`](https://github.com/Ian-nwb/LazyStack/releases/download/v5.8.0/LazyStack.5.8.0.exe)（便携版） |
| Android 7+ | [`LazyStack-Pocket-5.8.0.apk`](https://github.com/Ian-nwb/LazyStack/releases/download/v5.8.0/LazyStack-Pocket-5.8.0.apk)（配套应用） |
| macOS | 暂未提供（赞助我一台 MacBook 即可做应用签名） |

CLI 已发布至 npm：`npx lazystack --help`。

运行生成的项目需要安装 Docker 与 Docker Compose，以及所选框架对应的本地工具链。桌面端的 **本机工具** 页面可检查并安装缺失工具。

## 功能亮点

- **208 个框架，覆盖各类角色。** 前端、后端服务、全栈应用、后台任务、桌面与移动端客户端以及脚本，涵盖 JavaScript/TypeScript、Python、Go、Rust、Java、Kotlin、C#、F#、PHP、Ruby、Elixir、Swift、Dart、Elm、Perl、Goose、Blood、Rattle 等众多语言。详见[完整列表](#支持的框架数据库与工具)。
- **框架原生起始模板。** 每个应用都按各自官方初始化器的风格生成（`create-expo-app`、`nest new`、`django-admin startproject`、`mix phx.new`、`dx new`、`dotnet new maui`、start.spring.io 等），并自带可通过的测试、`.gitignore` 和 README。
- **47 种数据库与服务。** PostgreSQL（含 TimescaleDB 和 pgvector）、MySQL、MongoDB、Redis、Dragonfly、Kafka、NATS、CockroachDB、ClickHouse、Qdrant、Elasticsearch、Typesense 等在 Compose 中运行并自动生成凭据与健康检查；Supabase、Firebase、Neon、Turso 等云服务自动生成 SDK 客户端与环境变量。可选管理界面：Adminer、pgAdmin、Prisma Studio、phpMyAdmin、Mongo Express、Redis Commander、Kafka UI、NATS NUI。
- **开发者服务。** Keycloak（预配领域、每个应用一个 OIDC 客户端以及 `dev`/`dev` 用户）、Mailpit（捕获所有 SMTP 邮件并提供网页收件箱）、LocalStack 与 DynamoDB Local（AWS 模拟）、Grafana LGTM（OpenTelemetry 链路、日志与指标）、Ollama（本地 LLM）、SeaweedFS（S3 存储）和 Temporal（持久化工作流），均通过常用变量（如 `OIDC_ISSUER_URL`、`SMTP_URL`、`AWS_ENDPOINT_URL` 和 `OTEL_EXPORTER_OTLP_ENDPOINT`）自动接入相关应用。
- **本机运行 Supabase 与 Firebase。** 在“自托管”下选择它们即可离线开发。本地 Supabase 通过 Supabase CLI 运行（Postgres、Auth、REST、Realtime、Storage 与 Studio）；LazyStack 生成 `supabase/config.toml`，随 `npm run dev` 启动，并为应用提供 `SUPABASE_URL` 与本地密钥。Firebase Emulator Suite（Auth、Firestore、Storage 与 Emulator UI）以 `demo-` 项目在 Compose 中运行，数据保存在卷中，并设置 `FIRESTORE_EMULATOR_HOST` 等变量供 Firebase SDK 直接使用。托管版 Supabase 和 Firebase 仍保留在“云服务”下。
- **15 种架构布局。** 标准 Monorepo、微服务、模块化单体、多语言混编、事件驱动、无服务器、DDD、六边形架构、整洁架构、CQRS、JAMstack 与边缘、移动与跨平台、数据平台、AI/ML，或自定义目录结构。**文件** 页面会展示准确结果。
- **端口冲突检查。** 重复端口（包括 RabbitMQ 管理界面等固定额外端口）会阻止生成；顶部横幅提供“自动修复”，`lazystack ports` 还会报告本机已占用的端口。
- **服务间连接。** 使用 URL、环境变量名、健康检查与启动顺序将应用连接起来。
- **一条命令启动全部服务。** `npm run dev`（或 `lazystack dev`）会先在 Docker 中启动数据库，再按依赖顺序在本机启动每个应用，每个应用都会等它调用的服务通过健康检查后再启动。终端中会显示交互式面板：每个服务一行并显示健康状态、可过滤的日志面板、一键重启，以及各 `.env` 变量的指向。
- **部署文件。** Docker Compose、Nginx/Apache/Caddy/Traefik 配置、Kubernetes 清单、Helm Chart、AWS/GCP/DigitalOcean 的 Terraform、用于构建镜像并通过 SSH + Compose 部署的 GitHub Actions 工作流、每个应用的 `fly.toml`、Render Blueprint 与 GitLab CI。
- **托管规划。** 根据应用的角色与连接建议适合的托管类型（静态 / CDN、无服务器、BaaS、PaaS、自托管 PaaS、托管容器、Kubernetes、云虚拟机、VPS 或物理服务器），展示示例服务，并供你手动选择。在你选择之前，应用默认保持为 **仅本地**。选择会保存到蓝图、写入 `docs/hosting.md`，并可通过 `lazystack hosting` 查看。详见[托管规划](#托管规划)。
- **可复现的工具链。** 每个项目都包含 `mise.toml`（运行 `mise install` 即可获取准确的 Node、Python、Go、Java、.NET、Rust 等版本，无需 root 权限）和用于 VS Code 与 Codespaces 的 `.devcontainer`，此外还有 `.editorconfig`、Lefthook 提交前格式化工具和 Renovate。
- **模板升级。** `lazystack upgrade` 通过三方合并将新版 LazyStack 的修复引入你已生成的项目：未修改的文件会自动更新，你的改动会被保留，冲突处添加标准冲突标记，所有改动文件都会先备份。
- **已有项目。** 打开你现有的目录：LazyStack 会自动识别其中的应用、数据库与代理，以架构图展示，并在不改动你代码的情况下新增服务。
- **按应用选配测试工具。** Jest、Vitest、pytest、JUnit、Playwright、Cypress、k6、Pact、Storybook、OWASP ZAP 等，可按应用按需启用。

## 托管规划

**托管** 页面（以及 `lazystack hosting`）会根据每个应用的角色、框架与连接建议适合的托管类型，并列出备选方案、示例服务和适用的 LazyStack 文件。在你选择之前，所有应用默认都是 **仅本地**：项目通过开发编排器和 Compose 在你的电脑上运行。托管规划仅供参考，绝不会新增或修改部署文件，只会指向 LazyStack 已经生成的文件。你的选择会保存为 `lazystack.json` 中应用的 `hosting` 字段，并写入生成项目的 `docs/hosting.md`。

| 类型 | 说明 | 适合 | 注意事项 | 示例 | 维护成本 | LazyStack 生成的文件 |
| --- | --- | --- | --- | --- | --- | --- |
| 仅本地（默认） | 运行在你的电脑上，不部署 | 开发、演示、个人与仅限局域网的工具 | 无法从互联网访问；电脑关机即停止 | Docker Compose、`lazystack dev` | 无 | 开发编排器、Compose、`.env` |
| 静态 / CDN | 构建产物由全球 CDN 提供，无需服务器 | 单页应用、文档、营销网站、Astro/SvelteKit/Vite 静态构建 | 无法运行服务端代码；API 需另行部署 | Cloudflare Pages、Netlify、GitHub Pages、S3 + CloudFront | 无 | – |
| 无服务器 | 按请求运行函数，可缩容到零 | SSR 应用、轻量 API、Webhook、流量突增或较低 | 冷启动、执行时长限制、不支持长连接、按用量计费 | Cloudflare Workers、Vercel、Netlify Functions、AWS Lambda、Google Cloud Functions、Azure Functions | 无 | – |
| BaaS | 由客户端直接调用的托管后端（认证、数据库、存储、函数） | 后端主要是 CRUD + 认证的应用；移动端与纯前端团队 | 被服务商的 API 绑定；自定义逻辑只能塞进它们的函数里 | Supabase、Firebase、Appwrite Cloud、PocketBase（托管版）、Convex | 无 | 云服务客户端、`.env` |
| PaaS | 推送代码或 Dockerfile，平台负责运行和扩缩容 | 全栈应用、带数据库的 API、快速上手 | 常驻服务空闲时也计费；托管数据库需额外付费 | Railway、Render、Fly.io、Heroku、DigitalOcean App Platform、Koyeb | 低 | `fly.toml`、`render.yaml`、Terraform（DigitalOcean App Platform）、Dockerfile |
| 自托管 PaaS | 在你自己的服务器上实现 PaaS 式的 git push 部署 | 以 VPS 的价格获得类似 Heroku 的体验；一台机器上运行许多小应用 | 底层服务器仍需你自己维护 | Coolify、Dokku、CapRover、Kamal | 中 | Compose、Dockerfile |
| 托管容器 | 在托管运行时上运行你的 Docker 镜像，无需维护集群 | Docker 应用、多语言技术栈、可缩容到零的容器 | 配置比 PaaS 多 | Google Cloud Run、AWS App Runner、AWS ECS Fargate、Azure Container Apps | 低 | Dockerfile、Terraform（AWS ECS、GCP Cloud Run） |
| Kubernetes | 运行你的容器的托管集群 | 服务数量多、自动扩缩容、已在使用 K8s 的团队 | 学习曲线陡峭；空闲时集群也产生费用 | GKE、EKS、AKS、DigitalOcean Kubernetes、Linode LKE | 高 | K8s 清单、Helm Chart |
| 云虚拟机 | 来自大型云厂商的虚拟机，位于其网络与 IAM 之内 | 需要 AWS/GCP/Azure 其他服务的工作负载（私有网络、托管数据库、IAM）、合规要求、预留 / 竞价实例定价 | 同等配置比 VPS 更贵；出网流量和附加服务单独计费；操作系统需你自己维护 | AWS EC2、Google Compute Engine、Azure Virtual Machines、Oracle Cloud | 高 | Compose、GitHub Actions SSH 部署、代理配置 |
| VPS | 按月固定价格的简单虚拟服务器 | 稳定负载下成本最低、完全掌控、通过 Compose 把整个技术栈和数据库放在一台机器上 | 更新、备份、TLS 与监控都需你自己处理 | Hetzner、DigitalOcean Droplets、Linode、Vultr、AWS Lightsail | 高 | Compose、代理配置、GitHub Actions SSH 部署 |
| 物理服务器 | 独享的物理服务器（租用或自有 / 本地机房） | 持续高负载、GPU、必须留在自有硬件上的数据 | 硬件故障、无法即时扩容、维护工作量最大 | Hetzner 独享服务器、OVHcloud、Latitude.sh、家庭实验室或本地服务器 | 高 | Compose、代理配置 |

**VPS 与云虚拟机的区别。** VPS 是普通主机商提供的固定价格服务器；云虚拟机位于 AWS/GCP/Azure 之内，可使用它们的网络、IAM 和托管服务，并按资源计费。

**判断规则。** 命中第一条规则即采用。

| # | 条件 | 建议 | 备选 |
| --- | --- | --- | --- |
| 1 | 桌面端、移动端或其他运行在设备上的应用 | 不托管 | – |
| 2 | 静态网站，或构建为静态文件的前端（Vite SPA、Angular、Elm、Yew、Gatsby 等） | 静态 / CDN | BaaS（当技术栈唯一的后端是 Supabase、Firebase、Appwrite 等时）、PaaS、VPS |
| 3 | 后台任务，或连接到消息队列 / 工作流引擎（Kafka、NATS、RabbitMQ、Temporal 等）的应用 | PaaS | 托管容器、VPS、云虚拟机 |
| 4 | 全栈或服务端渲染应用 | 若框架有适配器（Next.js、Nuxt、SvelteKit、Astro、Remix 等）则建议无服务器，否则建议 PaaS | PaaS 或托管容器、自托管 PaaS |
| 5 | 连接到数据库的后端 | PaaS | VPS、云虚拟机、托管容器 |
| 6 | 其他任意带有 Dockerfile 的应用 | 托管容器（Hono 和 Cloudflare Workers 建议无服务器） | PaaS、Kubernetes、VPS |
| 7 | 其他情况 | PaaS | VPS、云虚拟机 |

规划器还会附加技术栈层面的说明：当存在多个应用或任意数据库时提示使用带 Compose 文件的 VPS；当服务端应用达到四个及以上时提示 Kubernetes；如果已在使用 AWS 或 GCP，则提示使用已生成的 Terraform。

**选择之前：**

- 免费套餐可能仅限个人使用，或在额度用完后停止服务。
- 按用量计费可能超支，请设置消费提醒或上限。
- 数据库通常单独计费。
- 云虚拟机和大型云厂商的服务会对出网流量（离开其网络的数据）收费。
- PaaS、无服务器和 BaaS 会替你管理服务器；VPS、云虚拟机和物理服务器需要你自己维护。

价格与免费套餐经常变动，确定前请以服务商的定价页面为准。

参考 Flavio Copes 的 [Where to host your app](https://flaviocopes.com/where-to-host/)。

## 支持的框架、数据库与工具

LazyStack 内置 43 种语言的 **208 个框架**、**47 种数据库与服务**、32 种测试工具、15 种架构布局、8 个技术栈预设与 4 种反向代理。下方每个框架都会生成原生的起始模板，包含 Dockerfile、测试、README 和 `.gitignore`。

### 框架（208）

| 语言 | 框架与应用类型 |
| --- | --- |
| JavaScript / TypeScript | Vanilla Node.js (http) (后端), Deno 2.0 (Native Server / Oak) (后端), Deno (Fresh Framework) (全栈), Bun (ElysiaJS) (后端), Express (后端), Fastify (后端), NestJS (后端), Hono (后端), Next.js (App Router) (全栈), Nuxt 3 (Vue Fullstack) (全栈), Remix / React Router v7 (全栈), SvelteKit (全栈), Astro (Content & Islands) (全栈), React 19 + Vite (前端), React + MUI (Material UI) (前端), Vue.js 3 + Vite (前端), Angular 18+ (前端), SolidJS + Vite (前端), Qwik + Qwik City (前端), Inferno (React-Compatible) (前端), Ionic (Capacitor Mobile) (桌面/移动端), Capacitor (Web to Native) (桌面/移动端), Electron Desktop Client (桌面/移动端), React Native (Expo) (桌面/移动端), Google Apps Script (后台任务), AssemblyScript (Wasm) (后台任务), TanStack Start (React) (全栈), SolidStart (全栈), Lit (Web Components) (前端), Quasar (Vite) (前端), Svelte + Vite (前端), Preact + Vite (前端), Gatsby (前端), Vike (React) (前端), RedwoodJS (全栈), Blitz.js (全栈), Meteor (全栈), Next.js + tRPC (全栈), AdonisJS (后端), Koa (后端), Bun (Bun.serve) (后端), Eleventy (静态站点), Docusaurus (静态站点), VitePress (静态站点), Alpine.js + Vite (前端), React + Tailwind + shadcn/ui (前端), Astro Starlight (Docs) (静态站点), Cloudflare Workers (Hono) (后端), Browser Extension (WXT) (桌面/移动端), Nitro (UnJS) (后端), hapi (后端), Directus (headless CMS) (后端), Ember.js (Octane) (前端), Strapi 5 (headless CMS) (后端), Payload 3 (headless CMS) (全栈), Feathers 5 (后端), LoopBack 4 (后端), Encore.ts (后端), Modern.js (全栈), UmiJS (前端), Egg.js (后端), MidwayJS (后端), Hippy (桌面/移动端), Lynx (ReactLynx) (桌面/移动端), Sails.js (后端), React (Create React App) (前端) |
| Python | Vanilla Python (WSGI) (后端), Python (FastAPI) (后端), Python (Django) (全栈), Python (Flask) (后端), Reflex (Python Full-Stack UI) (全栈), NiceGUI (Python Web UI) (全栈), Anvil (Hosted Python Full-Stack) (全栈), Python (Litestar) (后端), Python (Sanic) (后端), Python (Starlette) (后端), Python (Tornado) (后端), Python (Pyramid) (后端), Python (Streamlit) (全栈), Python (Gradio) (全栈), Python (Django Ninja) (后端), Python (Plotly Dash) (全栈), Python (FastHTML) (全栈), MkDocs Material (静态站点), Python (Quart) (后端), Python (Falcon ASGI) (后端), Python (aiohttp) (后端), Python (Bottle) (后端), Python (Robyn) (后端), Python (Taichi) (后台任务) |
| Rust | Rust (Actix-Web) (后端), Rust (Axum) (后端), Rust (GPUI Desktop) (桌面/移动端), Rust (Dioxus) (前端), Rust (Slint Desktop) (桌面/移动端), Rust (Bevy Game Engine) (桌面/移动端), Rust (Yew WebAssembly) (前端), Rust (Leptos WebAssembly) (前端), Tauri Desktop App (Rust + Web) (桌面/移动端), Rust (Poem OpenAPI) (后端), Rust (Rocket) (后端), Rust (Loco) (后端), Rust (Warp) (后端), Rust (Salvo) (后端), Rust (Topcoat) (全栈，实验性), Laravel (Rust) (全栈), Rust (Rune scripting) (后端) |
| Go | Vanilla Go (net/http) (后端), Go (Gin) (后端), Go (Fiber) (后端), Go (Echo) (后端), Go (Chi Router) (后端), Go (Goravel) (后端), Hugo (静态站点), Go (templ + HTMX) (全栈), Go (Beego) (后端), Go (Iris) (后端), Go (Buffalo) (后端), Go (Hertz) (后端), Go (Kitex) (后端), Go (Kratos) (后端), Laravel (Go) (全栈) |
| Java | Vanilla Java (JDK HttpServer) (后端), Java (Spring Boot 3) (后端), Java (JavaFX Desktop) (桌面/移动端), Java (Swing Desktop) (桌面/移动端), Java (Quarkus) (后端), Java (Micronaut) (后端), Java (Javalin) (后端), Java (Eclipse Vert.x) (后端), Java (Jakarta EE / WildFly) (后端), Java (Vaadin Flow) (全栈), Java (Apache Dubbo) (后端) |
| PHP | Vanilla PHP (后端), PHP (Laravel 12) (全栈), PHP (Symfony 7) (全栈), PHP (Slim 4) (后端), WordPress (全栈), PHP (CodeIgniter 4) (后端), PHP (CakePHP 5) (全栈), Laravel + Inertia (React) (全栈), Laravel + Livewire (全栈), PHP (Phalcon) (后端) |
| Dart | Dart (Flutter Web & Multiplatform) (桌面/移动端), Dart (Shelf) (后端), Dart (Serverpod) (后端), Dart (Jaspr) (全栈), Dart (Dart Frog) (后端) |
| Kotlin | Kotlin/JS Browser Frontend (前端), Kotlin (Ktor / Spring Boot) (后端), Compose Multiplatform (Desktop) (桌面/移动端), Android (Jetpack Compose) (桌面/移动端), Kotlin (Spring Boot) (后端) |
| Ruby | Ruby (Ruby on Rails 7/8) (全栈), Jekyll (静态站点), Ruby (Sinatra) (后端), Ruby (Hanami 2) (后端), Ruby (Roda) (后端) |
| C# | C# (ASP.NET Core Web API) (后端), C# (Blazor Server/WASM) (全栈), C# (.NET MAUI) (桌面/移动端), C# (Razor Pages) (全栈) |
| Cangjie | Cangjie (stdx net.http) (后端), Cangjie (CJoy) (后端), Cangjie (Spire 天擎) (后端) |
| Groovy | Groovy (Spring Boot) (后端), Groovy (Micronaut) (后端), Grails (后端) |
| Swift | SwiftUI Apple Client (桌面/移动端), Swift (Vapor 4) (后端), Swift (Hummingbird 2) (后端) |
| C++ | C++ (Drogon Framework) (后端), C++ (Crow) (后端) |
| Goose | Goose (Vanilla) (后台任务), Goose (HTTP) (后端，实验性), Goose (Plod) (后端，实验性) |
| Haskell | Haskell (Scotty) (后端), Haskell (Servant) (后端) |
| HTML / CSS / JS | Vanilla HTML5 / CSS3 / JS (前端), HTMX + Modern Web (前端) |
| R | R (Plumber API) (后端), R (Shiny) (全栈) |
| Zig | Zig (std.http) (后端), Zig (Jetzig) (全栈，实验性) |
| ArkTS | ArkUI (HarmonyOS) (桌面/移动端) |
| Assembly | Assembly (x86_64 NASM) (后端，实验性) |
| Bash | Bash Shell Worker / CLI Service (后台任务) |
| Blood | Blood (后台任务，实验性) |
| C | C (libmicrohttpd / POSIX) (后端) |
| Clojure | Clojure (Ring / Kit) (后端) |
| Crystal | Crystal (Kemal) (后端) |
| Elixir | Elixir (Phoenix LiveView) (后端) |
| Elm | Elm (Browser.element) (前端) |
| Erlang | Erlang (Cowboy) (后端) |
| F# | F# (Giraffe) (后端) |
| Gleam | Gleam (Wisp) (后端) |
| Julia | Julia (Genie.jl) (后端) |
| Lua | Lua (OpenResty / Lapis) (后端) |
| MoonBit | MoonBit (后台任务) |
| Nim | Nim (HappyX) (后端) |
| Object Pascal | Object Pascal (Free Pascal fpWeb) (后端) |
| OCaml | OCaml (Dream) (后端) |
| Perl | Perl (Mojolicious) (后端) |
| Rattle | Rattle (后台任务，实验性) |
| Scala | Scala (Play Framework) (后端) |
| SQL | SQL Migration & Seeder Service (后台任务) |
| V | V (veb) (后端) |
| Visual Basic | Visual Basic (ASP.NET Core) (后端) |

### 数据库、消息队列与云服务（47）

自托管服务会在 Docker Compose 中运行，并带有健康检查与自动生成的凭据；云服务会生成 SDK 客户端文件与环境变量。

| 分类 | 服务 |
| --- | --- |
| 关系型（SQL） | PostgreSQL 16, MySQL 8.4 LTS, MariaDB 11, ScyllaDB (Ultra-Fast Cassandra), CockroachDB (Distributed SQL) |
| 文档型 | MongoDB 7, SurrealDB v2 |
| 键值型 | DynamoDB Local |
| 缓存 | Redis 7 (Alpine), Valkey 8 (Linux Foundation), Memcached (Distributed Cache), Dragonfly (Redis-Compatible) |
| 分析（OLAP）与时序 | ClickHouse OLAP, InfluxDB 2 (Time Series), TimescaleDB (Postgres Time Series) |
| 图数据库 | Neo4j Graph Database |
| 嵌入式 | SQLite (Embedded / Shared File) |
| 向量数据库 | Qdrant Vector DB (AI & Embeddings), pgvector (Postgres + Vector Search) |
| 搜索引擎 | Meilisearch (Instant Full-Text), OpenSearch (Search & Analytics), Typesense (Typo-Tolerant Search), Elasticsearch 9 (Single Node) |
| 对象存储 | MinIO (S3-Compatible Object Store), SeaweedFS (S3-Compatible Storage) |
| 消息队列与流式处理 | RabbitMQ (Message Broker + GUI), Apache Kafka (Event Streaming / KRaft), Eclipse Mosquitto (MQTT Broker), Redpanda (Kafka API, no JVM), NATS (JetStream Messaging) |
| 认证与身份（OIDC） | Keycloak (OIDC / SSO) |
| 开发者工具（邮件、AWS 模拟） | Mailpit (Dev SMTP + Inbox), LocalStack (AWS Emulator) |
| 可观测性（OpenTelemetry） | Grafana LGTM (OpenTelemetry) |
| 本地 AI | Ollama (Local LLMs) |
| 工作流与持久化任务 | Temporal (Durable Workflows) |
| 后端即服务（SDK 客户端 + 环境变量） | Firebase Emulator Suite (local), Supabase (local, via CLI), Supabase (Postgres + Auth + Realtime), Firebase (Firestore + Auth + Storage), Appwrite (Open-Source BaaS), Convex (Reactive Backend), Pocketbase (Single-Binary BaaS) |
| 托管云数据库（SDK 客户端 + 环境变量） | PlanetScale (Serverless MySQL), Neon (Serverless Postgres), Turso (Edge SQLite / libSQL), Upstash (Serverless Redis + Kafka) |

### 数据库管理界面

| 数据库 | 管理界面 |
| --- | --- |
| PostgreSQL 16 | Adminer, pgAdmin, Prisma Studio |
| MySQL 8.4 LTS | Adminer, phpMyAdmin, Prisma Studio |
| MariaDB 11 | Adminer, phpMyAdmin, Prisma Studio |
| MongoDB 7 | Mongo Express |
| Redis 7 (Alpine) | Redis Commander |
| Valkey 8 (Linux Foundation) | Redis Commander |
| Apache Kafka (Event Streaming / KRaft) | Kafka UI |
| Redpanda (Kafka API, no JVM) | Kafka UI |
| NATS (JetStream Messaging) | NATS NUI |
| TimescaleDB (Postgres Time Series) | Adminer, pgAdmin |
| pgvector (Postgres + Vector Search) | Adminer, pgAdmin |
| Dragonfly (Redis-Compatible) | Redis Commander |

### 测试工具（32）

| 分类 | 工具 |
| --- | --- |
| 单元测试与组件测试 | Jest, Vitest, Mocha, AVA, Node.js test runner, Testing Library, pytest, Hypothesis, Go test, Testify, Rust test harness, cargo-nextest, JUnit 5, xUnit, PHPUnit, Pest |
| API 与集成测试 | Supertest, Newman (Postman CLI), Bruno CLI, Swagger UI + OpenAPI (Redocly CLI), REST Assured, Schemathesis |
| 浏览器端到端测试（E2E） | Playwright, Cypress, WebdriverIO, Puppeteer |
| 视觉与组件文档 | Storybook |
| 性能测试 | k6, Locust |
| 契约测试 | Typed OpenAPI client (TypeScript), Pact |
| 安全测试 | OWASP ZAP baseline |

### 架构布局（15）

| 布局 | 结构 |
| --- | --- |
| Standard Monorepo | 应用在 `apps/`，共享代码在 `packages/` |
| Microservices Decoupled | 每个服务一个目录，各自独立数据存储 |
| Domain-Driven Design (DDD) | 领域在 `domains/`，共享内核在 `core/` |
| Polyglot | 按角色将应用分为 `frontend/` 与 `backend/` |
| Modular Monolith | 功能模块在 `modules/`，共享库在 `libs/` |
| Hexagonal / Ports & Adapters | 服务加上共享领域核心与适配器 |
| Serverless & Cloud-Native | 函数在 `functions/`，Web 客户端在 `web/` |
| Event-Driven Services | 服务、消费者与带类型的事件契约 |
| Data Platform | 流水线、采集服务与仪表板 |
| AI / ML & LLM Platform | 模型、智能体、推理、评测与提示词 |
| Clean Architecture / Onion | 服务加上共享领域规则与用例 |
| CQRS & Event Sourcing | 命令服务、投影与事件契约 |
| JAMstack & Edge Platform | 站点在 `sites/`，边缘函数在 `edge/` |
| Mobile & Cross-Platform Monorepo | 移动、Web 与桌面应用及共享包 |
| Custom Structure | 自定义目录结构规范 |

### 技术栈预设（8）

一键起步方案，也可通过 `lazystack scaffold --preset <id>` 使用。

| 预设 | id | 包含内容 |
| --- | --- | --- |
| T3 Next.js Stack | `t3-stack` | Next.js App Router、Postgres 与 Nginx 反向代理 |
| FastAPI + React Stack | `fastapi-react` | 异步 Python 后端、React 前端与 Redis 缓存 |
| Modern MERN Stack | `modern-mern` | React TypeScript 前端、Express 与 MongoDB |
| Go Echo + Vue 3 | `go-vue` | 高性能 Go 微服务、Vue 3 与 Postgres |
| Rust Axum High-Perf | `rust-axum` | 类型安全、内存高效的 Rust 服务、SolidJS 与 Valkey |
| Modern.js + Hertz | `modernjs-hertz` | 字节跳动 Modern.js 应用、CloudWeGo Hertz Go 服务、Postgres、Redis 与 Nginx |
| UmiJS + Kratos | `umijs-kratos` | 蚂蚁集团 UmiJS React 应用、Bilibili Kratos Go 微服务、Postgres 与 Nginx |
| UmiJS + MidwayJS | `umijs-midway` | 蚂蚁集团 UmiJS 前端、阿里巴巴 MidwayJS TypeScript IoC 后端、Postgres 与 Nginx |

### 反向代理与部署

- **反向代理：** Nginx、Apache httpd、Caddy、Traefik（或无）。
- **部署文件：** Docker Compose（生产与开发）、Kubernetes 清单、Helm Chart、AWS/GCP/DigitalOcean 的 Terraform 以及 GitHub Actions 工作流。
- **工作区模式：** 原生模式（每个应用仅保留其自身生态文件）或统一的 pnpm + Turborepo 工作区（带共享 `packages/types`）。

## 界面截图

| | |
| --- | --- |
| ![框架选择器](../showcase/assets/screens/v5/picker.webp) | ![服务关系图](../showcase/assets/screens/v5/diagram.webp) |
| **框架选择器。** 按类型与语言筛选，收藏常用框架，预览起始模板内容，支持批量添加。 | **架构图。** 展示应用、服务连接及其使用的数据库。 |
| ![文件预览](../showcase/assets/screens/v5/files.webp) | ![就绪检查](../showcase/assets/screens/v5/ready.webp) |
| **文件。** 在写入之前查看每个文件的完整内容。 | **就绪检查。** 列出缺失工具、被占用端口以及仅能由你手动完成的步骤。 |

## 使用指南

本指南介绍完整流程：安装、设计技术栈、生成、运行、选择托管、后续修改、升级与部署。每一步都同时支持桌面应用和 CLI。

### 1. 安装

- **桌面应用：** 从[下载](#下载)获取 AppImage（Linux）或便携版 `.exe`（Windows）。设计和生成项目无需安装任何其他软件。
- **CLI：** `npx lazystack help`（需要 Node.js 22+）。如果经常使用，可通过 `npm install -g lazystack` 全局安装。
- **运行生成的项目**需要 Docker（用于数据库和服务）以及所选框架的工具链（Node.js、Python、Go、Rust、JDK、.NET 等）。**就绪检查** 与 **本机工具** 页面及 `lazystack doctor` 会显示缺少什么并指导安装。每个项目还会生成 `mise.toml`（运行 `mise install` 即可拉取准确版本）和开发容器配置。

### 2. 设计技术栈（桌面应用）

1. 在顶部栏填写 **项目名称** 和 **父目录**（顶部栏支持 **中文 / EN** 实时切换与深浅色主题切换）。目标路径为 `<父目录>/<名称>`。所有改动会自动保存，**撤销**（Ctrl+Z）覆盖每次更改。
2. **开始：** 选择预设、已保存的方案、最近的项目，或粘贴分享码。**应用** 页面会列出栈内应用；从目录中添加更多框架，可筛选、收藏并提前查看模板文件。为每个应用设置目录名、端口和运行模式（Docker 或本机）。展开 **连接、健康检查与测试** 可配置：
   - 与其他应用的 **连接**（环境变量名如 `API_URL` 及目标 URL；被调用服务会先启动），
   - **健康检查**（HTTP 路径或命令），供 Compose 与开发面板使用，
   - **测试工具**（Jest、pytest、Playwright、k6、Pact 等），
   - **模板配置（profile）**（若有，例如带 CRUD、认证与迁移的 FastAPI API 服务）。

   **你的变量** 可为应用添加自定义环境变量。变量值仅写入该应用的 `.env`；蓝图与 `.env.example` 中只记录变量名。
3. **数据库：** 添加自托管数据库、消息队列与开发者服务（在 Compose 中运行并生成凭据）或云服务（生成 SDK 客户端与环境变量）。设置其作用范围（共享或指定单个应用）以及可选管理界面。
4. **网关：** 选择 Nginx、Apache、Caddy、Traefik 或无，并为每个应用设置路由前缀。**结构** 页面可设置架构布局与统一工作区。
5. 在写入前进行 **审查**：**文件** 展示所有文件及其内容，**架构图** 与 **端口** 展示服务拓扑，**托管** 建议每个应用的部署方式（见第 5 步），**就绪检查** 列出缺失工具、被占用端口及需要手动完成的步骤。
6. 底部状态栏显示首个问题，并提供修复端口冲突的按钮。点击 **生成项目**（Ctrl+Enter）即可写入项目。

**⋯** 菜单可导出或导入 `lazystack.json` 蓝图，并将技术栈复制为分享码。**Ctrl+K** 可搜索任意页面、框架、数据库或操作；Alt+1 至 Alt+0 用于切换页面。

**运行** 页面可用于任何已生成或已打开的项目：在 Docker 或开发模式下启动与停止项目、查看日志、打开应用页面、安装依赖、用编辑器或终端打开项目，以及更新到当前 LazyStack 版本。

### 3. 设计技术栈（CLI）

```bash
npx lazystack init --preset fastapi-react --name shop          # 写入 ./lazystack.json
# 编辑 lazystack.json：apps、databases、connections、healthCheck、hosting...
npx lazystack export --code -c lazystack.json                  # 生成分享码；scaffold --code <code> 可使用它
npx lazystack validate -c lazystack.json                       # 不写入文件，直接校验错误
npx lazystack plan -c lazystack.json                           # 预览服务与目录树
npx lazystack doctor -c lazystack.json                         # 检查此技术栈所需的工具链
npx lazystack ports -c lazystack.json                          # 检查重复端口及本机已占用的端口
npx lazystack scaffold -c lazystack.json --out ~/projects      # --out 为父目录
```

使用 `lazystack search <关键词>`、`list` 和 `presets` 可浏览目录。

### 4. 运行

```bash
cd ~/projects/shop
lazystack dev          # 或：npm run dev（统一工作区）、./scripts/dev.sh、.\scripts\dev.ps1
```

数据库会在 Docker 中启动并等待健康检查通过；随后各个应用会按依赖顺序在本机启动。在交互面板中，按 `2` 查看第二个应用的日志，按 `/` 过滤日志（如 `error`），按 `e` 查看环境变量指向，按 `r` 重启选中应用（在第 `0` 行按 `r` 则重启全部），按 `q` 停止。使用 `lazystack dev --plain` 输出纯文本日志，使用 `lazystack dev --docker` 将整个技术栈运行在容器中。

每个应用也自带 README，列出其原生启动命令（`uvicorn`、`go run`、`cargo run` 等）。

### 5. 选择托管

在你选择运行位置之前，所有应用默认都是 **仅本地**。**托管** 页面与 `lazystack hosting -c lazystack.json` 会为每个应用给出建议（静态 / CDN、无服务器、PaaS、托管容器等），包含理由、备选方案、示例服务和适用的生成文件。在页面中选择托管类型，或在 `lazystack.json` 中给应用设置 `"hosting": "paas"`。选择结果会写入 `docs/hosting.md`。详见[托管规划](#托管规划)。

### 6. 修改已有项目

- **桌面应用：** 点击 **打开已有项目** 读取目录（读取 `lazystack.json`，或自动识别框架、Compose 数据库与代理）。编辑技术栈后，点击 **预览并应用更改**，在写入前查看所有将创建或重新生成的文件。
- **CLI：**

  ```bash
  lazystack import --dir ./shop                                 # 查看 LazyStack 识别出的内容
  lazystack add --dir ./shop --tech go-gin --name billing --dry-run
  lazystack import --dir ./shop --out edited.json               # 编辑后执行：
  lazystack apply --dir ./shop --config edited.json --dry-run
  ```

你的应用代码绝不会被覆盖：只会创建新文件，`.env` 文件仅补充缺失的键，被重新生成的文件（Compose、代理配置、开发编排器、`docs/hosting.md`、`lazystack.json`）会先备份到 `.lazystack/backup/<时间戳>/`。

### 7. 升级到新版 LazyStack

当 LazyStack 新版本修复了某个模板（Dockerfile、工作流、起始模板）时，可以把修复同步到你的项目中：

```bash
git commit -am "before upgrade"        # 若有未提交的更改，upgrade 会拒绝运行
lazystack upgrade --dir ./shop --dry-run
lazystack upgrade --dir ./shop
git diff                               # 检查差异；若报告冲突，搜索 <<<<<<< yours
```

它会分别用生成该项目时的版本（通过 `npx lazystack@<version>` 从 npm 拉取）和当前版本渲染蓝图，然后对每个文件进行三方合并：你未修改过的文件会直接更新为新模板，你的改动会被保留，双方都修改过的文件会合并并在重叠处保留标准冲突标记。`.env` 文件仅补充缺失的键。2.1.0 之前创建的项目未记录版本号，请加上 `--from 2.0.0`（或你当时使用的版本）。

### 8. 部署

生成的项目包含 Compose 文件、Kubernetes 清单、Helm Chart、Terraform（AWS ECS、GCP Cloud Run、DigitalOcean App Platform）、每个应用的 `fly.toml`、Render Blueprint、GitLab CI，以及一个 GitHub Actions 工作流：它会将镜像推送到 GHCR，且在你设置 `DEPLOY_HOST` 变量后通过 SSH 使用 Compose 部署。托管规划会告诉每个应用应该使用哪些文件。

### 9. 故障排查

| 问题 | 处理方式 |
| --- | --- |
| 端口已被占用 | 运行 `lazystack ports -c lazystack.json`，或在应用中使用 **检查本机端口** / **自动修复端口** |
| 缺少工具链 | 前往 **本机工具** 页面（可直接安装）或运行 `lazystack doctor` |
| 面板中某应用显示 ✕ 失败 | 选中该应用查看日志；安装其依赖（见其 README），然后按 `r` |
| Docker 未运行 | 面板会提示并仍旧启动应用；启动 Docker 后重启它们 |
| 升级报告冲突 | 编辑包含 `<<<<<<< yours` 标记的文件，保留需要的内容后提交 |
| 想恢复旧文件 | 所有被重新生成或升级的文件都备份在 `.lazystack/backup/<时间戳>/` |

### 10. LazyStack 保存在项目中的文件

- `lazystack.json`：项目蓝图（应用、数据库、连接、布局、托管），以及 `$lazystack`（格式）和 `$generator`（生成或最近升级该项目时的 LazyStack 版本）。编辑它并运行 `lazystack apply` 即可更新项目。
- `.lazystack/backup/`：LazyStack 替换掉的文件备份（已被 git 忽略）。
- `scripts/dev-orchestrator.mjs`：开发面板编排器。蓝图变更时会重新生成其中的 `CONFIG` 代码块。
- `docs/architecture.md` 与 `docs/hosting.md`：架构图与托管方案。

## CLI

`lazystack` CLI 与桌面应用使用同一个生成器。

```bash
npx lazystack init --preset fastapi-react --name my-api          # 交互式或基于预设生成蓝图
npx lazystack scaffold --config lazystack.json --out ./projects  # --out 为父目录
cd projects/my-api && npx lazystack dev                          # 数据库在 Docker 中，应用在本机启动
```

| 命令 | 作用 |
| --- | --- |
| `init` | 交互式或从预设创建蓝图 |
| `list`、`presets`、`search <关键词>` | 浏览目录（`search --json` 便于脚本调用） |
| `validate`、`plan`、`doctor` | 校验蓝图、预览服务、检查本机工具链 |
| `hosting` | 为每个应用建议托管类型并显示已保存的选择（`--types` 对比全部类型，`--json` 便于脚本调用） |
| `estimate` | 估算吞吐能力、瓶颈、p50/p95/p99 延迟、月费与可用性（支持 `--preset`、`--code`、`--rps`、`--json`） |
| `export` | 将预设导出为可编辑的蓝图 |
| `scaffold` | 生成项目（`--dry-run` 预览，`--force` 更新非空目录） |
| `import`、`add`、`apply` | 读取已有项目、向其添加应用或应用编辑后的蓝图（均支持 `--dry-run`） |
| `dev` | 用面板启动已生成项目的技术栈（`--plain` 纯文本日志，`--docker` 全部运行在容器中） |
| `upgrade` | 将当前版本的模板修复同步到已生成的项目（`--dry-run`，2.1.0 之前的项目需加 `--from <版本>`） |

## LazyStack Pocket（移动端）

运行在手机上的小巧配套应用，支持离线使用。

- **资料库（Library）：** LazyStack 中每个框架、数据库、代理、项目布局与测试工具都有独立页面，涵盖用途、高并发处理方式、技巧、在微服务中的定位以及起始代码。
- **性能（Performance）：** 按吞吐能力、响应时间、并发、扩展性、单核工作量或并行请求对框架排名，可按语言与连接数筛选。其中 65 个框架的速度由 [TechEmpower 第 23 轮](https://www.techempower.com/benchmarks/#section=data-r23)实测得出。数据库和代理也有各自榜单。
- **指南（Guides）：** 关于 RPS、并发、缓存、数据库连接池、队列、微服务、扩缩容及 LazyStack 本身的简短课程。
- **构建（Build）：** 添加组件，在画布上拖动并连线。输入或滑动日活用户数或每秒请求数，它会估算技术栈的承载能力、指出最先到达瓶颈的组件并试算修复方案。
- **托管（Hosting）：** 为整个技术栈或每个组件选择运行位置：VPS、应用平台、无服务器、集群、物理服务器或本机。可查看月费、所需服务器与规格、内存与可用性。
- **规划（Plan）：** 设定成本、速度与时间目标，查看用户在 Wi-Fi、5G、4G 或 3G 下的等待时间，并对比已保存的技术栈。
- **分享（Share）：** 生成可在电脑上创建项目的 `lazystack scaffold --code` 命令，或导出报告、图表、Docker Compose 文件及项目文件。

构建器中的每项速度都标注为“实测”“官方公布”“参考相近框架”或“估算”，你可以用自己的测量结果替换任意一项。价格、内存、可用性和构建时间均为粗略估算，所有结果都只是初步参考，而非压力测试。

```bash
npm run mobile:dev     # 打开终端打印的地址
npm run mobile:build   # 输出静态站点至 mobile/dist，可从浏览器安装
npm run mobile:apk     # 构建 Android 应用至 mobile/android/build（需要 Android SDK 和 JDK）
npm run mobile:test    # 运行资料库覆盖度与计算器测试
```

## 生成的项目

每个项目都包含根目录 README、`.env` 与 `.env.example`、基础设施目录下的 Docker Compose 文件、`scripts/dev-orchestrator.mjs`、`docs/architecture.md`、`docs/hosting.md`（每次重新应用蓝图时刷新），以及内嵌的 `lazystack.json` 以便日后重新打开。

<details>
<summary><b>开发编排器</b></summary>

在生成的项目中运行 `npm run dev`（或 `lazystack dev`）：

1. 在 Docker 中启动数据库、消息队列及其他服务（`docker compose up -d --wait`）并等待其健康检查通过。不会启动应用容器和网关；开发时应用运行在本机上。
2. 执行首次启动迁移（Django、Laravel、Prisma）。
3. 按依赖顺序在本机用原生命令启动每个应用（`uvicorn`、`go run`、`cargo run`、`mvn spring-boot:run`、`npx expo start` 等）：应用会等待它所连接的应用通过健康检查（你设置的 HTTP 路径，或端口开始接收连接）。
4. 在终端显示交互面板：每个服务一行（○ 等待、◐ 启动中、● 健康、▲ 不健康、✕ 失败），可查看全部或单个应用的日志及环境变量映射。快捷键：`↑`/`↓` 或 `0`–`9` 选择，`/` 过滤日志，`e` 查看环境变量，`r` 重启，`c` 清空，`q` 退出。
5. 当输出不是终端、处于 CI 环境或使用 `--plain` 时，改用带颜色前缀的纯文本日志。
6. 将根目录 `.env` 传递给每个进程，按 `q` 或 Ctrl+C 时停止所有应用（及其子进程）。数据库保持运行。

`npm run dev:docker` 会将整个技术栈运行在容器中。
</details>

<details>
<summary><b>事件驱动连接</b></summary>

当技术栈包含 RabbitMQ、Kafka（KRaft）、Redis 或 Valkey 时，LazyStack 会添加 `packages/events/`，内含带类型的事件信封、指数退避重试策略与死信主题，并提供 Node.js、Python 和 Go 的发布者与消费者模板。
</details>

<details>
<summary><b>部署输出</b></summary>

- `infra/terraform/`：AWS ECS/Fargate 模块，以及可供启用的 GCP Cloud Run 与 DigitalOcean App Platform 定义。
- `infra/k8s/`：每个应用的 Deployment 与 Service、ConfigMap、占位 Secret，以及配置了代理时的 Ingress。
- `infra/helm/<project>/`：Helm Chart 骨架。
- `.github/workflows/`：`ci.yml` 用于校验 Compose 配置；`deploy.yml` 会构建并将每个服务的镜像推送至 GHCR。
</details>

<details>
<summary><b>架构布局</b></summary>

| 布局 | 目录侧重 |
| --- | --- |
| Standard Monorepo | `apps/`、`packages/`、`infra/` |
| Microservices Decoupled | `services/`、`shared/contracts/`，独立的服务数据 |
| Domain-Driven Design | `domains/`、`core/`，限界上下文 |
| Polyglot | `frontend/clients/`、`backend/services/`、`backend/workers/`、`deploy/` |
| Modular Monolith | `modules/`、`libs/`，共享部署 |
| Hexagonal / Ports & Adapters | `services/`，共享 `core/` 与 `adapters/` |
| Serverless & Cloud-Native | `functions/`、`web/`、`shared/`，云基础设施 |
| Event-Driven Services | API、消费者、事件 schema 与消息队列设施 |
| Data Platform | 流水线、采集服务、仪表板与 schema |
| AI / ML & LLM Platform | `models/`、`agents/`、`services/inference/`、`prompts/` |
| Clean Architecture / Onion | `domain/`、`usecases/`、`adapters/`、`services/` |
| CQRS & Event Sourcing | `services/commands/`、`services/projections/`、`events/` |
| JAMstack & Edge Platform | `sites/`、`edge/workers/`、`edge/schedulers/`、`deploy/` |
| Mobile & Cross-Platform | `apps/mobile/`、`apps/web/`、`apps/desktop/`、`packages/ui/` |
| Custom Structure | 自定义根目录、文件夹与每个应用的路径 |

应用会放在布局指定的根目录下，其内部遵循各自框架的原生目录结构；详见[框架目录结构](framework-layouts.md)。
</details>

## 从源码构建

需要 Node.js 22+ 与 npm 10+。

```bash
git clone https://github.com/Ian-nwb/LazyStack.git
cd LazyStack
npm install
npm run dev                  # 带本地 API 的浏览器界面
npm run build && npm start   # 桌面应用
```

打包桌面应用：

```bash
npm run dist:linux     # release/<version>/LazyStack-<version>.AppImage
npm run dist:win       # release/<version>/LazyStack.<version>.exe（便携版）
npm run dist:release   # Linux + Windows
```

推送 `v*` 标签会触发 `.github/workflows/release.yml`，在 GitHub Runner 上构建两个平台安装包、依据 `CHANGELOG.md` 创建 Release，并将 CLI 发布至 npm。

校验命令：

```bash
npx tsc --noEmit
npm run test:unit         # 安装辅助函数与生成器不变量测试（无需 Docker）
npm run verify:templates  # 校验每个框架的模板文件与 Dockerfile
npm run check:images      # 检查生成器可能输出的每个镜像是否仍然存在
scripts/build-starter.sh go-templ-htmx   # 生成单个框架并执行 docker build
```

`.github/workflows/starters.yml` 每周会构建所有起始模板并检查所有镜像。

## 仓库结构

```text
electron/            Electron 主进程、脚手架生成器与模板
src/                 桌面端界面（React）、共享目录与 CLI 源码
packages/cli/        发布到 npm 的 lazystack 包
scripts/             CI 使用的模板校验脚本
docs/                中文 README、路线图、框架目录结构、设计说明与发布计划
config/              PostCSS 与 Tailwind 配置
build/               应用图标
mobile/              LazyStack Pocket，移动端资料库与技术栈构建器
showcase/            项目官网
```

## 在线演示
* **Vercel:** [lazystack-showcase.vercel.app](https://lazystack-showcase.vercel.app)
* **GitHub Pages:** [ian-nwb.github.io/LazyStack](https://ian-nwb.github.io/LazyStack/)

## 作者
* **Ian Kenneth Sianghio** - [@Ian-nwb](https://github.com/Ian-nwb)

## 参与贡献

欢迎提交 Bug 报告、框架请求与 Pull Request。代码组织方式与变更检查流程请参阅 [CONTRIBUTING](../.github/CONTRIBUTING.md)。

## 许可证

[MIT](../LICENSE) © Ian-nwb
