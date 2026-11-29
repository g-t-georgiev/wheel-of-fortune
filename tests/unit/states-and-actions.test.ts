import { describe, expect, it } from 'vite-plus/test';
import ActionsManager from '../../apps/web/src/core/ActionsManager';
import StatesManager from '../../apps/web/src/core/StatesManager';
import {
  normalizeBranchPath,
  renderLandingPageHtml,
  sortBranches,
} from '../../scripts/gh-pages-landing';

describe('StatesManager & ActionsManager', () => {
  it('executes sequential async states and honors explicit nextStateId jumps', async () => {
    const visited: number[] = [];
    const manager = new StatesManager();

    manager.setStates({
      0: async () => {
        visited.push(0);
      },
      1: async () => {
        visited.push(1);
        return 3;
      },
      2: async () => {
        visited.push(2);
      },
      3: async () => {
        visited.push(3);
      },
    });

    await manager.execute(0);
    expect(visited).toEqual([0, 1, 3]);
  });

  it('resolves action promises cleanly once triggered', async () => {
    const actions = new ActionsManager();
    let resolved = false;

    const pending = actions.setAction(1).then(() => {
      resolved = true;
    });

    expect(resolved).toBe(false);
    actions.resolveAction(1);
    await pending;
    expect(resolved).toBe(true);
  });
});

describe('GitHub Pages multi-branch landing generator', () => {
  it('sorts main and dev first and renders clickable endpoint links per active branch', () => {
    const sorted = sortBranches([
      {
        name: 'feature/lucky-wheel',
        urlPath: '/feature/lucky-wheel',
        commitSha: '111aaaa',
        commitAuthor: 'Georgi',
        commitDate: '2026-11-29T10:00:00Z',
        commitMessage: 'feat: polish',
        status: 'ready',
        kind: 'monorepo',
      },
      {
        name: 'dev',
        urlPath: '/dev',
        commitSha: '222bbbb',
        commitAuthor: 'Georgi',
        commitDate: '2026-11-28T10:00:00Z',
        commitMessage: 'dev build',
        status: 'ready',
        kind: 'monorepo',
      },
      {
        name: 'main',
        urlPath: '/main',
        commitSha: '333cccc',
        commitAuthor: 'Georgi',
        commitDate: '2026-11-27T10:00:00Z',
        commitMessage: 'prod build',
        status: 'ready',
        kind: 'monorepo',
      },
    ]);

    expect(sorted.map((b) => b.name)).toEqual(['main', 'dev', 'feature/lucky-wheel']);
    expect(normalizeBranchPath('/feature/lucky wheel/')).toBe('feature/lucky-wheel');

    const html = renderLandingPageHtml(sorted, {
      repoSlug: 'g-t-georgiev/wheel-of-fortune',
      repoName: 'Wheel of Fortune',
      basePath: '/wheel-of-fortune',
    });

    expect(html).toContain('class="branch-list"');
    expect(html).toContain('href="./main/"');
    expect(html).toContain('href="./dev/"');
    expect(html).toContain('href="./feature/lucky-wheel/"');
    expect(html).toContain('<base href="/wheel-of-fortune/" />');
    expect(html).toContain('/wheel-of-fortune/main/');
  });
});
