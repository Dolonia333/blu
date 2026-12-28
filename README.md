# BLU

A portfolio for [Blu](https://www.instagram.com/blusview_/), a fashion designer and stylist in Oklahoma City, built as a magazine you page through.

![BLU, the portfolio issue](site/img/share.jpg)

- `site` is the finished website. Put that folder on any web server and it works, with nothing to install and nothing loaded from anywhere else.
- `source` has the words, the photo choices and the page order.
- `tools` turns `source` into the site, prepares photos and checks for mistakes.
- `docs` explains how to do each job, and how the site was made.

## Hand it to an AI

Any AI that can open this repository should read [AGENTS.md](AGENTS.md) first. Claude Code, Codex, Cursor, Copilot and Gemini CLI do that by themselves. For the others, start with "Read AGENTS.md first". Then ask in plain words:

> Add the photos in new-photos to Blu's site. Look at each one and write its label and description the way the guide says. Show me the pages before you push.

> Make a new story called Down the stairs from the photos red-cape and red-gloves, after Game day.

> A model asked us to take down the photo called stool. Remove it everywhere.

> Blu found the original files for blur and collar. Swap them in and check every page they are on.

## Do it yourself

You need [Python](https://www.python.org/downloads/) 3.9 or newer. Once, in the folder: `pip install -r tools/requirements.txt`

| To do this | Run or open |
| --- | --- |
| Add a photo | `python tools/blu.py add new-photos/photo.jpg`. It asks for the words |
| Find a photo, or take one down | `python tools/blu.py where NAME`, `python tools/blu.py remove NAME` |
| Change words, captions or page order | `source/issue.json`, then `python tools/blu.py build` |
| Look at the site on this computer | `python tools/blu.py serve` |
| Look at it on your phone, on the same Wi-Fi | `python tools/blu.py serve --phone` |
| Check for mistakes | `python tools/blu.py check` |
| See what changed, page by page | `python tools/shots.py --compare` |

**From your phone:** open `source/issue.json` on GitHub, tap the pencil, change the words and commit. GitHub rebuilds the page and checks it in about a minute. A red cross next to the commit means something is wrong: tap it to see what.

## Put it on the NAS

1. Get the files into `docker/blu`. Over SSH, with the Git Server package installed:

   ```sh
   cd /volume1/docker
   git clone https://github.com/Dolonia333/blu.git
   ```

   Without SSH, use **Code > Download ZIP** on GitHub, unzip it, rename the folder to `blu`, and upload it into `docker` with File Station.

2. In Container Manager, go to **Project > Create**, name it `blu`, choose the `docker/blu` folder, and use the `docker-compose.yml` that is already in it. Over SSH, `sudo docker compose up -d` inside the folder does the same thing.

3. Open `http://NAS-ADDRESS:8490`.

4. In Cloudflare, add a hostname to your tunnel and point it at `http://NAS-ADDRESS:8490`.

If something else already uses port 8490, change that number in `docker-compose.yml` first.

If the page says 403 Forbidden, the web server isn't allowed to read the files. This fixes it: `sudo chmod -R a+rX /volume1/docker/blu`

### Publish an update

```sh
cd /volume1/docker/blu
git pull
```

The new version shows on the next visit, swapped photos included. Only a change to `nginx.conf` or `docker-compose.yml` needs a restart.

If the folder was uploaded instead of cloned, download the ZIP again and upload its `site` folder over the old one.

To publish by itself, put the same two lines in **Control Panel > Task Scheduler > Create > Scheduled Task > User-defined script**, run as the user who cloned the folder. Then everything that reaches `main` goes live at the next run.

### Undo an update

```sh
git log --oneline          # find the last good version
git checkout THAT-VERSION -- site
```

`git checkout main -- site` puts the newest version back. Do that before the next `git pull`.

## Credits

The clothes, looks and photos belong to Blu and the photographers, models and artists she works with. Please ask before using them.

The fonts are Bodoni Moda and Jost, under the SIL Open Font License. The 3D runs on three.js, under the MIT License. Their license files are in `site/fonts` and `site/vendor/three`.
