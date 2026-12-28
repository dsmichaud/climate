"""Highs and lows from the 6-hour and 24-hour METAR groups. Run: python3 -m unittest tests/test_report_extremes.py"""
import datetime as dt, os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from refresh import believable, official_extremes
from report_extremes import METAR, daily, extract, merge, standard_offset, stored, update


def code(c):
    return f'{"1" if c < 0 else "0"}{abs(round(c * 10)):03d}'


def report(utc, temp, *groups):
    return f'DAW,{utc},KDAW {utc[8:10]}{utc[11:13]}{utc[14:]}Z AUTO 00000KT 10SM CLR 10/08 A3006 RMK AO2 SLP177' + (f' T{code(temp)}0078' if temp is not None else '') + ''.join(' ' + g for g in groups)


def six(hi, lo):
    return f'1{code(hi)} 2{code(lo)}'


def day(temps, groups, start='2014-07-13', minute=51, **drop):
    """Reports from 11:51 PM Eastern standard time the evening before. `temps` maps hours since then to Celsius."""
    t0 = dt.datetime.fromisoformat(start) + dt.timedelta(hours=4, minutes=minute)
    lines = [report((t0 + dt.timedelta(hours=h)).strftime('%Y-%m-%d %H:%M'), t, *groups.get(h, [])) for h, t in temps.items()]
    return daily(extract('station,valid,metar\n' + '\n'.join(lines) + '\n'), -5, believable)


FLAT = {h: 20 for h in range(27)}
# 6-hour groups come 1, 7, 13, 19 and 25 hours after the first report, and the day's own group after 24.
CALM = {1: [six(20, 20)], 7: [six(20, 20)], 13: [six(20, 20)], 19: [six(20, 20)], 25: [six(20, 20)]}


class Groups(unittest.TestCase):
    def test_rochester_during_an_outage(self):
        # December 6, 2001: no reports from 5:51 AM to 3:51 PM, and 72 in the groups after them.
        text = 'station,valid,metar\n' + '\n'.join([
            report('2001-12-06 04:51', 11.7), report('2001-12-06 05:51', 10, '10128 20100', '58030'), report('2001-12-06 06:51', 8.9), report('2001-12-06 07:51', 9.4),
            report('2001-12-06 08:51', 8.9, '58024'), report('2001-12-06 09:51', 8.9), report('2001-12-06 21:51', 17.8), report('2001-12-06 22:51', 16.1),
            report('2001-12-06 23:51', 15, '10222 20150', '51008'), report('2001-12-07 00:51', 13.9), report('2001-12-07 01:51', 13.3), report('2001-12-07 02:51', 12.8),
            report('2001-12-07 03:51', 11.7), report('2001-12-07 04:51', 11.1, '402220083'), report('2001-12-07 05:51', 9.4, '10150 20094')]) + '\n'
        self.assertEqual(daily(extract(text), -5)[0]['2001-12-06'], [72, 47])

    def test_peak_between_hourly_reports(self):
        self.assertEqual(day(FLAT, {**CALM, 19: [six(23.3, 20)]})[0]['2014-07-13'], [74, 68])
        self.assertEqual(day(FLAT, {**CALM, 19: [six(23.3, 20)], 24: ['402330200']})[0]['2014-07-13'], [74, 68])

    def test_repeated_peak_wind_is_not_a_minimum(self):
        self.assertEqual(day(FLAT, {**CALM, 13: ['21028'], 24: ['402000200']})[0]['2014-07-13'], [68, 68])
        self.assertEqual(extract('station,valid,metar\n' + report('2014-07-13 17:58', 30.4, '21028'))[0][2:4], ['', ''])

    def test_window_across_midnight(self):
        # Warm at 11 PM the evening before, so the first group's high is that day's.
        warm = {**FLAT, 0: 27, **{h: 25 for h in range(14, 20)}}
        self.assertEqual(day(warm, {**CALM, 1: [six(27.2, 20)], 19: [six(25.6, 20)]})[0]['2014-07-13'], [78, 68])
        # Coldest at the 11:51 PM report: the last group holds this day's low, or one a little below it.
        cooling = {**FLAT, 22: 16, 23: 14, 24: 12, 25: 11, 26: 10}
        out, late = day(cooling, {**CALM, 25: [six(20, 11)], 24: ['402000117']})
        self.assertEqual(out['2014-07-13'], [68, 53])
        self.assertIn(('2014-07-13', 1), late)
        # Reached by neither side: left to NOAA.
        self.assertIsNone(day(FLAT, {**CALM, 25: [six(24, 20)]})[0]['2014-07-13'][0])

    def test_missing_group_needs_readings_well_short_of_the_extreme(self):
        warm = {**FLAT, **{h: 28 for h in range(14, 20)}}
        groups = {**CALM, 13: [six(20, 20)], 19: [six(29, 20)]}
        self.assertEqual(day(warm, {h: g for h, g in groups.items() if h != 7})[0]['2014-07-13'][0], 84)
        self.assertIsNone(day(FLAT, {h: g for h, g in CALM.items() if h != 13}).__getitem__(0).get('2014-07-13'))

    def test_day_group_that_the_six_hour_groups_rule_out(self):
        # Portland, May 29, 2020: 46 in the day's group, never below 64 in the others.
        self.assertEqual(day(FLAT, {**CALM, 24: ['402000178']})[0]['2014-07-13'], [68, 68])

    def test_group_far_beyond_complete_readings(self):
        self.assertIsNone(day(FLAT, {**CALM, 19: [six(25, 20)]})[0]['2014-07-13'][0])   # 9 degrees above every hour
        self.assertEqual(day(FLAT, {**CALM, 19: [six(24, 20)]})[0]['2014-07-13'][0], 75)

    def test_pair_that_never_changes(self):
        # Plymouth sent 35.3 and 10.9 for days in 2011.
        stuck = {h: ['10353 20109'] for h in (1, 7, 13, 19, 25)}
        self.assertNotIn('2014-07-13', day({h: 20 + 8 * (12 < h < 20) for h in range(27)}, {**stuck, 24: ['403530109']})[0])

    def test_reading_after_a_restart(self):
        # Concord, June 30, 2005: 0.0 C, then 80 F, and a day's low of 0.0 C.
        temps = {11: 0, **{h: 27 for h in range(12, 27)}}
        self.assertIsNone(day(temps, {19: [six(28, 24)], 24: ['402800000'], 25: [six(27, 27)]})[0].get('2014-07-13', [0, None])[1])

    def test_whole_celsius_reports(self):
        rows = extract('station,valid,metar\nSFM,2001-07-10 17:55,KSFM 101755Z AUTO 12003KT 9SM CLR M04/M05 A2963 RMK AO1 10240 20190 57014\n')
        self.assertEqual(rows, [['2001-07-10 17:55', -40, 240, 190, '', '']])

    def test_reports_before_the_metar_format_are_left_out(self):
        self.assertEqual(extract('station,valid,metar\n' + report('1996-03-05 18:00', -5, '10023 20018')), [])
        self.assertEqual(METAR, '1996-07')

    def test_other_time_zones(self):
        self.assertEqual([standard_offset(z) for z in ('America/New_York', 'America/Phoenix', 'America/Boise', 'America/Chicago')], [-5, -7, -7, -6])


HEAD = 'station,day,max_temp_f,min_temp_f,precip_in,snow_in,snowd_in,network'
ROW = 'DAW,{},{},{},0.1,None,None,NH_ASOS'


class Merge(unittest.TestCase):
    def run_merge(self, rows, extremes, late=(), official={}, trusted=lambda day, field: True):
        text, changes, used = merge('\n'.join([HEAD, *(ROW.format(*r) for r in rows)]) + '\n', extremes, set(late), official, trusted)
        return {f[1]: f[2:4] for f in (l.split(',') for l in text.splitlines()[1:])}, changes, used

    def test_report_then_noaa_then_summary(self):
        rows = [('2001-12-05', 50, 40), ('2001-12-06', '64.0', '48.0'), ('2001-12-07', 53, 41), ('2001-12-08', 45, 30)]
        out, changes, used = self.run_merge(rows, {'2001-12-06': [72, 47], '2001-12-08': [None, 28]}, official={
            '2001-12-05': [55, 35], '2001-12-06': [70, 45], '2001-12-07': [54, 37.9], '2001-12-08': [None, 26]})
        self.assertEqual(out, {'2001-12-05': ['50', '40'], '2001-12-06': ['72', '47'], '2001-12-07': ['54', '38'], '2001-12-08': ['45', '28']})
        self.assertEqual(changes[0], ('2001-12-06', 'high', '64.0', 72, 'report'))
        self.assertEqual([c[-1] for c in changes], ['report', 'report', 'NOAA', 'NOAA', 'report'])
        self.assertEqual(used, {'2001-12-06': [72, 47], '2001-12-08': [None, 28]})

    def test_noaa_finishes_the_last_minutes(self):
        rows, noaa = [('2001-12-06', 64, 48)], {'2001-12-06': [73, 45]}
        self.assertEqual(self.run_merge(rows, {'2001-12-06': [72, 47]}, [('2001-12-06', 1)], noaa)[0]['2001-12-06'], ['72', '45'])
        self.assertEqual(self.run_merge(rows, {'2001-12-06': [72, 47]}, [('2001-12-06', 1)], {'2001-12-06': [73, 40]})[0]['2001-12-06'], ['72', '47'])

    def test_noaa_value_the_readings_rule_out(self):
        rows, extremes = [('2001-12-06', 64, 48), ('2001-12-07', 53, 41)], {'2001-12-06': [72, 47]}
        self.assertEqual(self.run_merge(rows, extremes, official={'2001-12-07': [54, -58]}, trusted=lambda d, f: f != 'low')[0]['2001-12-07'], ['54', '41'])

    def test_day_the_summaries_lack(self):
        out, _, _ = self.run_merge([('2001-12-06', 72, 47)], {'2001-12-06': [72, 47], '2001-12-09': [40, 30]})
        self.assertEqual(out['2001-12-09'], ['40', '30'])

    def test_noaa_values_from_hourly_readings_are_left_out(self):
        text = 'date,tmax,tmin,prcp,snow,snwd,tmax_origin,tmin_origin\n2025-12-14,30.0,24.1,,,,,H\n1990-01-01,1,0,,,,,\n'
        self.assertEqual(official_extremes(text, '1996-07-01'), {'2025-12-14': [30.0, None]})


class Update(unittest.TestCase):
    def test_only_recent_days_are_asked_for_again(self):
        asked = []
        def fetch(a, b):
            asked.append((str(a), str(b)))
            return 'station,valid,metar\n' + (report(f'{a} 05:51', 1, six(2, 0)) if a.year != 2008 else '')
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, 'KDAW.csv.gz')
            update(path, 2000, fetch, today=dt.date(2010, 6, 1))
            self.assertEqual(asked, [('2000-01-01', '2004-01-01'), ('2004-01-01', '2008-01-01'), ('2008-01-01', '2010-06-02')])
            self.assertEqual([r[0] for r in stored(path)], ['2000-01-01 05:51', '2004-01-01 05:51'])
            asked.clear()
            update(path, 2000, lambda a, b: asked.append((str(a), str(b))) or 'station,valid,metar\n', today=dt.date(2004, 1, 5))
            self.assertEqual(asked, [('2003-12-22', '2004-01-06')])
            self.assertEqual(len(stored(path)), 2)      # an empty answer keeps what is stored
            with self.assertRaises(ValueError):
                update(path, 2000, lambda a, b: 'busy', today=dt.date(2004, 1, 5))


if __name__ == '__main__':
    unittest.main()
