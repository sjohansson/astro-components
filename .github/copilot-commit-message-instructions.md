# Conventional Commits

Use Conventional Commits format for all commit messages and pull request titles.

Pull requests are squash merged, so the PR title becomes the commit subject on `main`. Each PR covers one feature, fix
or refactor, described by a single type.

Prefix every commit subject and PR title with one of these types, which map directly to
`Keep a Changelog` headings:

- `feat:` → **Added** — new features
- `refactor:` → **Changed** — changes to existing functionality
- `deprecated:` → **Deprecated** — soon-to-be removed features
- `removed:` → **Removed** — now removed features
- `fix:` → **Fixed** — bug fixes
- `security:` → **Security** — vulnerability fixes
- `chore:` → _(omitted from changelog)_ — maintenance, tooling, config
- `docs:` → _(omitted from changelog)_ — documentation-only changes

Append `!` after the type/scope for breaking changes, e.g. `feat!:` or `fix!:`.

Keep the subject line under 72 characters (including prefix), imperative mood, no trailing period.

Based on [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/)
