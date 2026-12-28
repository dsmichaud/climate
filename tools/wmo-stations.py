#!/usr/bin/env python3
"""Build wmo/stations.json: the WMO stations that open as station pages, with where NOAA keeps their hourly reports.

Usage: python3 tools/wmo-stations.py [reports.json.gz]   (the SYNOP feed; downloaded when no file is given)
Each row: name, country, lat, lon, elevation (m), time zone, GHCN-Daily ID, first year of hourly
reports, last year in the Integrated Surface Database (ISD), and the GHCNh ID when GHCNh has a file for this year or last."""
import csv, datetime, gzip, io, json, re, sys, urllib.parse, urllib.request
from pathlib import Path

FEED='https://raw.githubusercontent.com/dsmichaud/climate-data/synop-live-v1/reports.json.gz'
ISD='https://www.ncei.noaa.gov/pub/data/noaa/isd-history.csv'
GHCNH='https://www.ncei.noaa.gov/oa/global-historical-climatology-network/'

def get(url):
    with urllib.request.urlopen(url,timeout=90) as r:return r.read()

def number(x):
    try:return float(x)
    except (TypeError,ValueError):return None

def near(lat,lon,a,b):
    # WMO numbers are reused: only accept a record at the same place
    if a is None or b is None:return False
    return abs(lat-a)<.3 and (abs((lon-b+180)%360-180)<.5 or abs(lat)>85)

def files(year):
    out,after=set(),''
    while True:
        url=GHCNH+'?list-type=2&prefix='+urllib.parse.quote(f'hourly/access/by-year/{year}/parquet/')+('&start-after='+urllib.parse.quote(after) if after else '')
        text=get(url).decode()
        keys=re.findall(r'<Key>([^<]*)</Key>',text)
        out.update(k.split('GHCNh_')[1].rsplit('_',1)[0] for k in keys if 'GHCNh_' in k)
        if '<IsTruncated>true' not in text or not keys:return out
        after=keys[-1]

def main():
    raw=Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else get(FEED)
    feed=json.loads(gzip.decompress(raw))['stations']
    isd={}
    for r in csv.DictReader(io.StringIO(get(ISD).decode('utf8','replace'))):
        if r['WBAN']=='99999' and re.fullmatch(r'\d{5}0',r['USAF']):isd[r['USAF'][:5]]=r
    hourly={}
    for r in csv.DictReader(io.StringIO(get(GHCNH+'hourly/doc/ghcnh-station-list.csv').decode('utf8','replace'))):
        if r['WMO_ID']:hourly.setdefault(r['WMO_ID'].zfill(5),[]).append(r)
    year=datetime.date.today().year
    current=files(year)|files(year-1)
    begins={}
    for line in get(GHCNH+'hourly/doc/ghcnh-inventory.txt').decode().splitlines()[1:]:
        station,y=line.split()[:2]
        begins[station]=min(begins.get(station,9999),int(y))
    out={}
    for code,(m,_) in sorted(feed.items()):
        name,country,lat,lon,elev,tz,_icao,ghcn=m[:8]
        i=isd.get(code)
        if i and not near(lat,lon,number(i['LAT']),number(i['LON'])):i=None
        h=next((r['GHCN_ID'] for r in hourly.get(code,[]) if r['GHCN_ID'] in current and near(lat,lon,number(r['LATITUDE']),number(r['LONGITUDE']))),None)
        if not i and not h:continue
        out[code]=[name,country,lat,lon,elev,tz,ghcn,int(i['BEGIN'][:4]) if i else begins.get(h,year-1),int(i['END'][:4]) if i else None,h]
    path=Path(__file__).resolve().parent.parent/'wmo'/'stations.json'
    path.write_text('{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in out.items())+'\n}\n')
    print(len(out),'of',len(feed),'stations;',sum(v[9] is not None for v in out.values()),'with current GHCNh files')

if __name__=='__main__':main()
