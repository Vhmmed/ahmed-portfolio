# Ahmed — Flutter Developer Portfolio

A single-page portfolio site with a dark theme, built as plain HTML/CSS/JS (no build step, no framework).

## Preview locally

```bash
# Option 1: any static server
npx serve .

# Option 2: just open index.html in a browser
open index.html
```

## Structure

```
ahmed-portfolio/
├── index.html               # page content
├── styles.css               # imports the 4 files below (what index.html links)
├── script.js                # scroll-reveal, nav scroll-spy, bug demo
├── assets/
│   └── icons/               # favicons (favicon.svg) + project images
├── styles/
│   ├── tokens.css           # CSS custom properties: colors only
│   ├── base.css             # resets, body typography (Geist Sans), transitions
│   ├── components.css       # buttons, version-tag, commit-log, ticket-mini, skill cards, contact cards
│   └── sections.css         # layout for header, hero, about, timelines, work, process, certs, hobbies, footer
├── README.md
└── .gitignore
```

## Fonts

Geist Sans (headings + body) and Geist Mono (monospace/eyebrows) loaded via Google Fonts.

## Key components

- **Nav dock**: Fixed icon-based pill dock with `data-tip` tooltips + scroll-spy
- **Experience timeline**: Alternating left/right zigzag (`.timeline` base class)
- **Education timeline**: Single-column with 60px icon-badge nodes (`.timeline--single` modifier)
- **Certifications grid**: 3-column card grid with "Coming soon" placeholders
- **Contact cards**: Email, GitHub, LinkedIn hoverable cards (no Formspree)
- **Process section**: Commit-log style showing a real bug-fix story

## Before going live

1. **Favicon**: The site uses `assets/icons/favicon.svg`. Add PNG fallbacks (`favicon-32.png`, `favicon-180.png`) if needed.
2. **Certificate links**: Replace `href="#"` on `.cert-card-link--pending` spans with real verification URLs.
3. **Redeploy**: Push to your GitHub repo — GitHub Pages will rebuild automatically.

## Publishing (GitHub Pages)

```bash
git remote add origin https://github.com/YOUR_USERNAME/ahmed-portfolio.git
git branch -M main
git push -u origin main
```

Then in your repo: **Settings → Pages → Source: Deploy from branch → main → Save**.

Your site will be live at `https://YOUR_USERNAME.github.io/ahmed-portfolio/`.
