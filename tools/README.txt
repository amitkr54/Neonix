HOW TO ADD COLOUR + SIZE PREVIEWS TO ANOTHER PRODUCT
----------------------------------------------------
ONLY for SINGLE-colour signs (one neon colour, like Sweet Dreams).
Do NOT use it on multi-colour designs (e.g. blue headphones + pink text):
recolouring everything to one colour would change the product.

The page code (product.js / product-ui.css) already handles every product.
It only needs these images next to the product's main photo:

  <name>.jpg                    (your original photo, e.g. gamer-zone-neon-sign.jpg)
  <name>-<colour>.jpg           medium size, one per colour
  <name>-<colour>-thumb.jpg     small preview for the slider
  <name>-<colour>-small.jpg     Small size
  <name>-<colour>-large.jpg     Large size
  colours: white pink green blue purple orange ice-blue warm-white red yellow

If those files are missing, that product page simply keeps its normal gallery.

Create them automatically (needs: pip install numpy opencv-python pillow):

  python3 tools/make_previews.py <photo.jpg> x0 y0 x1 y1 [options]

  x0 y0 x1 y1 = a box around the sign and its glow, in pixels (photo is 1000x1000).
  Options for rooms with a bright / orange wall:  vlo=0.7 slo=0.3 pop=0.0,0.035
  If something else in the room (flowers, lamp) gets tinted: margin=0.01
  To make just some colours: add names at the end, e.g.  pink blue
Always look at the results before publishing.
