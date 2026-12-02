#!/usr/bin/env node
/**
 * convert-classless.mjs
 *
 * Converts the KERN UX stylesheet (BEM classes, @kern-ux/native SCSS) into a
 * "class-less" variant:
 *
 *   - exactly one parent class (`.kern`, put it on <body>) scopes everything that
 *     targets native elements, so KERN never leaks into third-party markup;
 *   - components are selected through semantic HTML (article, dialog, details,
 *     table, fieldset, hgroup, …), native state (disabled, [open], :checked) and
 *     ARIA ([aria-invalid], [role=alert]);
 *   - variants that have no semantic equivalent (button style, alert type, sizes,
 *     icon name) fall back to small data-* attributes;
 *   - utility/grid classes have no class-less equivalent and are dropped; a few
 *     lines of intrinsic layout (scripts/classless-extras.css) replace them.
 *
 * How it works: the SCSS is compiled with Dart Sass, every selector is parsed
 * with postcss-selector-parser, and each `.kern-*` class token is replaced by the
 * compound selector from MAP below. A selector that still needs an unmapped
 * class is dropped. The result is minified with Lightning CSS (the BEM baseline
 * is minified the same way, so the comparison is fair).
 *
 * Usage:
 *   node scripts/convert-classless.mjs [outDir]
 * Writes:
 *   <outDir>/kern-bem.min.css           full KERN, as shipped (re-minified)
 *   <outDir>/kern-bem-subset.min.css    KERN without what class-less drops (fair baseline)
 *   <outDir>/kern-classless.min.css     the class-less variant
 *   <outDir>/kern-classless.css         readable class-less variant
 *   <outDir>/kern-lean(.min).css        class-less + CSS that replaces markup (see LEAN_MAP)
 *   <outDir>/conversion-report.json     what was mapped / dropped
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';
import postcss from 'postcss';
import selectorParser from 'postcss-selector-parser';
import { transform } from 'lightningcss';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const outDir = path.resolve(process.argv[2] || path.join(root, 'dist'));
const entry = path.join(root, 'node_modules/@kern-ux/native/src/scss/themes/kern/index.scss');

const SCOPE = '.kern';
const H = 'h1,h2,h3,h4,h5,h6';
const H26 = 'h2,h3,h4,h5,h6';

// ---------------------------------------------------------------------------
// Mapping: BEM class -> class-less compound selector (null = not supported).
// Order matters: first match wins. Strings match exactly, RegExps by test().
// Replacements are compound selectors; complex ones are wrapped in :is().
// ---------------------------------------------------------------------------
const SIZE = (s) => `[data-size="${s}"]`;
const MAP = [
  // --- theme / layers ------------------------------------------------------
  ['kern-light', '[data-kern-theme="light"]'],
  ['kern-dark', '[data-kern-theme="dark"]'],
  ['kern-layer', '[data-level]'],
  [/^kern-level-(\d)$/, (m) => `[data-level="${m[1]}"]`],

  // --- generic helpers -----------------------------------------------------
  ['kern-sr-only', '[data-sr-only]'],
  ['kern-sr-only-mobile', '[data-sr-only="mobile"]'],
  ['kern-container', 'main'],
  ['kern-container-fluid', null],
  ['kern-number', 'span[data-number]'],
  ['kern-error', 'p[role="alert"]'],

  // --- typography ----------------------------------------------------------
  ['kern-heading-display', 'h1[data-size="display"]'],
  ['kern-heading-x-large', 'h1'],
  ['kern-heading-large', 'h2'],
  ['kern-heading-medium', 'h3'],
  ['kern-heading-small', ':is(h4,h5,h6)'],
  // a "title" is the heading of a component: card/dialog/alert header, summary, caption
  ['kern-title', `:is(header > :is(${H26},strong), header > hgroup > :is(${H26}), summary > span, caption)`],
  ['kern-title--large', SIZE('large')],
  ['kern-title--small', SIZE('small')],
  ['kern-hgroup', 'hgroup'],
  ['kern-preline', 'hgroup > p:first-child'],
  ['kern-preline--large', SIZE('large')],
  ['kern-preline--small', SIZE('small')],
  ['kern-subline', `hgroup > :is(${H}) ~ p`],
  ['kern-subline--large', SIZE('large')],
  ['kern-subline--small', SIZE('small')],
  ['kern-body', 'p'],
  ['kern-body--large', SIZE('large')],
  ['kern-body--small', SIZE('small')],
  ['kern-body--bold', '[data-bold]'],
  ['kern-body--muted', '[data-muted]'],
  ['kern-hint', 'small'],
  // label: real <label>/<legend> plus the text span inside buttons and badges
  ['kern-label', ':is(label, legend, :is(button,a[data-button],mark) > span:not([data-icon],[data-sr-only]))'],
  ['kern-label--large', SIZE('large')],
  ['kern-label--small', SIZE('small')],
  ['kern-label--subtle', '[data-subtle]'],
  ['kern-label__optional', 'label > span'],
  ['kern-link', 'a:not([data-button])'],
  ['kern-link--small', SIZE('small')],
  ['kern-link--no-visited-state', '[data-no-visited]'],
  ['kern-link--stretched', `:is(${H26}) > a`],
  ['kern-list', ':is(ul,ol)'],
  ['kern-list--bullet', 'ul:not([data-horizontal])'],
  ['kern-list--number', 'ol'],
  ['kern-list--small', SIZE('small')],
  ['kern-list--large', SIZE('large')],
  ['kern-list--horizontal', '[data-horizontal]'],

  // --- icon --------------------------------------------------------------
  ['kern-icon', '[data-icon]'],
  [/^kern-icon--(small|default|large|x-large)$/, (m) => SIZE(m[1])],
  [/^kern-icon--(.+)$/, (m) => `[data-icon="${m[1]}"]`],

  // --- button --------------------------------------------------------------
  ['kern-btn', ':is(button, a[data-button])'],
  ['kern-btn--primary', ':not([data-variant])'],
  ['kern-btn--secondary', '[data-variant="secondary"]'],
  ['kern-btn--tertiary', '[data-variant="tertiary"]'],
  ['kern-btn--block', '[data-block]'],
  [/^kern-btn--(x-small|small|large|x-large)$/, (m) => SIZE(m[1])],
  ['kern-btn-wrapper', 'menu'],

  // --- alert / badge ---------------------------------------------------------
  ['kern-alert', 'div:is([role="alert"],[role="status"],[role="note"])'],
  ['kern-alert__header', 'div[role] > header'],
  ['kern-alert__body', 'div[role] > header + div'],
  [/^kern-(alert|badge)--(info|success|warning|danger)$/, (m) => `[data-type="${m[2]}"]`],
  ['kern-badge', 'mark'],
  ['kern-badge--small', SIZE('small')],

  // --- card ------------------------------------------------------------------
  ['kern-card', 'article'],
  ['kern-card--hug', '[data-hug]'],
  ['kern-card--surface', '[data-surface]'],
  ['kern-card--small', SIZE('small')],
  ['kern-card--large', SIZE('large')],
  ['kern-card--interactive', `:has(:is(${H26}) > a)`],
  ['kern-card--active', null], // deprecated alias of --interactive
  ['kern-card__media', 'article > :is(img,picture,figure)'],
  ['kern-card__container', 'article > div'],
  ['kern-card__header', 'article > div > header'],
  ['kern-card__body', 'article > div > header ~ div'],
  ['kern-card__footer', 'article > div > footer'],

  // --- disclosure / overlays ---------------------------------------------------
  ['kern-accordion', 'details[name]'],
  ['kern-accordion__header', 'details[name] > summary'],
  ['kern-accordion__body', 'details[name] > summary + div'],
  ['kern-details', 'details:not([name])'],
  ['kern-details-group', null],
  ['kern-details__header', 'details:not([name]) > summary'],
  ['kern-details__body', 'details:not([name]) > summary + div'],
  ['kern-dialog', 'dialog'],
  ['kern-dialog__header', 'dialog > header'],
  ['kern-dialog__body', 'dialog > header + div'],
  ['kern-dialog__footer', 'dialog > footer'],
  ['kern-divider', 'hr'],
  ['kern-divider--decorative', '[aria-hidden="true"]'],
  ['kern-progress', 'div:has(> progress)'],

  // --- data display ------------------------------------------------------------
  ['kern-table', 'table'],
  ['kern-table-responsive', 'div:has(> table)'],
  ['kern-table--small', SIZE('small')],
  ['kern-table--striped', '[data-striped]'],
  ['kern-table__header', 'th'],
  ['kern-table__cell', 'td'],
  ['kern-table__row', 'tr'],
  ['kern-table__body', 'tbody'],
  ['kern-table__footer', 'tfoot'],
  [/^kern-table__(cell|header)--numeric$/, () => '[data-numeric]'],
  [/^kern-table__(cell|header)--action$/, () => '[data-action]'],
  ['kern-description-list', 'dl'],
  ['kern-description-list--col', '[data-col]'],
  ['kern-description-list-item', 'dl > div'],
  ['kern-description-list-item__key', 'dt'],
  ['kern-description-list-item__value', 'dd'],

  // --- forms -------------------------------------------------------------------
  ['kern-fieldset', 'fieldset'],
  ['kern-fieldset--error', ':has([aria-invalid="true"])'],
  ['kern-fieldset__body', 'fieldset > div'],
  ['kern-fieldset__body--horizontal', '[data-horizontal]'],
  ['kern-form-input', 'div:has(> :is(input:not([type=checkbox],[type=radio]),textarea,div > select))'],
  ['kern-form-input--error', ':has([aria-invalid="true"])'],
  ['kern-form-input__input', ':is(input:not([type=checkbox],[type=radio]),textarea)'],
  ['kern-form-input__input--error', '[aria-invalid="true"]'],
  [/^kern-form-input__input--width-(\d+)$/, (m) => `[size="${m[1]}"]`],
  ['kern-form-input__select', 'select'],
  ['kern-form-input__select--error', '[aria-invalid="true"]'],
  ['kern-form-input__select-wrapper', 'div:has(> select)'],
  ['kern-form-check', 'div:has(> input:is([type=checkbox],[type=radio]))'],
  ['kern-form-check--error', ':has([aria-invalid="true"])'],
  ['kern-form-check__checkbox', 'input[type=checkbox]'],
  ['kern-form-check__radio', 'input[type=radio]'],
  [/^kern-form-check__(checkbox|radio)--error$/, () => '[aria-invalid="true"]'],

  // --- not (yet) supported class-less: dropped ---------------------------------
  [/^kern-(task-list|summary|dropdown|kopfzeile|loader|input-group)/, null],
  // layout utilities & grid: no class-less equivalent (see classless-extras.css)
  [/^kern-/, null],
];

// Attribute selectors on [class] in the source.
const ATTR_MAP = {
  'class*=kern-heading-': `:is(${H})`,
};
// When a replacement lands inside :has(), it must not itself contain :has().
const LOOSE = {
  'kern-form-input': 'div',
  'kern-form-check': 'div',
  'kern-card--interactive': '[data-interactive-unsupported]',
  'kern-fieldset--error': '[data-error-unsupported]',
  'kern-form-input--error': '[data-error-unsupported]',
  'kern-form-check--error': '[data-error-unsupported]',
  'kern-progress': 'div',
  'kern-table-responsive': 'div',
  'kern-form-input__select-wrapper': 'div',
};

// ---------------------------------------------------------------------------
// LEAN variant: the class-less markup minus what the CSS can derive itself.
// These mappings override MAP when building kern-lean.css.
// ---------------------------------------------------------------------------
const LEAN_MAP = [
  // card without container/body wrappers: <article><header>…</header><p>…</p><footer>…</footer></article>
  ['kern-card__container', 'article'],
  ['kern-card__header', 'article > header'],
  ['kern-card__body', 'article > header ~ :not(footer)'],
  ['kern-card__footer', 'article > footer'],
  // button group is a plain paragraph of buttons
  ['kern-btn-wrapper', 'p:has(> :is(button, a[data-button]))'],
  // page header/footer are level-1 surfaces by position, no data-level needed
  ['kern-layer', ':is([data-level], body > header, body > footer)'],
  ['kern-level-1', ':is([data-level="1"], body > header, body > footer)'],
  // numeric columns declared once per table: <table data-numeric="3 4">
  [/^kern-table__(cell|header)--numeric$/, () =>
    `:is(${Array.from({ length: 9 }, (_, i) => `table[data-numeric~="${i + 1}"] :is(td,th):nth-child(${i + 1})`).join(', ')})`],
];
let LEAN = false;

const TYPES = ['info', 'success', 'warning', 'danger'];
const SIZES = ['small', 'default', 'large', 'x-large'];
// Lean: alert, badge and error icons are ::before pseudo-elements chosen by
// data-type. For every BEM rule that styles such an icon, derive the selector
// for the pseudo-element (still in BEM terms; it is converted like the rest).
// Selectors derived from standalone icon rules (.kern-icon, .kern-icon--info) are
// marked WEAK: in BEM they lose to `.kern-error .kern-icon` by specificity, but
// once the icon becomes the host's ::before both would collapse to the same
// selector, so they get wrapped in :where() to keep losing.
const WEAK = '\u0000';
function leanIconSelectors(sel) {
  const s = sel.trim().replace(/\s+/g, ' ');
  if (s === '.kern-icon') return ['.kern-alert__header::before', '.kern-badge::before', '.kern-error::before'].map((x) => WEAK + x);
  let m = s.match(/^\.kern-icon--([a-z-]+)$/);
  if (m) return TYPES.includes(m[1])
    ? [`.kern-alert--${m[1]} .kern-alert__header::before`, `.kern-badge--${m[1]}::before`, ...(m[1] === 'danger' ? ['.kern-error::before'] : [])].map((x) => WEAK + x)
    : [];
  m = s.match(/^(.*\S) (?:> )?\.kern-icon(?:--([a-z-]+))?$/);
  if (!m) return [];
  const [, pre, name] = m;
  if (name && !TYPES.includes(name) && !SIZES.includes(name)) return [];
  const last = pre.split(/[ >+~]+/).pop();
  if (/\.kern-alert__header/.test(last)) return [`${pre}::before`];
  if (/\.kern-alert(?![_\w])/.test(last)) return [`${pre} .kern-alert__header::before`];
  if (/\.kern-(badge|error)(?![_\w])/.test(last)) return [`${pre}::before`];
  return [];
}
// Lean: the card container is the card itself — fold `.kern-card… .kern-card__container`
const leanMergeCard = (sel) => sel.replace(/(\.kern-card(?![_\w])[^\s>+~]*)\s*[ >]\s*\.kern-card__container/g, '$1');

function lookup(cls) {
  if (LEAN) for (const [k, v] of LEAN_MAP) {
    if (typeof k === 'string' ? k === cls : k.test(cls)) return typeof v === 'function' ? v(cls.match(k)) : v;
  }
  for (const [k, v] of MAP) {
    if (typeof k === 'string' ? k === cls : k.test(cls)) {
      if (v === null) return null;
      return typeof v === 'function' ? v(cls.match(k)) : v;
    }
  }
  return undefined; // not a kern class
}

// A modifier (block--mod) whose replacement is only an attribute or pseudo-class
// would match any element on its own, so anchor it to its block's selector —
// unless the same compound already carries the block class.
function resolve(cls, siblings) {
  const r = lookup(cls);
  if (!r) return r;
  const i = cls.indexOf('--');
  if (i < 0 || !/^[[:]/.test(r)) return r;
  const block = cls.slice(0, i);
  if (siblings.has(block)) return r;
  const base = lookup(block);
  if (!base || r.startsWith(base.replace(/]$/, ''))) return r; // e.g. [data-icon="info"]
  return (/[ >+~,]/.test(topLevel(base)) ? `:is(${base})` : base) + r;
}

// classes in the same compound selector as `node`
function compoundClasses(node) {
  const nodes = node.parent.nodes;
  const idx = nodes.indexOf(node);
  const set = new Set();
  for (let i = idx; i >= 0 && nodes[i].type !== 'combinator'; i--) if (nodes[i].type === 'class') set.add(nodes[i].value);
  for (let i = idx; i < nodes.length && nodes[i].type !== 'combinator'; i++) if (nodes[i].type === 'class') set.add(nodes[i].value);
  return set;
}

const stats = { mapped: {}, dropped: {}, selectorsIn: 0, selectorsOut: 0, droppedSelectors: 0 };
const bump = (o, k) => (o[k] = (o[k] || 0) + 1);

const insideHas = (node) => {
  for (let p = node.parent; p; p = p.parent) if (p.type === 'pseudo' && p.value === ':has') return true;
  return false;
};
// characters of a selector outside any parentheses
const topLevel = (s) => { let d = 0, o = ''; for (const c of s) { if (c === '(') d++; else if (c === ')') d--; else if (!d) o += c; } return o; };
const startsWithTag = (s) => /^[a-z*]/i.test(s);

function convertSelector(selText, { keepClasses }) {
  let drop = false;
  let touched = false;
  let scoped = false;
  const out = selectorParser((sels) => {
    sels.walk((node) => {
      if (node.type === 'attribute' && node.attribute === 'class') {
        const key = `class${node.operator}${node.value?.replace(/"/g, '')}`;
        if (ATTR_MAP[key]) {
          touched = true;
          scoped = true;
          if (!keepClasses) node.replaceWith(selectorParser.pseudo({ value: ATTR_MAP[key] }));
        }
        return;
      }
      if (node.type !== 'class') return;
      const name = node.value;
      let repl = resolve(name, compoundClasses(node));
      if (repl === undefined) return;
      touched = true;
      if (repl === null) {
        drop = true;
        bump(stats.dropped, name);
        return;
      }
      bump(stats.mapped, name);
      if (keepClasses) return;
      if (insideHas(node) && repl.includes(':has(')) repl = LOOSE[name] ?? 'div';
      if (!repl.startsWith('[data-')) scoped = true;
      // tag must lead the compound; otherwise wrap in :is()
      const prev = node.prev();
      const leads = !prev || prev.type === 'combinator';
      const needsWrap = !leads && startsWithTag(repl);
      const complex = /[ >+~,]/.test(topLevel(repl));
      const finalRepl = needsWrap || complex ? `:is(${repl})` : repl;
      node.replaceWith(selectorParser.string({ value: finalRepl }));
    });
  }).processSync(selText);
  return { drop, touched, scoped, out };
}

function scope(sel) {
  const t = sel.trim();
  if (/^(:root|html|body)\b/.test(t)) return t;
  return `${SCOPE} ${t}`;
}

function transformCss(css, { keepClasses }) {
  const ast = postcss.parse(css);
  ast.walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && /keyframes$/.test(rule.parent.name)) return;
    const kept = [];
    const sels = LEAN ? rule.selectors.flatMap((x) => [leanMergeCard(x), ...leanIconSelectors(x)]) : rule.selectors;
    for (let sel of sels) {
      const weak = sel.startsWith(WEAK);
      if (weak) sel = sel.slice(1);
      stats.selectorsIn += keepClasses ? 0 : 1;
      const r = convertSelector(sel, { keepClasses });
      if (r.drop) { if (!keepClasses) stats.droppedSelectors++; continue; }
      const out = r.touched && r.scoped && !keepClasses ? scope(r.out) : r.out;
      kept.push(weak ? out.replace(/^(.*)::before$/, ':where($1)::before') : out);
    }
    if (!kept.length) rule.remove();
    else rule.selectors = [...new Set(kept)];
  });
  // drop at-rules emptied by the above
  ast.walkAtRules((a) => { if (a.nodes && !a.nodes.length) a.remove(); });
  if (!keepClasses) stats.selectorsOut = (() => { let n = 0; ast.walkRules((r) => (n += r.selectors.length)); return n; })();
  return ast.toString();
}

const minify = (code, filename) =>
  transform({ filename, code: Buffer.from(code), minify: true, errorRecovery: true }).code.toString();

// ---------------------------------------------------------------------------
fs.mkdirSync(outDir, { recursive: true });
const compiled = sass.compile(entry, { style: 'expanded', silenceDeprecations: ['import', 'global-builtin', 'color-functions'] }).css;

const bem = minify(compiled, 'kern-bem.css');
const bemSubset = minify(transformCss(compiled, { keepClasses: true }), 'kern-bem-subset.css');
const extras = fs.readFileSync(path.join(here, 'classless-extras.css'), 'utf8');
const classlessReadable = transformCss(compiled, { keepClasses: false }) + '\n/* --- class-less extras --- */\n' + extras;
const classless = minify(classlessReadable, 'kern-classless.css');
const statsClassless = JSON.parse(JSON.stringify(stats));

LEAN = true;
const leanExtras = fs.readFileSync(path.join(here, 'lean-extras.css'), 'utf8');
const leanReadable = transformCss(compiled, { keepClasses: false }) + '\n/* --- class-less extras --- */\n' + extras + '\n/* --- lean extras --- */\n' + leanExtras;
const leanCss = minify(leanReadable, 'kern-lean.css');
LEAN = false;
Object.assign(stats, statsClassless);
fs.writeFileSync(path.join(outDir, 'kern-lean.css'), leanReadable);
fs.writeFileSync(path.join(outDir, 'kern-lean.min.css'), leanCss);

fs.writeFileSync(path.join(outDir, 'kern-bem.min.css'), bem);
fs.writeFileSync(path.join(outDir, 'kern-bem-subset.min.css'), bemSubset);
fs.writeFileSync(path.join(outDir, 'kern-classless.css'), classlessReadable);
fs.writeFileSync(path.join(outDir, 'kern-classless.min.css'), classless);

const summarize = (o) => Object.entries(o).sort((a, b) => b[1] - a[1]);
const droppedFamilies = {};
for (const [k, v] of Object.entries(stats.dropped)) {
  const fam = k.replace(/^kern-/, '').replace(/(__|--).*/, '').replace(/-(xs|sm|md|lg|xl|xxl|\d+|auto|full|none|screen)(-.*)?$/, '');
  droppedFamilies[fam] = (droppedFamilies[fam] || 0) + v;
}
fs.writeFileSync(
  path.join(outDir, 'conversion-report.json'),
  JSON.stringify({
    selectorsIn: stats.selectorsIn,
    selectorsOut: stats.selectorsOut,
    droppedSelectors: stats.droppedSelectors,
    mappedClasses: Object.keys(stats.mapped).length,
    droppedClasses: Object.keys(stats.dropped).length,
    droppedFamilies: summarize(droppedFamilies),
    mapped: summarize(stats.mapped),
  }, null, 2),
);
console.log(`selectors in ${stats.selectorsIn}, out ${stats.selectorsOut}, dropped ${stats.droppedSelectors}`);
for (const f of ['kern-bem.min.css', 'kern-bem-subset.min.css', 'kern-classless.min.css', 'kern-lean.min.css'])
  console.log(f.padEnd(26), fs.statSync(path.join(outDir, f)).size.toLocaleString('en'), 'B');
