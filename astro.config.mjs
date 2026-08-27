// @ts-check
import { defineConfig } from 'astro/config';

import tailwindcss from '@tailwindcss/vite';

import sitemap from '@astrojs/sitemap';

// https://astro.build/config
export default defineConfig({
  site: 'https://hefker.dev',

  vite: {
    plugins: [tailwindcss()],

    // The path to the private contact facts, baked in at compile time. Null
    // here means every ordinary build — `pnpm build`, `pnpm dev`, Cloudflare's
    // — renders the public contact line, and no environment variable can make
    // it do otherwise. Only scripts/generate-resume-document.mjs --private
    // overrides this, which is what keeps a phone number structurally
    // unpublishable. See src/data/resume-private-contact.ts.
    define: { __RESUME_PRIVATE_CONTACT__: 'null' }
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