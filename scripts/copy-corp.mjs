// Copie le site autonome du groupe (corp/) dans public/corp avant le build Vite.
// Le site source reste 100 % indépendant : HTML/CSS/JS sans build ni dépendance.
import { cpSync, rmSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const src = path.join(root, 'corp');
const dest = path.join(root, 'public', 'corp');

if (!existsSync(src)) {
  console.error('corp/ introuvable — site du groupe non copié');
  process.exit(1);
}

rmSync(dest, { recursive: true, force: true });
cpSync(src, dest, { recursive: true });
console.log('Site du groupe copié → public/corp');
