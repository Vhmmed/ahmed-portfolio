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
├── script.js                # scroll-reveal, bug demo, contact form
├── assets/
│   └── icons/               # favicon files (drop in your PNGs here)
├── styles/
│   ├── tokens.css           # CSS variables: colors, type, spacing
│   ├── base.css             # resets, body, typography defaults
│   ├── components.css       # buttons, tags, cards, ticket-mini, commit-log
│   └── sections.css         # layout for hero/about/work/skills/etc.
├── README.md
└── .gitignore
```

## Before going live

1. **Favicon**: Drop your `favicon-32.png`, `favicon-180.png`, and `favicon-512.png` into `assets/icons/`.
2. **Contact form**: Sign up at [formspree.io](https://formspree.io), create a form, and replace `YOUR_FORM_ID` in `index.html` with your real form ID.
3. **Redeploy**: Push to your GitHub repo — GitHub Pages will rebuild automatically.

## Publishing (GitHub Pages)

```bash
git remote add origin https://github.com/YOUR_USERNAME/ahmed-portfolio.git
git branch -M main
git push -u origin main
```

Then in your repo: **Settings → Pages → Source: Deploy from branch → main → Save**.

Your site will be live at `https://YOUR_USERNAME.github.io/ahmed-portfolio/`.
