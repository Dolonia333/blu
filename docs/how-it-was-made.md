# How the site was made

The first issue was built in December 2026 from 54 photos. This is the order the work went in, what was decided and why, and what went wrong on the way. Follow the same order for a new shoot or a new issue.

Nine of the photos are soft, because they were cropped out of Instagram screenshots and enlarged: `blur`, `collar`, `diner`, `eye`, `fringe`, `leopard`, `ribbon`, `side` and `western`. The small picture `film` is too. If Blu finds the original files, swap them in: see [photos.md](photos.md#swap-a-photo-for-a-better-copy).

## The order of work

1. **Look before designing.** Every photo was opened and described: the garment, the material, the backdrop, the pose. Those notes became the captions, the descriptions and the color groups. The site has opinions because the photos were studied first.
2. **Sort by story.** Photos from one shoot, or with one idea in common, became a story. The strongest wide photo opens it. The quiet ones follow.
3. **Prepare the photos.** Turned upright, colors converted for the web, resized to fit 2000 pixels, saved as JPEG at quality 82, with a small version for grids. `tools/blu.py add` does exactly this.
4. **Build the magazine.** Cover, contents, stories, picture index, inquiry form, credits. All of it worked before anything interactive was added.
5. **Take the work apart.** Head to toe, Setting the scene, cut-outs and fabrics, so people could see how much is in one look.
6. **3D.** Eleven pieces were cut out, modeled in Meshy, compared with the photos and shrunk for the web.
7. **Look at every page.** Each page on four screen sizes, as pictures, every time something changed. `tools/shots.py` is that habit as a command.

## What was decided, and why

- **A magazine, not a portfolio grid.** Blu's work is editorial: looks, sets and characters. Turning pages gives each picture the whole screen, and gives the site a beginning and an end.
- **One page on a phone, two on a computer.** The same pages in the same order, paired up when there is room, like paper.
- **Bodoni and one blue.** Bodoni is the letter of fashion magazines. The blue is strong enough to hold a white cover next to any photo. Everything else is left to her colors.
- **Five chapters.** The first version was one long list of stories, and it was hard to tell where you were. Chapters, a contents page with pictures, a line that fills as you read and the current name at the bottom fixed that.
- **No framework.** Plain HTML, CSS and JavaScript, with one Python script that writes the page. Nothing to update, nothing to break.
- **Everything in one folder.** Fonts and three.js are copies kept here, so the site doesn't depend on another company staying in business.
- **The scrapbook uses her material.** Her pieces, her models, her fabrics. Only the pins, tape, buttons and letters are drawn. Whatever people make still looks like her.

## What went wrong, so it doesn't again

- **Rough cut-outs.** The first automatic ones had halos and lost the fringe. About half of the pieces, the ones on dark backgrounds, sheer or next to skin, were traced by hand instead, and the last pixels worked out by a matting step that keeps loose threads. `tools/cutout.py --outline` is that method.
- **The wrong skate.** The first 3D skate was guessed from a front view and came out with the wrong shape. A side photo fixed it. Ask for the angle you need.
- **Pages that couldn't scroll on an iPhone.** Safari's bars take more than 100 pixels. Text pages were cut off at the bottom, and there was no way down. Now text pages scroll, scrolling down at the end turns the page, and every page is checked at the size that is left.
- **The magazine drifting sideways.** Bringing a button into view also scrolled the magazine by a few pixels, and every page after that sat off center.
- **Captions that grew mid-turn.** A turning page is a copy of the real one, and the back of the leaf happened to share a class name with the back cover, so it took on its huge type. Class names are short here. Search `magazine.css` before you use a new one.
- **A black cover.** The moving cover is drawn by the phone's graphics chip on top of the still photo. Now and then an iPhone hands the chip an empty picture, which draws as solid black. The canvas now never paints black, so the still photo shows through, and it sends the picture again. Anything drawn over a photo needs the same way out.
- **A new page with old scripts.** Cloudflare has browsers keep scripts for four hours. In a test, a phone that had just been on the site got the new page with the old scripts, and it broke. Every address now ends in a code that changes with the file, so the page and its scripts always match.
- **Buttons under the iPhone's home line.** Anything at the bottom needs the safe area added.
- **3D files that wouldn't load.** Some hosts refuse `.glb` files, so the shapes travel as text in `.js` files, with the pictures beside them as WebP.
- **Tape across a face.** "Surprise me" in the scrapbook places things at random. It now keeps tape and pins away from the middle of people. Test anything random at least ten times.

## Numbers to stay near

| | Now |
| --- | --- |
| Whole site | 33 MB, of which a visitor loads about 2.5 MB to start and the rest as they turn pages |
| One photo | 100 to 400 KB large, 25 to 75 KB small |
| One 3D piece | about 1 MB |
| Pages | 66 |
