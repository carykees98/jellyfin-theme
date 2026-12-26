"""Builds jupiter.css: theme.css plus the two pictures, embedded so the theme needs no outside files."""
import base64
from pathlib import Path

here = Path(__file__).parent


def picture(name):
    return 'url("data:image/webp;base64,' + base64.b64encode((here / 'art' / name).read_bytes()).decode() + '")'


css = (here / 'theme.css').read_text().rstrip()
css += ('\n\n/* 10. Pictures: the logo and Jupiter, both made for this theme (sources in art/) */\n:root {\n'
        f'  --jup-logo: {picture("logo.webp")};\n  --jup-planet: {picture("jupiter.webp")};\n}}\n')
(here / 'jupiter.css').write_text(css)
print(f'jupiter.css: {len(css):,} characters')
