// Depois do `expo export`: a landing de marketing vira a raiz do site e o app web (SPA) vira
// app.html, que o vercel.json usa como destino das rotas do app (/auth, /fisheries/<id>...).
import { copyFileSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'dist';
const spa = join(dist, 'index.html');
const landing = join(dist, 'landing.html');

if (!existsSync(spa) || !existsSync(landing)) {
  console.error(
    `promote-landing: faltou ${existsSync(spa) ? landing : spa} (rodou o expo export?)`,
  );
  process.exit(1);
}
renameSync(spa, join(dist, 'app.html'));
copyFileSync(landing, spa);
console.log('promote-landing: index.html = landing, app.html = app web');
