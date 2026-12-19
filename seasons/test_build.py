import unittest
from datetime import date,timedelta
from build import season, value

class Milestones(unittest.TestCase):
    def setUp(self):
        self.d=date(2024,1,1)
        self.days=[self.d+timedelta(days=i) for i in range(366)]
        self.high={d:50 for d in self.days}
        self.low={d:40 for d in self.days}
        self.snow={d:0 for d in self.days}
    def results(self,i=-1):
        return season(2024,self.days[i],self.high,self.low,self.snow)
    def test_windows(self):
        self.high[date(2024,2,29)]=70
        self.low[date(2024,7,31)]=32
        self.low[date(2024,8,1)]=31
        self.snow[date(2024,6,30)]=.1
        self.snow[date(2024,7,1)]=.1
        r=self.results()
        self.assertEqual(r['70'][0],'2024-02-29')
        self.assertEqual(r['80'][1],'none')
        self.assertEqual(r['span'][:2],[0,'ok'])
        self.assertEqual(r['firstSnow'][0],'2024-07-01')
        self.assertEqual(r['lastSnow'][0],'2024-06-30')
        self.assertEqual(value('T',True),0)
    def test_partial(self):
        self.low[self.days[65]]=28
        self.low[self.days[285]]=32
        self.assertEqual(self.results(80)['spring'][1],'ongoing')
        self.assertEqual(self.results(240)['span'][:2],[175,'ongoing'])
        self.assertEqual(self.results(240)['fall'][1],'pending')
        self.assertEqual(self.results()['span'][:2],[219,'ok'])
        del self.low[self.days[200]]
        self.assertEqual(self.results()['span'][1],'gap')
        self.snow.clear()
        self.assertEqual(self.results()['firstSnow'][1],'missing')
    def test_gap(self):
        self.high[self.days[2]]=90
        del self.high[self.days[3]]
        self.assertEqual(self.results()['90'][1],'ok')
        del self.high[self.days[0]]
        self.assertEqual(self.results()['90'][1],'gap')

if __name__=='__main__':unittest.main()
