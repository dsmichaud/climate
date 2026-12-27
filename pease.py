"""Read the 24-hour maximum and minimum from Pease's end-of-day METAR."""
import csv
import datetime as dt
import io
import re

def extremes(text):
    out = {}
    for r in csv.DictReader(io.StringIO(text)):
        stamp = r.get('valid', '')
        report = r.get('metar', '')
        if r.get('station') not in ('PSM', 'KPSM') or not report.startswith('KPSM '):
            continue
        # Midnight EST report, generally issued at 04:55 UTC the following day.
        if not re.fullmatch(r'\d{4}-\d\d-\d\d 04:5\d', stamp):
            continue
        m = re.search(r'(?:^|\s)4([01])(\d{3})([01])(\d{3})(?:\s|$)', report.partition(' RMK ')[2])
        if not m:
            continue
        def temp(i):
            return round(32 + (-1 if m[i]=='1' else 1)*int(m[i+1])*.18, 2)
        hi, lo = temp(1), temp(3)
        date = dt.date.fromisoformat(stamp[:10]) - dt.timedelta(days=1)
        if -90 <= lo <= hi <= 140 and hi-lo <= 70 and date.year >= 2025:
            out[str(date)] = [hi,lo]
    if not out:
        raise ValueError('No valid Pease 24-hour reports')
    return out

