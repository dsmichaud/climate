"""Daily extremes ruled out by hourly reports. Run: python3 -m unittest tests/test_screen_daily.py"""
import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from refresh import screen_daily

HEAD = 'station,day,max_temp_f,min_temp_f,precip_in,snow_in,snowd_in'

def hours(day, temps, peak='M'):
    return ''.join(f'PSM,{day} {h:02d}:58,{t},{peak if h == 14 else "M"}\n' for h, t in temps.items())

def run(rows, hourly):
    text, changed = screen_daily('\n'.join([HEAD, *rows]) + '\n', [2014], lambda y: 'station,valid,tmpf,peak_wind_gust\n' + hourly)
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

if __name__ == '__main__':
    unittest.main()
