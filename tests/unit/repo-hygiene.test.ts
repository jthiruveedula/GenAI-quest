import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

// Agent worktrees are full repo copies under .claude/worktrees/; neither git
// nor the lint gate may reach into them.
describe('repo hygiene', () => {
  it('git ignores agent worktrees', () => {
    // check-ignore exits non-zero (and execFileSync throws) when not ignored.
    expect(() =>
      execFileSync('git', ['check-ignore', '--no-index', '.claude/worktrees/x/file.ts']),
    ).not.toThrow();
  });

  it('eslint ignores .claude', async () => {
    await expect(new ESLint().isPathIgnored('.claude/worktrees/x/src/a.ts')).resolves.toBe(true);
    // A cold ESLint config load can exceed the 5s default on a busy runner.
  }, 30_000);

  it('the rebuild checklist points at the archived, clearly historical brief', () => {
    const path = 'docs/history/rebuild-brief-mac-claude.md';
    expect(readFileSync('docs/history/rebuild-checklist.md', 'utf8')).toContain(path);
    expect(existsSync(path)).toBe(true);
    expect(readFileSync(path, 'utf8').split('\n')[0]).toContain('Historical, not instructions');
  });
});
