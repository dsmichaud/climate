"""Print what NOAA's station history (HOMR) says about moves and changes near U.S. stations, to read by hand.

    python3 tools/station-notes.py WORK            # every U.S. station in index.html, about 15 minutes, 30 MB in WORK
    python3 tools/station-notes.py WORK KMHT KORD  # only these

Files already in WORK are not downloaded again, so use a new folder each time. What is worth keeping goes into station-moves.js
by hand: many remarks are about rain gauges, snow boards, offices or volunteers' homes. "noted" at the end is the value of NOTED.
"""
import concurrent.futures, json, os, re, sys, time, urllib.request

URL = 'https://www.ncei.noaa.gov/access/homr/services/station/search?qid=ICAO:%s&date=all&phrData=false&definitions=false'
WORDS = re.compile(r'\b(RE-?LOCAT\w*|MOVED?|MOVING|TREES?|WOODS|PAVED|PAVEMENT|HANG[AE]RS?|PARKING|ENCROACH\w*|CONSTRUCT\w*|(FEET|FT|MILES?|YARDS)\b[^.]{0,60}\b(PRIOR|PREVIOUS|OLD|FORMER|ORIGINAL|LAST))\b')


def stations():
    page = open(os.path.join(os.path.dirname(__file__), '..', 'index.html'), encoding='utf-8').read()
    nets = json.loads(re.search(r'id="stn-index">(.*?)</script>', page, re.S)[1])['nets']
    return ['K' + r[0] if len(r[0]) == 3 else r[0] for net, rows in nets.items() if re.fullmatch('[A-Z]{2}_ASOS', net) for r in rows]


def fetch(work, sid):
    path = os.path.join(work, sid + '.json')
    for wait in (3, 10, 0):
        if os.path.exists(path):
            break
        try:
            with urllib.request.urlopen(URL % sid, timeout=60) as r:
                text = r.read().decode()
            json.loads(text)
            with open(path, 'w', encoding='utf-8') as f:
                f.write(text)
        except (OSError, ValueError):
            time.sleep(wait)
    else:
        return sid, None
    with open(path, encoding='utf-8') as f:
        found = (json.load(f).get('stationCollection') or {}).get('stations') or []
    return sid, [(r['date']['beginDate'][:10], ' '.join(r['remark'].split())) for s in found for r in s.get('remarks', []) if r.get('remark')]


if __name__ == '__main__':
    work, ids = sys.argv[1], sys.argv[2:] or stations()
    os.makedirs(work, exist_ok=True)
    noted, failed = [], []
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        for sid, remarks in pool.map(lambda i: fetch(work, i), ids):
            if remarks is None:
                failed.append(sid)
            elif remarks:
                noted.append(sid[1:] if re.fullmatch('K...', sid) else sid)
            for day, text in sorted(set(remarks or [])):
                if WORDS.search(text):
                    print(sid, day, text, sep='\t')
    print('noted', ' '.join(noted))
    print('failed', ' '.join(failed) or 'none')
