# Ahmed Adel: portfolio

Plain HTML, CSS and JavaScript, assembled by `build.js` with no dependencies. The home page shows each project in its own colour, and every project has a detail page.

## Preview

```bash
node build.js
python3 -m http.server 4173
```

Open http://localhost:4173.

## Where things are

| Path | What |
| --- | --- |
| `data/projects.json` | Everything about the projects: text, colours, screens, videos, links |
| `partials/` | Page sections, plus `project-template.html` for project pages |
| `styles/` | `tokens` (colours, fonts), `base`, `components`, `sections` (home), `projects` (detail pages) |
| `script.js` | Theme button, phone menu, silent clips, image viewer, scroll scenes, contact form |
| `assets/work/<slug>/` | Screens (`.webp`) and videos (`.mp4`) |
| `index.html`, `projects/`, `styles.css` | Generated. Do not edit |

## Add or change a project

1. Put its files in `assets/work/<slug>/`: phone screens 720 px wide, desktop 1600 px, as webp (`cwebp -q 82 -resize 720 0 in.png -o out.webp`).
2. Edit `data/projects.json`. Media `kind` is `phone` (adds a bezel; `island` adds the camera cut-out), `device` (the picture already has a bezel), `desktop`, `panel` or `loop`.
3. Run `node build.js`. It stops if a file is missing.
4. Commit the sources and the generated files together: Vercel serves the repository as it is and updates on every push to `main`.

## Content rules

- Screens come from the real apps, with sample data only. No customer names, phones or orders.
- `status` and `now` say where each product really is.

## Themes, type and motion

The site follows the system theme until the visitor presses the button, and remembers the choice. Text is San Francisco on Apple devices and Inter elsewhere, because San Francisco may not be served from a website.

Sections marked `data-scene` get their scroll progress from `script.js` as CSS variables, and the CSS does the drawing. Projects with `screens` in `data/projects.json` appear in the pinned phone scene; the rest go under "More projects". With reduced motion or no JavaScript, every scene becomes a normal section.

## Receiving messages

The contact form reads `data/site.json`. Without `formKey` it opens the visitor's email app with the message filled in. To receive messages directly, get a free access key from https://web3forms.com with your email, put it in `formKey`, and run `node build.js`. That key is made to be public.

Set `url` to the site's full address to get a picture in link previews.

## Brand

`brand/` holds the logo (SVG and PNG), icons, LinkedIn cover, business card and email signature. Open `brand/index.html` for the guide.

## CV and photo

The CV on the site is v15 without the phone number; keep it that way. Replace `assets/cv/Ahmed-Adel-CV.pdf`, then refresh its picture:

```bash
pdftoppm -r 110 -png -singlefile assets/cv/Ahmed-Adel-CV.pdf /tmp/cv && cwebp -q 80 /tmp/cv.png -o assets/cv/preview.webp
```

The photo is `assets/me/ahmed.webp`, with the background removed.
