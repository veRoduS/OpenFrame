# Importing PowerPoint (including Canva) slides

On **Slides**, select **Import PowerPoint** and choose a `.pptx` file (up to 60 MB). Each PowerPoint slide becomes a separate editable OpenFrame slide named "File name – Slide N".

In Canva, use **Share → Download → PowerPoint (.pptx)**. PDF and image downloads are not imported here (a PNG or JPG can still be uploaded to Media and placed as a picture).

## What becomes editable

- **Text boxes** become text layers with size, color, bold/italic/underline, alignment, vertical alignment, line spacing and bullets (as "•"). Font sizes are scaled to the slide (the long side becomes 1920 px).
- **Rectangles, rounded rectangles and ellipses** become shape layers with fill, outline and corner radius.
- **Pictures** are converted and compressed exactly like uploaded images (auto-rotated, resized to fit 1920 px, saved as WebP) and stored in Media (cropped as in the deck, and trimmed to the visible slide area) and placed as image layers. Each imported picture is stored as hidden media tied to its slide: it inherits that slide's access (anyone who can see the slide sees its pictures, nobody else) and never appears in anyone's Media library. Admins find them in the **Imported images** folder, where each picture links back to its slide. Deleting the slide deletes its imported pictures, unless a duplicate of the slide still uses them: they then pass to that duplicate. Slide background colors and background pictures are kept.
- Groups are flattened with their positions preserved. Stacking order is kept.
- New slides use the current store/group as their managing group, like **New slide**.

## What is approximated or skipped

The result dialog lists anything affected. Typical cases:

- Fonts: OpenFrame text uses its built-in fonts or fonts uploaded under Settings. A font whose name matches an uploaded font is used; others map to the closest built-in font. Upload the Canva fonts, then re-import to keep them.
- One style per text box: mixed formatting inside a single box is simplified to the first style.
- Rotation and flipped shapes are shown unrotated; gradients, other shape types, tables, charts, videos and effects are skipped or shown as rectangles. Canva often exports special elements as pictures, which import as images.
- At most 50 slides, 50 layers per slide and 150 pictures per import; extras are skipped with a note.
- Unsupported pictures (such as EMF/WMF) are skipped.

Import is all-or-nothing: if any slide cannot be created, nothing from that file is kept. Imported content is private to you until shared. Large archives are checked for size and nesting limits before reading; macros, embedded objects and links are never opened.

API: `POST /api/slides/import-pptx` (multipart `file`, optional `folderId` and `managingGroupId`) returns `{ slides, warnings }`.
