# KERN UX: BEM vs. class-less

Compares KERN UX (`@kern-ux/native` 2.9.0, BEM) with a class-less variant converted from the same SCSS.

```sh
npm install
npm run build        # convert CSS, build pages, measure, build report
npm run screenshots  # optional: full-page screenshots (Playwright Chromium)
```

| Script | What it does |
|---|---|
| `scripts/convert-classless.mjs` | Compiles KERN SCSS, rewrites every `.kern-*` selector via the mapping table to semantic selectors under one `.kern` parent class, drops what has no equivalent. Writes `kern-bem.min.css`, `kern-bem-subset.min.css` (like-for-like baseline), `kern-classless(.min).css`, `conversion-report.json`. |
| `scripts/lean-extras.css` | Extra hand-written rules for the lean variant. |
| `scripts/classless-extras.css` | Small hand-written intrinsic layout replacing grid/utility classes. |
| `scripts/build-pages.mjs` | short / medium / long example pages, same content, BEM and class-less markup → `dist/pages/{bem,classless}/`. |
| `scripts/measure.mjs` | raw / gzip 9 / Brotli 11 sizes → `dist/results.json`. |
| `scripts/build-report.mjs` | Interactive calculator + chart → `dist/report/index.html`. |
| `scripts/screenshot.mjs` | Screenshots both variants → `dist/screenshots/`. |
| `scripts/analyze.cjs` | Size breakdown of a CSS file by selector family. |

Class-less markup conventions: `<body class="kern">`; semantic elements (`article`, `dialog`, `details[name]` = accordion, `hgroup`, `table`, `dl`, `fieldset`…), native/ARIA state (`disabled`, `aria-invalid`, `role=status|alert|note`), and `data-*` only for variants (`data-variant`, `data-size`, `data-type`, `data-icon`).
**Lean variant** (`kern-lean.css`, pages in `dist/pages/lean/`): class-less plus CSS that replaces markup — type icons of alerts/badges/error messages as `::before` from `data-type`, cards without wrapper `<div>`s, `<p>` as button group, page `<header>`/`<footer>` styled by position, numeric table columns declared once (`<table data-numeric="3 4">`). Overrides live in `LEAN_MAP` in the converter and `scripts/lean-extras.css`.

Not converted: task list, summary, dropdown, Kopfzeile, loader, input group, grid/utility classes.

## License

[EUPL-1.2](LICENSE), the same licence as KERN UX (`@kern-ux/native`), from which the generated stylesheets are derived.
