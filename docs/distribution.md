# 🚀 DevShelf Growth & Distribution Engine

> Actionable distribution playbook to turn DevShelf's 520+ listed tools into organic discovery channels, build developer trust, and amplify community contributors.

---

## 🎯 1. The Core Distribution Flywheel

DevShelf differentiates from static repositories like `public-apis` and `free-for-dev` through a closed-loop developer flywheel:

```
[Developer submits tool/API]
            ↓
[Automated PR validation & Merge]
            ↓
[Bot drops celebration comment with README badge & tweet link]
            ↓
[Maintainer embeds badge & shares on X / LinkedIn]
            ↓
[DevShelf tags maintainer on weekly spotlight]
            ↓
[New developers discover DevShelf and submit their tools]
```

---

## 📢 2. Social Media Growth & Weekly Spotlight Cadence

DevShelf's social amplification guarantee is our primary community promise. Here is the operational cadence across **X (Twitter)** and **LinkedIn**:

### Weekly Schedule:
| Day | Content Type | Details | Format |
| :--- | :--- | :--- | :--- |
| **Monday** | *Weekly Spotlight* | Highlight 3 newly merged open-source tools or indie APIs. Tag the creators and project handles directly. | 🧵 Thread on X + Post on LinkedIn |
| **Wednesday** | *Alternative Wednesday* | "Looking for a free, open-source alternative to [Postman / Datadog / Firebase]?" Link to `https://devshelf.ritualdev.in/alternatives/[tool].html`. | Single post with comparison graphic |
| **Friday** | *Weekend Build Inspiration* | Pick 1 boilerplate or mock API + 1 AI model for building a weekend prototype. | Short post with terminal CLI snippet (`npx devshelf search ...`) |

### Maintainer Tagging Template (for X):
```text
🔥 DevShelf Spotlight: Discover 3 battle-tested open-source developer gems this week!

1. @ProjectOneHandle — Local-first Git intelligence without SaaS lock-in
2. @ProjectTwoHandle — 100% free mock payments API with zero API keys required
3. @ProjectThreeHandle — Embedded SQLite database in a single binary

Zero paywalls, 100% verified uptime:
🔗 https://devshelf.ritualdev.in

Curated on @RitualDevLab 🚀
```

---

## 🤖 3. Model Context Protocol (MCP) Registries

DevShelf includes an official MCP server (`npx devshelf-mcp`). Listing DevShelf across emerging MCP registries brings steady AI-first inbound discovery:

### Submission Targets:
1. **[MCPShelf](https://mcp.ritualdev.in)** ([`RitualDev-Lab/MCPShelf`](https://github.com/RitualDev-Lab/MCPShelf)) &mdash; Open-source MCP registry, 5-factor Trust Score directory, and automatic DevShelf cross-sync (`npx @ritualdev-lab/mcpshelf submit ./server.json`)
2. **[Smithery.ai](https://smithery.ai)** &mdash; `smithery submit devshelf-mcp`
3. **[Glama MCP Directory](https://glama.ai/mcp)** &mdash; Submit GitHub repo `RitualDev-Lab/DevShelf`
4. **[PulseMCP](https://pulsemcp.com)** &mdash; Submit stdio protocol spec
5. **[TensorBlock Awesome MCP Servers](https://github.com/TensorBlock/awesome-mcp-servers)** &mdash; Submit PR to `docs/developer-productivity--utilities.md`
6. **[Awesome MCP Servers](https://github.com/punkpeye/awesome-mcp-servers)** &mdash; Submit PR under "Developer Tools / Utilities" (requires live Glama listing backlink)

### Hook for MCP Registries:
> *"Ask your AI coding assistant (Claude, Cursor, Windsurf) to find verified free APIs, vector DBs, and open-source alternatives without leaving your editor."*

---

## 🌐 4. Awesome Lists & Community Directories

DevShelf is a legitimate open-source utility and terminal CLI. We can submit DevShelf to relevant curated directories:

| Repository / Platform | Target Section | Proposed Description |
| :--- | :--- | :--- |
| **[sindresorhus/awesome](https://github.com/sindresorhus/awesome)** | Development / APIs | `[DevShelf](https://devshelf.ritualdev.in) - Curated zero-paywall directory of verified developer tools, free APIs, and AI agents with terminal CLI and MCP server.` |
| **[awesome-selfhosted](https://github.com/awesome-selfhosted/awesome-selfhosted)** | Software Development | `[DevShelf](https://github.com/RitualDev-Lab/DevShelf) - Crowdsourced developer resource index with automated health checking.` |
| **[awesome-nodejs](https://github.com/sindresorhus/awesome-nodejs)** | Command-line utilities | `[devshelf](https://www.npmjs.com/package/devshelf) - Zero-dependency CLI and interactive TUI for discovering free developer resources.` |
| **[Product Hunt](https://www.producthunt.com)** | Launch Post | *DevShelf 1.1: The Zero-Paywall Developer Directory + Native MCP Server* |
| **[Daily.dev](https://daily.dev)** | Community Squads | Post weekly digests of top discovered FOSS tools |

---

## 🏷️ 5. Maintainer Outreach Email / Issue Template

For high-profile open-source tools listed on DevShelf (like Bruno, PocketBase, Neon, Ollama):

```markdown
Hi [Maintainer Name],

We love [Tool Name] and wanted to let you know that it has been officially featured in DevShelf (https://devshelf.ritualdev.in) — a curated open-source developer directory with continuous CI health monitoring.

Your project's dedicated verified page is live at:
https://devshelf.ritualdev.in/tools/[slug].html

If you'd like to display the community verification badge in your README:

[![Featured on DevShelf](https://img.shields.io/badge/Featured%20on-DevShelf-7928CA?style=for-the-badge&logo=googlechrome&logoColor=white)](https://devshelf.ritualdev.in/tools/[slug].html)

```markdown
[![Featured on DevShelf](https://img.shields.io/badge/Featured%20on-DevShelf-7928CA?style=for-the-badge&logo=googlechrome&logoColor=white)](https://devshelf.ritualdev.in/tools/[slug].html)
```

Thanks for building awesome open-source software!
— RitualDev Lab Community Team
```
