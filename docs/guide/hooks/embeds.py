"""The guide's two fences: live embeds of the Stoat app, and figures weasel draws to SVG.

A ```weasel-embed fence becomes a live embed of the Stoat app (apps/guide-stoat):

    ```weasel-embed
    chapter: 2
    height: 200
    ```

`query` adds parameters to the step's URL (`query: present` shows a lab presented). `width` is the width the step is laid out at, in CSS pixels, when it needs more than the text column's 688. The page
draws an embed scaled to its column's width, and one drawn smaller than it is with a button that opens it at its own
size over the page;
assets/embeds.js does both, and sets the iframe's src to stoat/ beside the site: the built app there, or, under
dev:guide, a redirect this hook adds to Stoat's dev server, which scripts/guide-figures.mjs runs.

A ```weasel-figure fence holds a Mermaid diagram, with an optional caption after the fence's name:

    ```weasel-figure "How a change reaches the screen"
    flowchart LR
      action --> ops --> history
    ```

It becomes figures/<hash>.svg, inlined so its colors follow the page's scheme; scripts/guide-figures.mjs draws it with
weasel's diagram packages.
"""
import hashlib
import html
import json
import os
import re
from urllib.parse import urlsplit

FENCE = re.compile(r"^```weasel-embed[ \t]*\n(.*?)^```[ \t]*$", re.M | re.S)
KEYS = {"chapter", "height", "width", "caption", "query"}
# The text column's width in a desktop window: an embed laid out this wide is drawn there at its own size.
COLUMN = 688


def _embed(body: str, page: str) -> str:
    opts: dict[str, str] = {}
    for line in body.strip().splitlines():
        key, _, value = line.partition(":")
        key = key.strip()
        if key not in KEYS:
            raise ValueError(f"{page}: weasel-embed takes {sorted(KEYS)}, not {key!r}")
        opts[key] = value.strip()
    if "chapter" not in opts:
        raise ValueError(f"{page}: weasel-embed needs a chapter")
    height = int(opts.get("height", "240"))
    width = int(opts.get("width", COLUMN))
    # `query` adds to the step's URL, as `query: present` shows a lab presented.
    extra = f"&{opts['query']}" if opts.get("query") else ""
    query = html.escape(f"chapter={int(opts['chapter'])}&embed{extra}")
    caption = f"<figcaption>{html.escape(opts['caption'])}</figcaption>" if "caption" in opts else ""
    return (
        f'<figure class="guide-embed" data-width="{width}" data-height="{height}">'
        f'<div class="guide-embed__slot"><div class="guide-embed__stage"><div class="guide-embed__box">'
        f'<div class="guide-embed__frame">'
        f'<iframe data-embed="{query}" width="{width}" height="{height}" loading="lazy" allow="clipboard-write" title="Boxes, chapter {opts["chapter"]}"></iframe>'
        f"</div>"
        f'<button class="guide-embed__toggle" type="button" aria-expanded="false" hidden>Full size</button>'
        f"</div></div></div>"
        f"{caption}</figure>"
    )


FIGURE = re.compile(r"^```weasel-figure([^\n]*)\n(.*?)^```[ \t]*$", re.M | re.S)


FORMAT = "schemes-1"


def figure_key(source: str) -> str:
    """The name scripts/guide-figures.mjs writes a figure under: the hash of its format and trimmed source."""
    return hashlib.sha1(f"{FORMAT}\n{source.strip()}".encode()).hexdigest()[:12]


def _figure(info: str, source: str, page, docs_dir: str) -> str:
    key = figure_key(source)
    path = os.path.join(docs_dir, "figures", f"{key}.svg")
    caption = info.strip().strip('"')
    if not os.path.exists(path):
        if not os.environ.get("GUIDE_FIGURES_WATCH"):
            raise ValueError(f"{page.file.src_uri}: figure {key} is not drawn; run `npm run figures:guide`")
        # Under dev:guide the watcher is drawing it; the page rebuilds when the file lands.
        return f'<figure class="guide-figure guide-figure--pending"><p>Drawing figure…</p></figure>'
    with open(path, encoding="utf-8") as f:
        svg = f.read().replace("<svg ", f'<svg aria-label="{html.escape(caption or "Figure")}" ', 1)
    cap = f"<figcaption>{html.escape(caption)}</figcaption>" if caption else ""
    return f'<figure class="guide-figure">{svg}{cap}</figure>'


def on_page_markdown(markdown, page, config, **_):
    markdown = FIGURE.sub(lambda m: _figure(m.group(1), m.group(2), page, config["docs_dir"]), markdown)
    return FENCE.sub(lambda m: _embed(m.group(1), page.file.src_uri), markdown)


def on_serve(server, config, **_):
    ports = os.path.join(os.path.dirname(config["config_file_path"]), "../../scripts/dev-ports.json")
    with open(ports, encoding="utf-8") as f:
        port = json.load(f)["guideStoat"]
    app = server.get_app()
    route = server.mount_path + "stoat/"

    def serve(environ, start_response):
        path = environ["PATH_INFO"]
        if not path.startswith(route):
            return app(environ, start_response)
        # The host the reader came by, so a phone on the LAN is not sent to its own localhost.
        host = urlsplit(f"//{environ.get('HTTP_HOST', 'localhost')}").hostname or "localhost"
        host = f"[{host}]" if ":" in host else host
        query = f"?{environ['QUERY_STRING']}" if environ.get("QUERY_STRING") else ""
        location = f"http://{host}:{port}/weasel/stoat/{path[len(route):]}{query}"
        start_response("302 Found", [("Location", location), ("Content-Length", "0")])
        return []

    server.set_app(serve)
    return server
