"""Daily extremes ruled out by hourly reports. Run: python3 -m unittest tests/test_screen_daily.py"""
import os, sys, tempfile, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from refresh import clean_reports, read_text, screen_daily, write_text

HEAD = 'station,day,max_temp_f,min_temp_f,precip_in,snow_in,snowd_in'

def hours(day, temps, peak='M'):
    return ''.join(f'PSM,{day} {h:02d}:58,{t},{peak if h == 14 else "M"}\n' for h, t in temps.items())

def run(rows, hourly, filled=()):
    text, changed = screen_daily('\n'.join([HEAD, *rows]) + '\n', [2014], lambda y: 'station,valid,tmpf,peak_wind_gust\n' + hourly, filled=filled)
    return [r.split(',')[2:4] for r in text.splitlines()[1:]], changed

FLAT = {h: 70 for h in range(24)}

class Screen(unittest.TestCase):
    def test_pease_peak_wind_read_as_minimum(self):
        rows, changed = run(['PSM,2014-07-13,87.08,26.96,M,M,M'], hours('2014-07-13', {**FLAT, 5: 66.38, 14: 86.72}, '28.00'))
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

class Filled(unittest.TestCase):
    def test_daily_32_with_nothing_behind_it(self):
        day = 'PSM,1952-06-20,32.0,32.0,0.0,None,None'
        self.assertEqual(run([day], '', {'1952-06-20'})[0], [['None', 'None']])
        self.assertEqual(run([day], '')[0], [['32.0', '32.0']])

    def test_supported_values_stay_and_covered_days_use_the_reports(self):
        d = 'PSM,2005-06-30,87,32.0,M,M,M'
        self.assertEqual(run([d], hours('2005-06-30', {**FLAT, 5: 49, 14: 87}), {'2005-06-30'})[0], [['87', '49.0']])
        self.assertEqual(run([d], hours('2005-06-30', {**FLAT, 5: 32}), {'2005-06-30'})[0][0][1], '32.0')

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
