"""Build a compact annual milestone record per station from local-day summaries."""
import csv, gzip, json, sys
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

DAY = timedelta(days=1)
def read(folder, name):
    path = folder / (name+'.csv')
    if path.exists():
        f = path.open(encoding='utf-8-sig')
    elif path.with_suffix('.csv.gz').exists():
        f = gzip.open(path.with_suffix('.csv.gz'), 'rt', encoding='utf-8-sig')
    else:
        return
    with f:
        for r in csv.DictReader(line for line in f if not line.startswith('#')):
            try:
                d = date.fromisoformat(r.get('day') or r.get('date') or '')
            except ValueError:
                continue
            if d.year >= 1991:
                yield d,r

def value(s, snow=False):
    if snow and s=='T':return 0
    try:x=float(s)
    except (ValueError, TypeError):return None
    if (0<=x<=100 if snow else -90<x<140):return x

def milestone(field, start, end, cutoff, test, last=False):
    if cutoff < start:return [None,'future',0]
    n=(min(cutoff,end)-start).days+1
    gaps=0
    for i in range(n):
        d=start+DAY*(n-1-i if last else i)
        x=field.get(d)
        if x is None:gaps+=1
        elif test(x):
            state='gap' if gaps else 'ongoing' if last and end>cutoff else 'ok'
            return [d.isoformat(),state,gaps,x]
    return [None,'missing' if n==gaps else 'gap' if gaps else 'pending' if cutoff<end else 'none',gaps]

def season(y, cutoff, high, low, snow):
    jan,aug,dec=date(y,1,1),date(y,8,1),date(y,12,31)
    jul=date(y,7,1)
    out={str(t):milestone(high,jan,dec,cutoff,lambda x:x>=t) for t in (60,70,80,90)}
    out['spring']=a=milestone(low,jan,aug-DAY,cutoff,lambda x:x<=32,True)
    out['fall']=b=milestone(low,aug,dec,cutoff,lambda x:x<=32)
    out['lastSnow']=milestone(snow,jan,jul-DAY,cutoff,lambda x:x>=.1,True)
    out['firstSnow']=milestone(snow,jul,dec,cutoff,lambda x:x>=.1)
    if a[0] and b[0]:
        days=(date.fromisoformat(b[0])-date.fromisoformat(a[0])).days-1
        out['span']=[days,'gap' if a[2]+b[2] else 'ok',a[2]+b[2]]
    elif a[1]=='ok' and b[1]=='pending':
        out['span']=[(cutoff-date.fromisoformat(a[0])).days,'ongoing',0]
    else:
        state=next((s for s in ['missing','gap','none','pending','future','ongoing'] if s in (a[1],b[1])),'missing')
        out['span']=[None,'pending' if state=='ongoing' else state,a[2]+b[2]]
    return out

def station(folder, tz):
    cutoff=datetime.now(ZoneInfo(tz)).date()-DAY
    high,low,iem,noaa={},{},{},{}
    for d,r in read(folder,'daily'):
        if d>cutoff:continue
        h,l=value(r.get('max_temp_f')),value(r.get('min_temp_f'))
        if h is not None and l is not None and l>h:continue
        if h is not None:high[d]=h
        if l is not None:low[d]=l
        x=value(r.get('snow_in'),True)
        if x is not None:iem[d]=x
    for d,r in read(folder,'ghcnd'):
        x=value(r.get('snow'),True)
        if x is not None and d<=cutoff:noaa[d]=x
    from collections import Counter
    counts=[Counter(d.year for d in data) for data in (iem,noaa)]
    years={}
    sources={}
    for y in range(1991,cutoff.year+1):
        snow=iem if counts[0][y]>=counts[1][y] else noaa
        sources[y]='IEM' if snow is iem else 'GHCN'
        years[y]=season(y,cutoff,high,low,snow)
    def through(data):return max(data).isoformat() if data else None
    return dict(asof=str(cutoff),snow=sources,high=through(high),low=through(low),
                snowfall=through({d for d in snow if d.year==cutoff.year}),years=years)

if __name__=='__main__':
    root=Path(sys.argv[1])
    stations=json.loads((root/'hourly.json').read_text())['stations']
    for code,meta in stations.items():
        record=station(root/code,meta['tz'])
        (root/code/'seasons.json').write_text(json.dumps(record,separators=(',',':')))
        print(code,record['high'],record['low'],record['snow'][int(record['asof'][:4])],record['snowfall'])
