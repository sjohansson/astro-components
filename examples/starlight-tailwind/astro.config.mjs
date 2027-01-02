// @ts-check

import starlight from "@astrojs/starlight";
import reactFlow from "@sjohansson/astro-reactflow/integration";
import updateNotice from "@sjohansson/astro-update-notice/integration";
import versionNote from "@sjohansson/astro-version-note/integration";
import votes from "@sjohansson/astro-votes/integration";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  integrations: [
    starlight({
      title: "Starlight and Tailwind",
      customCss: ["./src/styles/starlight.css"],
      components: {
        Footer: "./src/components/Footer.astro",
        SkipLink: "./src/components/SkipLink.astro",
      },
    }),
    updateNotice(),
    versionNote(),
    votes({ transport: "none" }),
    reactFlow(),
  ],
  // Linked, so the pages also work under a Content Security Policy without inline styles.
  build: { inlineStylesheets: "never" },
  vite: { plugins: [tailwindcss()] },
});
