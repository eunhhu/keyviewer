# Contributing to KeyViewer

Thanks for helping! Bug reports, ideas, new themes and pull requests are all welcome.

## Reporting a bug

Open an [issue](https://github.com/eunhhu/keyviewer/issues/new/choose) with:

- your OS and KeyViewer version (profile menu → **Check for updates** shows it);
- what you did, what you expected and what happened;
- for input problems, the game or app that was focused.

## Suggesting a feature or theme

Open a feature request. For themes and layouts, a screenshot or an exported profile (profile menu → **Import / Export**) says more than words.

## Pull requests

1. Fork, then create a branch from `main`.
2. `bun install`, then `bun tauri dev`. For UI-only work, `bun run dev` in a browser is faster.
3. Keep changes focused. Run `bun run typecheck`, and `cargo check` in `src-tauri` if you touched Rust.
4. Write commit messages in [Conventional Commits](https://www.conventionalcommits.org/) style: `feat(editor): …`, `fix(overlay): …`, `docs: …`.
5. Add user-facing changes to the `Unreleased` section of `CHANGELOG.md`. Create it if it's missing.
6. Open the PR with a short description and, for visual changes, a screenshot or GIF.

[docs/development.md](docs/development.md) explains the architecture and the release process.

### Guidelines

- **The editor and the overlay share `Stage`.** Visual changes should look the same in both.
- **Data goes through `schema.ts`.** Add defaults and sanitizers for new fields, and never trust stored or imported data.
- **Keep it smooth.** The renderer should do no work while nothing is animating.
- **Both languages.** Add new UI strings to both `ko` and `en` in `src/lib/i18n.ts`.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
