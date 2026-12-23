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
  <a href="#cli-命令行">CLI</a> ·
  <a href="../CHANGELOG.md">更新日志</a> ·
  <a href="../.github/CONTRIBUTING.md">参与贡献</a>
</p>

![LazyStack 应用栈界面](../showcase/assets/screens/v5/stack.webp)

LazyStack 是一款用于快速启动多语言全栈项目的桌面应用与命令行工具。你可以将 React 前端、FastAPI 服务、Go 微服务、Expo 移动应用与 PostgreSQL、Redis 自由组合，选择一种架构布局，即可生成遵循各框架原生规范的项目树，并通过 `npm run dev` 一键启动整个技术栈。

**当前版本：5.2.0。** Android 配套应用 LazyStack Pocket 新增自定义服务器、城市、可编辑的用户群、通信协议、CDN 等服务、p50 至 p99 响应时间，以及每个框架、数据库和代理的历史。本次更新仅限移动应用：桌面应用仍为 5.1.0，命令行工具仍为 5.0.1。5.1.0 为 Pocket 新增托管、成本与流量规划以及性能排名。5.0.1 新增了 LazyStack Pocket。5.0.0 带来全新界面：用一个侧边栏取代标签页，并新增页面，可在写入前查看每个文件、检查本机是否就绪、运行项目并查看实时日志。还新增撤销与重做、自动保存、命令面板（Ctrl+K）、保存方案、分享码以及每个应用的自定义环境变量。4.4.0 是采用经典界面的最后一个版本，[仍可下载](https://github.com/Ian-nwb/LazyStack/releases/tag/v4.4.0)。4.4.0 新增 **Jetzig**（Zig，实验性），并将 Haskell 拆分为独立的 **Scotty** 与 **Servant** 模板（总计 **203 个框架**）。4.3.1 修复了 7 个无法安装或构建的起始模板：Egg.js、MidwayJS、Kitex、Laravel (Go)、Roda、Lynx 与 Zig。4.3.0 新增 C++ 微框架 **Crow**（总计 **201 个框架**）。4.2.0 框架总数达到 200：新增 Groovy（Spring Boot、Micronaut、Grails）、Visual Basic（ASP.NET Core）与 Object Pascal（Free Pascal），并完成中文界面（含全部框架描述）。4.1.0 新增 6 个框架（总计 195 个框架）：Rust 上的 **Rune** 脚本、华为**仓颉**（stdx net.http）及 **CJoy**、**Spire 天擎** Web 框架、**MoonBit**，以及 Python **Taichi** GPU 计算；环境检测新增 MoonBit 与仓颉工具链。4.0.0（中文生态更新）新增 Hertz、Kitex、Kratos、Apache Dubbo、Modern.js、UmiJS、Egg.js、MidwayJS、Hippy、ArkUI、Lynx 与 Laravel (Go/Rust)，并加入简体中文界面。完整更新请见 [CHANGELOG.md](../CHANGELOG.md)。

## 下载

| 平台 | 安装包 |
| --- | --- |
| Linux x64 | [`LazyStack-5.1.0.AppImage`](https://github.com/Ian-nwb/LazyStack/releases/download/v5.1.0/LazyStack-5.1.0.AppImage) |
| Windows x64 | [`LazyStack.5.1.0.exe`](https://github.com/Ian-nwb/LazyStack/releases/download/v5.1.0/LazyStack.5.1.0.exe)（便携版） |
| Android 7+ | [`LazyStack-Pocket-5.2.0.apk`](https://github.com/Ian-nwb/LazyStack/releases/download/v5.2.0/LazyStack-Pocket-5.2.0.apk)（配套应用） |
| macOS | 暂未提供（需要签名证书） |

CLI 已发布至 npm：`npx lazystack --help`。

运行生成的项目需要安装 Docker 与 Docker Compose，以及所选框架对应的本地工具链。桌面端的 **本机工具** 页面可自动检查并安装缺失工具。

## 4.0.0 新增框架一览

| 框架 | 语言 | 分类 | 说明 |
| --- | --- | --- | --- |
| **Go (Hertz)** | Go | 后端 | 字节跳动 CloudWeGo 高性能 HTTP 框架（Netpoll + `ut` 单测） |
| **Go (Kitex)** | Go | 后端 | 字节跳动 CloudWeGo 高性能 RPC 框架（Thrift IDL + 服务治理） |
| **Go (Kratos)** | Go | 后端 | Bilibili Go 微服务框架（HTTP/gRPC + 配置与健康检查） |
| **Java (Apache Dubbo)** | Java | 后端 | Apache Dubbo 3 + Spring Boot 微服务与 Triple/REST 接口 |
| **Modern.js** | TypeScript | 全栈 | 字节跳动基于 Rspack 的渐进式 React 全栈框架 |
| **UmiJS** | TypeScript | 前端 | 蚂蚁集团企业级 React 框架（约定式路由与静态构建） |
| **Egg.js** | JS / TS | 后端 | 阿里巴巴企业级 Node.js / Koa 框架（支持 TS 与 JS 两种风味） |
| **MidwayJS** | TypeScript | 后端 | 阿里巴巴 TypeScript IoC 依赖注入服务端框架 |
| **Hippy** | JS / TS | 移动端 | 腾讯跨平台移动开发框架（React 原生渲染，仅本机运行） |
| **ArkUI (HarmonyOS)** | ArkTS | 移动端 | 华为鸿蒙声明式 UI 应用（ohpm / hvigor 工程结构，仅本机运行） |
| **Lynx (ReactLynx)** | JS / TS | 移动端 | 字节跳动跨平台原生 UI 框架（ReactLynx + Rspeedy，仅本机运行） |

## 快速开始

1. 打开 LazyStack 桌面应用（顶部栏支持 **中文 / EN** 实时切换与深浅色主题切换）。
2. 在 **应用** 中添加所需框架，在 **数据库** 中启用所需的数据库或本地开发服务（47 种），在 **网关** 中选择 Nginx / Caddy / Traefik / Apache。
3. 在 **文件**、**架构图** 与 **就绪检查** 页面中查看结果，点击 **生成项目**。
4. 在 **运行** 页面启动项目，或进入生成的项目目录运行：

```bash
npm run dev
```

## CLI 命令行

```bash
# 查看所有支持的框架、预设与服务
npx lazystack list
npx lazystack presets
npx lazystack search hertz

# 从预设或蓝图 JSON 生成项目
npx lazystack scaffold --preset fastapi-react --name demo --out ./projects
npx lazystack dev
```

## 许可证

[MIT](../LICENSE)
