// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://hefker.dev',

  vite: {
    plugins: [tailwindcss()]
  },

  integrations: [
    sitemap({
      // The print route exists only to be captured as the resume document.
      // It stays published so it can be debugged in a browser, but it is not
      // a page anyone should land on from a search result.
      filter: (page) => !page.endsWith('/resume/print/'),
    }),
  ]
});