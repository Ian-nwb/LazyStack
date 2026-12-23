# Security policy

LazyStack installs developer tools and starts projects on your machine, so security reports are taken seriously.

## Supported versions

Fixes go into the newest release of the desktop app, the CLI (`lazystack` on npm) and LazyStack Pocket. Older versions are not patched, so please update first.

## Report a vulnerability

Please don't open a public issue. Use GitHub's private form instead: [report a vulnerability](https://github.com/Ian-nwb/LazyStack/security/advisories/new).

Include:

- the LazyStack version, your operating system, and whether you used the desktop app, the CLI or Pocket
- the steps, blueprint or share code that shows the problem
- what an attacker could do with it

LazyStack is maintained by one person in spare time. You will get an answer as soon as possible, and credit in the release notes if you want it. Please give the fix time to ship before you publish details.

## What counts

- A blueprint, share code or imported project that makes LazyStack run commands or write files outside the project folder
- The tool installer running something other than the recipe for the tool you chose, or misusing administrator rights
- A way for web content to reach the desktop app's file or command access
- Secrets ending up where they shouldn't, such as `.env` values in `lazystack.json`, a share code or a log
- Generated projects that are unsafe by default in a way their README doesn't mention

A vulnerability in a framework, database image or package that LazyStack only references belongs with that project. Do tell us if a starter pins an affected version: an ordinary issue is fine for that.

## What LazyStack does on your machine

- **Installing tools.** Host tools are installed only when you ask. System packages come from `apt`, `dnf`, `pacman`, Homebrew or `winget`. Some tools use their own official installer, which may be a script downloaded from the vendor. On Linux, system packages need administrator rights through `sudo` or the system password prompt.
- **Changing PATH.** After an install, LazyStack may add the tool's folder to your user PATH or shell profile.
- **Running projects.** Installing packages, starting dev mode and starting containers run the project's own code with your user's rights. Only open and run projects you trust.
- **Development credentials.** Generated passwords are for local development. Change them, and review the Compose and deploy files, before you put a project on the internet.
- **The browser version.** `npm run dev` in this repository serves an API that can write files and run commands. Keep it on your own machine and never expose it to a network.
- **Unsigned builds.** The Windows app isn't signed yet. Download it only from [GitHub Releases](https://github.com/Ian-nwb/LazyStack/releases).
