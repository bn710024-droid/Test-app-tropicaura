// Après `expo export --platform web` : ouverture plus rapide sur téléphone.
//  1. Les polices du démarrage sont demandées dès la première seconde (<link rel="preload">), en
//     parallèle du code, au lieu d'attendre qu'il soit exécuté.
//  2. Un écran d'ouverture en HTML pur s'affiche aussitôt (fond de l'application, anneau vert qui
//     respire), au lieu d'un écran noir ; l'application le retire quand elle est prête (App.tsx).
import fs from 'node:fs';
import path from 'node:path';

const DIST = process.argv[2] ?? 'dist';
const indexPath = path.join(DIST, 'index.html');
let html = fs.readFileSync(indexPath, 'utf8');
if (html.includes('id="ecran-ouverture"')) {
  console.log('web-polish : déjà appliqué');
  process.exit(0);
}

// Polices chargées par App.tsx (useFonts) avant le premier écran.
const STARTUP_FONTS = [
  'Ionicons',
  'Fraunces_600SemiBold',
  'Fraunces_300Light_Italic',
  'Fraunces_900Black_Italic',
  'BigShoulders_700Bold',
  'BigShoulders_900Black',
  'Manrope_500Medium',
  'Manrope_600SemiBold',
  'Manrope_700Bold',
  'Manrope_800ExtraBold',
];

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.ttf')) out.push(p);
  }
  return out;
}
const fonts = walk(path.join(DIST, 'assets'));
const urlOf = (file) => '/' + path.relative(DIST, file).split(path.sep).join('/');
const links = [];
for (const name of STARTUP_FONTS) {
  const file = fonts.find((f) => path.basename(f).startsWith(`${name}.`));
  if (!file) {
    console.warn(`web-polish : police introuvable, non préchargée : ${name}`);
    continue;
  }
  links.push(`<link rel="preload" href="${urlOf(file)}" as="font" type="font/ttf" crossorigin />`);
}
const script = html.match(/<script src="([^"]+\.js)" defer><\/script>/);
if (script) links.unshift(`<link rel="preload" href="${script[1]}" as="script" />`);

const splash = `
    <div id="ecran-ouverture" aria-hidden="true">
      <div class="anneau"></div>
    </div>
    <style>
      #ecran-ouverture { position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center; background: #0b0e09;
        background-image: radial-gradient(60% 45% at 50% 38%, rgba(120, 104, 40, 0.28), rgba(11, 14, 9, 0) 70%); transition: opacity 0.35s ease; }
      #ecran-ouverture.fin { opacity: 0; pointer-events: none; }
      #ecran-ouverture .anneau { width: 44px; height: 44px; border-radius: 50%; border: 3px solid rgba(168, 213, 79, 0.18);
        border-top-color: #a8d54f; animation: tourne 0.9s linear infinite; }
      @keyframes tourne { to { transform: rotate(360deg); } }
    </style>`;

html = html.replace(/<meta charset="utf-8" \/>/, (m) => `${m}\n    ${links.join('\n    ')}`);
html = html.replace('<div id="root"></div>', `${splash}\n    <div id="root"></div>`);
fs.writeFileSync(indexPath, html);
console.log(`web-polish : ${links.length} fichiers préchargés, écran d'ouverture ajouté`);
