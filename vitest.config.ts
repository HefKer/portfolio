/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";

// Astro's Vite config, not a bare one: the parity test renders the real
// `.astro` pages through the container API, which needs the Astro plugin to
// compile them.
export default getViteConfig({
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
  },
});
