# Scripts

The checks are run by hand, not by Git hooks. The PowerShell scripts in `scripts/` group the `pnpm` commands you would
otherwise run one by one. Run them from the repository root.

| Script                     | What it does                                                              | `pnpm` equivalent |
| -------------------------- | ------------------------------------------------------------------------- | ----------------- |
| `.\scripts\fix.ps1`        | Formats the code and fixes lint errors where it can                       | `pnpm lint:fix`   |
| `.\scripts\pre-commit.ps1` | Lint, type check, tests. Run it before every commit                       | `pnpm check`      |
| `.\scripts\full-check.ps1` | Clean, install, build, then every check with coverage. For larger changes |                   |

`pre-commit.ps1` and `full-check.ps1` exit with `1` when something fails.

To run a single step:

```bash
pnpm lint               # Biome
pnpm typecheck          # TypeScript
pnpm test run           # Tests once. `pnpm test` keeps watching
pnpm test:coverage      # Tests once, with the coverage thresholds in vitest.config.ts
pnpm build              # Build all packages
pnpm dev                # Rebuild packages as you change them
```

If Windows says that running scripts is disabled, allow local ones for your user:

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```
