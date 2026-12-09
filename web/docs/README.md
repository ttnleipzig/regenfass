# Regenfass Documentation Site

![Regenfass Documentation](https://raw.githubusercontent.com/ttnleipzig/regenfass-brand/main/examples/github/sample-readme-header-documentation.svg)

The documentation site publishes setup guides and project information for
Regenfass users. It renders the shared documentation content in a localized
SolidJS application.

## Technology

- SolidJS and TypeScript
- Vite
- Markdown content
- `@regenfass/brand` for the shared shell and visual language

## Development

Install dependencies from the repository root:

```bash
pnpm install
pnpm dev:docs
```

The development server runs on [http://localhost:5176](http://localhost:5176).

## Search

Press **Cmd+K** on macOS or **Ctrl+K** on other systems, or select the search
icon in the header, to open the search dialog. It searches page titles and the
h2 and h3 headings of every page, and takes you straight to the matching
heading.

The search index is built in your browser from the Markdown files in
`web/docs/content`, so there is no server or extra build step involved.

## Checks

```bash
pnpm build:docs
```

This runs the TypeScript check and production build.

## Links

- [Live documentation](https://docs.regenfass.eu)
- [Repository documentation](../../docs/Home.md)
