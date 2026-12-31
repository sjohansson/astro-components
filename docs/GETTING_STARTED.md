# Getting Started with Astro Components

This guide will help you get started with developing, building, and publishing Astro components in this monorepo.

## Initial Setup

1. **Install pnpm 11** (if not already installed):

   ```bash
   npm install -g pnpm@11
   ```

   The exact version is pinned in the `packageManager` field of the root `package.json`, and pnpm switches to it
   automatically inside the repo.

2. **Install dependencies**:

   ```bash
   pnpm install
   ```

3. **Install Git hooks**:

   ```bash
   pnpm prepare
   ```

## Development Workflow

### Making Changes

1. **Create a new branch**:

   ```bash
   git checkout -b feature/my-new-feature
   ```

2. **Make your changes** in the appropriate package under `packages/`

3. **Build your changes**:

   ```bash
   pnpm build
   ```

4. **Run tests**:

   ```bash
   pnpm test
   ```

5. **Check code quality**:

   ```bash
   pnpm check
   ```

### Creating a Changeset

Before committing, create a changeset to describe your changes:

```bash
pnpm changeset
```

Follow the prompts:

- Select the packages affected by your changes
- Choose the version bump type:
  - **major**: Breaking changes (e.g., API changes)
  - **minor**: New features (backward compatible)
  - **patch**: Bug fixes
- Write a summary of your changes

### Committing Changes

```bash
git add .
git commit -m "feat(astro-theme-toggle): add keyboard navigation"
git push origin feature/my-new-feature
```

The pre-commit hook will:

- Run Biome to lint and format your code
- Check markdown files with markdownlint

### Creating a Pull Request

1. Push your branch to GitHub
2. Open a pull request against `main`, with one feature per pull request
3. Use a Conventional Commits title, e.g. `feat(astro-theme-toggle): add keyboard navigation`. Pull requests are squash
   merged, so the title becomes the commit subject on `main`
4. Wait for CI checks to pass
5. Request a review

## Publishing Packages

### Automated Publishing (Recommended)

When changes are merged to `main`, the release workflow will:

1. Create a "Version Packages" PR with updated versions and changelogs
2. When that PR is merged, automatically publish to npm

### Manual Publishing

If you need to publish manually:

1. **Version packages**:

   ```bash
   pnpm changeset:version
   ```

2. **Build packages**:

   ```bash
   pnpm build
   ```

3. **Publish to npm**:

   ```bash
   pnpm changeset:publish
   ```

   Note: You need to be logged in to npm with publishing rights:

   ```bash
   npm login
   ```

## NPM Configuration

### Publishing for the First Time

1. **Set up npm authentication**:
   - Create an npm account at <https://www.npmjs.com>
   - Run `npm login` locally
   - For GitHub Actions, no token is needed. The release workflow publishes through npm trusted publishing (OIDC).
     See [Trusted publishing](#trusted-publishing)

2. **Update package names** (if needed):
   - Each package.json has `"name": "@sjohansson/package-name"`
   - Change `@sjohansson` to your npm organization/username

3. **Verify package access**:

   ```bash
   npm access public @sjohansson/astro-theme-toggle
   ```

## Testing Components Locally

To test a component in another project before publishing:

1. **Build the package**:

   ```bash
   pnpm --filter @sjohansson/astro-theme-toggle build
   ```

2. **Link the package** in your test project:

   ```bash
   cd /path/to/test-project
   pnpm link /path/to/astro-components/packages/astro-theme-toggle
   ```

3. **Use the component** in your test project as normal

## Troubleshooting

### Build Errors

If you encounter build errors:

```bash
pnpm clean
pnpm install
pnpm build
```

### Type Errors

Check TypeScript errors:

```bash
pnpm typecheck
```

### Lint Errors

Auto-fix lint issues:

```bash
pnpm lint:fix
```

### Test Failures

Run tests in watch mode for debugging:

```bash
pnpm test
```

Or with UI:

```bash
pnpm test:ui
```

## VS Code Setup

Recommended extensions are listed in `.vscode/extensions.json`. Install them for the best development experience:

1. Open VS Code
2. Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac)
3. Type "Extensions: Show Recommended Extensions"
4. Install all recommended extensions

## CI/CD

### GitHub Actions Workflows

- **CI** (`.github/workflows/ci.yml`): Runs on every push and PR
  - Linting with Biome
  - Type checking with TypeScript
  - Tests with Vitest
  - Build verification

- **Release** (`.github/workflows/release.yml`): Runs on push to main
  - Creates version PRs with Changesets
  - Publishes to npm when version PR is merged

### Trusted publishing

No `NPM_TOKEN` secret is used. The release workflow has `id-token: write` and updates npm to the latest
version, and npm exchanges GitHub's OIDC token for a short-lived publish credential.

To set it up for a package:

1. Publish the first version by hand (`npm login`, then `npm publish --access public`). npm only lets you attach a
   trusted publisher to a package that already exists.
2. On npmjs.com, open the package's settings and add a trusted publisher for GitHub Actions: the organisation or user,
   the repository, and the workflow filename `release.yml`. Tick "npm publish".
3. Optionally set publishing access to "Require two-factor authentication and disallow tokens".

The `repository.url` in each `package.json` must match the GitHub repository exactly, or provenance is rejected.

## Need Help?

- Check [CONTRIBUTING.md](./CONTRIBUTING.md)
- Open an issue on GitHub
- Review existing issues and PRs

Happy coding! 🚀
