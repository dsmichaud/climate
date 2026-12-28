import datetime, importlib.util, pathlib, unittest

path = pathlib.Path(__file__).resolve().parent.parent / 'tools' / 'station-changes.py'
spec = importlib.util.spec_from_file_location('station_changes', path)
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)


class Build(unittest.TestCase):
    def setUp(self):
        months = range(1938 * 12, 2026 * 12)
        self.measured = {s: {t: 10 + t % 12 for t in months} for s in ('KCON', 'KBOS', 'KPWM')}
        # Concord: +1°C to June 1960, nothing for the next 18 months, then +0.5 to 2000 and 0 since.
        gap = lambda t: 1 if t < 1960 * 12 + 6 else .5 if t < 2000 * 12 else 0
        self.adjusted = {s: dict(v) for s, v in self.measured.items()}
        self.adjusted['KCON'] = {t: v + gap(t) for t, v in self.measured['KCON'].items() if not 1960 * 12 + 6 <= t < 1962 * 12}
        self.result = tool.build(self.adjusted, self.measured, datetime.date(2026, 1, 5))['stations']

    def test_adjustment_by_year_from_the_first_full_year_at_the_airport(self):
        concord = self.result['KCON']
        self.assertEqual(concord['first'], 1942)
        at = lambda y: concord['adj'][y - 1942]
        self.assertEqual([at(1942), at(1960), at(1961), at(1962), at(1999), at(2025)], [1.8, 1.8, None, .9, .9, 0])

    def test_shifts_are_dated_even_after_months_that_were_left_out(self):
        self.assertEqual(self.result['KCON']['shifts'], ['1962-01', '2000-01'])
        self.assertEqual(self.result['KBOS']['shifts'], [])

    def test_region_is_the_average_departure_of_the_neighbors(self):
        region = self.result['KPSM']['region']
        self.assertEqual((region['first'], len(region['anom'])), (1938, 88))
        # Concord ran 1.8 above its 1991–2020 average, which holds nine years at +0.9. The other two did not change.
        self.assertAlmostEqual(region['anom'][1950 - 1938], (1.8 - .27) / 3, places=2)


if __name__ == '__main__':
    unittest.main()
