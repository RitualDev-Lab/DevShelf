# 04 — Integrations & MCP Registry

## Supported IDE Targets for `npx devshelf install`
- **Claude Desktop** (`claude_desktop_config.json`)
- **Cursor** (`~/.cursor/mcp.json`)
- **Windsurf** (`~/.codeium/windsurf/mcp_config.json`)

## Programmatic Catalog API
Consume verified JSON feeds directly from DevShelf or SkillPrism (`DevShelfSync`):
- Full index: `/api/v1/tools.json`
- MCP servers only: `/api/v1/categories/mcp.json`
- Uptime health ledger: `/uptime.json`

## Submitting a Tool
Use `npx @ritualdev-lab/mcp-builder-kit publish-devshelf <server-name>` or open a Pull Request updating the relevant category file under `shelf/*.json`.

## Companion MCP Registry: MCPShelf
For dedicated Model Context Protocol discovery, 5-factor security trust audits, and 1-click install configs across Cursor, Claude Desktop, Windsurf, Zed, and VS Code, use DevShelf's sister registry **[MCPShelf](https://mcp.ritualdev.in/)** ([`RitualDev-Lab/MCPShelf`](https://github.com/RitualDev-Lab/MCPShelf)):
- Web Directory & API: `https://mcp.ritualdev.in` (`https://mcp.ritualdev.in/v1/servers.json`)
- CLI & MCP Server: `npx -y @ritualdev-lab/mcpshelf mcp`
- Cross-Sync: Verified MCP servers submitted to MCPShelf automatically sync into DevShelf's catalog.
