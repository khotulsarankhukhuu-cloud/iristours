import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIST_DIR = path.join(ROOT_DIR, 'dist');

async function copyDirFiltered(srcRel, destDir) {
  const srcDir = path.join(ROOT_DIR, srcRel);
  let entries = [];
  try {
    entries = await fs.readdir(srcDir, { withFileTypes: true });
  } catch {
    return;
  }
  await fs.mkdir(destDir, { recursive: true });
  for (const entry of entries) {
    const relPath = path.posix.join(srcRel, entry.name);
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      await copyDirFiltered(relPath, destPath);
    } else if (entry.isFile()) {
      if (relPath === 'js/export-preview.js') continue;
      await fs.copyFile(srcPath, destPath);
    }
  }
}

function cleanHtml(rawHtml) {
  return rawHtml.replace(
    /<!--\s*PREVIEW_EXPORT_START\s*-->[\s\S]*?<!--\s*PREVIEW_EXPORT_END\s*-->\s*/g,
    ''
  );
}

async function main() {
  await fs.rm(DIST_DIR, { recursive: true, force: true });
  await fs.mkdir(DIST_DIR, { recursive: true });

  const rawIndex = await fs.readFile(path.join(ROOT_DIR, 'index.html'), 'utf8');
  await fs.writeFile(path.join(DIST_DIR, 'index.html'), cleanHtml(rawIndex), 'utf8');

  for (const file of ['styles.css', 'site-config.js', 'favicon.ico']) {
    try {
      await fs.copyFile(path.join(ROOT_DIR, file), path.join(DIST_DIR, file));
    } catch {
      // skip if absent
    }
  }

  for (const dir of ['js', 'images', 'assets']) {
    await copyDirFiltered(dir, path.join(DIST_DIR, dir));
  }

  console.log('Prepared clean static site in dist/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
