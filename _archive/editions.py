"""The checkout contains only the public, offline editions listed here."""
import re

from past import past
from profile import profile
from retro import retro
from source import read


def room():
    ref = '40e3e4d'
    page = """<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Beşiktaş · parzi.dev</title><link rel="stylesheet" href="room.css"></head>
<body>
<main class="inertia-scene">
    <div class="room-view" tabindex="-1">
        <div class="room-art">
            <img src="besiktas-room.png" width="1672" height="941" draggable="false"
                 alt="An empty chair at my desk in Beşiktaş, overlooking the Bosphorus at dusk.">
        </div>
    </div>
</main>
<script src="room.js"></script>
<script>
    const scene = document.querySelector('.inertia-scene');
    const view = scene.querySelector('.room-view');
    ParziRoom.mount(scene);
    view.scrollLeft = Math.max(0, view.scrollWidth * .85 - view.clientWidth / 2);
</script>
</body></html>
"""
    return {'index.html': page.encode(),
            'besiktas-room.png': read(ref, 'images/besiktas-room.png'),
            'room.css': read(ref, 'css/inertia.css'),
            'room.js': read(ref, 'js/room.js')}


def sketch():
    # Pair the retired companion with the short-lived source-code version of Tech.
    ref = '7c7143e'
    robot = read(ref, 'js/wanderer.js').decode()
    # Keep the original movement local to this page, including on file: origins
    # where localStorage may be unavailable.
    robot = robot.replace('localStorage.getItem(', 'memory.get(').replace('localStorage.setItem(', 'memory.set(')
    robot = robot.replace('const messages = [', 'const memory = new Map();\n    const messages = [', 1)
    styles = read(ref, 'css/style.css').decode()
    code_css = read('2ed0271', 'css/style.css').decode()
    code = read('2ed0271', 'index.html').decode()
    fragment = re.search(r'<code class="tech-code">.*?</code>', code, re.S).group()
    fragment = '\n'.join(line.strip() for line in fragment.splitlines())
    css = """:root {
    color-scheme: dark; --text-color: white; --muted-text: #cbcbcb;
    --card-bg: rgba(26,10,46,.7); --card-shadow: 0 5px 15px rgba(0,0,0,.3);
}
body { margin: 0; min-height: 100svh; display: grid; place-items: center;
       font: clamp(11px,2vw,16px)/1.8 monospace; background: #171717; }
main { max-width: calc(100vw - 40px); }
"""
    css += re.search(r'(?ms)^\.tech-code \{.*?^\.code-string \{[^}]+\}', code_css).group() + '\n'
    css += styles[styles.index('.wander-bot {'):]
    page = f"""<!doctype html>
<html lang="en" data-theme="dark"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>sketch · parzi.dev</title><link rel="stylesheet" href="style.css">
<script src="robot.js" defer></script></head><body>
<main>
{fragment}
</main></body></html>
"""
    return {'index.html': page.encode(), 'style.css': css.encode(), 'robot.js': robot.encode()}


def editions():
    return {
        **past(),
        '2025': ('2025-08-22', 'Profile cards', profile(2025)),
        '2026': ('2026-10-25', 'Black and white portfolio', profile(2026)),
        'main': ('2026-12-13', 'The desk in Beşiktaş', room()),
        '2004': ('2026-12-13', 'Reimagine the homepage in 2004', retro()),
        'sketch': ('2026-12-16', 'Pair the old wandering robot with the discarded stack sketch', sketch()),
    }
