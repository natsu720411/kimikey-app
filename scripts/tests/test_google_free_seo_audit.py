import unittest
from unittest.mock import patch
from urllib.error import HTTPError
from io import BytesIO
from datetime import date
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from google_free_seo_audit import windows, totals, indexed, candidates, ga_rows, render, api
class TestAudit(unittest.TestCase):
    def test_windows(self):
        current,previous=windows(date(2026,11,24))
        self.assertEqual(tuple(map(str,current)),("2026-10-25","2026-11-21"))
        self.assertEqual(tuple(map(str,previous)),("2026-09-27","2026-10-24"))
    def test_empty_data(self):
        self.assertEqual(totals({})["clicks"],0)
        self.assertEqual(indexed({}),{})
    def test_small_impressions_excluded(self):
        current={("small",):dict(clicks=0,impressions=15,ctr=0,position=9),
                 ("real",):dict(clicks=0,impressions=100,ctr=0,position=11)}
        self.assertEqual(len(candidates(current,{})),1)
        self.assertEqual(candidates(current,{})[0][0],("real",))
    def test_ga4_event_rows(self):
        response={"dimensionHeaders":[{"name":"eventName"}],"rows":[{"dimensionValues":[{"value":"vocal_measurement_start"}],"metricValues":[{"value":"4"}]}]}
        self.assertEqual(ga_rows(response)[0]["eventCount"],4)
    def test_http_403_reports_the_failing_google_service_without_leaking_credentials(self):
        payload=b'{"error":{"code":403,"status":"PERMISSION_DENIED"}}'
        for url,label in (
            ("https://www.googleapis.com/webmasters/v3/sites/example/searchAnalytics/query","Search Console"),
            ("https://analyticsdata.googleapis.com/v1beta/properties/123:runReport","GA4 Data API")
        ):
            with self.subTest(service=label):
                error=HTTPError(url,403,"Forbidden",{},BytesIO(payload))
                with patch('google_free_seo_audit.urlopen',side_effect=error):
                    with self.assertRaises(RuntimeError) as context:
                        api(url,{},"DO_NOT_DISPLAY_SECRET_TOKEN")
                self.assertIn(label,str(context.exception))
                self.assertIn("403",str(context.exception))
                self.assertIn("PERMISSION_DENIED",str(context.exception))
                self.assertNotIn("DO_NOT_DISPLAY_SECRET_TOKEN",str(context.exception))
    def test_ga4_403_does_not_hide_search_console_results(self):
        periods=windows(date(2026,11,24))
        site=dict(clicks=3,impressions=100,ctr=.03,position=19)
        output=render(*periods,(site,site),{"クエリ":({}, {})},None,"GA4 Data API HTTP 403（コード: PERMISSION_DENIED）")
        self.assertIn("Search Consoleの集計は取得済み",output)
        self.assertIn("GA4 Data API HTTP 403",output)
        self.assertIn("100",output)
        self.assertNotIn("GA4\\n未設定",output)
    def test_render(self):
        periods=windows(date(2026,11,24))
        zeros=dict(clicks=0,impressions=0,ctr=0,position=0)
        out=render(*periods,(zeros,zeros),{"クエリ":({},{})})
        self.assertIn("2026-11-21",out)
        self.assertIn("読み取り専用",out)
    def test_machine_readable_opportunity_feed(self):
        from google_free_seo_audit import opportunity_feed
        periods=windows(date(2026,12,1))
        totals_data={"clicks":1,"impressions":100,"ctr":.01,"position":8}
        current={("絆の奇跡 音域","https://kimikey-app.vercel.app/artists/sample/"):
            {"clicks":0,"impressions":95,"ctr":0,"position":9}}
        previous={("絆の奇跡 音域","https://kimikey-app.vercel.app/artists/sample/"):
            {"clicks":1,"impressions":20,"ctr":.05,"position":12}}
        report=opportunity_feed(*periods,(totals_data,totals_data),{"クエリ×ページ":(current,previous)})
        self.assertIn("Google Search Console official API",report["dataSource"])
        self.assertEqual(report["opportunities"][0]["kind"],"query_page")
        self.assertEqual(report["opportunities"][0]["impressions"],95)
        self.assertEqual(report["opportunities"][0]["previousImpressions"],20)
        self.assertEqual(report["opportunities"][0]["reason"],"低CTR")

    def test_seo_anomaly_thresholds_ignore_small_samples(self):
        from google_free_seo_audit import detect_seo_anomalies
        now={"impressions":180,"clicks":2,"ctr":.01,"position":12}
        prev={"impressions":240,"clicks":4,"ctr":.02,"position":9}
        self.assertEqual(detect_seo_anomalies((now,prev),{}),[])
    def test_seo_anomaly_large_page_decline_is_reported(self):
        from google_free_seo_audit import detect_seo_anomalies
        now={"impressions":600,"clicks":4,"ctr":.006,"position":12}
        prev={"impressions":1000,"clicks":14,"ctr":.014,"position":8}
        data={"ページ":({("https://kimikey-app.vercel.app/songs/example/",):dict(impressions=45,clicks=0,ctr=0,position=10)},
                        {("https://kimikey-app.vercel.app/songs/example/",):dict(impressions=120,clicks=1,ctr=.008,position=9)})}
        alerts=detect_seo_anomalies((now,prev),data)
        self.assertTrue(any(a["metric"]=="impressions" and a["scope"]=="site" for a in alerts))
        self.assertTrue(any(a["scope"]=="page" for a in alerts))

    def test_ga4_event_names_include_manual_range_practice_and_missed_search(self):
        from google_free_seo_audit import EVENTS
        self.assertIn("song_search_no_results",EVENTS)
        self.assertIn("manual_range_saved",EVENTS)
        self.assertIn("pitch_challenge_day_complete",EVENTS)

if __name__=="__main__":unittest.main()
