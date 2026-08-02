#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = __dirname;
const TEMPLATE = path.join(ROOT, 'index.template.html');
const PARTIALS = path.join(ROOT, 'partials');
const OUTPUT = path.join(ROOT, 'index.html');
const PROJECT_TEMPLATE = path.join(PARTIALS, 'project-template.html');
const DATA_FILE = path.join(ROOT, 'data', 'projects.json');
const PROJECTS_OUT = path.join(ROOT, 'projects');

const PARTIAL_NAMES = [
  'head', 'splash', 'nav', 'hero', 'about', 'experience',
  'skills', 'work', 'process', 'education', 'connect', 'footer'
];

// ---- Helpers ----
function esc(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// "Last updated" stamp injected into the footer + nav markers (<!-- BUILD_DATE -->).
// Prefers the latest git commit's date — that's when the site content last
// changed, which is what "last updated" means — and falls back to the moment
// the build runs, so a build outside a git checkout still gets a fresh date.
function lastUpdate() {
  try {
    const out = execSync('git log -1 --format=%cI', {
      cwd: ROOT,
      stdio: ['ignore', 'pipe', 'ignore'],
    }).toString().trim();
    const d = new Date(out);
    if (!isNaN(d.getTime())) {
      return d.toLocaleString('en-US', { month: 'short', year: 'numeric' });
    }
  } catch (e) {}
  return new Date().toLocaleString('en-US', { month: 'short', year: 'numeric' });
}

// ---- Build index.html ----
let result = fs.readFileSync(TEMPLATE, 'utf8');
const included = [];

for (const name of PARTIAL_NAMES) {
  const file = path.join(PARTIALS, `${name}.html`);
  if (!fs.existsSync(file)) {
    console.error(`Error: partials/${name}.html not found`);
    process.exit(1);
  }
  const content = fs.readFileSync(file, 'utf8');
  const marker = `<!-- INCLUDE:${name} -->`;
  if (!result.includes(marker)) {
    console.error(`Error: marker ${marker} not found in template`);
    process.exit(1);
  }
  result = result.replace(marker, content);
  included.push(name);
}

result = result.replace(/<!-- BUILD_DATE -->/g, lastUpdate());

if (!result.endsWith('\n')) result += '\n';
fs.writeFileSync(OUTPUT, result, 'utf8');

const indexLines = result.split('\n').length - 1;
console.log(`Built index.html (${indexLines} lines) from ${included.length} partials:`);
console.log('  ' + included.join(' → '));

// ---- Build project pages ----
const data = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const projects = data.projects;
if (!Array.isArray(projects) || projects.length === 0) {
  console.error('Error: data/projects.json must contain a non-empty "projects" array');
  process.exit(1);
}

const projectTemplate = fs.readFileSync(PROJECT_TEMPLATE, 'utf8');

function heroImageHTML(p) {
  if (p.heroImage) {
    return `<img class="pp-hero-bg" src="${p.heroImage}" alt="${esc(p.name)} cover image" />`;
  }
  return `<div class="pp-hero-ph" aria-hidden="true">cover image — coming soon</div>`;
}

function heroMetaHTML(p) {
  const chips = [];
  if (p.role) chips.push(p.role);
  if (p.year) chips.push(p.year);
  if (p.status) chips.push(p.status);
  return chips.map((c) => `<span class="pp-chip">${esc(c)}</span>`).join('\n');
}

function storyHTML(p) {
  if (!p.story || !p.story.length) {
    return `<div class="pp-story-ph">// placeholder — replace with the full project story in data/projects.json</div>`;
  }
  return p.story.map((t) => `<p class="reveal">${esc(t)}</p>`).join('\n');
}

function specsHTML(p) {
  const rows = [];
  if (p.role) rows.push(`<div><dt>role</dt><dd>${esc(p.role)}</dd></div>`);
  if (p.year) rows.push(`<div><dt>year</dt><dd>${esc(p.year)}</dd></div>`);
  if (p.status) rows.push(`<div><dt>status</dt><dd>${esc(p.status)}</dd></div>`);
  const tags = (p.tags || [])
    .map((t) => `<span class="tag">${esc(t)}</span>`)
    .join('');
  rows.push(`<div class="pp-spec-tags"><dt>stack</dt><dd class="tags" style="margin-top:0">${tags}</dd></div>`);
  const links = [];
  if (p.github) links.push(`<a href="${esc(p.github)}" target="_blank" rel="noopener noreferrer">GitHub</a>`);
  if (p.demo) links.push(`<a href="${esc(p.demo)}" target="_blank" rel="noopener noreferrer">Live</a>`);
  rows.push(`<div><dt>links</dt><dd>${links.length ? links.join(' · ') : '<span class="pp-spec-none">—</span>'}</dd></div>`);
  return rows.join('\n');
}

function galleryHTML(p) {
  const imgs = p.images || [];
  if (!imgs.length) {
    return `<div class="pp-story-ph">// placeholder — add gallery images in data/projects.json</div>`;
  }
  return imgs.map((img) => {
    if (img.placeholder || !img.src) {
      return `<figure class="pp-ph reveal"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg><span>${esc(img.label)} — supply image</span></figure>`;
    }
    const caption = img.caption ? `<figcaption>${esc(img.caption)}</figcaption>` : '';
    return `<figure class="reveal"><div class="pp-img-holder"><img src="${esc(img.src)}" alt="${esc(img.alt || '')}" loading="lazy" /></div>${caption}</figure>`;
  }).join('\n');
}

fs.mkdirSync(PROJECTS_OUT, { recursive: true });
const generated = [];

projects.forEach((p, i) => {
  if (!p.slug || !p.name) {
    console.error(`Error: project #${i + 1} is missing "slug" or "name"`);
    process.exit(1);
  }
  const next = projects[(i + 1) % projects.length];

  let page = projectTemplate;
  const markers = {
    'PROJECT_TITLE': `${p.name} — Ahmed Adel`,
    'PROJECT_META_DESC': p.summary || `${p.name} project by Ahmed Adel`,
    'PROJECT_HERO_IMAGE': heroImageHTML(p),
    'PROJECT_EYEBROW': `${p.status || 'project'}${p.role ? ' · ' + p.role : ''}`,
    'PROJECT_NAME': p.name,
    'PROJECT_TAGLINE': p.tagline || p.summary || '',
    'PROJECT_HERO_META': heroMetaHTML(p),
    'PROJECT_STORY': storyHTML(p),
    'PROJECT_SPECS': specsHTML(p),
    'PROJECT_GALLERY': galleryHTML(p),
    'PROJECT_NEXT_HREF': `${next.slug}.html`,
    'PROJECT_NEXT_NAME': next.name,
    'PROJECT_NEXT_SUMMARY': next.summary || '',
  };

  for (const [name, value] of Object.entries(markers)) {
    const marker = `<!-- ${name} -->`;
    if (!page.includes(marker)) {
      console.error(`Error: marker ${marker} not found in project template`);
      process.exit(1);
    }
    page = page.replace(marker, value);
  }

  // hero placeholder variant class (gradient instead of image)
  if (!p.heroImage) {
    page = page.replace('<section class="pp-hero"', '<section class="pp-hero pp-hero-noplaceholder"');
  }

  page = page.replace(/<!-- BUILD_DATE -->/g, lastUpdate());

  if (!page.endsWith('\n')) page += '\n';
  fs.writeFileSync(path.join(PROJECTS_OUT, `${p.slug}.html`), page, 'utf8');
  generated.push(p.slug);
});

console.log(`\nBuilt ${generated.length} project pages in /projects:`);
console.log('  ' + generated.join(' → '));

// ---- Build styles.css (merge the @import chain into one built stylesheet) ----
// The repo keeps CSS in styles/{tokens,base,components,sections}.css; this step
// concatenates them in dependency order into the single styles.css that every
// page links, so the browser fetches one render-blocking stylesheet instead of
// a serial @import chain. Rebuild with `node build.js` after any CSS edit.
const CSS_PARTS = ['tokens', 'base', 'components', 'sections'];
const CSS_OUT = path.join(ROOT, 'styles.css');
const cssParts = [];
for (const name of CSS_PARTS) {
  const file = path.join(ROOT, 'styles', `${name}.css`);
  if (!fs.existsSync(file)) {
    console.error(`Error: styles/${name}.css not found`);
    process.exit(1);
  }
  cssParts.push(`/* ============ styles/${name}.css ============ */\n` + fs.readFileSync(file, 'utf8').trim());
}
const cssBundle = cssParts.join('\n\n') + '\n';
fs.writeFileSync(CSS_OUT, cssBundle, 'utf8');
console.log(`\nBuilt styles.css (${cssBundle.split('\n').length} lines) from styles/{${CSS_PARTS.join(',')}}.css`);
