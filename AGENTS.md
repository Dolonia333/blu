# BLU: read this first

This is the website of Blu ([@blusview_](https://www.instagram.com/blusview_/)), a fashion director, designer and stylist in Oklahoma City, built as a magazine you page through. Zion Van Zandt runs it. These notes are for whoever works on it next, person or AI, so the site keeps looking as if one hand made it.

## What matters here

- **Her work is the subject.** Blu sews most of the clothes, dresses the model from hat to shoes, sets the pose and plans the set. A page has done its job when somebody looks closer at a garment. Fringe, loose threads and odd socks are the point, so never crop, blur or cover them.
- **It is a high-end fashion magazine.** Full-bleed photos, huge type, white paper, one blue. No cards, badges, gradients, icons in circles or marketing talk.
- **It explains itself.** Five chapters, a contents page, and the chapter names along the bottom. If a new page needs instructions, make the page simpler.
- **Phones first.** Most people arrive from Instagram.

## How it is put together

| Where | What | Change it? |
| --- | --- | --- |
| `source/issue.json` | The magazine in order: chapters, stories, pages, captions, Blu's email | Yes |
| `source/photos.json` | Every photo: name, label, color group, description | `tools/blu.py add` writes it. Edit the words by hand |
| `source/looks.json`, `scenes.json`, `round.json`, `cutouts.json`, `collage.json` | The words and photos in the interactive pages | Yes |
| `source/parts/`, `source/page.html` | Pages made by hand, and the frame around all pages | Yes |
| `site/index.html` | Made by the build | **Never by hand** |
| `site/magazine.css` | All the styles, phones first, then computers, then short laptops | Yes |
| `site/mag.js` | Turning pages, picture viewer, magnifier, moving cover, inquiry form | Yes |
| `site/look.js`, `table.js`, `fabric.js`, `runway.js`, `models.js` | Head to toe and scenes, collage and scrapbook, fabrics, the 3D stage and its models | Yes |
| `site/img`, `th`, `cut`, `fab`, `m` | Photos, small photos, cut-outs, fabrics, 3D pieces | Through the tools |
| `site/vendor`, `site/fonts` | three.js 0.180 and the two fonts | Leave alone |

`site/` is exactly what visitors get. There is no framework, no database and no package to install to run it. The NAS serves that folder with nginx, and `git pull` there publishes whatever is on `main`.

## Every change

```sh
git pull                              # GitHub may have rebuilt the page since
# change source/ or site/
python tools/blu.py build             # makes site/index.html
python tools/blu.py check             # finds missing files, bad links, uneven pages
python tools/shots.py --compare       # photographs the pages that changed since the last commit
```

The last one takes two or three minutes, so run it in the background if your tool cuts long commands short. Then open `shots/changed-phone.jpg` and `shots/changed-computer.jpg` and look at them. Only the pages you meant to change should be there. Check that no title covers a face, no caption is cut, and the garment is still in frame. The tools cannot see any of that.

The build ends each address with a short code made from the file, like `mag.js?v=b32f23`. Browsers and Cloudflare keep files for hours or days, and a new code is what gets a changed file to visitors on their next visit. So build after changing anything in `site/` too, and in a script write `asset('img/court.jpg')`, never the plain path. `check` catches both.

Commit in plain words that say what a visitor would notice, like "Add four photos from the desert shoot". A push to `main` can go live, so push only finished work.

`build` and `check` need only Python 3.9. The rest needs `pip install -r tools/requirements.txt`. If you cannot run commands, edit `source/` on GitHub: it rebuilds the page and runs the same check by itself.

## How to do the usual jobs

- Add, replace, credit or remove a photo: [docs/photos.md](docs/photos.md)
- Add a story, a page or a chapter, or change the cover: [docs/pages.md](docs/pages.md)
- Head to toe, scenes, cut-outs, fabrics, 3D pieces: [docs/pieces.md](docs/pieces.md)
- Write a caption, choose a size or a color: [docs/style.md](docs/style.md)
- Why something is the way it is: [docs/how-it-was-made.md](docs/how-it-was-made.md)
- Hosting on the NAS: [README.md](README.md)

## Rules that don't bend

1. **Never invent facts.** No made-up shoot names, dates, models, photographers, clients, prices or quotes. Describe what the photo shows. If a fact is missing, ask Zion or leave it out.
2. **Never alter her photos.** Crop and resize only. No AI enlarging, sharpening, relighting, face smoothing or new backgrounds: they redraw faces and fabric. If a photo is soft, ask for the original file. Cut-outs, fabrics and 3D pieces are made from her own photos and nothing else.
3. **Everything loads from the site itself.** No scripts, fonts, trackers or pictures from other websites. That is why it will still work in ten years.
4. **Keep it private where it should be.** This repository is public. No original camera files, phone numbers, addresses, contracts or notes about people. `tools/blu.py add` removes the location that phones write into photos, so every photo goes through it.
5. **Not everything is explained here.** If a file or a page isn't covered in these notes, leave it working, ask Zion before you change it, and don't describe it in commits, issues or docs.
6. **Questions for Blu go through Zion.** Don't contact her or the people in the photos.
