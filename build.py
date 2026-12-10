from pathlib import Path
import base64
import json
import re
import mimetypes

ROOT = Path(__file__).resolve().parent
def data_uri(path):
    content = path.read_bytes()
    if path.suffix == '.svg':
        content = content.replace(b'\r\n', b'\n')
    mime = {'.svg': 'image/svg+xml', '.webp': 'image/webp'}.get(path.suffix)
    mime = mime or mimetypes.guess_type(path.name)[0]
    return 'data:' + mime + ';base64,' + base64.b64encode(content).decode('ascii')

programs = json.loads((ROOT / 'assets/programs.json').read_text())
logos = json.loads((ROOT / 'assets/logos_embedded.json').read_text())
countries = json.loads((ROOT / 'assets/countries.json').read_text())
calendar = json.loads((ROOT / 'assets/calendar_events.json').read_text())
metadata = json.loads((ROOT / 'assets/catalog_meta.json').read_text())
support = json.loads((ROOT / 'assets/support.json').read_text())
assets = {
    'logos': {key: item['data_uri'] for key, item in logos.items()},
    'countries': {path.stem: data_uri(path) for path in sorted((ROOT / 'assets/countries').glob('*')) if path.suffix in ['.svg','.webp','.png']},
    'majo': {path.stem: data_uri(path) for path in sorted((ROOT / 'assets/majo-v12').glob('*.webp'))},
    'majoMeals': {path.stem: data_uri(path) for path in sorted((ROOT / 'assets/majo-v14').glob('*.webp'))},
    'journeyHero': data_uri(ROOT / 'assets/journey-hero-v14.webp'),
    'qrisDemo': data_uri(ROOT / 'assets/qris-demo.svg'),
}
assert len(programs) == len({p['id'] for p in programs})
for item in programs:
    assert item['logo'] in assets['logos'], item['id']
    assert item['country'] in countries, item['id']
    assert item['url'].startswith('https://'), item['id']
    assert isinstance(item['levels'], list) and item['requirements'], item['id']
    assert item.get('en', {}).get('summary') and item['en'].get('requirements'), item['id']
    if item['type'] == 'university':
        assert item.get('qsRank') or item.get('theRank'), item['id']
        for ranking in ('qs', 'the'):
            if item.get(ranking+'Rank'):
                assert item.get(ranking+'Year') == 2027 and item.get(ranking+'Source', '').startswith('https://'), item['id']
    else:
        assert item['levels'], item['id']
ids = {p['id'] for p in programs}
assert all(e['programId'] in ids for e in calendar), 'Calendar program reference missing'
assert len(calendar) == len({e['id'] for e in calendar}), 'Duplicate calendar event id'
html = (ROOT / 'src/shell.html').read_text()
parts = {
    'BRAND': data_uri(ROOT / 'assets/brand.svg'),
    'FAVICON': data_uri(ROOT / 'assets/brand-favicon.svg'),
    'STYLES': (ROOT / 'src/styles.css').read_text() + '\n' + (ROOT / 'assets/mascot.css').read_text() + '\n' + (ROOT / 'src/calendar.css').read_text() + '\n' + (ROOT / 'src/personal.css').read_text() + '\n' + (ROOT / 'src/account.css').read_text() + '\n' + (ROOT / 'src/theme-v14.css').read_text() + '\n' + (ROOT / 'src/account-v14.css').read_text() + '\n' + (ROOT / 'src/theme-v15.css').read_text() + '\n' + (ROOT / 'src/support-v15.css').read_text() + '\n' + (ROOT / 'src/theme-v16.css').read_text() + '\n' + (ROOT / 'src/sharing-v16.css').read_text() + '\n' + (ROOT / 'src/theme-v17.css').read_text() + '\n' + (ROOT / 'src/theme-v18.css').read_text() + (ROOT / 'src/theme-v19.css').read_text() + '\n' + (ROOT / 'src/refinements-v19.css').read_text(),
    'DATA': '\n'.join('const ' + key + ' = ' + json.dumps(value, ensure_ascii=False).replace('</', '<\\/') + ';' for key, value in [('PROGRAMS',programs),('ASSETS',assets),('COUNTRY_DATA',countries),('CALENDAR_EVENTS',calendar),('CATALOG_META',metadata),('SUPPORT_CONFIG',support)]),
    'MODEL': (ROOT / 'src/model.js').read_text(),
    'I18N': (ROOT / 'src/i18n.js').read_text(),
    'CALENDAR': (ROOT / 'src/calendar.js').read_text(),
    'MASCOT': (ROOT / 'assets/mascot.js').read_text(),
    'APP': (ROOT / 'src/app.js').read_text().replace('/*PERSONAL_UI*/',(ROOT / 'src/personal-ui.js').read_text()).replace('/*ACCOUNT_UI*/',(ROOT / 'src/account-ui.js').read_text()),
}
for key, content in parts.items():
    assert '</script' not in content.lower(), key
    html = html.replace('/*' + key + '*/', content)
assert not re.search(r'/\*(?:STYLES|DATA|MODEL|MASCOT|APP|I18N|CALENDAR)\*/', html)
out = ROOT / 'dist/index.html'
out.parent.mkdir(exist_ok=True)
out.write_text(html, encoding='utf-8', newline='\n')
print(json.dumps({'file': str(out), 'bytes': out.stat().st_size, 'programs': len(programs), 'universities':sum(p['type']=='university' for p in programs),'scholarships':sum(p['type']=='scholarship' for p in programs),'calendar_events':len(calendar),'logos': len(assets['logos']), 'country_scenes': len(assets['countries'])}))
