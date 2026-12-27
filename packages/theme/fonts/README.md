# Bundled fonts

OFL-1.1 faces, vendored so the kit never fetches a stylesheet from a
third-party host at runtime.

| file | token | role |
|---|---|---|
| `oswald-latin-variable.woff2` | `--wzl-font-ui`, `--wzl-font-display` | condensed UI/display face, variable `wght 200–700` |
| `oswald-tabular-digits.woff2` | `--wzl-font-numeric` | Oswald's digits 0–9, plus (U+002B) and minus (U+2212), both an en dash long, and dollar sign (U+0024), each in one advance at every weight, the widest digit's at the default 400 (heavier weights narrowed to fit it, lighter ones centered in it), a figure space (U+2007) that wide, and Oswald's comma and period, drawn closer after a narrow digit, as family `Oswald Tabular` |
| `inter-latin.woff2` | `--wzl-font-body` | body/prose face, weight 400 |
| `noto-sans-mono-extracondensed.woff2` | `--wzl-font-code` | code snippets and inline code, Noto Sans Mono at `wdth` 62.5, variable `wght 400–700` |

Loading them is opt-in: `import '@weasel-js/theme/fonts.css'`, or
`faces.css` for the `@font-face` rules without the `:root` font. Skip both and
the token font stacks fall back to `system-ui`.

**Not opt-in through labkit.** `@weasel-js/labkit` concatenates `faces.css` into its one `dist/styles.css` and copies the `.woff2`
files to `dist/fonts/`, so a lab renders in them without importing anything
here. Renaming or dropping a face changes what a consumer's text looks like
with no error anywhere.

## Tooling

These commands need `fontTools` **with the Brotli extension** — without it,
`--flavor=woff2` fails with `ImportError: No module named brotli`. Homebrew's
`fonttools` formula does not include it, so use a throwaway venv:

```sh
python3.13 -m venv /tmp/fontvenv   # pip hung installing these on Python 3.15 (2026-11-28)
PIP_CONFIG_FILE=/dev/null /tmp/fontvenv/bin/pip install --index-url https://pypi.org/simple fonttools brotli   # past a private default index
```

## Provenance — Oswald

Upstream `fonts/variable/Oswald[wght].ttf` from
https://github.com/googlefonts/OswaldFont, subset to the Google Fonts `latin`
range plus three combining marks (`U+0304`, `U+0308`, `U+0329`):

```sh
/tmp/fontvenv/bin/pyftsubset "Oswald[wght].ttf" \
  --unicodes="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD" \
  --layout-features="kern" \
  --no-hinting \
  --flavor=woff2 \
  --output-file=oswald-latin-variable.woff2
```

172 kB → 26 kB. The `wght` axis survives subsetting at its full 200–700 range,
which is what `fonts.css` declares. Oswald has no weights outside that range;
anything asking for 100 or 900 is clamped.

`--no-hinting` matches the treatment of `assets/fonts/inter/inter.ttf`; nothing
in the kit reads hints.

Oswald's OFL notice carries **no Reserved Font Name**, so a subset may keep the
family name.

## Provenance — Oswald Tabular

Built from `oswald-latin-variable.woff2` by `scripts/oswald-tabular.py` (same
venv): subset to U+0030–0039, U+002B, U+2212, U+0024, U+002C and U+002E with no layout features, then
every digit and sign gets the widest digit's advance at the default weight and
at each `wght` master, its outline shifted by half the difference so it stays
centered, and `HVAR` is rebuilt from the patched `gvar`. The plus is redrawn first
(`scripts/oswald_plus.py`) as a square cross with both arms as long as Oswald's en dash and as thick as its own
crossbar, at every weight: Oswald's plus is narrower than its dash and reads small in a `+n` readout. The minus is
then rebuilt from that crossbar, since Oswald draws it shorter still and a column of signed figures would show two
bar lengths. The dollar sign gets two half bars over
Oswald's S (`scripts/oswald_dollar.py`): twice as wide as Oswald's stubs, up to weight 400 they meet as one stroke through
the S, where Oswald draws only a thin stub above and below; between 400 and 500 each draws back into its stub and widens
to the S's stroke, since a heavier S's counters are too small to take a bar. U+2212 rather than the hyphen, so a hyphen
in a date stays a hyphen; `@weasel-js/quantity` writes negatives with U+2212. A blank U+2007 of the same width is added, because
Oswald has none and `Jog` and `DetailList` pad numbers with it. The comma and period keep Oswald's widths;
a `kern` feature (`scripts/oswald_punct.py`) draws each further left after a `1`, `4` or `7` by half the space that
digit leaves at the baseline beyond a `0`'s (`TUCK`), centering the mark in the gap, moving the mark without changing any width, so a column stays aligned. Oswald ships no `tnum` feature, so this is the
only way its figures line up in a column. The widest digit is `0` at every
weight, so no digit is padded past Oswald's own widest.

```sh
/tmp/fontvenv/bin/python packages/theme/scripts/oswald-tabular.py
```

It is a separate family rather than a patched Oswald so that only text asking
for `--wzl-font-numeric` gets tabular digits; running text keeps Oswald's
proportional ones. The face covers digits, the signs, the dollar, the comma, the period and the figure space alone, so the browser takes every
other character from the next family in the stack.

## Provenance — Inter

Re-flavored from `assets/fonts/inter/inter.ttf`, which is already Inter v4.1
`Inter-Regular.ttf` subset to U+0020–00FF and de-hinted (see that directory's
README for the original command):

```sh
/tmp/fontvenv/bin/pyftsubset assets/fonts/inter/inter.ttf \
  --unicodes="U+0020-00FF" \
  --layout-features="kern" \
  --no-hinting \
  --flavor=woff2 \
  --output-file=inter-latin.woff2
```

## Provenance: Noto Sans Mono ExtraCondensed

Upstream `ofl/notosansmono/NotoSansMono[wdth,wght].ttf` (version 2.014) from https://github.com/google/fonts, held at
its narrowest width and cut to weights 400 to 700, then subset:

```sh
/tmp/fontvenv/bin/python -m fontTools.varLib.instancer "NotoSansMono[wdth,wght].ttf" wdth=62.5 wght=400:700 -o pinned.ttf
/tmp/fontvenv/bin/pyftsubset pinned.ttf \
  --unicodes="U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-200F,U+2010-2027,U+202F-205F,U+2074,U+20AC,U+2122,U+2190-2199,U+21A9-21AA,U+21B5,U+21D0-21D5,U+2200-2209,U+2211-2212,U+2215,U+221A,U+221E,U+2227-222B,U+2248,U+2260-2265,U+2500-257F,U+2580-259F,U+25A0-25CF,U+FEFF,U+FFFD" \
  --layout-features="ccmp,mark,mkmk,locl" \
  --no-hinting \
  --flavor=woff2 \
  --output-file=noto-sans-mono-extracondensed.woff2
```

1.7 MB → 27 kB. The arrows, math signs, and box drawing are there because code uses them, and a character from another
mono face would be wider than its column. The family is named for its width, so it never stands in for an installed
Noto Sans Mono. Its OFL notice carries no Reserved Font Name.

## License

All four faces are SIL Open Font License 1.1 — `OFL-Oswald.txt`, `OFL-Inter.txt`, and `OFL-NotoSansMono.txt`,
redistributed with the fonts as the license requires. The OFL covers these font
binaries only; the package's code is MIT (see `../LICENSE`).
