export interface BranchBuildInfo {
  name: string;
  urlPath: string;
  commitSha: string;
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

export function renderLandingPageHtml(
  branches: BranchBuildInfo[],
  options: { repoName?: string; basePath?: string; generatedAt?: string } = {}
): string {
  const sorted = sortBranches(branches);
  const readyCount = sorted.filter((b) => b.status === 'ready').length;
  const repoTitle = escapeHtml(options.repoName ?? 'Wheel of Fortune');
  const baseHref = options.basePath ? `${options.basePath.replace(/\/+$/, '')}/` : './';
  const generatedLabel = escapeHtml(
    options.generatedAt ? options.generatedAt.slice(0, 19).replace('T', ' ') + ' UTC' : ''
  );

  const cardsHtml = sorted
    .map((branch) => {
      const safeName = escapeHtml(branch.name);
      const safeEndpoint = escapeHtml(`/${normalizeBranchPath(branch.name)}`);
      const safeHref = escapeHtml(`./${normalizeBranchPath(branch.name)}/`);
      const safeSha = escapeHtml(branch.commitSha || 'unknown');
      const safeMsg = escapeHtml(branch.commitMessage || 'Branch build');
      const safeDate = escapeHtml(branch.commitDate ? branch.commitDate.slice(0, 10) : '');
      const isPrimary = branch.name === 'main' || branch.name === 'dev';
      const isReady = branch.status === 'ready';

      return `<article class="branch-card${isPrimary ? ' is-primary' : ''}" data-branch="${safeName.toLowerCase()}">
        <div class="branch-top">
          <div>
            <h2 class="branch-name">${safeName}</h2>
            <p class="branch-endpoint tabular-nums">${safeEndpoint}</p>
          </div>
          <span class="branch-state ${isReady ? 'is-ready' : 'is-failed'}">${isReady ? 'Live' : 'Failed'}</span>
        </div>
        <p class="branch-message">${safeMsg}</p>
        <div class="branch-meta tabular-nums">
          <span>${safeSha}</span>
          <span>${safeDate}</span>
        </div>
        ${
          isReady
            ? `<a class="branch-link" href="${safeHref}">Open Build</a>`
            : `<span class="branch-link is-disabled" aria-disabled="true">Build Unavailable</span>`
        }
      </article>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${repoTitle} — Branch Builds</title>
  <base href="${escapeHtml(baseHref)}" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Outfit:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg-deep: #07271d;
      --bg-mid: #0d4230;
      --panel: #0f172a;
      --panel-hover: #162235;
      --border: rgba(255, 255, 255, 0.12);
      --text: #f8fafc;
      --muted: #94a3b8;
      --gold: #f59e0b;
      --gold-bright: #fde047;
      --emerald: #10b981;
      --danger: #f87171;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      background: radial-gradient(circle at 30% 20%, var(--bg-mid) 0%, var(--bg-deep) 78%);
      color: var(--text);
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      line-height: 1.5;
    }
    .tabular-nums { font-family: 'JetBrains Mono', ui-monospace, monospace; font-variant-numeric: tabular-nums; }
    .shell {
      max-width: 1120px;
      margin: 0 auto;
      padding: 2.5rem 1.5rem 3.5rem;
    }
    .header {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1.25rem;
      padding-bottom: 1.5rem;
      border-bottom: 1px solid var(--border);
      margin-bottom: 1.75rem;
    }
    h1 {
      margin: 0;
      font-family: 'Outfit', sans-serif;
      font-size: clamp(1.75rem, 3vw, 2.35rem);
      font-weight: 700;
      letter-spacing: -0.02em;
    }
    .subtitle {
      margin: 0.35rem 0 0;
      color: var(--muted);
      font-size: 0.95rem;
    }
    .controls {
      display: flex;
      align-items: center;
      gap: 1rem;
    }
    .search-input {
      background: var(--panel);
      color: var(--text);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 0.6rem 0.9rem;
      min-width: 220px;
      font-size: 0.9rem;
    }
    .search-input:focus {
      outline: 2px solid var(--gold-bright);
      outline-offset: 2px;
    }
    .summary-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      margin-bottom: 1.25rem;
      color: var(--muted);
      font-size: 0.875rem;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
      gap: 1.15rem;
    }
    .branch-card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
      transition: border-color 150ms ease, background-color 150ms ease, transform 150ms ease;
    }
    .branch-card:hover {
      background: var(--panel-hover);
      border-color: rgba(245, 158, 11, 0.45);
      transform: translateY(-2px);
    }
    .branch-card.is-primary {
      border-color: rgba(245, 158, 11, 0.36);
    }
    .branch-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.75rem;
    }
    .branch-name {
      margin: 0;
      font-family: 'Outfit', sans-serif;
      font-size: 1.2rem;
      font-weight: 700;
      word-break: break-word;
    }
    .branch-endpoint {
      margin: 0.15rem 0 0;
      font-size: 0.8rem;
      color: var(--gold-bright);
    }
    .branch-state {
      font-size: 0.78rem;
      font-weight: 600;
      flex-shrink: 0;
    }
    .branch-state.is-ready { color: var(--emerald); }
    .branch-state.is-failed { color: var(--danger); }
    .branch-message {
      margin: 0;
      color: var(--muted);
      font-size: 0.88rem;
      flex: 1;
      overflow: hidden;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }
    .branch-meta {
      display: flex;
      justify-content: space-between;
      font-size: 0.78rem;
      color: var(--muted);
      border-top: 1px solid rgba(255, 255, 255, 0.06);
      padding-top: 0.65rem;
    }
    .branch-link {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 40px;
      border-radius: 8px;
      background: var(--gold);
      color: #0f172a;
      font-family: 'Outfit', sans-serif;
      font-weight: 700;
      font-size: 0.92rem;
      text-decoration: none;
      transition: background-color 150ms ease;
    }
    .branch-link:hover { background: var(--gold-bright); }
    .branch-link.is-disabled {
      background: #1e293b;
      color: var(--muted);
      cursor: not-allowed;
    }
    .empty {
      color: var(--muted);
      padding: 2rem 0;
    }
  </style>
</head>
<body>
  <main class="shell">
    <header class="header">
      <div>
        <h1>${repoTitle}</h1>
        <p class="subtitle">Select an active branch build to launch the interactive Wheel of Fortune game.</p>
      </div>
      <div class="controls">
        <input id="branch-filter" class="search-input" type="search" placeholder="Filter branches..." aria-label="Filter active branches" />
      </div>
    </header>

    <div class="summary-bar">
      <span class="tabular-nums">${readyCount} of ${sorted.length} active branch builds ready</span>
      ${generatedLabel ? `<span class="tabular-nums">Updated ${generatedLabel}</span>` : ''}
    </div>

    <section id="branch-grid" class="grid" aria-label="Active branch builds">
      ${cardsHtml || '<p class="empty">No active branch builds found.</p>'}
    </section>
  </main>

  <script>
    const input = document.getElementById('branch-filter');
    const cards = Array.from(document.querySelectorAll('.branch-card'));
    if (input) {
      input.addEventListener('input', () => {
        const q = input.value.trim().toLowerCase();
        for (const card of cards) {
          const name = card.getAttribute('data-branch') || '';
          card.style.display = !q || name.includes(q) ? '' : 'none';
        }
      });
    }
  </script>
</body>
</html>`;
}
