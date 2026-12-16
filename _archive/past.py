"""Build self-contained static snapshots of selected public site history."""
import re
from source import read


def _ascii_cv():
    original = read('ce79645', 'index.html').decode('utf-8')
    heading = re.search(r'<pre id="head">.*?</pre>', original, re.S).group(0)
    original_css = read('ce79645', 'style.css').decode('utf-8')
    css = re.sub(r"[^;{}]*cursor[^;{}]*;", '', original_css, flags=re.I)
    css = re.sub(r'canvas\s*\{[^}]*\}', '', css)
    css = re.sub(r'@font-face\s*\{[^}]*\}', '', css)
    css += """
#head { font: min(1.95vw, 13px)/1.2 monospace; white-space: pre; }
.section { white-space: pre-wrap; }
"""
    html = '''<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Parzi's CV</title><link rel="stylesheet" href="style.css"></head><body>
<header>{}</header>
<div id="content">
<pre class="section"><span class="baslik animated-text">Education</span>
<span class="altbaslik">## University ##</span>
<span class="b">Kastamonu University - Computer Programming (2018 - 2020)</span>
<span class="b">İstinye University - Software Engineering (2021 - 2024)</span>
<span class="b">Anadolu University - Management Information System
(2022 - galiba bu bitmicek XD)</span>
<span class="altbaslik">## High School ##</span>
<span class="b">Burhaniye Anadolu Lisesi (2013-2017)</span>
<span class="altbaslik">## Courses ##</span>
<span class="b">Speed reading (1200 WPM)</span>
<span class="b">Touch typing EN (127 WPM) - TR (132 WPM)</span>

<span class="baslik animated-text">Computer Languages</span>
<span class="altbaslik">## Python ##</span>
<span class="b">Web Scraping</span>
<span class="b">Bot programming</span>
<span class="b">Big Data Processing</span>
<span class="altbaslik">## HTML/CSS/Javascript ##</span>
<span class="b">Front-end Web Development</span>
<span class="b">Back-end Web Development</span>
<span class="b">Web Games</span>

<span class="altbaslik">## Human Languages ##</span>
<span class="b">Turkish - Native</span>
<span class="b">English - Intermediate</span></pre>
</div></body></html>'''.format(heading)
    return {'index.html': html.encode('utf-8'), 'style.css': css.encode('utf-8')}


def _initial_page():
    html = read('874d9fb', 'index.html').decode('utf-8')
    html = re.sub(r'<link[^>]*style\.css[^>]*>', '', html, flags=re.I)
    html = html.replace('<head>', '<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Initial page · 2022</title>', 1)
    html = html.replace('margin-left: -264px;', 'margin: 0;').replace('margin-top: -20px;', 'transform: translate(-50%, -50%);')
    return {'index.html': html.encode('utf-8')}


def past():
    """Return the 2022 and 2024 static pages in chronological order."""
    return {
        '2022': ('2022-05-03', 'Initial page', _initial_page()),
        '2024': ('2024-12-16', 'ASCII résumé', _ascii_cv()),
    }
