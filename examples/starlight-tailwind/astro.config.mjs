// @ts-check

import starlight from "@astrojs/starlight";
import updateNotice from "@sjohansson/astro-update-notice/integration";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

export default defineConfig({
  integrations: [
    starlight({
      title: "Starlight and Tailwind",
      customCss: ["./src/styles/starlight.css"],
      components: { SkipLink: "./src/components/SkipLink.astro" },
    }),
    updateNotice(),
  ],
  vite: { plugins: [tailwindcss()] },
});
