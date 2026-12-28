"""Daily extremes ruled out by hourly reports. Run: python3 -m unittest tests/test_screen_daily.py"""
import os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from refresh import clean_reports, no_gauge, read_text, screen_daily, write_text

HEAD = 'station,day,max_temp_f,min_temp_f,precip_in,snow_in,snowd_in'

def hours(day, temps, peak='M'):
    return ''.join(f'PSM,{day} {h:02d}:58,{t},{peak if h == 14 else "M"}\n' for h, t in temps.items())

def run(rows, hourly, filled=()):
    text, changed = screen_daily('\n'.join([HEAD, *rows]) + '\n', [2014], lambda y: 'station,valid,tmpf,peak_wind_gust\n' + hourly, filled=filled)
    return [r.split(',')[2:4] for r in text.splitlines()[1:]], changed

FLAT = {h: 70 for h in range(24)}

class Screen(unittest.TestCase):
    def test_pease_peak_wind_read_as_minimum(self):
        rows, changed = run(['PSM,2014-07-13,87.08,26.96,M,M,M'], hours('2014-07-13', {**FLAT, 5: 66.38, 13: 80, 14: 86.72}, '28.00'))
        self.assertEqual(rows, [['87.08', '66.38']])
        self.assertEqual(changed, [('2014-07-13', 'low', '26.96', 66.38)])

    def test_extremes_between_reports_stay(self):
        rows, changed = run(['PSM,2014-07-13,82,56,M,M,M'], hours('2014-07-13', FLAT))
        self.assertEqual((rows, changed), ([['82', '56']], []))
        self.assertEqual(run(['PSM,2014-07-13,85,55,M,M,M'], hours('2014-07-13', FLAT))[1], [])   # exactly 15

    def test_smaller_gap_needs_the_wind_code(self):
        day = 'PSM,2014-04-14,40,26.42,M,M,M'; cool = {h: 38.3 for h in range(24)}
        self.assertEqual(len(run([day], hours('2014-04-14', cool, '31.00'))[1]), 1)
        self.assertEqual([c for c in run([day], hours('2014-04-14', cool, '40.00'))[1] if c[1] == 'low'], [])

    def test_front_just_after_midnight_supports_a_low(self):
        self.assertEqual(run(['PSM,2014-07-13,70,45,M,M,M'], hours('2014-07-13', FLAT) + hours('2014-07-14', {0: 46}))[1], [])

    def test_sparse_days_and_missing_values_are_left_alone(self):
        self.assertEqual(run(['PSM,2014-07-13,87,27,M,M,M'], hours('2014-07-13', {h: 70 for h in range(17)}))[1], [])
        self.assertEqual(run(['PSM,2014-07-13,None,None,M,M,M'], hours('2014-07-13', FLAT)), ([['None', 'None']], []))

def reports(day, temps, year=2014, dew=None, weather=None):
    """One reading an hour with dew points and weather codes, run through the daily check."""
    head = 'station,valid,tmpf,dwpf,wxcodes,peak_wind_gust\n'
    return lambda row: screen_daily('\n'.join([HEAD, row]) + '\n', [year], lambda y: head + ''.join(
        f'PSM,{day} {h:02d}:56,{t},{(dew or {}).get(h, "M")},{(weather or {}).get(h, "M")},M\n' for h, t in temps.items()))[1]


class Contradicted(unittest.TestCase):
    """Values that the readings of the day itself rule out."""
    PEASE = dict(enumerate([22.5, 23.4, 22.8, 19.4, 18.9, 17.6, 16.5, 19.4, 21.9, 27.1, 37.4, 37, 38.7, 41.4, 41, 41, 40, 39.6, 38.3, 37.8, 39.6, 39.6, 40.3, 37.6]))

    def test_low_warmer_than_the_readings(self):
        check = reports('2019-01-27', self.PEASE, 2019)
        self.assertEqual(check('PSM,2019-01-27,42.1,37.6,M,M,M'), [('2019-01-27', 'low', '37.6', 16.5)])
        self.assertEqual(check('PSM,2019-01-27,42.1,16.1,M,M,M'), [])   # between readings
        self.assertEqual(check('PSM,2019-01-27,30,16.1,M,M,M'), [('2019-01-27', 'high', '30', 41.4)])

    def test_one_odd_reading_is_not_enough(self):
        self.assertEqual(reports('1977-10-22', {**FLAT, 15: 79}, 1977)('PSM,1977-10-22,71,68,M,M,M'), [])

    def test_hour_after_midnight_belongs_to_the_day_before_in_summer(self):
        self.assertEqual(reports('1964-09-28', {**{h: 60 for h in range(24)}, 0: 69, 1: 63}, 1964)('PSM,1964-09-28,63,58,M,M,M'), [])

    def test_celsius_stored_as_fahrenheit(self):
        day = {**{h: 50 for h in range(24)}, 5: 46, 6: 7, 7: 7, 8: 80, 9: 10, 10: 52, 14: 61}
        self.assertEqual(reports('2026-10-06', day, 2026)('PSM,2026-10-06,7,7,M,M,M'),
                         [('2026-10-06', 'high', '7', 61.0), ('2026-10-06', 'low', '7', 46.0)])

    def test_storm_chill_and_fronts_are_real(self):
        storm = {**{h: 95 for h in range(24)}, 21: 64.4, 22: 82, 23: 81}
        row = 'PHX,2008-08-28,99,64,M,M,M'
        self.assertEqual(reports('2008-08-28', storm, 2008, weather={21: '+RA FG'})(row), [])
        self.assertEqual(reports('2008-08-28', storm, 2008)(row), [('2008-08-28', 'low', '64', 81.0)])
        front = {h: 60 if h < 10 else 30 for h in range(24)}
        self.assertEqual(reports('2008-11-28', front, 2008)('PSM,2008-11-28,61,29,M,M,M'), [])

    def test_a_single_cold_hour_on_a_dry_night_is_real(self):
        self.assertEqual(reports('2013-12-02', {**{h: 47 for h in range(24)}, 6: 33}, 2013)('DEN,2013-12-02,47,33,M,M,M'), [])

    def test_lone_garbled_high_on_a_day_with_few_reports(self):
        day = {h: 70 + h for h in range(5, 15)} | {15: 100.4, 16: 84.2, 17: 82.4, 18: 73, 19: 68, 20: 62, 21: 60}
        self.assertEqual(reports('1996-08-31', day, 1996)('LEB,1996-08-31,100.4,48.2,M,M,M'), [('1996-08-31', 'high', '100.4', 84.2)])

    def test_temperature_below_its_dew_point(self):
        day = {**{h: 50 for h in range(24)}, 8: 35, 9: 35}
        self.assertEqual(reports('2026-09-19', day, 2026, dew={8: 41, 9: 41})('MHT,2026-09-19,63,46,M,M,M'), [])


class PartDay(unittest.TestCase):
    def test_low_from_daytime_reports_goes(self):
        day = hours('2014-07-13', {h: 60 + h for h in range(9, 18)})
        rows, changed = run(['PSM,2014-07-13,77,69,M,M,M'], day)
        self.assertEqual((rows, changed), ([['77', 'None']], [('2014-07-13', 'low', '69', None)]))
        self.assertEqual(run(['PSM,2014-07-13,77,58,M,M,M'], day)[1], [])   # from somewhere other than these reports

    def test_high_from_night_reports_goes(self):
        night = hours('2014-07-13', {h: 60 for h in range(0, 10)})
        self.assertEqual(run(['PSM,2014-07-13,60,60,M,M,M'], night)[0], [['None', '60']])

    def test_a_dawn_and_an_afternoon_report_are_enough(self):
        self.assertEqual(run(['PSM,2014-07-13,80,55,M,M,M'], hours('2014-07-13', {6: 55, 14: 80}))[1], [])


class Gauge(unittest.TestCase):
    @staticmethod
    def days(year, wet):
        import datetime as dt
        return [(str(dt.date(year, 1, 1) + dt.timedelta(days=i)), '0.2' if i % 365 in wet else '0.0') for i in range(365)]

    def test_years_of_zeros_are_not_dry_years(self):
        normal = set(range(0, 365, 4))
        rows = self.days(1969, normal) + self.days(1971, set()) + self.days(1973, {20, 120, 220, 320}) + self.days(1975, normal)
        self.assertEqual({d[:4] for d in no_gauge(rows)}, {'1971', '1973'})
        self.assertNotIn('1973-01-21', no_gauge(rows))   # a reported amount stays

    def test_desert_dry_spell_stays(self):
        self.assertEqual(no_gauge(self.days(1972, set(range(0, 40, 2)) | set(range(200, 230, 2)))), set())

    def test_blanks_reach_the_file(self):
        rows = [f'PSM,{d},M,M,{p},M,M' for d, p in self.days(1969, set(range(0, 365, 4))) + self.days(1971, set())]
        text, changed = screen_daily('\n'.join([HEAD, *rows]) + '\n', [], lambda y: '')
        self.assertEqual({r.split(',')[4] for r in text.splitlines() if ',1971-' in r}, {'None'})
        self.assertEqual((len(changed), changed[0]), (365, ('1971-01-01', 'precip', '0.0', None)))


class Filled(unittest.TestCase):
    def test_daily_32_with_nothing_behind_it(self):
        day = 'PSM,1952-06-20,32.0,32.0,0.0,None,None'
        self.assertEqual(run([day], '', {'1952-06-20'})[0], [['None', 'None']])
        self.assertEqual(run([day], '')[0], [['32.0', '32.0']])

    def test_supported_values_stay_and_covered_days_use_the_reports(self):
        d = 'PSM,2005-06-30,87,32.0,M,M,M'
        self.assertEqual(run([d], hours('2005-06-30', {**FLAT, 4: 55, 5: 49, 13: 80, 14: 87}), {'2005-06-30'})[0], [['87', '49.0']])
        cold = 'PSM,2005-03-30,40,32.0,M,M,M'
        self.assertEqual(run([cold], hours('2005-03-30', {**{h: 40 for h in range(24)}, 4: 34, 5: 32}), {'2005-03-30'})[0][0][1], '32.0')

    def test_stored_years_are_cleaned_once_and_logged(self):
        head = 'station,valid,tmpf,dwpf,vsby\n'
        rows = ''.join(f'PSM,1952-06-{d} {h:02d}:00,' + ('32.00,32.00' if (d, h) == (20, 14) else 'M,M') + ',25.00\n' for d in (19, 20, 21) for h in (9, 12, 14))
        with tempfile.TemporaryDirectory() as sdir:
            path = os.path.join(sdir, '1952.csv')
            write_text(path, head + rows)
            expect = [('1952-06-20 14:00', 'tmpf', '32.00')]
            self.assertEqual(clean_reports(sdir, [1952], [1952], []), expect)
            self.assertIn('1952-06-20 14:00,M,32.00', read_text(path))
            self.assertEqual(clean_reports(sdir, [1952], [], []), expect)       # checked again: the log is kept
            self.assertEqual(clean_reports(sdir, [1952], [], [1952]), expect)   # already checked
            write_text(path, head + rows.replace('32.00,32.00', 'M,M'))
            self.assertEqual(clean_reports(sdir, [1952], [1952], [1952]), [])   # a new download replaces the log


if __name__ == '__main__':
    unittest.main()
