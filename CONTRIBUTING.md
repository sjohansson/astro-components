# Contributing to Astro Components

Thank you for your interest in contributing! 🎉

## Getting Started

1. Fork the repository
2. Clone your fork: `git clone https://github.com/YOUR_USERNAME/astro-components.git`
3. Install dependencies: `pnpm install`
4. Create a branch: `git checkout -b feature/your-feature-name`

## Development Workflow

### Prerequisites

- Node.js >= 24.0.0
- pnpm 12 (the exact version is pinned in `packageManager` in `package.json`)

### Setup

```bash
# Install dependencies
pnpm install

# Run tests in watch mode
pnpm test

# Run linting
pnpm lint

# Type check
pnpm typecheck

# Build all packages
pnpm build
```

## Making Changes

1. Make your changes in the appropriate package under `packages/`
2. Add tests for your changes
3. Run auto-fix to format code: `.\scripts\fix.ps1`
4. Run pre-commit checks: `.\scripts\pre-commit.ps1`
5. Ensure all checks pass before committing
6. Create a changeset: `pnpm changeset`
7. Commit your changes with a descriptive message

### Changeset Guidelines

When you make changes that should be released, create a changeset:

```bash
pnpm changeset
```

Follow the prompts to:

- Select which packages are affected
- Choose the version bump type (major, minor, patch)
- Describe your changes

### Pre-Commit Workflow

This project uses **PowerShell scripts** for quality checks instead of Git hooks:

```bash
# 1. Make your changes
# 2. Auto-fix formatting
.\scripts\fix.ps1

# 3. Run all checks (lint, type check, tests)
.\scripts\pre-commit.ps1

# 4. If all pass, commit
git add .
git commit -m "feat: your change"
```

Read [SCRIPTS_AND_TASKS.md](./docs/SCRIPTS_AND_TASKS.md) for what each script does.

### Code Standards

- **TypeScript**: All code must be written in TypeScript with strict type checking
- **Formatting**: Code is automatically formatted using Biome
- **Linting**: All code must pass Biome linting rules
- **Testing**: All features must have tests with good coverage
- **Documentation**: Update README files when adding features

### Code Quality Checks

Before every commit, run:

```bash
# Auto-fix code formatting and issues
.\scripts\fix.ps1

# Verify all checks pass
.\scripts\pre-commit.ps1
```

On other systems, `pnpm lint:fix` and `pnpm check` do the same.

### Pull Requests

1. Push your changes to your fork
2. Create a pull request against the `main` branch
3. Give it a [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/) title, e.g.
   `feat(astro-theme-toggle): add keyboard navigation`
4. Ensure all CI checks pass
5. Wait for review and address any feedback

Pull requests are squash merged, so each one becomes a single commit on `main` with the PR title as its subject:

- **Keep to one feature per pull request.** Include the tests, docs and changeset that belong to it, and open separate
  pull requests for unrelated fixes or cleanups.
- **Keep the title accurate.** Update it if the scope changes during review. The allowed types are listed in the
  [commit message instructions](./.github/copilot-commit-message-instructions.md).

### Testing

```bash
# Run all tests
pnpm test

# Run tests with coverage
pnpm test:coverage

# Run tests in UI mode
pnpm test:ui

# Run the browser tests (first time: pnpm exec playwright install chromium)
pnpm build && pnpm --filter "./examples/*" run build
pnpm test:browser
```

### Building

```bash
# Build all packages
pnpm build

# Build specific package
pnpm --filter @sjohansson/astro-theme-toggle build
```

## Project Structure

```text
astro-components/
├── packages/
│   ├── astro-reactflow/      # React Flow integration
│   ├── astro-theme-toggle/   # Theme toggle component
│   ├── astro-version-note/   # Version note component
│   ├── astro-votes/          # Like and dislike buttons
│   ├── astro-umami/          # Umami tracker and relay
│   └── astro-plausible/      # Plausible tracker and relay
├── .github/
│   └── workflows/            # CI/CD workflows
├── .changeset/               # Changesets configuration
└── package.json              # Root package.json
```

## Questions?

Feel free to open an issue for any questions or concerns.

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
