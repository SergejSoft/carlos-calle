import {
  SHARE_IMAGE,
  SITE_URL,
  SUPERTORNEO_EVENT_JSONLD,
  SUPERTORNEO_SEO,
  TOURNAMENTS_URL,
} from '../src/data/supertorneoSeo';

// Builds dist/seo/tournaments.html from the built index.html: same app bundle,
// but with the tournament's own title, description, canonical, hreflang, share
// preview and Event data in the static HTML, plus a plain-text summary inside
// #root that crawlers can read before React replaces it.

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function tournamentsHtml(indexHtml: string): string {
  const es = SUPERTORNEO_SEO.es;
  const head = `
    <title>${esc(es.title)}</title>
    <meta name="title" content="${esc(es.title)}" />
    <meta name="description" content="${esc(es.description)}" />
    <meta name="keywords" content="torneo pádel Las Palmas, torneo de pádel Las Palmas diciembre, torneo pádel Gran Canaria, torneo pádel Navidad Las Palmas, supertorneo pádel, torneo americano pádel Las Palmas, padel tournament Las Palmas, padel tournament Gran Canaria December, Padel Turnier Las Palmas, Carlos Calle" />
    <meta name="author" content="Carlos Calle" />
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="canonical" href="${TOURNAMENTS_URL}" />
    <link rel="alternate" hreflang="es" href="${TOURNAMENTS_URL}" />
    <link rel="alternate" hreflang="en" href="${TOURNAMENTS_URL}?lang=en" />
    <link rel="alternate" hreflang="de" href="${TOURNAMENTS_URL}?lang=de" />
    <link rel="alternate" hreflang="x-default" href="${TOURNAMENTS_URL}" />

    <meta property="og:type" content="website" />
    <meta property="og:url" content="${TOURNAMENTS_URL}" />
    <meta property="og:title" content="${esc(es.shareTitle)}" />
    <meta property="og:description" content="${esc(es.description)}" />
    <meta property="og:image" content="${SHARE_IMAGE}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Supertorneo de Navidad de pádel, sábado 19 de diciembre de 2026, Las Palmas de Gran Canaria" />
    <meta property="og:locale" content="es_ES" />
    <meta property="og:locale:alternate" content="en_GB" />
    <meta property="og:locale:alternate" content="de_DE" />
    <meta property="og:site_name" content="Carlos Calle Padel School" />

    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(es.shareTitle)}" />
    <meta name="twitter:description" content="${esc(es.description)}" />
    <meta name="twitter:image" content="${SHARE_IMAGE}" />

    <script type="application/ld+json">${JSON.stringify(SUPERTORNEO_EVENT_JSONLD).replace(/</g, '\\u003c')}</script>
`;

  const summary = `<div id="root"><main style="max-width:720px;margin:0 auto;padding:96px 16px;font-family:system-ui,sans-serif">
      <h1>Supertorneo de Navidad de Pádel en Las Palmas de Gran Canaria</h1>
      <p><strong>Sábado 19 de diciembre de 2026, todo el día.</strong> La Quilla · Moveet · Escuela Carlos Calle.</p>
      <p>Torneo de pádel por equipos: 6 equipos de 2 chicas y 4 chicos, 36 jugadores. Inscripción 25€ por jugador con welcome pack (comida y bebida no incluidas). Nivel habitual en Playtomic: 1,5 a 3,0.</p>
      <p>Test de palas Adidas 2027, sorteos, música, grandes premios y fiesta de clausura.</p>
      <p><strong>Inscripción cerrada.</strong> <a href="${TOURNAMENTS_URL}#apuntate">Ver los equipos</a> · <a href="${SITE_URL}/">Escuela de pádel Carlos Calle</a></p>
    </main></div>`;

  // Drop the generic site tags that the tournament head replaces.
  const stripped = indexHtml
    .replace(/<title>[\s\S]*?<\/title>/, '')
    .replace(/<meta\s+(name|property)="(title|description|keywords|author|robots|viewport|og:[^"]+|twitter:[^"]+)"[^>]*>\s*/g, '')
    .replace(/<link\s+rel="(canonical|alternate)"[^>]*>\s*/g, '')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/, '')
    .replace(/<!-- (Primary Meta Tags|Open Graph \/ Facebook|Hreflang tags[^>]*|Twitter|Structured Data \(JSON-LD\)) -->\s*/g, '');

  if (!stripped.includes('<div id="root"></div>')) throw new Error('seo: #root not found in index.html');
  return stripped.replace('</head>', `${head}  </head>`).replace('<div id="root"></div>', summary);
}
