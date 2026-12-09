export type StudioNavTab =
  | "home"
  | "directory"
  | "playground"
  | "badges"
  | "status"
  | "newsletter"
  | "sponsors"
  | "collections"
  | "alternatives";

export interface StudioChromeOptions {
  basePrefix?: string;
  activeTab?: StudioNavTab;
  pageBadge?: string;
  extraHeadLinks?: string;
}

function tabClass(isActive: boolean): string {
  return isActive
    ? "px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold transition whitespace-nowrap"
    : "px-2.5 py-1.5 rounded-lg hover:bg-slate-800/60 hover:text-white text-slate-300 transition whitespace-nowrap";
}

function mobileTabClass(isActive: boolean): string {
  return isActive
    ? "flex items-center space-x-2 p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-500/50 text-emerald-200 font-bold"
    : "flex items-center space-x-2 p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-800";
}

export function renderStudioAmbientBg(): string {
  return `  <!-- Ambient Clean Gradient Backdrop (RitualDev Studio Aesthetic) -->
  <div class="fixed inset-0 overflow-hidden pointer-events-none -z-10">
    <div class="absolute top-12 left-1/2 -translate-x-1/2 w-[700px] h-[320px] bg-emerald-500/10 blur-[140px] rounded-full"></div>
    <div class="absolute top-80 left-1/4 w-[420px] h-[300px] bg-cyan-500/10 blur-[120px] rounded-full"></div>
  </div>`;
}

export function renderStudioHeader(opts: StudioChromeOptions = {}): string {
  const prefix = opts.basePrefix ?? "";
  const active = opts.activeTab;
  const pageBadge = opts.pageBadge || "Zero Paywall";

  return `  <!-- Top Navigation Bar (RitualDev Studio Unified Header) -->
  <header class="border-b border-slate-800/90 bg-[#080d19]/90 backdrop-blur-xl sticky top-0 z-40 transition-colors">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
      <!-- Brand Logo Lockup -->
      <div class="flex items-center space-x-2.5 shrink-0">
        <a href="https://ritualdev.in/" class="flex items-center gap-2.5 group">
          <div class="w-8 h-8 rounded-xl bg-white border border-emerald-500/40 flex items-center justify-center overflow-hidden p-0.5 shrink-0">
            <img src="${prefix}ritualdev-logo-sm.png" alt="RitualDev Lab logo" width="28" height="28" class="w-full h-full object-contain rounded-lg">
          </div>
          <div class="hidden sm:flex items-center gap-1.5">
            <span class="font-bold text-sm tracking-tight text-white group-hover:text-emerald-400 transition-colors">RitualDev</span>
            <span class="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">STUDIO</span>
          </div>
        </a>
        <span class="text-slate-700 hidden sm:inline">/</span>
        <a href="${prefix}index.html" class="text-lg font-extrabold tracking-tight text-white hover:text-cyan-300 transition whitespace-nowrap">DevShelf</a>
        <span class="hidden md:inline-block px-2 py-0.5 text-[10px] font-mono font-bold rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 whitespace-nowrap">${pageBadge}</span>
      </div>

      <!-- Desktop Navigation Tabs -->
      <nav aria-label="Primary Navigation" class="hidden lg:flex items-center space-x-1 text-xs font-mono font-semibold text-slate-300">
        <a href="${prefix}index.html" class="${tabClass(active === "home")}">Catalog</a>
        <a href="${prefix}directory.html" class="${tabClass(active === "directory")}">Directory</a>
        <a href="${prefix}playground.html" class="${tabClass(active === "playground")}">Playground</a>
        <a href="${prefix}badges.html" class="${tabClass(active === "badges")}">Badges</a>
        <a href="${prefix}status.html" class="${tabClass(active === "status")}">Status</a>
        <a href="${prefix}newsletter.html" class="${tabClass(active === "newsletter")}">Newsletter</a>
        <a href="${prefix}sponsors.html" class="${tabClass(active === "sponsors")}">Sponsors</a>
        <a href="https://ritualdev.in/partners" class="px-2.5 py-1.5 rounded-lg hover:bg-emerald-950/50 text-emerald-300 hover:text-white transition whitespace-nowrap">Partners</a>

        <!-- More & Ecosystem Dropdown -->
        <div class="relative group">
          <button type="button" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-900 text-slate-300 hover:text-white transition whitespace-nowrap" aria-haspopup="true" aria-expanded="false">
            <span>More</span>
            <svg class="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-transform group-hover:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path>
            </svg>
          </button>

          <div class="absolute right-0 mt-1.5 w-64 rounded-2xl bg-slate-950/98 border border-slate-800 shadow-2xl backdrop-blur-2xl p-2 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-150 z-50">
            <div class="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400 px-2.5 py-1">
              DevShelf Discovery
            </div>
            <a href="${prefix}collections/free-weather-apis.html" class="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-cyan-200 hover:bg-cyan-950/60 hover:text-white transition">
              <span class="text-base">📂</span>
              <div>
                <div class="font-bold text-white">Curated Collections</div>
                <div class="text-[10px] text-slate-400">Free APIs, AI agents &amp; DBs</div>
              </div>
            </a>
            <a href="${prefix}recipes/index.html" class="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-emerald-200 hover:bg-emerald-950/60 hover:text-white transition">
              <span class="text-base">📘</span>
              <div>
                <div class="font-bold text-white">Developer Recipes &amp; Q&amp;A</div>
                <div class="text-[10px] text-slate-400">Runnable guides &amp; benchmarks</div>
              </div>
            </a>
            <a href="${prefix}alternatives/postman.html" class="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:bg-amber-950/60 hover:text-white transition">
              <span class="text-base">⚡</span>
              <div>
                <div class="font-bold text-white">Free Alternatives</div>
                <div class="text-[10px] text-slate-400">Open-source SaaS replacements</div>
              </div>
            </a>
            <a href="${prefix}api/v1/tools.json" target="_blank" rel="noreferrer" class="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-emerald-200 hover:bg-emerald-950/60 hover:text-white transition">
              <span class="text-base">🔌</span>
              <div>
                <div class="font-bold text-white">Public REST API</div>
                <div class="text-[10px] text-slate-400">v1 JSON &amp; OpenAPI 3.1</div>
              </div>
            </a>
            <a href="${prefix}llms.txt" class="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-purple-200 hover:bg-purple-950/60 hover:text-white transition">
              <span class="text-base">🤖</span>
              <div>
                <div class="font-bold text-white">llms.txt &amp; MCP Spec</div>
                <div class="text-[10px] text-slate-400">AI agent grounding context</div>
              </div>
            </a>
            <a href="https://github.com/RitualDev-Lab/DevShelf/wiki" target="_blank" rel="noreferrer" class="flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:bg-slate-900 hover:text-white transition">
              <span class="text-base">📖</span>
              <div>
                <div class="font-bold text-white">Documentation &amp; Wiki</div>
                <div class="text-[10px] text-slate-400">Guides &amp; contribution docs</div>
              </div>
            </a>

            <div class="my-1.5 border-t border-slate-800"></div>
            <div class="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400 px-2.5 py-1">
              RitualDev Suite
            </div>
            <a href="https://ritualdev.in/skillprism" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-indigo-200 hover:bg-indigo-950/60 hover:text-white transition">
              <span class="text-base">💎</span>
              <div>
                <div class="font-bold text-white">SkillPrism</div>
                <div class="text-[10px] text-slate-400">Context Compaction Engine</div>
              </div>
            </a>
            <a href="https://ritualdev.in/agentshield" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-purple-200 hover:bg-purple-950/60 hover:text-white transition">
              <span class="text-base">🛡️</span>
              <div>
                <div class="font-bold text-white">AgentShield</div>
                <div class="text-[10px] text-slate-400">AI Secret Defense &amp; Sandbox</div>
              </div>
            </a>
            <a href="https://ritualdev.in/mcp-builder" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-blue-200 hover:bg-blue-950/60 hover:text-white transition">
              <span class="text-base">⚙️</span>
              <div>
                <div class="font-bold text-white">MCP Builder Kit</div>
                <div class="text-[10px] text-slate-400">MCP SDK &amp; Templates</div>
              </div>
            </a>
          </div>
        </div>
      </nav>

      <!-- Right Actions + Mobile Toggle -->
      <div class="flex items-center space-x-2 shrink-0">
        <a href="${prefix}sponsors.html#mcp-sponsors" class="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-mono font-bold rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-slate-950 transition shadow-lg shadow-emerald-500/20 whitespace-nowrap" title="Promote Your Developer Tool">
          <span>Feature Tool ($9+)</span>
        </a>
        <a href="https://github.com/RitualDev-Lab/DevShelf/issues/new?template=01_submit_tool.yml" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 text-xs font-mono font-bold rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 hover:text-white transition whitespace-nowrap" title="Submit a Free Developer Tool">
          + Submit
        </a>
        <button type="button" onclick="var d=document.getElementById('mobile-nav-drawer'),h=document.getElementById('hamburger-icon'),c=document.getElementById('close-icon');if(d){d.classList.toggle('hidden');if(h&&c){h.classList.toggle('hidden');c.classList.toggle('hidden');}}" id="mobile-menu-toggle-btn" class="lg:hidden p-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition focus:outline-none focus:ring-2 focus:ring-emerald-500" aria-label="Toggle Navigation Menu">
          <svg id="hamburger-icon" class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"></path>
          </svg>
          <svg id="close-icon" class="w-5 h-5 hidden" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path>
          </svg>
        </button>
      </div>
    </div>

    <!-- Mobile & Tablet Navigation Drawer -->
    <div id="mobile-nav-drawer" class="hidden lg:hidden border-t border-slate-800/80 bg-[#080d19]/98 backdrop-blur-2xl px-4 py-4 space-y-3">
      <div class="grid grid-cols-2 gap-2 text-xs font-bold">
        <a href="${prefix}index.html" class="${mobileTabClass(active === "home")}">
          <span>🏠 Interactive Catalog</span>
        </a>
        <a href="${prefix}directory.html" class="${mobileTabClass(active === "directory")}">
          <span>📁 Directory Index</span>
        </a>
        <a href="${prefix}playground.html" class="${mobileTabClass(active === "playground")}">
          <span>⚡ API Playground</span>
        </a>
        <a href="${prefix}badges.html" class="${mobileTabClass(active === "badges")}">
          <span>🏷️ README Badges</span>
        </a>
        <a href="${prefix}status.html" class="${mobileTabClass(active === "status")}">
          <span>🟢 Live Status</span>
        </a>
        <a href="${prefix}newsletter.html" class="${mobileTabClass(active === "newsletter")}">
          <span>📬 Newsletter</span>
        </a>
        <a href="${prefix}sponsors.html" class="${mobileTabClass(active === "sponsors")}">
          <span>💖 Sponsors</span>
        </a>
        <a href="${prefix}collections/free-weather-apis.html" class="${mobileTabClass(active === "collections")}">
          <span>📂 Collections</span>
        </a>
        <a href="${prefix}alternatives/postman.html" class="${mobileTabClass(active === "alternatives")}">
          <span>🔀 Alternatives</span>
        </a>
        <a href="${prefix}api/v1/tools.json" target="_blank" rel="noreferrer" class="flex items-center space-x-2 p-2.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 text-cyan-300 border border-slate-800">
          <span>🔌 REST API</span>
        </a>
      </div>
      <div class="pt-2 border-t border-slate-800/80 grid grid-cols-3 gap-2">
        <a href="https://ritualdev.in/skillprism" target="_blank" rel="noopener noreferrer" class="text-center py-2 px-1 text-xs font-bold rounded-xl bg-indigo-950/60 hover:bg-indigo-900 border border-indigo-500/40 text-indigo-200 transition">💎 SkillPrism</a>
        <a href="https://ritualdev.in/agentshield" target="_blank" rel="noopener noreferrer" class="text-center py-2 px-1 text-xs font-bold rounded-xl bg-purple-950/60 hover:bg-purple-900 border border-purple-500/40 text-purple-200 transition">🛡️ AgentShield</a>
        <a href="https://ritualdev.in/mcp-builder" target="_blank" rel="noopener noreferrer" class="text-center py-2 px-1 text-xs font-bold rounded-xl bg-blue-950/60 hover:bg-blue-900 border border-blue-500/40 text-blue-200 transition">⚙️ MCP Kit</a>
      </div>
    </div>
  </header>`;
}

export function renderStudioFooter(
  opts: { basePrefix?: string; toolsCountLabel?: string } = {},
): string {
  const prefix = opts.basePrefix ?? "";
  const countLabel = opts.toolsCountLabel || "650+ Tools";

  return `  <!-- Unified RitualDev Studio Footer -->
  <footer class="border-t border-slate-800/90 py-12 bg-[#070A10] text-center text-xs text-slate-300">
    <div class="max-w-7xl mx-auto px-4 space-y-3">
      <div class="flex items-center justify-center space-x-2">
        <img src="${prefix}ritualdev-logo-sm.png" alt="RitualDev Lab" width="20" height="20" class="w-5 h-5 rounded object-contain bg-white p-0.5">
        <span class="font-extrabold text-white text-sm">DevShelf</span>
        <span class="text-slate-600">•</span>
        <a href="https://devshelf.ritualdev.in" class="text-emerald-400 hover:underline font-mono font-bold">devshelf.ritualdev.in</a>
      </div>
      <p>100% free and open-source community directory distributed under the <b>MIT License</b>.</p>
      <p>Built with ❤️ by <a href="https://github.com/RitualDev-Lab" target="_blank" rel="noreferrer" class="text-emerald-400 hover:underline font-bold">RitualDev-Lab</a> and global developers.</p>
      <div class="pt-2 flex items-center justify-center flex-wrap gap-3 sm:gap-4 text-slate-300 font-semibold">
        <a href="${prefix}directory.html" class="text-cyan-300 hover:text-cyan-200 transition">📂 Directory Index (${countLabel})</a>
        <span>•</span>
        <a href="${prefix}playground.html" class="text-amber-300 hover:text-amber-200 transition">⚡ API Playground</a>
        <span>•</span>
        <a href="${prefix}badges.html" class="text-emerald-300 hover:text-emerald-200 transition">🏷️ README Badges</a>
        <span>•</span>
        <a href="${prefix}status.html" class="text-emerald-400 hover:text-emerald-300 transition">🟢 Live Status &amp; Audits</a>
        <span>•</span>
        <a href="${prefix}newsletter.html" class="text-purple-300 hover:text-purple-200 transition">📬 Newsletter</a>
        <span>•</span>
        <a href="${prefix}collections/free-weather-apis.html" class="hover:text-white transition">Collections</a>
        <span>•</span>
        <a href="${prefix}alternatives/postman.html" class="hover:text-white transition">Free Alternatives</a>
        <span>•</span>
        <a href="https://ritualdev.in/agentshield" target="_blank" rel="noopener noreferrer" class="text-cyan-400 hover:text-cyan-300 transition">🛡️ AgentShield Security</a>
        <span>•</span>
        <a href="${prefix}llms.txt" class="text-slate-400 hover:text-white transition">llms.txt</a>
        <span>•</span>
        <a href="${prefix}sponsors.html" class="text-pink-400 hover:text-pink-300 transition">💖 Sponsors &amp; Leaderboard</a>
        <span>•</span>
        <a href="https://github.com/RitualDev-Lab/DevShelf" target="_blank" rel="noreferrer" class="hover:text-white transition">GitHub Repo</a>
        <span>•</span>
        <a href="https://github.com/RitualDev-Lab/DevShelf/wiki" target="_blank" rel="noreferrer" class="hover:text-white transition">Wiki</a>
        <span>•</span>
        <a href="${prefix}api/v1/tools.json" target="_blank" rel="noreferrer" class="hover:text-cyan-300 transition">REST API</a>
      </div>
      <div class="pt-4 flex justify-center">
        <iframe src="https://github.com/sponsors/RitualDev-Lab/button" title="Sponsor RitualDev-Lab" height="32" width="114" style="border: 0; border-radius: 6px;"></iframe>
      </div>
    </div>
  </footer>`;
}
