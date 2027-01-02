import { createPackageConfig } from "../../tsdown.package.config.ts";

export default {
  ...createPackageConfig({ entry: ["src/index.ts", "src/integration.ts"] }),
  // A public export under a fixed name, not an asset of a module.
  copy: ["src/styles.css"],
};
