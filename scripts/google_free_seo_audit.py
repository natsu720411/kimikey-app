"""Weekly read-only official Google Search Console / GA4 audit for Kimikey."""
import json, os, sys
from datetime import datetime, timedelta, date
from pathlib import Path
from collections import defaultdict
from urllib.parse import quote
from urllib.request import Request as HttpRequest, urlopen
from urllib.error import HTTPError, URLError
from zoneinfo import ZoneInfo

SITE="https://kimikey-app.vercel.app/"
HOST="kimikey-app.vercel.app"
EVENTS=("song_search_results_view","song_selected","song_search_no_results","hero_song_search","manual_range_saved","pitch_challenge_day_complete","song_range_requested","karaoke_setlist_add","pitch_practice_start","vocal_measurement_start","vocal_measurement_complete","quick_measurement_complete","karaoke_note_saved","saved_song_reopened","returning_saved_context","result_to_song_search","result_to_recommendations","seo_intent_cta_click")
TOOLS={"/":"音域測定・曲検索"}
def windows(today=None):
    today=today or datetime.now(ZoneInfo("Asia/Tokyo")).date()
    end=today-timedelta(days=3)
    start=end-timedelta(days=27)
    prev_end=start-timedelta(days=1)
    return ((start,end),(prev_end-timedelta(days=27),prev_end))
def number(x):
    try:return float(x)
    except (ValueError,TypeError):return 0.
def totals(response):
    rows=response.get("rows") or []
    r=rows[0] if rows else {}
    return {k:number(r.get(k)) for k in ("clicks","impressions","ctr","position")}
def indexed(response):
    return {tuple(map(str,row.get("keys") or [])):{k:number(row.get(k)) for k in ("clicks","impressions","ctr","position")}
            for row in response.get("rows") or [] if row.get("keys")}
def candidates(current, previous):
    out=[]
    for keys,now in current.items():
        before=previous.get(keys,{"impressions":0})
        impr=now["impressions"];pos=now["position"]
        if impr<60 or not 5<=pos<=20:continue
        increase=impr-before["impressions"]>=30 and impr>=1.5*max(1,before["impressions"])
        low_ctr=now["ctr"]*100<(2 if pos<=10 else 1)
        if increase or low_ctr:out.append((keys,now,before,"低CTR" if low_ctr else "表示増加"))
    return sorted(out,key=lambda x:-x[1]["impressions"])[:8]
def table(headers, rows):
    return "| "+" | ".join(headers)+" |\n| "+" | ".join(["---"]*len(headers))+" |\n"+"\n".join("| "+" | ".join(map(str,r))+" |" for r in rows)+"\n"
def overview(current,previous):
    return table(["指標","直近28日","前28日"],[
        ["クリック数",round(current["clicks"]),round(previous["clicks"])],
        ["表示回数",round(current["impressions"]),round(previous["impressions"])],
        ["CTR",f'{current["ctr"]*100:.2f}%',f'{previous["ctr"]*100:.2f}%'],
        ["平均掲載順位",f'{current["position"]:.1f}',f'{previous["position"]:.1f}']])
def report_top(current,previous):
    if not current:return "この期間の表示データはありません。\n"
    rows=[]
    for key,val in sorted(current.items(),key=lambda x:-x[1]["impressions"])[:8]:
        before=previous.get(key,{"impressions":0})
        rows.append([" × ".join(key).replace("|","/"),int(val["clicks"]),int(val["impressions"]),int(before["impressions"]),f'{val["ctr"]*100:.1f}%',f'{val["position"]:.1f}'])
    return table(["対象","クリック","直近表示","前期表示","CTR","平均順位"],rows)
def report_candidates(current,previous):
    hits=candidates(current,previous)
    if not hits:return "基準（表示60回以上・平均順位5〜20位・低CTRまたは表示増加）を満たす候補なし。\n"
    return table(["候補","表示","CTR","順位","理由"],[
       [" × ".join(keys).replace("|","/"),int(val["impressions"]),f'{val["ctr"]*100:.1f}%',f'{val["position"]:.1f}',why] for keys,val,old,why in hits])
def api(url,body,token):
    request=HttpRequest(url,data=json.dumps(body).encode(),method="POST",headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"})
    try:
        with urlopen(request,timeout=45) as r:return json.load(r)
    except HTTPError as e:
        # Never log response bodies, URLs, tokens, JSON credentials or private Google data.
        # Google returns a safe machine-readable failure reason, which narrows down
        # a missing API enablement versus property access without exposing secrets.
        import re
        service = "Search Console" if "/webmasters/v3/" in url else "GA4 Data API"
        reason = ""
        try:
            payload = json.loads(e.read().decode("utf-8"))
            problem = payload.get("error", {})
            errors = problem.get("errors") or []
            details = problem.get("details") or []
            candidates = ([problem.get("status")] +
                [item.get("reason") for item in errors if isinstance(item,dict)] +
                [item.get("reason") for item in details if isinstance(item,dict)])
            reason = next((value for value in candidates
                           if isinstance(value,str) and re.fullmatch(r"[A-Za-z][A-Za-z_]{1,63}",value)), "")
        except (ValueError, UnicodeDecodeError, OSError, TypeError, AttributeError):
            pass
        reason_text = f"（コード: {reason}）" if reason else ""
        if service == "Search Console":
            action = "Search Consoleの対象プロパティ、サービスアカウントの閲覧権限、Search Console APIの有効化を確認してください。"
        else:
            action = "GA4のプロパティ閲覧権限とGoogle Analytics Data APIの有効化を確認してください。"
        raise RuntimeError(f"{service} HTTP {e.code}{reason_text}。{action}") from None
    except URLError:
        service = "Search Console" if "/webmasters/v3/" in url else "GA4 Data API"
        raise RuntimeError(f"{service} に接続できませんでした。") from None
def gsc(token,site,period,dimensions):
    url="https://www.googleapis.com/webmasters/v3/sites/"+quote(site,safe="")+"/searchAnalytics/query"
    return api(url,{"startDate":period[0].isoformat(),"endDate":period[1].isoformat(),"dimensions":dimensions,"type":"web","dataState":"final","rowLimit":2000},token)
def ga4(token,property_id,period,dimensions):
    url=f"https://analyticsdata.googleapis.com/v1beta/properties/{property_id}:runReport"
    return api(url,{"dateRanges":[{"startDate":period[0].isoformat(),"endDate":period[1].isoformat()}],
        "dimensions":[{"name":x} for x in dimensions],"metrics":[{"name":"eventCount"}],"limit":"500",
        "dimensionFilter":{"filter":{"fieldName":"hostName","stringFilter":{"matchType":"EXACT","value":HOST}}}},token)
def ga_rows(resp):
    dims=[x["name"] for x in resp.get("dimensionHeaders") or []]
    data=[]
    for row in resp.get("rows") or []:
        d={k:v.get("value","") for k,v in zip(dims,row.get("dimensionValues") or [])}
        d["eventCount"]=int(number((row.get("metricValues") or [{}])[0].get("value")))
        data.append(d)
    return data
def authenticate():
    encoded=os.environ.get("GOOGLE_SERVICE_ACCOUNT_JSON","").strip()
    if not encoded:raise RuntimeError("GOOGLE_SERVICE_ACCOUNT_JSON がGitHub Secretsに未設定です。設定ガイドを確認してください。")
    try:
        from google.oauth2 import service_account
        from google.auth.transport.requests import Request
        creds=service_account.Credentials.from_service_account_info(json.loads(encoded),scopes=[
            "https://www.googleapis.com/auth/webmasters.readonly","https://www.googleapis.com/auth/analytics.readonly"])
        creds.refresh(Request())
        return str(creds.token)
    except Exception:
        raise RuntimeError("Google認証に失敗しました。JSON形式・API有効化・アカウント権限を確認してください。") from None
def render(cur,prev,whole,data,analytics=None,analytics_error=None):
    output=["# キミキー｜Google公式API・週次SEO分析",
      f"対象：{cur[0]} ～ {cur[1]}（直近3日を除く28日）",
      f"比較：{prev[0]} ～ {prev[1]}（前28日）",
      "検索タイプ：Googleウェブ検索。匿名化クエリ・行数制限のためクエリ行の合計はサイト全体の総数と一致しないことがあります。",
      "## サイト全体",overview(*whole)]
    for label,(now,older) in data.items():
        output.extend([f"## {label}｜表示回数の多い検索流入",report_top(now,older),
          f"### {label}｜優先改善候補",report_candidates(now,older)])
    output.extend(["## 流入異常・減少の検知",render_anomalies(detect_seo_anomalies(whole,data))])
    output.append("判断基準：表示60回以上、平均掲載順位5〜20位、低CTRまたは表示回数増加。"
                  "前回変更から14日未満のページは原則見送り、同じクエリ・ページの推移を追跡してください。")
    if analytics is None:
        if analytics_error:
            output.append("## GA4｜未取得（Search Consoleの集計は取得済み）\n"+analytics_error+
                "\nGA4プロパティのアクセス権限とData APIを確認してください。")
        else:
            output.append("## GA4\n未設定のため取得していません。数字のGA4_PROPERTY_IDをGitHub Variablesに設定すると、イベント件数を追加で確認できます。")
    else:
        now,older=analytics["events"]
        def counts(items):
            results=defaultdict(int)
            for item in ga_rows(items):
                if item.get("eventName") in EVENTS:
                    results[item["eventName"]]+=item["eventCount"]
            return results
        current,previous=counts(now),counts(older)
        output.extend(["## GA4｜音域測定・曲検索イベント（専用ドメインのみ）",
          table(["イベント","直近28日","前28日"],[[event,current[event],previous[event]] for event in EVENTS])])
        if current["vocal_measurement_start"]:
            ratio=current["vocal_measurement_complete"]/current["vocal_measurement_start"]*100
            output.append(f"完了／開始イベント数の参考比率：{ratio:.1f}% 。利用者単位の厳密な完了率ではありません。")
        output.append("### 検索から保存・再訪までの参考イベント")
        output.append(table(["行動","イベント回数"],[
            ["検索結果の確認",current["song_search_results_view"]],
            ["曲の選択",current["song_selected"]],
            ["カラオケキーの保存",current["karaoke_note_saved"]],
            ["過去の曲を再開",current["saved_song_reopened"]],
            ["保存データのある端末の訪問",current["returning_saved_context"]],
            ["検索流入ページの案内をクリック",current["seo_intent_cta_click"]],
        ]))
        output.append("これらはそれぞれ独立したイベント件数であり、利用者単位のファネル転換率や継続率ではありません。検索文字列・楽曲名・声域そのものは送信しません。")

        by_page=defaultdict(int)
        for item in ga_rows(analytics["page"]):
            if item.get("eventName")=="vocal_measurement_complete":
                by_page[item.get("pagePath","")]+=item["eventCount"]
        output.extend(["### ページ別：音域測定完了イベント数",
          table(["ページ","完了イベント数"],[[name,by_page[url]] for url,name in TOOLS.items()])])
    output.extend(["## 改善の進め方",
      "高表示・低CTRはまず検索結果の意図とタイトルを照合し、掲載順位が低い場合はリンクやコンテンツの充実を検討してください。",
      "クエリの数字だけで音域データや曲名を自動変更しません。最低音・最高音は曲単位の出典確認が必須です。",
      "このGoogle API処理は読み取り専用です。技術的なSEO修正のみビルド時に安全なルールで自動補正します。",
      "公開リポジトリのGitHub Actionsレポートは第三者が閲覧できる場合があります。個人情報や認証鍵は記録しません。"])
    return "\n\n".join(output)+"\n"
def detect_seo_anomalies(whole,data):
    """Flag material changes; no automatic editing based on short-term noise."""
    now,previous=whole
    alerts=[]
    prev_imp=previous["impressions"]
    if prev_imp>=400 and now["impressions"]<=.70*prev_imp and prev_imp-now["impressions"]>=150:
        alerts.append({"scope":"site","metric":"impressions",
                       "current":round(now["impressions"]),"previous":round(prev_imp),
                       "message":"全体の表示回数が30%以上減少"})
    if previous["clicks"]>=10 and now["clicks"]<=.65*previous["clicks"] and previous["clicks"]-now["clicks"]>=5:
        alerts.append({"scope":"site","metric":"clicks",
                       "current":round(now["clicks"]),"previous":round(previous["clicks"]),
                       "message":"全体のクリック数が35%以上減少"})
    pages=data.get("ページ",({},{}))
    current_pages,previous_pages=pages
    for keys,before in previous_pages.items():
        now_row=current_pages.get(keys,{"impressions":0,"clicks":0,"ctr":0,"position":0})
        old_imps=before["impressions"]
        lost=old_imps-now_row["impressions"]
        if old_imps>=80 and lost>=40 and now_row["impressions"]<=.6*old_imps:
            alerts.append({"scope":"page","metric":"impressions","page":keys[0],
                           "current":int(now_row["impressions"]),"previous":int(old_imps),
                           "message":"ページ表示回数が40%以上減少（原因要確認）"})
    # Thresholds are conservative and used for triage, not a statistical significance test.
    return sorted(alerts,key=lambda a:(a["scope"]!="site",-a["previous"]+a["current"]))[:10]
def render_anomalies(alerts):
    if not alerts:return "顕著な減少を示すページは検出されませんでした。"
    lines=["要確認の変化（少数データ・季節性・Googleの集計遅延の可能性あり）:"]
    for item in alerts:
        label="サイト全体" if item["scope"]=="site" else item["page"]
        lines.append("- "+label+": "+item["message"]+"（前期 "+str(item["previous"])+
                     " → 今期 "+str(item["current"])+"）")
    lines.append("SEO修正の前に検索語・ページの変動、直近の更新日と14日以上の経過を必ず確認してください。")
    return "\n".join(lines)

def opportunity_feed(cur,prev,whole,data):
    """Compact machine-readable GSC opportunities for the weekly ChatGPT task."""
    types={"クエリ":"query","ページ":"page","クエリ×ページ":"query_page"}
    opportunities=[]
    for label,kind in types.items():
        now,older=data.get(label,({},{}))
        for keys,values,before,why in candidates(now,older):
            opportunities.append({
                "kind":kind,"keys":list(keys),"reason":why,
                "impressions":int(values["impressions"]),"clicks":int(values["clicks"]),
                "ctr":round(values["ctr"],5),"position":round(values["position"],2),
                "previousImpressions":int(before.get("impressions",0)),
                "previousClicks":int(before.get("clicks",0)),
                "previousPosition":round(before.get("position",0),2),
            })
    return {
        "dataSource":"Google Search Console official API; NOT manually estimated",
        "currentWindow":{"start":str(cur[0]),"end":str(cur[1])},
        "previousWindow":{"start":str(prev[0]),"end":str(prev[1])},
        "currentTotals":whole[0],"previousTotals":whole[1],
        "criteria":"min 60 impressions, position 5-20, CTR low or impressions increasing",
        "anomalies":detect_seo_anomalies(whole,data),
        "opportunities":opportunities,
        "note":"After any SEO edit, observe for at least 14 days before editing the same page again.",
    }
def save_opportunity_feed(cur,prev,whole,data):
    feed=opportunity_feed(cur,prev,whole,data)
    folder=Path(os.environ.get("REPORT_PATH","seo-report.md")).parent
    folder.mkdir(parents=True,exist_ok=True)
    (folder/"google-seo-opportunities.json").write_text(
        json.dumps(feed,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    return feed

def main():
    step=os.environ.get("GITHUB_STEP_SUMMARY")
    try:
        cur,prev=windows()
        token=authenticate()
        site=os.environ.get("GSC_SITE_URL",SITE)
        whole=(totals(gsc(token,site,cur,[])),totals(gsc(token,site,prev,[])))
        data={}
        for name,dims in (("クエリ",["query"]),("ページ",["page"]),("クエリ×ページ",["query","page"])):
            data[name]=(indexed(gsc(token,site,cur,dims)),indexed(gsc(token,site,prev,dims)))
        analytics=None
        analytics_error=None
        prop=os.environ.get("GA4_PROPERTY_ID","").strip()
        if prop:
            if not prop.isdigit():
                analytics_error="GA4_PROPERTY_IDにはG-で始まる測定IDではなく数字のプロパティIDを指定してください。"
            else:
                try:
                    analytics={"events":(ga4(token,prop,cur,["eventName"]),ga4(token,prop,prev,["eventName"])),
                        "page":ga4(token,prop,cur,["eventName","pagePath"])}
                except RuntimeError as e:
                    analytics_error=str(e)
                    print("Search Consoleの取得は成功。GA4は未取得: "+analytics_error,file=sys.stderr)
        save_opportunity_feed(cur,prev,whole,data)
        if analytics is not None:
            folder=Path(os.environ.get("REPORT_PATH","seo-report.md")).parent
            rows=[{"pagePath":r["pagePath"],"eventCount":r["eventCount"]} for r in ga_rows(analytics["page"]) if r.get("eventName")=="song_range_requested" and re.fullmatch(r"/songs/[a-z0-9-]+/",r.get("pagePath",""))]
            (folder/"ga4-range-page-demand.json").write_text(json.dumps({"dataSource":"Google Analytics Data API","currentWindow":{"start":str(cur[0]),"end":str(cur[1])},"rows":rows},ensure_ascii=False)+"\n",encoding="utf-8")
        report=render(cur,prev,whole,data,analytics,analytics_error)
        filename=Path(os.environ.get("REPORT_PATH","seo-report.md"))
        filename.write_text(report,encoding="utf-8")
        if step:
            with open(step,"a",encoding="utf-8") as f:f.write(report)
        print("キミキーのGoogle公式API週次SEO分析が完了しました。")
        return 0
    except RuntimeError as e:
        message="## 週次SEO点検：データ取得不可\n\n"+str(e)+"\n\n今回は実データが得られず、サイトの変更も行っていません。\n"
        if step:
            with open(step,"a",encoding="utf-8") as f:f.write(message)
        print(str(e),file=sys.stderr)
        return 1
if __name__=="__main__":raise SystemExit(main())
