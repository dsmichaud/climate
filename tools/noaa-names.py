#!/usr/bin/env python3
"""Build noaa-names.js: city names for the NOAA stations in Rankings and the Atlas.

    pip download --no-deps geonamescache   (then unzip it)
    python3 tools/noaa-names.py cities500.json stations.gzdata

stations.gzdata is rankings/stations.gzdata in the climate-data repository. The
longest start of an airport's NOAA name that is a town in its state wins. Where
the station also has coordinates in the atlas, the town must lie nearby. Names
that match no town keep NOAA's wording, tidied by the rules in the script.
"""
import glob, gzip, json, os, re, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHORT = {'st': 'saint', 'ste': 'sainte', 'ft': 'fort', 'mt': 'mount', 'pt': 'point', 'is': 'island', 'n': 'north', 's': 'south', 'e': 'east', 'w': 'west', 'spgs': 'springs', 'cy': 'city', 'intl': 'international', 'lk': 'lake', 'mtn': 'mountain', 'stn': 'station', 'phila': 'philadelphia', 'dwtn': ''}
AIR = re.compile(r'\b(AP|INTL|INTERNATIONAL|MUNI|MUNICIPAL|RGNL|REGNL|REGIONAL|FLD|FIELD|AFB|AAF|NAS|NAF|NAAS|MCAS|ASOS|AWOS|WFO|WB|FAA|MEM|EXECUTIVE|INTERCONTINENTAL|STAPLETON)\b')
# Names whose start is not the town.
FIXED = {'NY CITY CNTRL PARK': 'New York', 'JFK INTL AP': 'New York', 'LA GUARDIA AP': 'New York', 'NEW YORK LAGUARDIA AP': 'New York',
         'DAL-FTW WSCMO AP': 'Dallas-Fort Worth', 'PORTSMOUTH PEASE · IEM': 'Portsmouth', 'DFW INTL AP': 'Dallas-Fort Worth', 'LAGUARDIA AP': 'New York', 'LEES SUMMIT MUNI AP': "Lee's Summit",
         'NE PHILA AP': 'Philadelphia', 'WASHINGTON REAGAN NATL AP': 'Washington', 'MCCARRAN INTL AP': 'Las Vegas', 'JOHN GLENN INTL AP': 'Columbus',
         'GENERAL WAYNE A DOWNING INTL A': 'Peoria', 'CINCINNATI/NORTHERN KENTUCKY I': 'Cincinnati', 'WESTCHESTER CO AP': 'White Plains',
         'IGOR I SIKORSKY MEM AP': 'Bridgeport', 'NW FLORIDA BEACHES INTL AP': 'Panama City', 'CHICAGO AURORA MUNI AP': 'Aurora'}
BY_ID = {'USW00012844': 'West Palm Beach'}


def key(s):
    s = unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower()
    return ''.join(SHORT.get(w, w) for w in re.findall(r'[a-z0-9]+', s))


def main(cities, stations):
    towns = {}
    for p in json.load(open(cities, encoding='utf-8')).values():
        if p['countrycode'] in ('US', 'PR', 'VI', 'GU'):
            towns.setdefault((p['admin1code'], key(p['name'])), []).append((p['population'], p['name'], p['latitude'], p['longitude']))
    at = {}
    for f in glob.glob(os.path.join(ROOT, 'atlas/v2/*.gzdata')):
        for r in json.loads(gzip.open(f).read()):
            at[r[0]] = r[3:5]
    out, left = {}, []
    for _, sid, name, state, _ in json.loads(gzip.open(stations).read()):
        if sid in BY_ID or name in FIXED:
            out[sid] = BY_ID.get(sid) or FIXED[name]
            continue
        if not (sid.startswith('USW') or AIR.search(name)) or re.search(r'\d', name):
            continue
        words = re.sub(r'[-/]', ' ', name).split()
        for n in range(len(words), 0, -1):
            hits = towns.get((state, key(' '.join(words[:n]))), [])
            if sid in at:
                hits = [h for h in hits if abs(h[2] - at[sid][0]) < .6 and abs(h[3] - at[sid][1]) < .8]
            if hits:
                out[sid] = max(hits)[1]
                break
        else:
            left.append(name + ', ' + state)
    path = os.path.join(ROOT, 'noaa-names.js')
    text = open(path, encoding='utf-8').read()
    new = re.sub(r'(?m)^  const CITY = .*$', lambda m: '  const CITY = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + ';', text)
    open(path, 'w', encoding='utf-8').write(new)
    print(len(out), 'named by town;', len(left), 'left to the rules:', '; '.join(left))


if __name__ == '__main__':
    main(*sys.argv[1:3])
