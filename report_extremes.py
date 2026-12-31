"""Daily highs and lows from the 6-hour and 24-hour groups in the raw reports.

Hourly temperatures miss a peak that falls between them. METARs carry the true ones: "10222 20150" is the highest and
lowest temperature of the last six hours (22.2 and 15.0 C), sent at 00, 06, 12 and 18 UTC, and "402220083" is the high and
low of the day that ends at midnight standard time. Rochester reached 72 on December 6, 2001 while the reports were
interrupted. The daily summaries had 64, the highest hourly reading they saw.

Days run from midnight to midnight standard time, as NOAA's do. Standard library only.
"""
import bisect, csv, datetime as dt, gzip, io, os, re

LIMIT = 15      # degrees F beyond every reading around it: no real group in 202,690 went that far
NEAR = 8        # the same when no hourly report is missing. Of 26 this far or farther at five airports, NOAA did not keep 8
SLACK = 2       # degrees F a reading may pass a group before the two disagree (whole Celsius readings round by almost 1)
METAR = '1996-07'  # U.S. reports changed to this format on July 1, 1996. Earlier ones hold other numbers in these places.
FIELDS = ('valid', 'temp', 'max6', 'min6', 'max24', 'min24')

_SIX = re.compile(r'(?<=\s)1([01]\d{3}) 2([01]\d{3})(?=\s|$)')
_DAY = re.compile(r'(?<=\s)4([01]\d{3})([01]\d{3})(?=\s|$)')
_TEMP = re.compile(r'(?<=\s)T([01]\d{3})(?:[01]\d{3})?(?=\s|$)')
_BODY = re.compile(r'(?<=\s)(M?)(\d\d)/(?:M?\d\d)?(?=\s|$)')


def _tenths(s):
    return -int(s[1:]) if s[0] == '1' else int(s[1:])


def extract(text):
    """Rows of FIELDS from an IEM download with `valid` in UTC and `metar`. Temperatures are tenths of a degree C, or ''.

    The two 6-hour groups count only as a pair. Alone, a repeated peak wind such as 21028 (210 degrees at 28 kt) reads
    as a minimum of -2.8 C."""
    out = []
    for r in csv.DictReader(io.StringIO('\n'.join(l for l in text.splitlines() if l and l[0] != '#'))):
        valid, metar = r.get('valid') or '', r.get('metar') or ''
        body, _, remarks = metar.partition(' RMK')
        t, six, day, whole = _TEMP.search(remarks), _SIX.search(remarks), _DAY.search(remarks), _BODY.search(body)
        temp = _tenths(t[1]) if t else (-10 if whole[1] else 10) * int(whole[2]) if whole else ''
        row = [valid, temp, *((_tenths(six[1]), _tenths(six[2])) if six else ('', '')), *((_tenths(day[1]), _tenths(day[2])) if day else ('', ''))]
        if len(valid) == 16 and valid >= METAR and any(v != '' for v in row[1:]):
            out.append(row)
    return out


def standard_offset(tz):
    """Hours from UTC to the station's standard time, now."""
    from zoneinfo import ZoneInfo
    year = dt.date.today().year
    zone = ZoneInfo(tz)
    offsets = [(lambda t: t.utcoffset() - (t.dst() or dt.timedelta(0)))(dt.datetime(year, m, 1, tzinfo=zone)) for m in (1, 7)]
    return min(offsets).total_seconds() / 3600


def _f(tenths):
    return tenths * .18 + 32


def _settled(rows, leap=25, gap=3):
    """Drop a lone reading beside an interruption that is `leap` or more from the next. Sensors restart at 0.0 C."""
    out = []
    for before, r, after in zip([None, *rows], rows, [*rows[1:], None]):
        near = [n for n in (before, after) if n and abs(n[0] - r[0]) <= gap]
        if len(near) != 1 or abs(near[0][3] - r[3]) < leap:
            out.append(r)
    return out


def daily(rows, offset, believable=lambda rows: rows):
    """({day: [high, low]}, open). Whole degrees F, or None where the groups do not settle one.

    `rows` come from extract, in any order. `offset` is the station's standard time in hours from UTC. `believable`
    drops garbled temperatures (see refresh.py).

    `open` holds (day, 0 or 1) for a high or low still being pushed when the day's last report went out near 11:51 PM.
    The group stops there, so the true extreme can be a little beyond it."""
    seen = {}
    for r in rows:
        try:
            t = dt.datetime.strptime(r[0], '%Y-%m-%d %H:%M')
        except ValueError:
            continue
        hours = t.toordinal() * 24 + t.hour + t.minute / 60 + offset     # standard time, in hours
        seen[hours] = [None if v == '' else _f(int(v)) for v in r[1:6]]
    sent = [(h, int(h // 24), int(h % 24), v[0], False) for h, v in sorted(seen.items()) if v[0] is not None]
    good = _settled(believable(sent))
    times, temps = [r[0] for r in good], [r[3] for r in good]
    garbled = sorted(set(sent) - set(good))

    def between(a, b):
        return temps[bisect.bisect_left(times, a):bisect.bisect_right(times, b)]

    six, whole = {}, {}
    for h, (_, hi6, lo6, hi24, lo24) in seen.items():
        end = round((h - offset) / 6) * 6        # the nominal 00, 06, 12 or 18 UTC this report belongs to
        if hi6 is not None and -.5 <= end - (h - offset) <= .5 and lo6 <= hi6:
            six[end + offset] = (h, hi6, lo6)
        if hi24 is not None and h % 24 >= 22.5 and lo24 <= hi24:      # Sanford's clock ran an hour ahead in some years
            whole[int(h // 24)] = (h, hi24, lo24)

    # Plymouth repeated 10353 20109 for days in 2011. A real pair does not come three times in a row.
    ends = sorted(six)
    stuck = {six[e][1:] for a, b, e in zip(ends, ends[1:], ends[2:]) if e - a == 12 and six[a][1:] == six[b][1:] == six[e][1:] and six[e][1] - six[e][2] >= NEAR}
    six = {e: g for e, g in six.items() if g[1:] not in stuck}
    whole = {d: g for d, g in whole.items() if g[1:] not in stuck}

    def fits(value, sign, a, b):
        """A group must reach every reading in its own hours, and stay near the readings around them."""
        inside, around = between(a, b), between(a - 2, b + 2)
        limit = NEAR if len(inside) >= int(b - a) else LIMIT
        return (bool(around) and all(sign * (t - value) <= SLACK for t in inside) and min(sign * (value - t) for t in around) <= limit
                and not (min(sign * (value - t) for t in around) > SLACK and any(a <= g[0] <= b and abs(g[3] - value) < .6 for g in garbled)))

    out, late = {}, set()
    days = {int(h // 24) for h in seen}
    for d in days:
        start, end = d * 24, d * 24 + 24
        # The windows that touch this day, each (first hour, last hour, group). They end 6 hours apart, near :51.
        first = offset % 6
        windows = [(e - 6, e, six.get(e)) for e in (start + first + 6 * k for k in range(0 if first else 1, 5))]
        pair = []
        for sign, i in ((1, 1), (-1, 2)):
            top = lambda values: max(values, key=lambda v: sign * v)
            readings = between(start, end - .01)
            inner = [(a, b, g[i]) for a, b, g in windows if g and a >= start - .2 and b <= end + .2 and fits(g[i], sign, a - .1, b)]
            value = None
            if d in whole:
                v = whole[d][i]
                early = whole[d][0] % 24 < 23.5
                every = [g[i] for *_, g in windows if g]       # with no gap, nothing goes beyond these. Pease sent one low twice.
                if (fits(v, sign, start + .1, whole[d][0]) and all(sign * (t - v) <= SLACK for t in readings)
                        and all(sign * (g - v) <= .5 for *_, g in inner)
                        and (len(every) < len(windows) or sign * (v - top(every)) <= .5)
                        # An early group also covers the last hour of the day before, so this day must show that it got there.
                        and (not early or any(abs(g - v) <= .5 for *_, g in inner) or any(abs(t - v) <= 1 for t in readings))):
                    value = v
            if value is None and inner:
                best = top([g for *_, g in inner])
                settled = True
                for a, b, g in windows:
                    if not settled:
                        break
                    if (a, b, g and g[i]) in inner:
                        continue
                    if g and sign * (g[i] - best) <= .5:
                        continue        # no more extreme than what this day is known to have reached
                    mine, other = between(max(a, start), min(b, end - .01)), between(a - .2, start - .01) if a < start else between(end, b)
                    if g and a < start - .2 or g and b > end + .2:
                        # The window runs across midnight. Its extreme is this day's if a reading here reaches it, and the
                        # other day's if only that side has one.
                        if mine and abs(g[i] - top(mine)) <= 1:
                            best = g[i]
                        else:
                            settled = bool(mine and other) and abs(g[i] - top(other)) <= 1.5 and sign * (best - top(mine)) >= 3
                    else:
                        # No usable group. The hourly readings must be complete and well short of the day's extreme.
                        settled = bool(mine) and len(mine) >= min(b, end) - max(a, start) - 1 and sign * (best - top(mine)) >= 5
                if settled and all(sign * (t - best) <= SLACK for t in readings):
                    value = best
            if value is not None:
                last, after = between(end - 1.5, end - .01), between(end, end + 1.5)
                if not last or not after or abs(last[-1] - value) <= 2 and sign * (after[0] - value) > -1:
                    late.add((str(dt.date.fromordinal(d)), i - 1))
            pair.append(None if value is None else round(value))
        if None not in pair and not 0 <= pair[0] - pair[1] <= 70:
            pair = [None, None]
        if pair != [None, None]:
            out[str(dt.date.fromordinal(d))] = pair
    return out, late


def stored(path):
    if not os.path.exists(path):
        return []
    with gzip.open(path, 'rt', encoding='utf-8', newline='') as f:
        return list(csv.reader(f))[1:]


def save(path, rows):
    with gzip.open(path + '.tmp', 'wt', encoding='utf-8', newline='') as f:
        csv.writer(f, lineterminator='\n').writerows([FIELDS, *rows])
    os.replace(path + '.tmp', path)


def update(path, first_year, fetch, today=None, years=4, overlap=10):
    """The station's rows, kept in the CSV at `path`. Only days since the last stored one, and `overlap` before it, are
    requested again. `fetch(start, end)` returns IEM's text for reports from one date up to the other."""
    today = today or dt.datetime.now(dt.timezone.utc).date()
    rows = stored(path)
    start = max(dt.date(first_year, 1, 1), dt.date.fromisoformat(METAR + '-01'))
    if rows:
        start = max(start, dt.date.fromisoformat(max(r[0] for r in rows)[:10]) - dt.timedelta(days=overlap))
    end = today + dt.timedelta(days=1)
    while start < end:
        stop = min(end, dt.date(start.year + years, 1, 1))
        text = fetch(start, stop)
        if not text.startswith('station,valid'):
            raise ValueError(f'unexpected answer for {start} to {stop}')
        fresh = extract(text)
        if fresh:      # an empty answer for stored days is a fault at the source, not a correction
            rows = [r for r in rows if r[0] < str(start)] + fresh
        save(path, rows)
        start = stop
    return rows


def merge(data, extremes, late, official, trusted):
    """Put the reports' highs and lows into a CSV of daily summaries. Returns (text, changes, used).

    The report comes first. NOAA's figure from `official` ({day: [high, low]}) fills in where the reports do not settle
    a value, if `trusted(day, field)`, from the first day the station sent these groups. It also finishes a value in
    `late` when it goes up to 3 degrees further. Otherwise the summary stands. `changes` are (day, field, published,
    used, source) and `used` is {day: [high, low]} for the values that rest on reports."""
    lines = data.strip().splitlines()
    head = lines[0].split(',')
    iday, columns = head.index('day'), (head.index('max_temp_f'), head.index('min_temp_f'))
    rows = {f[iday]: f for f in (l.split(',') for l in lines[1:]) if len(f) == len(head)}
    begin = min(extremes, default='9999')
    spare = next(iter(rows.values()), None)
    changes, used = [], {}
    for day in sorted({*rows, *extremes}):
        if day < begin:
            continue
        found, noaa, values = extremes.get(day, [None, None]), official.get(day, [None, None]), []
        for i, (field, sign) in enumerate((('high', 1), ('low', -1))):
            value, source, n = found[i], 'report', noaa[i]
            if n is not None and not trusted(day, field):
                n = None
            if value is None:
                value, source = None if n is None else round(n), 'NOAA'
            elif (day, i) in late and n is not None and 0 < sign * (round(n) - value) <= 3:
                value = round(n)
            values.append((value, source))
        old = rows.get(day)
        numbers = []
        for (value, _), column in zip(values, columns):
            try:
                numbers.append(value if value is not None else float(old[column]))
            except (TypeError, ValueError):
                numbers.append(None)
        if None not in numbers and numbers[0] < numbers[1]:
            values = [(v, s) if s == 'report' else (None, s) for v, s in values]      # a filled value cannot cross the other
        if values[0][0] is None and values[1][0] is None:
            continue
        if old is None:
            old = rows[day] = ['None'] * len(head)
            old[iday] = day
            for i, name in enumerate(head):
                if name in ('station', 'network') and spare:
                    old[i] = spare[i]
        for (value, source), column, field in zip(values, columns, ('high', 'low')):
            if value is None:
                continue
            try:
                same = round(float(old[column])) == value
            except ValueError:
                same = False
            if not same:
                changes.append((day, field, old[column], value, source))
            old[column] = str(value)
        if any(v is not None and s == 'report' for v, s in values):
            used[day] = [v if s == 'report' else None for v, s in values]
    return '\n'.join([lines[0], *(','.join(rows[d]) for d in sorted(rows))]) + '\n', changes, used
