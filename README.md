# BLU

A portfolio for [Blu](https://www.instagram.com/blusview_/), a fashion designer and stylist in Oklahoma City, built as a magazine you page through.

![BLU, the portfolio issue](site/img/share.jpg)

Everything it needs is in this repo. Fonts, photos and 3D pieces all load from your own server, and there is no database and nothing to build.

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

Without Docker, any web server can serve the `site` folder as it is.

## Update it

```sh
cd /volume1/docker/blu
git pull
```

The new version shows on the next visit. Only a change to `nginx.conf` or `docker-compose.yml` needs a restart.

## Change something

| To change | Look in |
| --- | --- |
| Words, page order, layout | `site/index.html` |
| Blu's email | `site/index.html` and `site/mag.js` |
| Photos | `site/img`, with small versions under the same names in `site/th` |
| The looks and sets in Up close | `site/look.js` |
| Cut-outs and fabrics | `site/cut` and `site/fab` |
| 3D pieces | `site/m` |
| Page turning, picture viewer, inquiry form | `site/mag.js` |
| Collage and scrapbook | `site/table.js` |

Browsers keep photos for a week. If a replaced photo has to show right away, give it a new file name.

## Credits

The clothes, looks and photos belong to Blu and the photographers, models and artists she works with. Please ask before using them.

The fonts are Bodoni Moda and Jost, under the SIL Open Font License. The 3D runs on three.js, under the MIT License. Their license files are in `site/fonts` and `site/vendor/three`.
