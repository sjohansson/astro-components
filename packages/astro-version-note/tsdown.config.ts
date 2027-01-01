import { createPackageConfig } from "../../tsdown.package.config.ts";

export default createPackageConfig({
  entry: ["src/index.ts", "src/build-info.ts", "src/integration.ts", "src/version-note.ts"],
});
