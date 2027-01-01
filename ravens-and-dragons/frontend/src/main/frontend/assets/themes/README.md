# Creating a board theme

Create a directory for your theme, using this layout:

```text
<theme>/
  board.webp       Board image for the browser
  dragon.webp      Dragon piece with a transparent background
  gold.webp        Gold piece with a transparent background
  raven.webp       Raven piece with a transparent background
```

## Preparing the artwork

For the 7×7 board, export a square 1400×1400 board and square 200×200 piece images.
Each piece canvas matches one board cell: piece dimensions should equal the board dimensions divided by seven.
Keep the board grid evenly spaced and extending to the image edges, with a7 at the top left and a1 at the bottom left.
Keep coordinate labels outside the artwork; the frontend supplies them.

Draw permanent board decoration into the board image, but export movable pieces separately.
Use transparent backgrounds for pieces and center them within their canvases, leaving enough space to avoid clipping.
Export web versions as WebP, preserving piece transparency.

## Converting PNG sources

The standard theme was produced from PNG sources.
After updating its files in `standard/originals/`, you can regenerate the web versions with `cwebp` from libwebp.
Run these commands from `standard/`:

```sh
cwebp -q 85 -m 6 -resize 1400 1400 -metadata none originals/board.png -o board.webp
for piece in dragon gold raven; do
  cwebp -q 85 -m 6 -alpha_q 100 -resize 200 200 -metadata none "originals/$piece.png" -o "$piece.webp"
done
```

These commands assume square source canvases.

## Connecting a theme

This is unimplemented at this time.
