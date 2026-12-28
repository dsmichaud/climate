"""Build from years/YYYY.parquet, public/stations.parquet and Station Climate data/KPSM/daily.csv.gz, unzipped, as pease.csv.
Run it together with rank.py in climate-data, which uses the same inputs."""
import json,gzip,duckdb,pathlib
P=pathlib.Path
db=duckdb.connect(config={'threads':3,'memory_limit':'2500MB'})
q=db.execute
assert all(P(f'years/{y}.parquet').exists() for y in range(1991,2026))
q("""create view obs as select id,day,floor((round(tmax_c*10)::int*18+3200)/100)::int hi,
floor((round(tmin_c*10)::int*18+3200)/100)::int lo from 'years/*.parquet'
where not inverted and starts_with(id,'US') and id!='USW00004743'
union all select 'KPSM',day,floor(max_temp_f)::int,floor(min_temp_f)::int from read_csv('pease.csv',nullstr='None')
where year(day) between 1991 and 2025 and not coalesce(max_temp_f<min_temp_f,false)""")
q("""create view s as select id,name,subdivision,lat,lon from 'public/stations.parquet'
union all select 'KPSM','PORTSMOUTH PEASE · IEM','NH',43.0833,-70.8167""")
P('atlasweb/v2').mkdir(parents=True,exist_ok=True)
for col in ['hi','lo']:
 q(f"""create or replace table good as with months as
 (select id,year(day) y,month(day) m,count({col}) n from obs where {col} is not null group by all)
 select id,y from months group by all having count(*)=12 and min(n/day(last_day(make_date(y,m,1))))>=0.9""")
 q(f"""create or replace table h as select obs.id as id,y,{col} t,count(*) n
 from obs join good on obs.id=good.id and year(day)=y
 where {col} is not null group by all""")
 for a,b in [(1991,2020),(1991,2025),(1991,2000),(2016,2025)]:
  rows=q(f"""with g as (select id,count(*) ny from good where y between {a} and {b} group by id having count(*)>=ceil(.8*{b-a+1})),
  f as (select id,t,sum(n) n from h where y between {a} and {b} group by all)
  select id,name,subdivision,lat,lon,ny,sum(n),map(list(t),list(n)) from f join g using(id) join s using(id)
  where lat between -90 and 90 and lon between -180 and 180 group by all order by id""").fetchall()
  data=[[*r[:-1],min(r[-1]),[r[-1].get(i,0) for i in range(min(r[-1]),max(r[-1])+1)]] for r in rows]
  assert all(sum(r[8])==r[6] for r in data)
  raw=json.dumps(data,separators=(',',':')).encode()
  print(col,a,b,len(data),len(raw),next((r[5:7] for r in data if r[0]=='KPSM'),None),flush=True)
  P(f'atlasweb/v2/{col}-{a}-{b}.gzdata').write_bytes(gzip.compress(raw,mtime=0))
