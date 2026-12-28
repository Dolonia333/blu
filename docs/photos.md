# Photos

## Before you add one

- **Use the real file.** The best photo is the one the photographer sent Blu: 2000 pixels or more on its long side. A screenshot is soft and has buttons on it. Below 1200 pixels a photo only works small.
- **Don't try to fix a soft photo with AI.** It redraws faces and cloth. Ask for the original.
- Put new photos in `new-photos/`. Git ignores that folder, so the originals stay off GitHub.
- iPhone photos ending in `.heic` need one more package: `pip install pillow-heif`.

## Add it

Look at the photo first, then:

```sh
python tools/blu.py add new-photos/IMG_4821.jpeg \
  --name red-cape \
  --label "Red cape on the stairs" \
  --alt "Model halfway down a stone staircase in a floor-length red cape with a quilted collar" \
  --color Red \
  --focus "50% 20%"
```

| Option | What to write |
| --- | --- |
| `--name` | One or two plain words for what makes it different: `rabbit`, `zips`, `red-cape`. It becomes the file name, so it can't change later without some work |
| `--label` | Two to six words, shown under it in Every picture. Name the clothes, not the mood: "Horns and red paint", "Ruffled bag, daisy corset" |
| `--alt` | One sentence of 14 to 25 words for people who can't see it: who or what, the clothes from top to bottom, then the place. No "photo of" |
| `--color` | The filter it belongs under: Red, Yellow, Blue, Green, Earth, White or Dark. Go by the first color you notice across the room, which is often the backdrop. Left out, the tool guesses, and it is right about three times in four |
| `--focus` | The point to keep in view when the collage crops it, across then down. Usually the face. A page of its own has its own `focus` |
| `--credit` | Only if Blu gave it to you: `"Photo: Name. Model: Name"`. The picture viewer shows it |
| `--first`, `--after NAME` | Where it goes in Every picture. Left out, it goes last. Neighbors look best in different colors |

The tool turns the photo upright, converts its colors for the web, removes the camera data (which can include where it was taken), makes the large and small versions, adds the entry to `source/photos.json` and rebuilds the page. It also stops you if the photo is already on the site.

The photo is now in Every picture and in the collage shuffle. To give it a page of its own, or a whole story, go to [pages.md](pages.md).

Then run the check and look at it, as in [AGENTS.md](../AGENTS.md#every-change).

## Several photos from one shoot

Add them one at a time, because each needs its own words. Then make them a story:

1. Choose the strongest wide photo for the opening, or the strongest upright one.
2. Follow it with details and quieter pictures. Don't put two similar poses side by side.
3. An even number of single pages keeps the spreads tidy.

A good story is two to six pages. Photos that don't fit the story still live in Every picture.

## Change the words

Edit the entry in `source/photos.json`, then build. Labels, descriptions, colors, credits and the order in Every picture all come from there.

`"shuffle": false` keeps a photo out of the collage shuffle. `"index": false` keeps it out of Every picture, for a photo that is only used small on one page.

## Swap a photo for a better copy

```sh
python tools/blu.py add new-photos/better.jpg --name court --replace
```

The words stay. If the new copy is cropped differently, check every place it is used, because focus points and details are measured on the old one. Browsers keep photos for a week, so recent visitors may see the old one for a few days.

## Take one down

```sh
python tools/blu.py where court       # every place it is used
python tools/blu.py remove court      # refuses while it is still used somewhere
```

Do this quickly and without debate when a model, a photographer or Blu asks. Look for things made from the photo as well: `site/cut/`, `site/img/fig-NAME.webp`, `site/fab/` and `site/m/`.

Removing a photo doesn't erase it from the history on GitHub. If it has to disappear completely, tell Zion. He would need to rewrite the history or make the repository private.
