"""Offline portfolio editions assembled from their public historical sources."""
import re
from source import read


def profile(year: int):
    refs = {2025: 'c170533', 2026: 'c370ded'}
    ref = refs[year]
    original = read(ref, 'index.html').decode()
    css = read(ref, 'css/style.css').decode()
    css = re.sub(r'@import\s+url\([^)]*\)\s*;\s*', '', css, flags=re.I)
    # No remote resources should be fetched by a local checkout.
    css = re.sub(r'url\(["\']?https?://[^)]*\)', 'none', css, flags=re.I)
    if year == 2025:
        card = original.split('<div class="profile-card">', 1)[1].split('<div class="cards-container">', 1)[0]
        card = '<div class="profile-card">' + card
        card = re.sub(r'<iframe\b.*?</iframe>', '', card, flags=re.S)
        card = re.sub(r'<p class="xd-container">.*?</p>', '', card, flags=re.S)
        labels = {'linkedin': 'LinkedIn', 'github': 'GitHub', 'mail': 'Mail', 'spotify': 'Spotify', 'discord': 'Discord', 'twitter': 'Twitter', 'instagram': 'Instagram'}
        card = re.sub(r'<a href="([^"]+)" class="([^"]+)"><i[^>]*></i></a>', lambda m: f'<a href="{m[1]}" class="{m[2]}">{labels[m[2]]}</a>', card)
        education = original.split('<div class="education-card">', 1)[1].split('<div class="tertiary-container">', 1)[0]
        education = '<div class="education-card">' + education
        education = re.sub(r'<li><strong>Age:</strong>.*?</li>', '', education)
        body = '<div class="main-container">' + card + '</div><div class="secondary-container">' + education
        css += '\n.page-container { max-width: 900px; }\n.main-container, .secondary-container { grid-column: 1 / -1; }\n.social-links { flex-wrap: wrap; }\n.social-links a { width: auto; font-size: 14px; }\n'
        css += '\nhtml[data-theme="dark"] .social-links a { color: #f5f5f5; opacity: 1; }\n@media (max-width: 768px) { .page-container, .main-container, .secondary-container, .profile-card, .content, .education-card, .education-content-row, .education-content, .personal-info { min-width: 0; } .education-content-row { flex-direction: column; gap: 1rem; } .education-content, .personal-info { width: 100%; max-width: 100%; flex: 0 1 auto; overflow-wrap: anywhere; } .social-links { justify-content: center; } }\n'
        theme = 'dark'
    else:
        card = re.search(r'<article class="profile-section".*?</article>', original, re.S).group()
        card = re.sub(r'<span id="xd-text".*?</span>', '', card)
        card = re.sub(r'<div><dt>(?:Age|Status)</dt>.*?</div>', '', card, flags=re.S)
        education = re.search(r'<section class="education-content".*?</section>', original, re.S).group()
        body = ('<header class="site-header"><a class="site-address" href="https://parzi.dev/">parzi.dev</a>'
                '<div class="theme-switch"><button type="button" data-theme-option="light" aria-pressed="true">Light</button>'
                '<span class="theme-divider">/</span><button type="button" data-theme-option="dark" aria-pressed="false">Dark</button></div></header>'
                '<main><section class="people">' + card + '</section><div class="details-section">' + education + '</div></main>')
        css += '\n.page-container { max-width: 900px; }\n.people, .details-section { grid-template-columns: minmax(0, 1fr); }\n.social-links { flex-wrap: wrap; }\n.social-links a { width: auto; font-size: 13px; }\n'
        theme = 'light'
    script = "document.querySelectorAll('[data-theme-option]').forEach(b=>b.addEventListener('click',()=>{document.documentElement.dataset.theme=b.dataset.themeOption;document.querySelectorAll('[data-theme-option]').forEach(item=>item.setAttribute('aria-pressed',String(item===b)));}));"
    html = (f'<!doctype html><html lang="tr" data-theme="{theme}"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1"><title>Parzi - Software Engineer</title>'
            '<link rel="stylesheet" href="css/style.css"></head><body><div class="page-container">'
            + body + '</div>' + ('<script src="theme.js" defer></script>' if year == 2026 else '') + '</body></html>')
    files = {'index.html': html.encode(), 'css/style.css': css.encode(),
             'images/me/mesad.png': read(ref, 'images/me/mesad.png')}
    if year == 2026:
        files['theme.js'] = script.encode()
    return files
