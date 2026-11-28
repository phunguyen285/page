# Posters

The WSC 2026 notice on the home page, and the view behind it
(`…/page/#wsc2026`), look for two files in this folder:

| File | What it is for |
|---|---|
| `wsc-2026-poster.pdf` | the original poster — offered as **Download PDF** |
| `wsc-2026-poster.jpg` | a picture of the poster — shown on the page itself |

Add either file and the notice changes from "See the supplementary material" to
"See my poster" by itself. Nothing in `index.html` needs editing. (After a push
it can take a few minutes to show, because GitHub Pages caches.)

## Why a picture as well as the PDF

An iPhone opens a PDF inside the browser. An Android phone usually only offers
to download it. A picture is shown at once on every phone, and can be pinched
to zoom. With only the PDF present, the view shows a link to open it instead.

A JPG about 2400 px on its long side is plenty. To make it from the PDF:

```bash
pdftoppm -jpeg -jpegopt quality=85 -scale-to 2400 -singlefile wsc-2026-poster.pdf wsc-2026-poster
```

or export a picture from the program the poster was made in.

## For another conference

Edit the `EVENT` block near the top of the script in `index.html` (the two file
names, and the `ref.bib` keys listed under the poster), the wording of the
notice at the top of the home view, and the title of `#view-wsc2026`.

To retire the notice, delete the `<a class="notice" …>` element in the home
view. The poster view keeps working at its own address.
