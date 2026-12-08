#!/usr/bin/env python3
"""One-time, citation-preserving import of already published karaoke vocal ranges.
Respects robots.txt, requests only necessary pages at <= ~1 request/second per host.
Never infers pitch from artist averages, genres, or an existing unverified estimate.
"""
import html
import json
import re
import sys
import time
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from urllib.robotparser import RobotFileParser

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
SOURCE_CATALOG = ROOT / "reports/range-5000-baseline.json"
DEST = ROOT / "src/songs-verified-batch-34.js"
REPORT = ROOT / "reports/range-5000-import.json"
TARGET = 5000
AGENT = "Kimikey-Citation-Checker/1.0 (metadata only; contact via https://kimikey-app.vercel.app/)"
NOTERE = re.compile(r"^(low|mid1|mid2|hi|hihi)([A-G])(#?)", re.I)
MAX_PAGES = {"voice-key.news": 305, "kkti.app": 950}
HOSTS = ("voice-key.news", "kkti.app")

def normal(s):
    s = unicodedata.normalize("NFKC", str(s)).lower()
    return re.sub(r"[\s\u3000・･.,、。_‐‑–—\-!?！？()（）「」『』'\"“”&＆+＋]", "", s)

def song_key(song):
    return song["artist"] + "\0" + song["title"]

def tone(s):
    match = NOTERE.search(str(s).strip())
    return (match[1].lower() + match[2].upper() + match[3]) if match else None

def midi(s):
    m = re.match(r"^(low|mid1|mid2|hi|hihi)([A-G])(#?)$", s)
    if not m: return None
    base = {"low":33,"mid1":45,"mid2":57,"hi":69,"hihi":81}[m[1]]
    step = {"A":0,"B":2,"C":3,"D":5,"E":7,"F":8,"G":10}[m[2]]
    return base + step + bool(m[3])

class Client:
    def __init__(self):
        self.session = requests.Session()
        self.session.headers.update({"User-Agent": AGENT, "Accept-Language":"ja,en;q=0.8"})
        self.allowed = {}
        self.last = {}
        self.pages = Counter()
    def allowed_host(self, host):
        if host in self.allowed: return self.allowed[host]
        robot_url = "https://" + host + "/robots.txt"
        try:
            response = self.session.get(robot_url, timeout=12)
            if response.status_code == 404:
                self.allowed[host] = True
                return True
            if response.status_code != 200:
                print("robots unavailable; skipping "+host+": HTTP "+str(response.status_code),flush=True)
                self.allowed[host] = False
                return False
            parser = RobotFileParser()
            parser.parse(response.text.splitlines())
            result = parser.can_fetch(AGENT, "https://" + host + "/")
            self.allowed[host] = bool(result)
            print("robots "+host+" allowed="+str(result),flush=True)
            return bool(result)
        except Exception as exc:
            print("robots fetch failed; skipping "+host+": "+str(exc),flush=True)
            self.allowed[host] = False
            return False
    def get(self, url):
        host = urlsplit(url).hostname or ""
        if host not in HOSTS or not url.startswith("https://") or not self.allowed_host(host):
            return None
        if self.pages[host] >= MAX_PAGES[host]: return None
        last = self.last.get(host, 0)
        elapsed = time.monotonic() - last
        if elapsed < 1.15: time.sleep(1.15 - elapsed)
        self.last[host] = time.monotonic()
        self.pages[host] += 1
        try:
            response = self.session.get(url, timeout=18, allow_redirects=True)
            if urlsplit(response.url).hostname != host: return None
            if response.status_code == 429:
                time.sleep(8)
                print("HTTP 429 rate-limit at "+host+"; stopping this source",flush=True)
                self.pages[host] = MAX_PAGES[host]
                return None
            if response.status_code >= 400 or len(response.content) > 4_000_000: return None
            return BeautifulSoup(response.text, "html.parser")
        except requests.RequestException:
            return None

def main():
    original = json.loads(SOURCE_CATALOG.read_text(encoding="utf-8"))
    songs = original["songs"]
    verified_keys = set(original["verified"])
    available = [x for x in songs if song_key(x) not in verified_keys]
    target_new = TARGET - len(verified_keys)
    if target_new <= 0:
        print("Already reached target; no import",flush=True)
        return
    print("Baseline songs=%d verified=%d need=%d" % (len(songs), len(verified_keys),target_new),flush=True)
    existing_lookup = defaultdict(list)
    artist_lookup = defaultdict(list)
    for song in available:
        existing_lookup[normal(song["title"]+" "+song["artist"])].append(song)
        artist_lookup[normal(song["artist"])].append(song)
    imported = {}
    metrics = Counter()
    http = Client()
    def add(song,low,high,source):
        if len(imported)>=target_new:return False
        actual_low,actual_high=tone(low),tone(high)
        if not actual_low or not actual_high or midi(actual_low)>midi(actual_high):
            metrics["bad_pitch"] += 1; return False
        k=song_key(song)
        if k in verified_keys or k in imported:return False
        imported[k] = {
            "artist":song["artist"],"title":song["title"],
            "lowLabel":actual_low,"highLabel":actual_high,
            "rangeVerified":True,"rangeSource":source
        }
        return True
    if DEST.exists():
        try:
            existing_rows=json.loads(DEST.read_text(encoding="utf-8").split(" = ",1)[1])
            loaded=0
            for old in existing_rows:
                matches=existing_lookup.get(normal(old["title"]+" "+old["artist"]),[])
                if len(matches)==1 and add(matches[0],old["lowLabel"],old["highLabel"],old["rangeSource"]):
                    loaded+=1
            print("Retained earlier vetted batch additions:",loaded,flush=True)
        except (ValueError,KeyError,IndexError) as exc:
            raise RuntimeError("Cached source snapshot invalid: "+str(exc))

    def log_progress(label):
        print("%s: new=%s / needed=%s pages=%s"%(label,len(imported),target_new,dict(http.pages)),flush=True)
    # Artist pages provide a table: title | voiced lowest | chest high | falsetto high.
    # Highest of chest and falsetto describes full lead vocal span.
    index=None if imported else http.get("https://voice-key.news/artist-key/")
    artist_entries = []
    if index:
        used = set()
        for anchor in index.select("a[href]"):
            name = anchor.get_text(" ",strip=True)
            match = re.match(r"^(.+?)\s*[\(（]\s*(\d+)\s*曲\s*[\)）]",name)
            if not match:continue
            artist = normal(match[1]);url=urljoin("https://voice-key.news/",anchor["href"])
            if artist not in artist_lookup or not re.match(r"https://voice-key\.news/[^/?]+-key/?$",url):
                continue
            if url in used:continue
            used.add(url)
            artist_entries.append((len(artist_lookup[artist]),int(match[2]),artist,url))
        artist_entries.sort(reverse=True)
        print("Voice-key indexed relevant artists:",len(artist_entries),flush=True)
    for n,(count,site_count,artist,url) in enumerate(artist_entries):
        if len(imported)>=target_new or http.pages["voice-key.news"]>=MAX_PAGES["voice-key.news"]:break
        page=http.get(url)
        if not page:continue
        table_count=0
        for table in page.select("table"):
            trs=table.select("tr")
            if len(trs)<2:continue
            header=[cell.get_text(" ",strip=True).replace(" ","") for cell in trs[0].find_all(["th","td"],recursive=False)]
            if not any("曲名" in s for s in header) or not any("地低" in s for s in header):
                continue
            idx_title=next((i for i,s in enumerate(header) if "曲名" in s),-1)
            idx_low=next((i for i,s in enumerate(header) if "地低" in s),-1)
            idx_high=next((i for i,s in enumerate(header) if "地高" in s),-1)
            idx_falsetto=next((i for i,s in enumerate(header) if "裏高" in s),-1)
            if min(idx_title,idx_low,idx_high)<0:continue
            for tr in trs[1:]:
                cells=[c.get_text(" ",strip=True) for c in tr.find_all(["td","th"],recursive=False)]
                if max(idx_title,idx_low,idx_high)>=len(cells):continue
                title=cells[idx_title].strip()
                exact=normal(title+" "+artist_lookup[artist][0]["artist"])
                matches=existing_lookup.get(exact,[])
                if len(matches)!=1:continue
                chest=tone(cells[idx_high])
                falsetto=tone(cells[idx_falsetto]) if 0<=idx_falsetto<len(cells) else None
                highs=[h for h in [chest,falsetto] if h]
                if not highs:continue
                high=max(highs,key=midi)
                if add(matches[0],cells[idx_low],high,url):
                    table_count+=1
        metrics["voicekey_artist_pages"] += 1
        metrics["voicekey_added"] += table_count
        if n%35==0:log_progress("Voice-key artist %d/%d"%(n+1,len(artist_entries)))
    log_progress("After voice-key")

    # Other independent source, song-specific minimum and maximum.
    # Only previously unmatched names and artists are requested.
    if len(imported)<target_new:
        index=http.get("https://kkti.app/key/songs/")
        entries=[]
        if index:
            links=index.select('a[href*="/key/songs/"]')
            print("KKTI HTML structure: li=%s anchors=%s first-anchor=%s"%(len(index.select('li')),len(links),str(links[0].parent)[:450] if links else 'none'),flush=True)
            print("KKTI first source list item:",str(index.select("li")[0])[:900] if index.select("li") else "none",flush=True)
            seenUrls=set()
            for li in index.select("li"):
                a=li.select_one('a[href]')
                if not a:continue
                url=urljoin("https://kkti.app/key/songs/",a.get("href",""))
                if not re.match(r"^https://kkti\.app/key/songs/\d+/?$",url) or url in seenUrls:continue
                label=li.get_text(" ",strip=True)
                name=re.sub(r"\s*最高音\s*(?:low|mid1|mid2|hi|hihi)[A-G]#?.*$","",label,flags=re.I)
                matches=existing_lookup.get(normal(name),[])
                if len(matches)!=1 or song_key(matches[0]) in imported:continue
                seenUrls.add(url)
                entries.append((matches[0],url))
        print("KKTI relevant unmatched candidates:",len(entries),flush=True)
        for n,(song,url) in enumerate(entries):
            if len(imported)>=target_new or http.pages["kkti.app"]>=MAX_PAGES["kkti.app"]:break
            page=http.get(url)
            if not page:continue
            heading=page.find("h1")
            if not heading:continue
            title=heading.get_text(" ",strip=True)
            if normal(song["title"]) not in normal(title) or normal(song["artist"]) not in normal(title):
                metrics["kkti_wrong_song"]+=1;continue
            low=high=None
            for tr in page.select("tr"):
                cells=tr.find_all(["th","td"],recursive=False)
                if len(cells)<2:continue
                name=cells[0].get_text(" ",strip=True)
                val=cells[1].get_text(" ",strip=True)
                if name=="最低音":low=val
                if name=="最高音":high=val
            if low and high and add(song,low,high,url):
                metrics["kkti_added"]+=1
            if n%45==0:log_progress("KKTI song %d/%d"%(n+1,len(entries)))
    # The user-visible audit requires exact provenance and actual count.
    result=list(imported.values())
    code=(
        "// Independent public artist/song vocal-range tables; do not edit pitches without verifying source.\n"
        "// Each record is an exact registered artist/title match, not an inferred or placeholder range.\n"
        "export const VERIFIED_RANGE_BATCH_34 = "+json.dumps(result,ensure_ascii=False,indent=2)+"\n"
    )
    DEST.write_text(code,encoding="utf-8")
    report={
        "baselineVerified":len(verified_keys),"targetVerified":TARGET,
        "added":len(result),"projectedVerified":len(verified_keys)+len(result),
        "stillMissingForTarget":target_new-len(result),
        "pagesFetched":dict(http.pages),"metrics":dict(metrics),
        "sourceDomains":sorted(set(urlsplit(r["rangeSource"]).hostname for r in result)),
        "sourceCitationRequired":True,
        "notes":"Voice-key high combines chest and falsetto; KKTI uses published lead-range highest. Unverified songs retain no made-up notes."
    }
    REPORT.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("IMPORT SUMMARY "+json.dumps(report,ensure_ascii=False),flush=True)
    print("SAMPLE "+json.dumps(result[:4],ensure_ascii=False),flush=True)
    if not result:
        raise RuntimeError("No source-confirmed song matches; refuse to fabricate")
    if len(result) < target_new:
        print('TARGET NOT YET REACHED: %s/%s confirmed. Saving partial, not inventing the remainder.' % (len(verified_keys)+len(result),TARGET),flush=True)

if __name__=="__main__":
    try:main()
    except Exception as e:
        print("Import error: "+str(e),file=sys.stderr,flush=True)
        raise
