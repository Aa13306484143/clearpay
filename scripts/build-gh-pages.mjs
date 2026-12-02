import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.cwd());
const appDir = join(root, 'src', 'app');
const stashDir = join(root, '.static-stash');
const dynamicPaths = ['api', 'actions.json'];

mkdirSync(stashDir, { recursive: true });
for (const rel of dynamicPaths) {
  const from = join(appDir, rel);
  const to = join(stashDir, rel);
  if (existsSync(from)) renameSync(from, to);
}

try {
  rmSync(join(root, '.next'), { recursive: true, force: true });
  rmSync(join(root, 'out'), { recursive: true, force: true });
  execSync('npx next build', {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      STATIC_EXPORT: '1',
      NEXT_PUBLIC_STATIC_EXPORT: '1',
    },
  });
  writeFileSync(join(root, 'out', '.nojekyll'), '');
  console.log('Static GitHub Pages build succeeded -> out/');
} finally {
  for (const rel of dynamicPaths) {
    const from = join(stashDir, rel);
    const to = join(appDir, rel);
    if (existsSync(from)) renameSync(from, to);
  }
  rmSync(stashDir, { recursive: true, force: true });
}
