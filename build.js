#!/usr/bin/env node
// Builds index.html, projects/*.html and styles.css. No dependencies.
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = __dirname;
const at = (...p) => path.join(ROOT, ...p);
const read = (...p) => fs.readFileSync(at(...p), 'utf8');
const fail = (msg) => { console.error(`Error: ${msg}`); process.exit(1); };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// "Updated" stamp: the last commit's date, or today outside a git checkout.
function lastUpdate() {
  const show = (d) => d.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  try {
    const dirty = execSync('git status --porcelain', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    if (dirty) return show(new Date());
    return show(new Date(execSync('git log -1 --format=%cI', { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()));
  } catch (e) { return show(new Date()); }
}

// Width and height of a .webp, so pages reserve the space before it loads.
function webpSize(file) {
  const b = fs.readFileSync(file);
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
  return fail(`unknown webp format: ${file}`);
}

// Replaces <!-- NAME --> markers; includes may hold markers of their own.
function render(html, vars) {
  for (let i = 0; i < 3; i++) {
    html = html.replace(/<!-- INCLUDE:([\w-]+) -->/g, (_, n) => read('partials', `${n}.html`).trimEnd());
    html = html.replace(/<!-- ([A-Z_]+) -->/g, (m, n) => (n in vars ? vars[n] : fail(`no value for ${m}`)));
  }
  return html.trimEnd() + '\n';
}

// ---- Media ----
function media(m, root, eager) {
  const src = `assets/work/${m.src}`;
  if (!fs.existsSync(at(src))) fail(`missing ${src}`);
  const alt = esc(m.alt || '');
  if (m.kind === 'loop') {
    return `<video class="loop" data-loop muted loop playsinline preload="none" poster="${root}assets/work/${m.poster}" width="${m.w}" height="${m.h}" aria-label="${alt}"><source src="${root}${src}" type="video/mp4" /></video>`;
  }
  const [w, h] = webpSize(at(src));
  const img = `<img src="${root}${src}" alt="${alt}" width="${w}" height="${h}"${eager ? '' : ' loading="lazy"'} decoding="async" />`;
  return `<span class="m m-${m.kind}${m.island ? ' island' : ''}">${img}</span>`;
}

const style = (p) => `--p-bg:${p.color.bg};--p-fg:${p.color.fg};--p-soft:${p.color.soft};--p-mark:${p.color.mark}`;
const nameHTML = (p) => (p.ar ? `<span lang="ar" dir="rtl" class="ar">${p.ar}</span> <span class="en">${esc(p.name)}</span>` : `<span class="en">${esc(p.name)}</span>`);
const paras = (list) => list.map((t) => `<p>${esc(t)}</p>`).join('');

function tile(p) {
  return `          <a class="tile rv tile-${p.size} tile-${p.slug}" href="projects/${p.slug}.html" style="${style(p)}">
            <div class="tile-text">
              <h3>${nameHTML(p)}</h3>
              <p>${esc(p.summary)}</p>
              <span class="tile-meta">${esc(p.status)}</span>
            </div>
            <div class="cover">${p.cover.filter((m) => m.kind !== 'desktop').map((m) => media(m, '')).join('')}</div>
          </a>`;
}

// One project inside the pinned phone scene. Every slide puts its phone in the same
// place, so wiping between slides looks like one phone changing apps.
function slide(p) {
  const shots = p.screens.map((s, i) => {
    if (!fs.existsSync(at('assets/work', s))) fail(`missing ${s}`);
    return `<img src="assets/work/${s}" alt="${i ? '' : esc(p.cover.find((c) => c.kind !== 'desktop').alt)}" width="402" height="874"${i ? ' loading="lazy"' : ''} decoding="async" />`;
  }).join('');
  return `            <article class="slide" id="s-${p.slug}" style="${style(p)}">
              <h3>${nameHTML(p)}</h3>
              <div class="phone${p.island ? ' island' : ''}"><div class="reel">${shots}</div></div>
              <div class="slide-text">
                <p>${esc(p.tagline)}</p>
                <span class="tile-meta">${esc(p.status)}</span>
                <a class="pill" href="projects/${p.slug}.html">Open ${esc(p.name)}</a>
              </div>
            </article>`;
}

function facts(p) {
  const rows = [['Status', p.status], ['Role', p.role], ['Year', p.year], ['Runs on', p.platforms], ['Built with', p.stack.join(', ')]];
  const links = p.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`).join('<br />');
  const kind = p.links.every((l) => l.url.includes('github.com')) ? 'Code' : 'Links';
  return rows.filter((r) => r[1]).map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('') + (links ? `<div><dt>${kind}</dt><dd>${links}</dd></div>` : '');
}

function video(p) {
  const v = p.video;
  if (!v) return '';
  for (const f of [v.src, v.poster]) if (!fs.existsSync(at('assets/work', f))) fail(`missing ${f}`);
  const attrs = v.loop ? 'data-loop muted loop' : '';
  return `      <section class="wrap p-video p-video-${v.kind}" data-scene>
        <div class="p-video-text"><h2>${esc(v.title)}</h2><p>${esc(v.caption)}</p></div>
        <video controls ${attrs} playsinline preload="none" poster="../assets/work/${v.poster}" width="${v.w}" height="${v.h}" aria-label="${esc(v.title)}"><source src="../assets/work/${v.src}" type="video/mp4" /></video>
      </section>`;
}

function gallery(p) {
  const fig = (m) => `<figure class="rv"><a href="../assets/work/${m.src}" data-view data-caption="${esc(m.caption)}">${media(m, '../')}</a><figcaption>${esc(m.caption)}</figcaption></figure>`;
  const small = p.gallery.filter((m) => m.kind === 'phone' || m.kind === 'device');
  const wide = p.gallery.filter((m) => m.kind === 'desktop' || m.kind === 'panel');
  return (small.length ? `<div class="g-phones">${small.map(fig).join('')}</div>` : '') + (wide.length ? `<div class="g-wide">${wide.map(fig).join('')}</div>` : '');
}

// ---- Build ----
const { projects } = JSON.parse(read('data', 'projects.json'));
const site = JSON.parse(read('data', 'site.json'));
if (site.formKey && !/^[0-9a-f-]{36}$/i.test(site.formKey)) fail('formKey in data/site.json does not look like a Web3Forms access key');
// Shared by every page. Link previews need a full address, so they wait for "url".
const common = {
  EMAIL: esc(site.email), FORM_KEY: esc(site.formKey),
  FORM_BUTTON: site.formKey ? 'Send message' : 'Continue in your email app',
  FORM_NOTE: site.formKey ? 'Your message goes straight to my inbox.' : 'Your email app opens with the message ready. Press send there.',
  SHARE: site.url ? `    <meta property="og:image" content="${esc(site.url.replace(/\/$/, ''))}/brand/social/share.png" />\n    <meta name="twitter:card" content="summary_large_image" />` : '',
};
const by = (slug) => projects.find((p) => p.slug === slug) || fail(`no project ${slug}`);
const updated = lastUpdate();

const slides = projects.filter((p) => p.screens);
const lamha = by('lamha');
const rest = projects.filter((p) => !p.screens && p !== lamha);

fs.writeFileSync(at('index.html'), render(read('index.template.html'), {
  ...common, ROOT: '', HOME: '', BUILD_DATE: updated, SLIDES: slides.map(slide).join('\n'), SLIDE_COUNT: slides.length,
  JUMPS: slides.map((p, i) => `<button type="button" data-jump="${i}" aria-label="Show ${esc(p.name)}"></button>`).join(''),
  LAMHA_STYLE: style(lamha), LAMHA_VIDEO: media(lamha.cover[0], ''), LAMHA_TAGLINE: esc(lamha.tagline), LAMHA_STATUS: esc(lamha.status),
  TILES: rest.map(tile).join('\n'),
}));

fs.mkdirSync(at('projects'), { recursive: true });
projects.forEach((p, i) => {
  const next = projects[(i + 1) % projects.length];
  fs.writeFileSync(at('projects', `${p.slug}.html`), render(read('partials', 'project-template.html'), {
    ...common, ROOT: '../', HOME: '../index.html', BUILD_DATE: updated,
    P_TITLE: `${esc(p.name)} by Ahmed Adel`, P_SUMMARY: esc(p.summary), P_STYLE: style(p), P_COVERCLASS: `p-${p.slug}${p.cover.some((m) => m.kind === 'desktop') ? ' p-stage' : ''}`,
    P_NAME: nameHTML(p), P_TAGLINE: esc(p.tagline), P_COVER: p.cover.map((m) => media(m, '../', true)).join(''),
    P_FACTS: facts(p), P_PROBLEM: paras(p.problem), P_BUILT: p.built.map((b) => `<div class="rv"><h3>${esc(b.t)}</h3><p>${esc(b.d)}</p></div>`).join(''),
    P_VIDEO: video(p), P_HOW: paras(p.how), P_GALLERY: gallery(p), P_NOW: paras([p.now]),
    P_NEXT_HREF: `${next.slug}.html`, P_NEXT_STYLE: style(next), P_NEXT_NAME: nameHTML(next),
  }));
});

const css = ['tokens', 'base', 'components', 'sections', 'projects'].map((n) => `/* styles/${n}.css */\n${read('styles', `${n}.css`).trim()}`).join('\n\n') + '\n';
fs.writeFileSync(at('styles.css'), css);
console.log(`Built index.html, ${projects.length} project pages and styles.css`);
