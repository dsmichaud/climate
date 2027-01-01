"""canada/build.py: false hours are taken out, the nearest working gauge serves each month, and old and new daily records join."""
import sys
from datetime import date
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'canada'))
import build as B
import stations as S

day = lambda d: int((np.datetime64(d, 'h') - B.T0).astype(int)) + 7     # the first hour of Environment Canada's day
N = day('2010-04-01')
ref = {str(np.datetime64('2010-01-01') + np.timedelta64(k, 'D')): 0 for k in range(90)}


def gauge(**at):
    mm = np.full(N, B.NONE, 'i2')
    mm[day('2010-01-01'):] = 0
    return mm


# a false hour in a wet day goes, and the hours around it stay
mm, r = gauge(), dict(ref)
a = day('2010-01-10')
mm[a + 3:a + 6] = [20, 9986, 31]
r['2010-01-10'] = 51
out, taken = B.screen(mm, r)
assert out[a + 3] == 20 and out[a + 4] == B.NONE and out[a + 5] == 31, out[a + 3:a + 6]
assert [t[3] for t in taken] == ['hour'] and mm[a + 4] == 9986
# a cloudburst that the official total confirms stays; the same hour on an official dry day does not
for total, kept in ((612, 600), (0, B.NONE)):
    mm, r = gauge(), dict(ref)
    mm[a + 3], r['2010-01-10'] = 600, total
    assert B.screen(mm, r)[0][a + 3] == kept
# a day far too wet or too dry goes whole; an unknown total changes nothing
mm, r = gauge(), dict(ref)
mm[a:a + 24] = 20
assert (B.screen(mm, r)[0][a:a + 24] == B.NONE).all()
mm, r = gauge(), dict(ref)
r['2010-01-10'] = 200
assert (B.screen(mm, r)[0][a:a + 24] == B.NONE).all()
mm = gauge()
mm[a:a + 24] = 20
assert (B.screen(mm, {})[0][a:a + 24] == 20).all()
# a gauge that kept failing loses the month, and only that month
mm = gauge()
mm[a:a + 11] = 2000
out, taken = B.screen(mm, {})
assert (out[day('2010-01-01'):day('2010-02-01')] == B.NONE).all() and out[day('2010-02-01')] == 0
assert taken[-1][0] == '2010-01' and taken[-1][3] == 'month'

# with no official total, a winter hour over 25 mm goes and a summer one up to 50 mm stays
mm = np.full(day('2010-09-01'), B.NONE, 'i2')
mm[day('2010-01-01'):] = 0
mm[a + 3], mm[day('2010-07-10') + 3], mm[day('2010-07-11') + 3] = 300, 450, 600
out = B.screen(mm, {})[0]
assert (out[a + 3], out[day('2010-07-10') + 3], out[day('2010-07-11') + 3]) == (B.NONE, 450, B.NONE)
# a gauge that sent nothing but zeros through a wet month loses it; one that read half of the year loses the year
r = {k: 0 for k in ref}
r.update({f'2010-01-{d:02}': 50 for d in range(10, 13)})
out, taken = B.screen(gauge(), r)
assert [t[3] for t in taken] == ['month'] and (out[day('2010-01-01'):day('2010-02-01')] == B.NONE).all() and out[day('2010-02-01')] == 0
mm, r = gauge(), {k: 30 for k in ref}
for k in r:
    mm[day(k) + 5] = 16
out, taken = B.screen(mm, r)
assert [t[3] for t in taken] == ['year'] and (out[day('2010-01-01'):] == B.NONE).all(), taken

# the same when only another record at the airport shows it, but not when the gauge has more
for total, n in ((30, 1), (5, 0)):
    c = mm.copy()
    assert len(B.low(c, {k: total for k in ref})) == n and (c == B.NONE).all() == bool(n)

# a gauge still short in the last two years of the other record is not used after it
c = np.full(day('2013-01-01'), 1, 'i2')
c[:day('2008-01-01')] = B.NONE
two = {str(np.datetime64('2009-01-01') + np.timedelta64(k, 'D')): 60 for k in range(730)}
out = B.low(c, two)
assert [t[3] for t in out] == ['year', 'year', 'since'] and c[day('2008-06-01')] == 1 and (c[day('2009-01-01'):] == B.NONE).all(), out

# splice: the nearest gauge with four hours in five, month by month
near, far = gauge(), gauge()
near[day('2010-02-01') - 7:day('2010-03-01') - 7] = B.NONE
far[:] = 5
out, spans = B.splice([near, far], N)
assert [s[2] for s in spans] == [1, 0, 1, 0], spans
assert out[day('2010-01-15')] == 0 and out[day('2010-02-15')] == 5 and out[day('2009-06-01')] == 5
# a new month stays with the gauge that served the last one while it reports
end = day('2010-03-02')
out, spans = B.splice([near[:end], far[:end]], end)
assert spans[-1][2] == 1, spans

# join: a month comes whole from one record
old = dict(tmax={f'2012-07-{d:02}': 200 for d in range(1, 32)})
new = dict(tmax={**{f'2012-07-{d:02}': 250 for d in range(20, 32)}, **{f'2012-08-{d:02}': 260 for d in range(1, 32)}})
j = B.join([new, old], '2000-01-01', '2012-08-31')['tmax']
assert len(j) == 62 and {v for k, v in j.items() if k < '2012-08'} == {200} and j['2012-08-05'] == 260
assert B.join([new, old], '2012-07-15', '2012-08-31')['tmax'].keys() == {k for k in j if k >= '2012-07-15'}

# packing
mm = np.array([B.NONE, 0, 3, B.NONE, B.NONE, 0, 12, B.NONE], 'i2')
assert B.pack_hours(mm) == dict(t0=int(B.T0.astype('M8[s]').astype(int)) + 3600, n=6, wet=[1, 3, 4, 12], none=[[2, 2]])
assert B.pack_days(dict(tmax={'2020-01-01': 5, '2020-01-03': -7}, tmin={}, prcp={'2020-01-02': -1}, snow={}, snwd={})) == dict(first='2020-01-01', tmax=[5, None, -7], prcp=[None, -1, None])
# which years are read again
assert B.due('x', 2020, None, date(2026, 1, 1)) and not B.due('x', 2020, '2021-03-02', date(2026, 1, 1)) and B.due('x', 2020, '2021-02-01', date(2026, 1, 1))
assert not B.due('x', 2026, '2026-06-01', date(2026, 6, 5)) and B.due('x', 2026, '2026-06-01', date(2026, 6, 12))
assert abs(S.degrees(510633000) - 51.1092) < .001 and abs(S.degrees(-1140000000) + 114) < 1e-6
print('PASS: Canadian rain and snow build.')
