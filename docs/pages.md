# Pages, stories and the cover

`source/issue.json` is the magazine in reading order:

- `front` is what comes before the first chapter: one photo page and the contents.
- `chapters` hold `stories`, and stories hold `pages`.
- The covers are `source/parts/cover.html` and `back.html`.

The build numbers the pages, writes the contents page, fills the chapter names along the bottom and pairs single pages into spreads. You never do any of that by hand.

## Add a story

Put it in a chapter, between two others:

```json
{
  "id": "stairs",
  "title": "Down the stairs",
  "pages": [
    { "photo": "red-cape", "title": "Down the stairs", "caption": "Quilted collar, floor-length cape", "focus": "50% 20%" },
    { "photo": "red-gloves", "caption": "Gloves sewn to the sleeves", "focus": "45% 30%" }
  ]
}
```

- `id` is one lowercase word. It becomes the address, `#stairs`, so don't change it once people have the link.
- `title` is two to five words. It shows in the contents, and along the bottom while people read.
- `"inContents": false` leaves a story out of the contents page. The Stories chapter lists eight, which is about as many as fit on a small phone. If you add one, take one out.
- `"opensOn": 2` makes links go to the second page of the story. Use it when a photo comes before the page with the title.

## Two pages at a time

On a phone each page stands alone. On a computer, pages sit in pairs, and a wide picture takes both. So a wide picture has to start on a left-hand page, and the number of single pages before it has to be even. The build stops and tells you when it isn't. The easiest fix is one more single page in the story before it.

## The kinds of page

What a page contains decides what kind it is.

**A photo.** The whole page is the picture. This is most of the magazine.

```json
{ "photo": "court", "caption": "Heart-pin halo, card ruff, studded corset", "focus": "50% 40%" }
```

- `focus` is the point to keep in view, across then down. Phones crop the sides of a wide photo and computers crop the top and bottom of a tall one, so check both.
- `"words": "dark"` puts the caption at the top in black, for photos with a pale background.
- `title` lays a big headline over the bottom of the photo. `"titleStyle": "top"` moves it to the top, and `"one line"` makes it small enough not to break. Never cover a face or the garment with it.

**A wide photo.** Two pages on a computer. On a phone, the picture sits above the words.

```json
{ "wide": "laugh", "title": "Queen of Hearts", "text": "The jacket is armored in playing cards. So is the ruff.", "focus": "50% 20%", "background": "#0a0e10" }
```

- It needs a photo that is wider than it is tall.
- `background` is the color behind the words on a phone. Take it from the edge of the photo, so the two run together.
- `"words": "dark"` for a pale or bright photo. `"layout": "left"` sets the words down the left side on a computer. `"layout": "tall"` fills the whole phone screen with the photo, for pictures with empty sky.

**Words.** A headline, one italic line, then a paragraph, a small picture, or both.

```json
{
  "heading": "Made of zippers",
  "intro": "What things were before they were clothes.",
  "body": "A sleeve can be a drawer full of zippers. A skirt can be two shirts and a necktie, still buttoned.",
  "picture": "fringe",
  "caption": "White fringe, netted into a hood"
}
```

- Headline up to 25 characters. Intro 5 to 24 words. Body 45 to 100 words, and nearer 60 when there is a picture too. Longer than that and small phones have to scroll.
- `"link": { "label": "Watch the reels", "to": "https://..." }` adds one black button.

**Four small photos.**

```json
{ "four": [ { "photo": "crown", "caption": "Unimpressed" }, { "photo": "xmas", "caption": "Still unimpressed" }, { "photo": "hug", "caption": "Delighted" }, { "photo": "angel", "caption": "Heavenly" } ] }
```

**A page made by hand.** `{ "part": "credits", "class": "tx cred scr" }` uses `source/parts/credits.html`. The interactive pages work this way. `class` picks the layout in `site/magazine.css`, and a class that includes `wide` takes two pages.

## Contents and chapters

Each chapter has a `name`, a line `about` it, a `photo` for the contents page, and its stories. `opens` names the story its link goes to, if that isn't the first. Five is about as many as a reader can hold in mind, so think twice before adding a sixth.

## The words that aren't in issue.json

| What | Where |
| --- | --- |
| Cover lines | `source/parts/cover.html` |
| Inquiry form and its choices | `source/parts/inquiry.html` |
| Credits | `source/parts/credits.html` |
| Blu's email | `site.email` in `source/issue.json`. It fills in everywhere |
| Title and description for search and link previews | `site` in `source/issue.json`, and once more in `site/manifest.webmanifest` |

Her Instagram address is in `inquiry.html`, `credits.html` and the Moving pictures page in `issue.json`.

## Change the cover

The cover is three layers: the photo, the letters BLU, and the model again in front of the letters.

```sh
python tools/scene.py new-photos/new-cover.jpg --cover
python tools/card.py
```

1. Choose an upright photo with quiet space at the top for the letters, and a head that can overlap them.
2. The first command saves the photo and cuts out the figure for the front layer. Look at `shots/scene-cover.jpg`: hair is the hard part. If it needs help, add `--box` and `--keep` points, as in [pieces.md](pieces.md).
3. Rewrite the description of the photo, and the cover lines if they no longer fit, in `source/parts/cover.html`.
4. The second command remakes the link preview from the new cover. `--focus` moves the crop.
5. The words on the cover are placed for the current photo. Look at `python tools/shots.py --page cover` and move `.cl.l`, `.cl.r` and `.big` in `site/magazine.css` if they land on the face or the clothes.

A new cover starts out still. To make it move, paint `site/img/cover-mask.png`, a small picture in the same proportions as the cover on a black background. **Red** sways slowly, for hair and loose cloth. **Green** flutters, for feathers and fringe. **Blue** drifts sideways, for sand or smoke. Soft edges and medium brightness look natural. Keep faces and hands black.
