#!/usr/bin/env node
/**
 * build-pages.mjs
 *
 * Generates example pages (short / medium / long) twice from the same content
 * model: once with KERN UX BEM markup, once with the class-less markup that
 * kern-classless.css expects. Content is identical; only markup differs.
 *
 * Usage: node scripts/build-pages.mjs [outDir]   (default: dist)
 * Writes <outDir>/pages/{bem,classless}/{short,medium,long}.html
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';

// Pretty-print with 2-space indent. Whitespace between inline elements is
// irrelevant for this markup (flex containers, block text), so 'ignore' gives
// clean nesting instead of prettier's `><` line-break workarounds.
const format = (html) => prettier.format(html, { parser: 'html', printWidth: 120, htmlWhitespaceSensitivity: 'ignore' });

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(process.argv[2] || path.join(here, '..', 'dist'));

// ---------------------------------------------------------------------------
// Content (fictional municipality "Musterstadt")
// ---------------------------------------------------------------------------
const LOREM = [
  'Die Stadtverwaltung Musterstadt bietet viele Leistungen inzwischen vollständig digital an. Anträge können rund um die Uhr gestellt werden, ein Termin vor Ort ist nur noch in Ausnahmefällen notwendig.',
  'Bitte halten Sie Ihre Unterlagen bereit, bevor Sie mit dem Antrag beginnen. Sie können den Vorgang jederzeit unterbrechen und später fortsetzen; Ihre Eingaben werden für 30 Tage gespeichert.',
  'Die Bearbeitung dauert in der Regel zwei bis vier Wochen. Über den aktuellen Stand informieren wir Sie per E-Mail und in Ihrem Postfach im Servicekonto.',
  'Für Rückfragen erreichen Sie das Bürgerbüro montags bis freitags von 8 bis 16 Uhr. Barrierefreie Zugänge sind an allen Standorten vorhanden.',
  'Gebühren werden erst nach erfolgreicher Prüfung fällig. Sie können per Überweisung, Lastschrift oder mit gängigen Online-Bezahlverfahren zahlen.',
];
const p = (i) => LOREM[i % LOREM.length];
const SERVICES = ['Wohnsitz anmelden', 'Personalausweis beantragen', 'Parkausweis für Anwohnende', 'Hund anmelden', 'Gewerbe anmelden', 'Sperrmüll bestellen', 'Baugenehmigung', 'Kita-Platz suchen', 'Führungszeugnis', 'Eheschließung', 'Fundsachen', 'Wohngeld'];
const FAQ = ['Welche Unterlagen brauche ich?', 'Wie lange dauert die Bearbeitung?', 'Kann ich den Antrag zurückziehen?', 'Was kostet die Leistung?', 'Wer darf den Antrag stellen?', 'Wie erhalte ich den Bescheid?', 'Kann ich Unterlagen nachreichen?', 'Gibt es Fristen?', 'Was passiert mit meinen Daten?', 'Wo finde ich Hilfe?'];

const PAGES = {
  short: [
    { t: 'hero', title: 'Wohnsitz anmelden', pre: 'Bürgerservice', sub: 'Online in etwa 10 Minuten erledigt' },
    { t: 'p', n: 2 },
    { t: 'alert', type: 'info', title: 'Hinweis', text: p(1) },
    { t: 'p', n: 1, o: 2 },
    { t: 'buttons', items: [['Antrag starten', 'primary', 'arrow-forward'], ['Mehr erfahren', 'secondary']] },
  ],
  medium: [
    { t: 'hero', title: 'Leistungen von A bis Z', pre: 'Bürgerservice', sub: 'Alle Anliegen an einem Ort' },
    { t: 'p', n: 2 },
    { t: 'alert', type: 'warning', title: 'Eingeschränkte Erreichbarkeit', text: p(3) },
    { t: 'h2', text: 'Beliebte Leistungen' },
    { t: 'cards', n: 6 },
    { t: 'h2', text: 'Ihr Antrag im Überblick' },
    { t: 'dl', items: [['Vorgangsnummer', 'MS-2026-004711'], ['Eingereicht am', '02.12.2026'], ['Zuständig', 'Bürgerbüro Mitte'], ['Status', { badge: ['In Bearbeitung', 'info'] }]] },
    { t: 'h2', text: 'Kontakt aufnehmen' },
    { t: 'form', fields: 4 },
    { t: 'h2', text: 'Häufige Fragen' },
    { t: 'accordion', n: 4 },
  ],
  long: [
    { t: 'hero', title: 'Ratgeber: Umzug nach Musterstadt', pre: 'Ratgeber', sub: 'Alles, was Sie vor und nach dem Umzug erledigen müssen' },
    { t: 'p', n: 3 },
    ...['info', 'success', 'warning', 'danger'].map((type, i) => ({ t: 'alert', type, title: ['Hinweis', 'Erfolgreich gespeichert', 'Frist beachten', 'Angaben unvollständig'][i], text: p(i) })),
    ...Array.from({ length: 8 }, (_, i) => [
      { t: 'h2', text: `${i + 1}. ${SERVICES[i]}` },
      { t: 'p', n: 2, o: i },
      { t: 'list', kind: i % 2 ? 'ol' : 'ul', n: 4 + (i % 3), o: i },
      { t: 'details', title: 'Rechtsgrundlage', text: p(i + 2) },
      { t: 'buttons', items: [[`${SERVICES[i]} online`, 'primary', 'arrow-forward'], ['Termin buchen', 'secondary', 'calendar-today'], ['Merken', 'tertiary']] },
    ]).flat(),
    { t: 'h2', text: 'Gebührenübersicht' },
    { t: 'table', rows: 20 },
    { t: 'h2', text: 'Weitere Leistungen' },
    { t: 'cards', n: 12 },
    { t: 'h2', text: 'Ihre Angaben' },
    { t: 'dl', items: [['Name', 'Kim Musterperson'], ['Anschrift', 'Musterstraße 2, 23456 Musterstadt'], ['E-Mail', 'kim@example.org'], ['Telefon', '0123 456789'], ['Status', { badge: ['Vollständig', 'success'] }], ['Prüfung', { badge: ['Offen', 'warning'] }]] },
    { t: 'h2', text: 'Umzug melden' },
    { t: 'form', fields: 8, error: true },
    { t: 'h2', text: 'Häufige Fragen' },
    { t: 'accordion', n: 10 },
    { t: 'progress', value: 60 },
    { t: 'dialog' },
  ],
};

// ---------------------------------------------------------------------------
// Renderers. Each returns HTML strings; `c(...)` emits a class attribute only
// in the BEM variant.
//   bem       – KERN BEM markup
//   classless – same structure, semantic selectors (kern-classless.css)
//   lean      – class-less markup minus what kern-lean.css derives itself:
//               type icons (alert/badge/error) via ::before, cards without
//               wrapper divs, <p> as button group, page header/footer styled
//               by position, numeric table columns declared once per table
// ---------------------------------------------------------------------------
function renderer(variant) {
  const bem = variant === 'bem';
  const lean = variant === 'lean';
  const c = (...cls) => (bem ? ` class="${cls.filter(Boolean).join(' ')}"` : '');
  const icon = (name, size) =>
    bem
      ? `<span class="kern-icon kern-icon--${name}${size ? ` kern-icon--${size}` : ''}" aria-hidden="true"></span>`
      : `<span data-icon="${name}"${size ? ` data-size="${size}"` : ''} aria-hidden="true"></span>`;
  const badge = ([label, type]) =>
    bem
      ? `<span class="kern-badge kern-badge--${type}">${icon(type)}<span class="kern-label">${label}</span></span>`
      : `<mark data-type="${type}">${lean ? '' : icon(type)}<span>${label}</span></mark>`;
  const button = ([label, variant, ic], extra = '') =>
    bem
      ? `<button type="button" class="kern-btn kern-btn--${variant}"${extra}>${ic ? icon(ic) : ''}<span class="kern-label">${label}</span></button>`
      : `<button type="button"${variant !== 'primary' ? ` data-variant="${variant}"` : ''}${extra}>${ic ? icon(ic) : ''}<span>${label}</span></button>`;
  const buttons = (items) =>
    bem
      ? `<div class="kern-btn-wrapper">${items.map((b) => button(b)).join('')}</div>`
      : lean
        ? `<p>${items.map((b) => button(b)).join('')}</p>`
        : `<menu>${items.map((b) => `<li>${button(b)}</li>`).join('')}</menu>`;
  const para = (txt) => `<p${c('kern-body')}>${txt}</p>`;
  const link = (href, txt) => `<a${c('kern-link')} href="${href}">${txt}</a>`;

  const field = (i, error) => {
    const id = `f${i}`;
    const kind = ['text', 'email', 'select', 'textarea', 'tel', 'date', 'checkbox', 'radio'][i % 8];
    const label = ['Vorname', 'E-Mail-Adresse', 'Anliegen', 'Ihre Nachricht', 'Telefon', 'Umzugsdatum', 'Einwilligung', 'Kontaktweg'][i % 8];
    const err = error && i === 1;
    const errMsg = err
      ? bem
        ? `<p class="kern-error" id="${id}-err" role="alert">${icon('danger')}<span>Bitte geben Sie eine gültige E-Mail-Adresse an.</span></p>`
        : lean
          ? `<p role="alert" id="${id}-err">Bitte geben Sie eine gültige E-Mail-Adresse an.</p>`
          : `<p role="alert" id="${id}-err">${icon('danger')}<span>Bitte geben Sie eine gültige E-Mail-Adresse an.</span></p>`
      : '';
    const inv = err ? ` aria-invalid="true" aria-describedby="${id}-err"` : '';
    if (kind === 'checkbox')
      return `<div${c('kern-form-check')}><input${c('kern-form-check__checkbox')} type="checkbox" id="${id}" name="${id}"><label${c('kern-label')} for="${id}">Ich stimme der Verarbeitung meiner Daten zu.</label></div>`;
    if (kind === 'radio')
      return `<fieldset${c('kern-fieldset')}><legend${c('kern-label')}>${label}</legend><div${c('kern-fieldset__body')}>${['E-Mail', 'Telefon', 'Post']
        .map((o, j) => `<div${c('kern-form-check')}><input${c('kern-form-check__radio')} type="radio" id="${id}-${j}" name="${id}"><label${c('kern-label')} for="${id}-${j}">${o}</label></div>`)
        .join('')}</div></fieldset>`;
    const optional = i === 4 ? `<span${c('kern-label__optional')}> – optional</span>` : '';
    const hint = i === 0 ? `<small${c('kern-hint')} id="${id}-hint">Wie in Ihrem Ausweis angegeben.</small>` : '';
    let control;
    if (kind === 'select')
      control = `<div${c('kern-form-input__select-wrapper')}><select${c('kern-form-input__select')} id="${id}" name="${id}">${['Bitte wählen', 'Allgemeine Anfrage', 'Beschwerde', 'Lob'].map((o) => `<option>${o}</option>`).join('')}</select></div>`;
    else if (kind === 'textarea') control = `<textarea${c('kern-form-input__input')} id="${id}" name="${id}" rows="4"></textarea>`;
    else control = `<input${c('kern-form-input__input', err && 'kern-form-input__input--error')} type="${kind}" id="${id}" name="${id}"${inv}${i === 0 ? ` aria-describedby="${id}-hint"` : ''}>`;
    return `<div${c('kern-form-input', err && 'kern-form-input--error')}><label${c('kern-label')} for="${id}">${label}${optional}</label>${hint}${control}${errMsg}</div>`;
  };

  const card = (i) => {
    const s = SERVICES[i % SERVICES.length];
    if (lean)
      return `<article><header><h3><a href="#leistung-${i}">${s}</a></h3></header><p>${p(i).slice(0, 110)}…</p><footer>${badge([i % 3 ? 'Online' : 'Vor Ort', i % 3 ? 'success' : 'info'])}</footer></article>`;
    return `<article${c('kern-card', 'kern-card--interactive')}><div${c('kern-card__container')}><header${c('kern-card__header')}><h3${c('kern-title')}><a${c('kern-link', 'kern-link--stretched')} href="#leistung-${i}">${s}</a></h3></header><div${c('kern-card__body')}><p${c('kern-body')}>${p(i).slice(0, 110)}…</p></div><footer${c('kern-card__footer')}>${badge([i % 3 ? 'Online' : 'Vor Ort', i % 3 ? 'success' : 'info'])}</footer></div></article>`;
  };
  const cards = (n) => {
    const items = Array.from({ length: n }, (_, i) => card(i));
    return bem
      ? `<div class="kern-row">${items.map((x) => `<div class="kern-col-12 kern-col-md-6 kern-col-lg-4">${x}</div>`).join('')}</div>`
      : `<div>${items.join('')}</div>`;
  };
  const accordion = (n) =>
    Array.from({ length: n }, (_, i) =>
      `<details${c('kern-accordion')}${bem ? '' : ' name="faq"'}><summary${c('kern-accordion__header')}><span${c('kern-title')}>${FAQ[i % FAQ.length]}</span></summary><div${c('kern-accordion__body')}>${para(p(i + 1))}</div></details>`,
    ).join('');
  const table = (rows) => {
    // numeric cells: BEM modifier class / data-numeric per cell / once per table (lean)
    const num = (n) => (n && variant === 'classless' ? ' data-numeric' : '');
    const th = (t, n) => `<th${c('kern-table__header', n && 'kern-table__header--numeric')}${num(n)} scope="col">${t}</th>`;
    const td = (t, n) => `<td${c('kern-table__cell', n && 'kern-table__cell--numeric')}${num(n)}>${t}</td>`;
    const body = Array.from({ length: rows }, (_, i) =>
      `<tr${c('kern-table__row')}>${td(SERVICES[i % SERVICES.length])}${td(['Bürgerbüro', 'Ordnungsamt', 'Bauamt', 'Standesamt'][i % 4])}${td(`${(i * 7) % 30 + 5},00 €`, true)}${td(`${(i % 4) + 1} Wochen`, true)}</tr>`,
    ).join('');
    return `<div${c('kern-table-responsive')}><table${c('kern-table', 'kern-table--striped')}${bem ? '' : ' data-striped'}${lean ? ' data-numeric="3 4"' : ''}><caption${c('kern-title')}>Gebühren und Bearbeitungszeiten</caption><thead><tr${c('kern-table__row')}>${th('Leistung')}${th('Zuständig')}${th('Gebühr', true)}${th('Dauer', true)}</tr></thead><tbody${c('kern-table__body')}>${body}</tbody></table></div>`;
  };

  const blocks = {
    hero: (b) =>
      `<hgroup${c('kern-hgroup')}><p${c('kern-preline')}>${b.pre}</p><h1${c('kern-heading-x-large')}>${b.title}</h1><p${c('kern-subline')}>${b.sub}</p></hgroup>`,
    p: (b) => Array.from({ length: b.n }, (_, i) => para(p(i + (b.o || 0)))).join(''),
    h2: (b) => `<h2${c('kern-heading-large')}>${b.text}</h2>`,
    alert: (b) =>
      bem
        ? `<div class="kern-alert kern-alert--${b.type}" role="${b.type === 'danger' ? 'alert' : 'status'}"><div class="kern-alert__header">${icon(b.type)}<span class="kern-title">${b.title}</span></div><div class="kern-alert__body"><p class="kern-body">${b.text}</p></div></div>`
        : `<div role="${b.type === 'danger' ? 'alert' : 'status'}" data-type="${b.type}"><header>${lean ? '' : icon(b.type)}<strong>${b.title}</strong></header><div><p>${b.text}</p></div></div>`,
    buttons: (b) => buttons(b.items),
    cards: (b) => cards(b.n),
    dl: (b) =>
      `<dl${c('kern-description-list')}>${b.items
        .map(([k, v]) => `<div${c('kern-description-list-item')}><dt${c('kern-description-list-item__key')}>${k}</dt><dd${c('kern-description-list-item__value')}>${typeof v === 'string' ? v : badge(v.badge)}</dd></div>`)
        .join('')}</dl>`,
    form: (b) =>
      `<form${c('kern-stack-lg')} action="#">${Array.from({ length: b.fields }, (_, i) => field(i, b.error)).join('')}${buttons([['Absenden', 'primary', 'arrow-forward'], ['Abbrechen', 'secondary']])}</form>`,
    accordion: (b) => `<div>${accordion(b.n)}</div>`,
    list: (b) => {
      const tag = b.kind;
      return `<${tag}${c('kern-list', tag === 'ul' ? 'kern-list--bullet' : 'kern-list--number')}>${Array.from({ length: b.n }, (_, i) => `<li>${i === 0 ? link('#', SERVICES[(i + b.o) % SERVICES.length]) : p(i + b.o).split('.')[0]}.</li>`).join('')}</${tag}>`;
    },
    details: (b) => `<details${c('kern-details')}><summary${c('kern-details__header')}><span${c('kern-title')}>${b.title}</span></summary><div${c('kern-details__body')}>${para(b.text)}</div></details>`,
    table: (b) => table(b.rows),
    progress: (b) =>
      `<div${c('kern-progress')}><label${c('kern-label')} for="prog">Fortschritt Ihres Antrags</label><progress id="prog" max="100" value="${b.value}">${b.value} %</progress></div>`,
    dialog: () =>
      `<dialog${c('kern-dialog')} id="confirm" aria-labelledby="confirm-title"><header${c('kern-dialog__header')}><h2${c('kern-title')} id="confirm-title">Antrag absenden?</h2>${button(['Schließen', 'tertiary', 'close'])}</header><div${c('kern-dialog__body')}>${para(p(4))}</div><footer${c('kern-dialog__footer')}>${button(['Abbrechen', 'secondary'])}${button(['Absenden', 'primary'])}</footer></dialog>`,
  };

  const nav = `<nav aria-label="Hauptnavigation"><ul${c('kern-list', 'kern-list--horizontal')}${bem ? '' : ' data-horizontal'}>${['Leistungen', 'Termine', 'Formulare', 'Kontakt'].map((x) => `<li>${link('#', x)}</li>`).join('')}</ul></nav>`;
  const page = (name, content, cssHref, title) => {
    const main = content.map((b) => blocks[b.t](b)).join('\n');
    const foot = `<p data-size="small">© 2026 Musterstadt · ${link('#', 'Impressum')} · ${link('#', 'Datenschutz')}</p>`;
    const inner = lean
      ? `<header>${nav}</header>\n<main>\n${main}\n</main>\n<footer>${foot}</footer>`
      : bem
      ? `<header class="kern-layer kern-level-1"><div class="kern-container">${nav}</div></header>\n<main class="kern-container kern-stack-lg">\n${main}\n</main>\n<footer class="kern-layer kern-level-1"><div class="kern-container"><p class="kern-body kern-body--small">© 2026 Musterstadt · ${link('#', 'Impressum')} · ${link('#', 'Datenschutz')}</p></div></footer>`
      : `<header data-level="1"><div>${nav}</div></header>\n<main>\n${main}\n</main>\n<footer data-level="1"><div>${foot}</div></footer>`;
    return `<!DOCTYPE html>\n<html lang="de">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${title} – Musterstadt</title>\n<link rel="stylesheet" href="../../fonts/fira-sans.css">\n<link rel="stylesheet" href="${cssHref}">\n</head>\n<body${bem ? '' : ' class="kern"'}>\n${inner}\n</body>\n</html>\n`;
  };
  return page;
}

const CSS = { bem: 'kern-bem.min.css', classless: 'kern-classless.min.css', lean: 'kern-lean.min.css' };
for (const variant of Object.keys(CSS)) {
  const render = renderer(variant);
  const dir = path.join(outDir, 'pages', variant);
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, content] of Object.entries(PAGES)) {
    const css = `../../${CSS[variant]}`;
    const html = render(name, content, css, content[0].title);
    fs.writeFileSync(path.join(dir, `${name}.html`), await format(html));
  }
}
console.log('pages written to', path.join(outDir, 'pages'));
