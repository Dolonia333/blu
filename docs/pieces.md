# The interactive pages

Five pages let people take Blu's work apart: Head to toe, Setting the scene, In the round, The cutting table and Your turn. Each reads its words and pictures from a file in `source/`. Everything in them is made from her own photos.

The tools here need more packages: `pip install -r tools/requirements-craft.txt`. The first time you cut out a figure it also downloads a 180 MB model, and the first time you cut out a piece, another 375 MB.

## Reading positions off a photo

Every position is a fraction of the photo: `0,0` is the top left corner and `1,1` the bottom right. Don't guess them. Draw a grid and read them off:

```sh
python tools/grid.py flowers
python tools/grid.py flowers --box .4,.1,.8,.5      # closer
```

## Head to toe

`source/looks.json`. One entry for each look, with seven to nine details from the hat down to the shoes. The last one is always "The pose", at `x` 0.5, `y` 0.5, `zoom` 1.

```json
{ "name": "The ruff", "note": "A royal collar, folded out of playing cards.", "x": 0.427, "y": 0.285, "zoom": 3 }
```

- `x` and `y` are the middle of the detail. `zoom` is 2 for a skirt and 3 for an earring. Above 3.4 the photo goes soft.
- The note says what to notice and why it is clever, in 2 to 18 words. Describe only what the photo shows. If you can't tell what a material is, say what it looks like.
- `background` is the color around the photo on a phone. Take it from the backdrop.

Choose looks where everything from hat to shoes is in the frame.

## Setting the scene

`source/scenes.json`. The page shows the picture, then the set with the model as a white shape, then the look alone.

```sh
python tools/scene.py garden
python tools/scene.py garden --box .20,.17,.74,1 --keep .50,.25 .48,.50 .62,.78 --drop .90,.85 .08,.50
```

The tool finds the figure, saves it as `site/img/fig-NAME.webp`, picks the colors of the look and the set, and prints an entry to paste. Write the name and one or two sentences about what she built. Look at `shots/scene-NAME.jpg` first: a missing hand or a piece of curtain on the figure ruins the effect.

`"phoneFocus": "50% 20%"` moves the crop on phones, where the picture is a short strip.

## Cut-outs

`site/cut/`, listed in `source/cutouts.json`. People can use them in the scrapbook, and some are on the cutting table.

```sh
# a whole figure, with a white paper edge. File names of people start with p-
python tools/cutout.py flowers p-flowers --person

# one piece: a box around it, points on it, points on what isn't it
python tools/cutout.py zips skates --box .39,.79,.62,.985 --keep .46,.87 .43,.94 .56,.86 .57,.94 --drop .42,.77 .55,.77 .51,.97

# traced by hand
python tools/cutout.py patch boot --outline ".33,.80 .36,.79 .40,.82 .41,.90 .34,.92"
```

The automatic cut is excellent on plain backgrounds. It fails on dark clothes against dark backgrounds, on sheer cloth, and where a piece meets skin or another piece. Trace those: read 30 to 60 points off the grid, in order around the edge, and put `--hole` around gaps you can see through. The tool still works out the last few pixels itself, so loose threads survive. About half of the pieces on the site were traced.

**Judge the edge at full size** in `shots/cut-NAME.jpg`, which shows it on white, blue and black. A halo, a chopped fringe or a leftover finger means doing it again. This is the part people notice.

Then add it to `source/cutouts.json`. `size` is how wide it starts out on the scrapbook page, as a fraction of the page: a flower is 0.15, a hat 0.3, a jacket 0.5.

## The cutting table

`source/collage.json` has one layout for computers and one for phones. `left`, `top` and `width` are percentages of the page. Things may run off the edges, and should overlap a little.

- A photo has a `shape`: `circle`, `pill`, `arch`, `drop`, `plain`, `heart`, `spade`, `diamond`, `button`, `burst`, `pinked`, `tall` or `stamp`. `ratio` is its width over its height.
- A `cutout` is a file from `site/cut/`. Cut-outs go last, because later things lie on top.

"Deal again" fills the same shapes with other photos. It uses every photo in `source/photos.json` that doesn't say `"shuffle": false`, and crops each around its `focus`.

## Fabrics

`site/fab/`, listed in `FABRICS` at the top of `site/fabric.js`. The scrapbook offers them as swatches, and people can mix two or three into a new cloth.

```sh
python tools/fabric.py patch gingham --box .41,.50,.53,.56
```

Choose a flat, evenly lit patch with a few whole repeats of the pattern and no skin or deep folds. Look at `shots/fabric-NAME.jpg`: if you can spot the join, move the box. Then add the line it prints to `FABRICS`. The number is how wide one repeat is in real life, in meters. `r` is roughness, `m` metal, `b` how deep the texture looks.

## In the round

`source/round.json`. Pieces made into 3D with [Meshy](https://www.meshy.ai), from one photo each.

1. Cut the piece out cleanly with `tools/cutout.py`. Meshy models whatever it sees, so remove hands, hair and straps. Put it on plain gray if it is very dark or very pale.
2. In Meshy, use Image to 3D with PBR textures, at about 20,000 faces. It costs credits on Zion's account, so ask him first. Export a `.glb`.
3. Compare it with the photo. Counts, straps and patterns go wrong first. If the photo hides an important side, ask for another photo instead of accepting a guess.
4. `python tools/model.py path/to/red-cape.glb red-cape`
5. Add the entry it prints to `source/round.json`. The first entry is the one people see first. `thumb` can be a cut-out.
6. `python tools/blu.py build`, then `python tools/shots.py --page round`.

A piece should come out near 1 MB. The page loads one at a time, only when somebody opens it.
