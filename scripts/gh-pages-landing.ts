export interface BranchBuildInfo {
  name: string;
  urlPath: string;
  commitSha: string;
  commitAuthor?: string;
  commitDate: string;
  commitMessage: string;
  status: 'ready' | 'failed';
  kind: 'monorepo' | 'vite' | 'static';
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function normalizeBranchPath(branchName: string): string {
  return branchName
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9._/-]/g, '-');
}

export function sortBranches(branches: BranchBuildInfo[]): BranchBuildInfo[] {
  const priority = new Map<string, number>([
    ['main', 0],
    ['dev', 1],
    ['develop', 2],
  ]);

  return [...branches].sort((a, b) => {
    const pa = priority.get(a.name) ?? 99;
    const pb = priority.get(b.name) ?? 99;
    if (pa !== pb) return pa - pb;
    return b.commitDate.localeCompare(a.commitDate);
  });
}

function formatBuildKindLabel(kind: BranchBuildInfo['kind']): string {
  switch (kind) {
    case 'monorepo':
      return 'Vite+ Production Build';
    case 'vite':
      return 'Vite Production Build';
    case 'static':
      return 'Static Build';
  }
}

export function renderLandingPageHtml(
  branches: BranchBuildInfo[],
  options: { repoSlug?: string; repoName?: string; basePath?: string; generatedAt?: string } = {}
): string {
  const sorted = sortBranches(branches);
  const readyCount = sorted.filter((b) => b.status === 'ready').length;
  const repoSlug = options.repoSlug ?? 'g-t-georgiev/wheel-of-fortune';
  const repoTitle = options.repoName ?? 'Wheel of Fortune';
  const normalizedBase = options.basePath ? `${options.basePath.replace(/\/+$/, '')}/` : './';
  const rootDisplay = options.basePath ? `${options.basePath.replace(/\/+$/, '')}/` : '/';
  const generatedDate = escapeHtml(
    options.generatedAt ? options.generatedAt.slice(0, 10) : new Date().toISOString().slice(0, 10)
  );

  const cardsHtml = sorted
    .map((branch) => {
      const slug = normalizeBranchPath(branch.name);
      const safeName = escapeHtml(branch.name);
      const endpointPrefix = options.basePath ? `${options.basePath.replace(/\/+$/, '')}/` : '/';
      const safeEndpoint = escapeHtml(`${endpointPrefix}${slug}/`);
      const safeHref = escapeHtml(`./${slug}/`);
      const safeSha = escapeHtml(branch.commitSha || 'unknown');
      const safeAuthor = escapeHtml(branch.commitAuthor || 'Contributor');
      const safeMsg = escapeHtml(branch.commitMessage || 'Branch build');
      const safeDate = escapeHtml(
        branch.commitDate ? branch.commitDate.slice(0, 10) : generatedDate
      );
      const safeKind = escapeHtml(formatBuildKindLabel(branch.kind));
      const isReady = branch.status === 'ready';

      return `        <article class="branch-card${isReady ? '' : ' is-failed'}" data-branch="${safeName.toLowerCase()}">
          <div class="branch-main">
            <div class="branch-title-row">
              <h2 class="branch-name">${safeName}</h2>
              <code class="branch-endpoint">${safeEndpoint}</code>
            </div>
            <p class="branch-commit">${safeMsg}</p>
            <div class="branch-meta">
              <span>${safeSha}</span>
              <span>·</span>
              <span>${safeAuthor}</span>
              <span>·</span>
              <span>${safeDate}</span>
              <span>·</span>
              <span>${safeKind}</span>
            </div>
          </div>
          <div class="branch-action">
            ${
              isReady
                ? `<a class="launch-btn" href="${safeHref}">Open Build</a>`
                : `<span class="unavailable-label">Build Failed</span>`
            }
          </div>
        </article>`;
    })
    .join('\n');

  const countLabel = readyCount === 1 ? '1 active build' : `${readyCount} active builds`;
  const baseTag = options.basePath ? `\n    <base href="${escapeHtml(normalizedBase)}" />` : '';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(repoTitle)} — Branch Builds</title>
    <meta
      name="description"
      content="Multi-branch preview hub for ${escapeHtml(repoTitle)} builds deployed to GitHub Pages."
    />${baseTag}
    <style>
      :root {
        --bg-deep: #061810;
        --bg-felt: #0a271b;
        --bg-panel: #0e3022;
        --border-brass: rgba(212, 175, 55, 0.35);
        --border-subtle: rgba(248, 250, 252, 0.12);
        --gold: #eab308;
        --gold-soft: #fde68a;
        --text-main: #f8fafc;
        --text-muted: #a7c4b5;
        --danger: #f87171;
      }
      * {
        box-sizing: border-box;
      }
      html,
      body {
        margin: 0;
        padding: 0;
        min-height: 100%;
        background: radial-gradient(circle at 50% 0%, #12402d 0%, var(--bg-deep) 72%);
        color: var(--text-main);
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      .page-shell {
        max-width: 960px;
        margin: 0 auto;
        padding: 40px 20px 64px;
      }
      .hero-header {
        border-bottom: 1px solid var(--border-brass);
        padding-bottom: 24px;
        margin-bottom: 24px;
      }
      .eyebrow {
        font-size: 0.78rem;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: var(--gold);
        font-weight: 700;
        margin: 0 0 8px;
      }
      h1 {
        margin: 0 0 10px;
        font-size: clamp(1.75rem, 3vw, 2.35rem);
        font-weight: 800;
        letter-spacing: -0.02em;
      }
      .hero-sub {
        margin: 0;
        color: var(--text-muted);
        font-size: 0.96rem;
        line-height: 1.5;
      }
      .toolbar {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 18px;
      }
      .search-input {
        flex: 1 1 260px;
        max-width: 380px;
        padding: 10px 14px;
        border-radius: 6px;
        border: 1px solid var(--border-subtle);
        background: rgba(6, 24, 16, 0.75);
        color: var(--text-main);
        font-size: 0.92rem;
      }
      .search-input:focus {
        outline: none;
        border-color: var(--gold);
      }
      .summary-stats {
        color: var(--text-muted);
        font-size: 0.86rem;
      }
      .branch-list {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .branch-card {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
        padding: 18px 20px;
        border-radius: 8px;
        background: linear-gradient(180deg, rgba(16, 54, 38, 0.9), rgba(9, 32, 22, 0.95));
        border: 1px solid var(--border-brass);
        transition: border-color 140ms ease, transform 140ms ease;
      }
      .branch-card:hover {
        border-color: var(--gold);
        transform: translateY(-1px);
      }
      .branch-card.is-failed {
        border-color: rgba(248, 113, 113, 0.45);
      }
      .branch-main {
        min-width: 0;
        flex: 1;
      }
      .branch-title-row {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: 12px;
        margin-bottom: 6px;
      }
      .branch-name {
        margin: 0;
        font-size: 1.12rem;
        font-weight: 700;
        color: var(--text-main);
      }
      .branch-endpoint {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 0.82rem;
        color: var(--gold-soft);
        background: rgba(0, 0, 0, 0.28);
        padding: 2px 8px;
        border-radius: 4px;
      }
      .branch-commit {
        margin: 0 0 8px;
        color: #e2e8f0;
        font-size: 0.92rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .branch-meta {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        font-size: 0.8rem;
        color: var(--text-muted);
      }
      .branch-action {
        flex-shrink: 0;
      }
      .launch-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 10px 18px;
        border-radius: 6px;
        background: linear-gradient(180deg, #eab308, #ca8a04);
        color: #111827;
        font-weight: 700;
        font-size: 0.9rem;
        text-decoration: none;
        white-space: nowrap;
      }
      .launch-btn:hover {
        filter: brightness(1.06);
      }
      .unavailable-label {
        font-size: 0.85rem;
        color: var(--danger);
        font-weight: 600;
      }
      .empty-state {
        display: none;
        padding: 28px;
        text-align: center;
        color: var(--text-muted);
        border: 1px dashed var(--border-subtle);
        border-radius: 8px;
      }
      .page-footer {
        margin-top: 32px;
        padding-top: 16px;
        border-top: 1px solid var(--border-subtle);
        color: var(--text-muted);
        font-size: 0.8rem;
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 8px;
      }
      @media (max-width: 640px) {
        .branch-card {
          flex-direction: column;
          align-items: flex-start;
        }
        .branch-action {
          width: 100%;
        }
        .launch-btn {
          width: 100%;
        }
      }
    </style>
  </head>
  <body>
    <div class="page-shell">
      <header class="hero-header">
        <p class="eyebrow">${escapeHtml(repoSlug)} · Multi-Branch Deployments</p>
        <h1>Active Branch Builds</h1>
        <p class="hero-sub">
          Select any active repository branch below to launch its dedicated ${escapeHtml(repoTitle)} build at
          <code>${escapeHtml(rootDisplay)}&lt;branch&gt;/</code>.
        </p>
      </header>

      <div class="toolbar">
        <input
          id="branch-filter"
          class="search-input"
          type="search"
          placeholder="Filter branches (e.g. main, dev, feature)..."
          aria-label="Filter active branches"
        />
        <div class="summary-stats">
          ${escapeHtml(countLabel)} · Root
          <code>${escapeHtml(rootDisplay)}</code>
        </div>
      </div>

      <main id="branch-list" class="branch-list">
${cardsHtml}
      </main>
      <div id="empty-state" class="empty-state">No active branches match your filter.</div>

      <footer class="page-footer">
        <span>Built with Bun + Vite+</span>
        <span>Updated ${generatedDate}</span>
      </footer>
    </div>

    <script>
      const input = document.getElementById('branch-filter');
      const cards = Array.from(document.querySelectorAll('.branch-card'));
      const empty = document.getElementById('empty-state');
      if (input) {
        input.addEventListener('input', () => {
          const q = input.value.trim().toLowerCase();
          let visible = 0;
          for (const card of cards) {
            const name = card.getAttribute('data-branch') || '';
            const show = !q || name.includes(q);
            card.style.display = show ? 'flex' : 'none';
            if (show) visible += 1;
          }
          if (empty) empty.style.display = visible === 0 ? 'block' : 'none';
        });
      }
    </script>
  </body>
</html>
`;
}
