import { SITE_URL, TOURNAMENTS_URL } from '../src/data/supertorneoSeo';

// Static fallbacks for the rest of the site, written at build time next to
// seo/tournaments.html. Before this, every route was served the homepage's
// index.html, so /private, /padel-clubs and /why-padel told Google "my
// canonical is the homepage", and the homepage's raw HTML had no links at all
// (Google only found /tournaments after running the JavaScript).

// Routes that are served their own copy of index.html (see public/_redirects).
export const STATIC_ROUTES = [
  { path: '/private', title: 'Entrenamiento Privado de Pádel Las Palmas | Carlos Calle' },
  { path: '/padel-clubs', title: 'Clubes de Pádel en Gran Canaria | Carlos Calle' },
  { path: '/why-padel', title: '¿Por qué Pádel? El Deporte Perfecto para la Longevidad | Carlos Calle' },
] as const;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Plain-text summary with real links inside #root, so crawlers see the
// Supertorneo and every page in the raw HTML. React replaces it on load.
const homeSummary = `<div id="root"><main style="max-width:720px;margin:0 auto;padding:96px 16px;font-family:system-ui,sans-serif">
      <h1>Carlos Calle · Escuela y entrenador de pádel en Las Palmas de Gran Canaria</h1>
      <p>Clases de pádel, entrenamiento privado y torneos de pádel en Las Palmas de Gran Canaria para todos los niveles.</p>
      <h2><a href="${TOURNAMENTS_URL}">Supertorneo de Navidad de Pádel · sábado 19 de diciembre de 2026</a></h2>
      <p>Torneo de pádel por equipos en Las Palmas de Gran Canaria, todo el día. 25€ por jugador con welcome pack. Inscripción cerrada: <a href="${TOURNAMENTS_URL}#apuntate">ver los equipos</a>.</p>
      <ul>
        <li><a href="${TOURNAMENTS_URL}">Torneos de pádel en Las Palmas</a></li>
        <li><a href="${SITE_URL}/private">Entrenamiento privado de pádel</a></li>
        <li><a href="${SITE_URL}/padel-clubs">Clubes de pádel en Gran Canaria</a></li>
        <li><a href="${SITE_URL}/why-padel">¿Por qué pádel?</a></li>
      </ul>
    </main></div>`;

export function homeHtml(indexHtml: string): string {
  if (!indexHtml.includes('<div id="root"></div>')) throw new Error('seo: #root not found in index.html');
  return indexHtml.replace('<div id="root"></div>', homeSummary);
}

// Same page as the homepage, but pointing canonical, og:url and twitter:url at
// the route itself and with its own title.
export function routeHtml(indexHtml: string, path: string, title: string): string {
  const url = `${SITE_URL}${path}`;
  const out = indexHtml
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="title" content="[^"]*"/, `<meta name="title" content="${esc(title)}"`)
    .replace(/<link rel="canonical" href="[^"]*"/, `<link rel="canonical" href="${url}"`)
    .replace(/<meta property="og:url" content="[^"]*"/, `<meta property="og:url" content="${url}"`)
    .replace(/<meta name="twitter:url" content="[^"]*"/, `<meta name="twitter:url" content="${url}"`)
    .replace(/<link rel="alternate" hreflang="[^"]*" href="[^"]*" \/>\s*/g, '');
  if (!out.includes(`<link rel="canonical" href="${url}"`)) throw new Error(`seo: canonical not set for ${path}`);
  return out;
}
