import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { tournamentsHtml } from './seo/tournamentsHtml';
import { STATIC_ROUTES, homeHtml, routeHtml } from './seo/sitePages';

// Writes seo/tournaments.html (served for /tournaments via public/_redirects) with
// the tournament's own title, share preview and Event data in the static HTML,
// seo/<route>.html for the other pages, and a linked summary in index.html.
function tournamentsSeoPage(): Plugin {
  return {
    name: 'tournaments-seo-page',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
      const index = bundle['index.html'];
      if (!index || index.type !== 'asset') throw new Error('seo: index.html missing from bundle');
      this.emitFile({
        type: 'asset',
        fileName: 'seo/tournaments.html',
        source: tournamentsHtml(String(index.source)),
      });
      // Other routes get their own canonical instead of the homepage's.
      for (const route of STATIC_ROUTES) {
        this.emitFile({
          type: 'asset',
          fileName: `seo${route.path}.html`,
          source: routeHtml(String(index.source), route.path, route.title),
        });
      }
      // Last: the homepage's raw HTML gets a readable summary with links.
      index.source = homeHtml(String(index.source));
      },
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react(), tournamentsSeoPage()],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
