"""Build the official Pages artifact; source HTML stays analytics-free."""
from pathlib import Path
import shutil

root = Path(__file__).resolve().parents[2]
out = root / 'output' / 'pages'
if out.exists():
    shutil.rmtree(out)
out.mkdir(parents=True)
for name in ('index.html', 'app.js', 'styles.css', 'navigation.js', 'navigation-init.js', 'navigation.css',
             'enhancements.js', 'enhancements.css', 'ai.html', 'ai.js', 'ai.css',
             'ai-theme.js', 'ai-route.js', 'support-navigation.js', 'support-pages.css', 'single-point.css', 'single-point-pdf.js', 'rubric.schema.json', 'CNAME', 'LICENSE'):
    shutil.copy2(root / name, out / name)
for name in ('vendor', 'examples'):
    shutil.copytree(root / name, out / name)

privacy = ('We gebruiken Umami voor privacyvriendelijke bezoekstatistieken, gehost op een eigen server. '
           'Umami gebruikt geen cookies en volgt je niet op andere websites. '
           'Rubrics en beoordelingen worden niet verstuurd; leerlingdeellinks worden niet gemeten.')
for name in ('index.html', 'ai.html'):
    text = (out / name).read_text()
    text = text.replace("script-src 'self';", "script-src 'self' https://umami.bjrno.com;")
    text = text.replace("connect-src 'none';", "connect-src https://umami.bjrno.com;")
    text = text.replace('</head>', '<script defer src="published-analytics.js"></script>\n</head>')
    if name == 'index.html':
        text = text.replace('OnlineRubric gebruikt geen analytics of trackingcookies en laadt geen externe scripts voor de werking van de app.', privacy)
    else:
        text = text.replace('</footer>', f'<p>{privacy}</p></footer>')
    (out / name).write_text(text)

(out / 'published-analytics.js').write_text('''// Generated only for the official deployment. No automatic tracking.
(() => {
  const allowed = ['onlinerubric.nl', 'www.onlinerubric.nl'];
  if (!allowed.includes(location.hostname) || location.hash.startsWith('#rubric=') ||
      navigator.doNotTrack === '1' || window.doNotTrack === '1') return;
  const script = document.createElement('script');
  script.src = 'https://umami.bjrno.com/script.js';
  script.defer = true;
  script.referrerPolicy = 'no-referrer';
  script.dataset.websiteId = 'ba55e7ff-5e31-4828-87fa-6a6af8368e9d';
  script.dataset.autoTrack = 'false';
  script.onload = () => {
    if (location.hash.startsWith('#rubric=') || !window.umami) return;
    // Explicit allowlist: never send hashes, queries, referrers, dynamic titles or app data.
    const ai = location.pathname === '/ai.html';
    Promise.resolve(window.umami.track({
      website: script.dataset.websiteId,
      hostname: location.hostname,
      url: ai ? '/ai.html' : '/',
      title: ai ? 'OnlineRubric — AI-hulp' : 'OnlineRubric'
    })).catch(() => {});
  };
  document.head.appendChild(script);
})();
''')
(out / '.nojekyll').touch()
