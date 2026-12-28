# House style

## The voice

The magazine sounds like a stylist with a dry sense of humor who is looking at the clothes with you. It notices things. It never sells.

| Write | Not |
| --- | --- |
| There is a sword, and the queen is having a wonderful time. | An unforgettable, one-of-a-kind editorial moment! |
| Red check, and only half of it. | Stunning asymmetrical blazer |
| Fur hat, heavy chain, pizza. | A playful take on casual luxury |
| Where it doesn't show the back, the back is a guess. | Results may vary |

- Name the thing: ruff, corset, fringe, hem, slingback. If you aren't sure what it is called, describe it.
- Short sentences, present tense. One joke at most, and never about the model or anybody's body.
- Say what the cloth is doing: pulled in, left raw, tied, falling, caught at the wrist.
- Describe people by what they wear and do. Mention hair, skin or age only in the descriptions for people who can't see the photo, and only when it helps them picture it.
- Leave out words that could describe any fashion site: stunning, iconic, unique, curated, elevate, timeless, effortless. "Iconic" is on the cover because it is Blu's own word.

## Mechanics

- American spelling: color, jewelry.
- Headlines in normal sentence case. The styles turn them into capitals.
- Captions are a list of clothes or one plain phrase, with no full stop. Up to nine words.
- Sentences get full stops. No exclamation marks, no ellipses, no dashes between clauses. Use a full stop or a comma.
- Curly apostrophes (’) in `source/`, never straight ones.
- "Blu" in sentences. BLU in capitals is only the logo.

## Facts you can use

Blu is a fashion director, designer, stylist, fiber artist, creative director and art director in Oklahoma City. She sews most of her clothes and spends hours planning sets and backdrops. In her own words she is somewhere between psychotic and iconic. Email and Instagram are on the last pages. For anything beyond this, ask Zion.

## The look

**Type.** Two families, both in `site/fonts`. Bodoni Moda for headlines, italic lines and body text. Jost for captions, buttons and labels. Headlines are weight 500, tightly spaced, with lines closer together than the letters are tall. The logo is weight 600. Don't add a third font.

**Color.** Paper `#ffffff`, ink `#0b0b0c`, and one blue, `#1437c4`, for the logo on the cover, the progress line and whatever is selected or being pointed at. Every other color comes from the photos. The gray behind the spreads on a computer is `#d4d5d3`.

**Layout.** Photos run to the edge of the page. White pages are mostly white. Buttons are black rectangles with square corners, at least 44 pixels tall. No rounded cards, no shadows except under paper and cut-outs, no icons where a word will do.

**Movement.** Pages turn, the cover's hair and feathers move in the wind, the dots on a look pulse, 3D pieces turn slowly and the collage drifts with the pointer. That is enough. The page turns, the cover and the 3D stop for people who have asked their device for less motion (`prefers-reduced-motion`), and anything new has to do the same.

## Sizes to check

| Screen | Size |
| --- | --- |
| iPhone in Safari, with its bars showing | 393 x 659 |
| Small iPhone | 375 x 553 |
| Computer | 1440 x 800 |
| Low laptop | 1280 x 640 |

`tools/shots.py` covers all four. The site switches from single pages to spreads at 900 pixels wide, when the window is also wider than it is tall.

## Styling details worth knowing

- Sizes inside a page are in `cqw`, hundredths of the page's width, so a page looks the same at any size.
- Heights use `svh`, which leaves room for Safari's bars. Never use `100vh`.
- A page that can grow longer than the screen needs the class `scr`, which lets it scroll and fades its foot.
- The bottom bar leaves room for the iPhone's home line with `--foot`. Anything you fix to the bottom has to do the same.
- Never call `scrollIntoView` without `inline: 'nearest'`. The magazine is one long sideways scroller, and the call can nudge every page off center.
