"""Build the self-contained 2004 archive from the pinned public source."""
import re
from source import read

REF = '40e3e4d'


def retro():
    html = read(REF, '2004/index.html').decode()
    icons = read(REF, '2004/icons.svg').decode()
    icons = icons.replace('<svg ', '<svg style="display:none" aria-hidden="true" ', 1)
    html = html.replace('<body>', '<body>\n' + icons, 1)
    html = re.sub(r'<script defer src="https://log\.parzi\.dev/[^\"]+"></script>', '', html)
    html = html.replace('/2004/icons.svg#', '#')
    html = html.replace('href="/"', 'href="https://parzi.dev/"')
    html = html.replace('href="/galata.html"', 'href="https://parzi.dev/galata.html"')
    html = html.replace('href="/lily.html"', 'href="https://parzi.dev/lily.html"')
    html = html.replace('href="/images/', 'href="images/').replace('src="/images/', 'src="images/')
    html = html.replace('/css/retro.css?v=20261213-xp2', 'css/retro.css').replace('/js/retro.js?v=20261213-xp2', 'js/retro.js')
    html = re.sub(r'<span data-xp-weather>.*?</span>', '', html)
    html = re.sub(r'<h2 class="xp-rule-heading">Currently listening</h2>.*?</div><div class="xp-update">.*?</div></div>', '', html)
    html = re.sub(r'<h2>Spotify</h2><div data-xp-music-page></div>', '', html)
    html = re.sub(r'<h2>Server</h2><div data-xp-slot="server">.*?</div>', '', html)
    html = re.sub(r'<h2 class="xp-rule-heading">Today</h2><div data-xp-slot="steps"></div><div data-xp-slot="sleep"></div>', '', html)
    css = read(REF, 'css/retro.css').replace(b"/2004/", b"../2004/")
    script = r'''(() => {
    const pages = ['home', 'about', 'music', 'computer', 'links'];
    const history = ['home']; let index = 0;
    function navigate(page, record = true) {
        if (!pages.includes(page)) return;
        if (record && history[index] !== page) { history.splice(index + 1); history.push(page); index++; }
        document.querySelectorAll('[data-xp-panel]').forEach(el => { el.hidden = el.dataset.xpPanel !== page; });
        document.querySelectorAll('.xp-sidebar [data-xp-page]').forEach(el => {
            if (el.dataset.xpPage === page) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
        });
        document.querySelector('[data-xp-back]').disabled = index === 0;
        document.querySelector('[data-xp-forward]').disabled = index === history.length - 1;
        document.querySelector('[data-xp-address]').textContent = 'https://parzi.dev/' + (page === 'home' ? '' : page + '.htm');
        document.querySelector('[data-xp-status]').textContent = (page === 'computer' ? 'My computer' : page === 'about' ? 'About me' : page[0].toUpperCase() + page.slice(1)) + ' · Done';
    }
    document.addEventListener('click', event => {
        const button = event.target.closest('[data-xp-page]');
        if (button) navigate(button.dataset.xpPage);
        else if (event.target.closest('[data-xp-back]') && index > 0) navigate(history[--index], false);
        else if (event.target.closest('[data-xp-forward]') && index < history.length - 1) navigate(history[++index], false);
    });
    function clock() {
        const now = new Date(), zone = { timeZone: 'Europe/Istanbul' };
        document.querySelector('[data-xp-time]').textContent = new Intl.DateTimeFormat('en-GB', { ...zone, hour: '2-digit', minute: '2-digit' }).format(now);
        document.querySelector('[data-xp-date]').textContent = new Intl.DateTimeFormat('en-GB', { ...zone, day: 'numeric', month: 'long', year: 'numeric' }).format(now);
        document.querySelector('[data-xp-online]').textContent = navigator.onLine ? 'Online' : 'Offline';
    }
    navigate('home', false); clock(); setInterval(clock, 5000);
})();'''
    files = {'index.html': html.encode(), 'css/retro.css': css, 'js/retro.js': script.encode()}
    for path in ('2004/desktop.svg', '2004/icons.svg', '2004/istanbul.svg', 'images/hava/parcali-bulutlu-aksam.webp', 'images/code.png'):
        files[path] = read(REF, path)
    return files
