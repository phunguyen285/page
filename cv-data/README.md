# cv-data — copied from the CV, do not edit here

These files are copied from the CV repository
([phunguyen285/Phu-Nguyen---Accademic---CV](https://github.com/phunguyen285/Phu-Nguyen---Accademic---CV))
by its **Publish CV to website** workflow, every time the CV changes there —
which is what Overleaf's "Push to GitHub" does. Any edit made here is
overwritten by the next publish.

**To change your CV or the website's CV sections, edit in Overleaf.**

- Which files are copied: the ones the website reads, listed once in
  `assets/cv-parse.js` (`FILES`). Nothing else from the CV repository is
  copied, so private documents there stay private.
- `SOURCE` names the CV commit the website currently shows.
- Before publishing, `scripts/check-cv-data.js` reads the files with the
  website's own parser and stops the publish if a section would come out
  empty. The website then keeps showing the previous version.
- `../cv.pdf` (the "Download CV" file) is built from the same commit.
