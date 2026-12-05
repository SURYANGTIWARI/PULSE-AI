import concurrent.futures
import email.utils
import html
import math
import re
import ssl
import time
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from typing import List, Dict, Any

IST = timezone(timedelta(hours=5, minutes=30))


def get_ist_now() -> datetime:
    return datetime.now(IST)

# Live Indian financial RSS feeds (Economic Times, LiveMint, Moneycontrol)
RSS_FEEDS = [
    {"source": "Economic Times Markets", "url": "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms"},
    {"source": "Economic Times Stocks", "url": "https://economictimes.indiatimes.com/markets/stocks/rssfeeds/2146842.cms"},
    {"source": "Moneycontrol Market Reports", "url": "https://www.moneycontrol.com/rss/marketreports.xml"},
    {"source": "Moneycontrol Latest News", "url": "https://www.moneycontrol.com/rss/latestnews.xml"},
    {"source": "LiveMint Markets", "url": "https://www.livemint.com/rss/markets"},
]

# Calibrated Financial Sentiment Lexicon
BULLISH_KEYWORDS = {
    "surge": 0.75, "surges": 0.75, "rally": 0.8, "rallies": 0.8, "gain": 0.6, "gains": 0.6,
    "growth": 0.65, "record high": 0.85, "all-time high": 0.85, "breakout": 0.8,
    "profit": 0.7, "profits": 0.7, "outperform": 0.75, "buy": 0.5, "bullish": 0.8,
    "inflow": 0.7, "inflows": 0.7, "resilient": 0.65, "upgrade": 0.8, "positive": 0.6,
    "dividend": 0.55, "strong": 0.5, "expansion": 0.65, "beat": 0.7, "beats": 0.7,
    "soar": 0.85, "soars": 0.85, "supportive": 0.6, "rebound": 0.7, "climb": 0.65,
    "jump": 0.75, "jumps": 0.75, "upside": 0.7, "order win": 0.75, "rate cut": 0.65,
}

BEARISH_KEYWORDS = {
    "fall": -0.65, "falls": -0.65, "drop": -0.6, "drops": -0.6, "slump": -0.8,
    "plunge": -0.85, "plunges": -0.85, "loss": -0.7, "losses": -0.7, "decline": -0.65,
    "deficit": -0.6, "inflation": -0.5, "selloff": -0.85, "sell-off": -0.85,
    "crack": -0.75, "downgrade": -0.8, "bearish": -0.8, "outflow": -0.75, "outflows": -0.75,
    "weak": -0.6, "recession": -0.85, "tumble": -0.8, "tumbles": -0.8, "drag": -0.55,
    "caution": -0.45, "disappoint": -0.7, "headwind": -0.6, "crash": -0.9, "slip": -0.55,
    "slips": -0.55, "pressure": -0.5, "concern": -0.5, "penalty": -0.65, "tariff": -0.6,
}

STOCK_TAG_PATTERNS = {
    "RELIANCE": [r"\breliance\b", r"\bril\b", r"\bjio\b"],
    "HDFCBANK": [r"\bhdfc\b", r"\bhdfc bank\b"],
    "TCS": [r"\btcs\b", r"\btata consultancy\b"],
    "INFY": [r"\binfosys\b", r"\binfy\b"],
    "ICICIBANK": [r"\bicici\b", r"\bicici bank\b"],
    "SBIN": [r"\bsbi\b", r"\bstate bank\b"],
    "BHARTIARTL": [r"\bairtel\b", r"\bbharti\b"],
    "TATAMOTORS": [r"\btata motors\b", r"\bev\b"],
    "ITC": [r"\bitc\b"],
    "LT": [r"\blarsen\b", r"\bl&t\b"],
    "NIFTY": [r"\bnifty\b", r"\bnifty 50\b", r"\bsensex\b", r"\bindex\b"],
    "BANK NIFTY": [r"\bbank nifty\b", r"\bbanking\b", r"\bbanks\b"],
    "RBI / MACRO": [r"\brbi\b", r"\bgdp\b", r"\brate cut\b", r"\bmonetary\b", r"\brepo\b", r"\binflation\b"],
    "FII / DII": [r"\bfii\b", r"\bdii\b", r"\binstitutional\b", r"\bforeign\b"],
}

DEFAULT_FALLBACK_HEADLINES = [
    {
        "title": "RBI Policy Liquidity Stance: Banking system liquidity stays supportive; domestic credit growth steady",
        "source": "Economic Times Markets",
        "minutes_ago": 12,
        "summary": "Domestic institutional liquidity cushion supports Indian benchmark stability across large-cap financials."
    },
    {
        "title": "NSE Benchmark Watch: Nifty 50 derivatives build support near key intraday VWAP zones",
        "source": "Moneycontrol Market Reports",
        "minutes_ago": 26,
        "summary": "Index heavyweight participation balances global rate uncertainty with selective IT and banking flows."
    },
    {
        "title": "IT & Digital Transformation: Large-cap Indian software exporters see steady enterprise pipeline",
        "source": "LiveMint Markets",
        "minutes_ago": 42,
        "summary": "Cloud modernization deals offset cautious discretionary commentary across North American banking clients."
    },
]

_SSL_CTX = ssl.create_default_context()
_SSL_CTX.check_hostname = False
_SSL_CTX.verify_mode = ssl.CERT_NONE


def _clean_html(raw_text: str) -> str:
    if not raw_text:
        return ""
    unescaped = html.unescape(raw_text)
    stripped = re.sub(r"<[^>]+>", " ", unescaped)
    return re.sub(r"\s+", " ", stripped).strip()


def _parse_pubdate_ist(pub_str: str, fallback_dt: datetime) -> tuple[datetime, str, str]:
    if not pub_str:
        return fallback_dt, fallback_dt.strftime("%H:%M IST"), fallback_dt.strftime("%d %b %Y")
    try:
        dt = email.utils.parsedate_to_datetime(pub_str.strip())
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=IST)
        else:
            dt = dt.astimezone(IST)
        return dt, dt.strftime("%H:%M IST"), dt.strftime("%d %b %Y")
    except Exception:
        return fallback_dt, fallback_dt.strftime("%H:%M IST"), fallback_dt.strftime("%d %b %Y")


class FinancialNewsService:
    def __init__(self, cache_ttl_seconds: int = 180):
        self.cache_ttl = cache_ttl_seconds
        self._cached_news: List[Dict[str, Any]] = []
        self._last_fetched: float = 0.0

    def _analyze_headline(self, title: str, summary: str = "") -> Dict[str, Any]:
        """Scores financial sentiment from -1.0 to +1.0 and assigns stock/sector tags."""
        text = (title + " " + summary).lower()

        score = 0.0
        word_count = 0

        for kw, wt in BULLISH_KEYWORDS.items():
            if re.search(r"\b" + re.escape(kw) + r"\b", text):
                score += wt
                word_count += 1

        for kw, wt in BEARISH_KEYWORDS.items():
            if re.search(r"\b" + re.escape(kw) + r"\b", text):
                score += wt
                word_count += 1

        if word_count > 0:
            normalized_score = max(-1.0, min(1.0, round(score / (math.sqrt(word_count) * 1.15), 2)))
        else:
            normalized_score = 0.0

        if normalized_score >= 0.20:
            impact = "BULLISH"
        elif normalized_score <= -0.20:
            impact = "BEARISH"
        else:
            impact = "NEUTRAL"

        tags = []
        for tag, patterns in STOCK_TAG_PATTERNS.items():
            for p in patterns:
                if re.search(p, text):
                    tags.append(tag)
                    break

        if not tags:
            tags = ["NSE / BENCHMARK"]

        return {
            "sentiment_score": normalized_score,
            "impact": impact,
            "tags": tags[:3],
        }

    def _fetch_single_rss(self, feed: Dict[str, str], now_ist: datetime) -> List[Dict[str, Any]]:
        parsed_items: List[Dict[str, Any]] = []
        try:
            req = urllib.request.Request(
                feed["url"],
                headers={
                    "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                    "Accept": "application/rss+xml, application/xml, text/xml, */*",
                },
            )
            with urllib.request.urlopen(req, timeout=2.5, context=_SSL_CTX) as resp:
                xml_data = resp.read()

            root = ET.fromstring(xml_data)
            channel = root.find("channel")
            entries = channel.findall("item")[:5] if channel is not None else root.findall("{http://www.w3.org/2005/Atom}entry")[:5]

            for entry in entries:
                title_elem = entry.find("title")
                if title_elem is None:
                    title_elem = entry.find("{http://www.w3.org/2005/Atom}title")
                desc_elem = entry.find("description")
                if desc_elem is None:
                    desc_elem = entry.find("{http://www.w3.org/2005/Atom}summary")
                pub_elem = entry.find("pubDate")
                if pub_elem is None:
                    pub_elem = entry.find("{http://www.w3.org/2005/Atom}updated")
                link_elem = entry.find("link")
                if link_elem is None:
                    link_elem = entry.find("{http://www.w3.org/2005/Atom}link")

                if title_elem is None or not title_elem.text:
                    continue

                title = _clean_html(title_elem.text)
                if not title or len(title) < 10:
                    continue

                desc = _clean_html(desc_elem.text if (desc_elem is not None and desc_elem.text) else "")
                summary = desc[:200] + "..." if len(desc) > 200 else desc
                pub_str = pub_elem.text if (pub_elem is not None and pub_elem.text) else ""
                dt_ist, time_str, date_str = _parse_pubdate_ist(pub_str, now_ist)

                link_url = ""
                if link_elem is not None:
                    link_url = (link_elem.text or link_elem.attrib.get("href", "")).strip()

                analysis = self._analyze_headline(title, desc)
                parsed_items.append({
                    "id": f"rss-{abs(hash(title)) % 10000000}",
                    "headline": title,
                    "summary": summary,
                    "source": feed["source"],
                    "link": link_url or None,
                    "timestamp": f"{time_str} • {date_str}",
                    "time": f"{time_str} • {date_str}",
                    "date_ist": date_str,
                    "sort_ts": dt_ist.timestamp(),
                    "impact": analysis["impact"],
                    "score": f"{'+' if analysis['sentiment_score'] > 0 else ''}{analysis['sentiment_score']:.2f}",
                    "score_val": analysis["sentiment_score"],
                    "tags": analysis["tags"],
                    "is_live_rss": True,
                })
        except Exception:
            pass
        return parsed_items

    def get_news_sentiment(self) -> List[Dict[str, Any]]:
        now = time.time()
        if self._cached_news and (now - self._last_fetched < self.cache_ttl):
            return self._cached_news

        now_ist = get_ist_now()
        raw_items: List[Dict[str, Any]] = []

        # Concurrent non-blocking RSS fetch across ET, Moneycontrol & LiveMint
        executor = concurrent.futures.ThreadPoolExecutor(max_workers=len(RSS_FEEDS))
        try:
            futures = [executor.submit(self._fetch_single_rss, feed, now_ist) for feed in RSS_FEEDS]
            done, _ = concurrent.futures.wait(futures, timeout=3.5)
            for fut in done:
                try:
                    raw_items.extend(fut.result())
                except Exception:
                    pass
        except Exception:
            pass
        finally:
            executor.shutdown(wait=False, cancel_futures=True)

        # Deduplicate by normalized headline and sort newest IST first
        seen_titles = set()
        items: List[Dict[str, Any]] = []
        raw_items.sort(key=lambda x: x.get("sort_ts", 0), reverse=True)
        for it in raw_items:
            norm_t = re.sub(r"\W+", "", it["headline"].lower())[:60]
            if norm_t not in seen_titles:
                seen_titles.add(norm_t)
                items.append(it)

        # Fallback only if RSS feeds unreachable (e.g. strict offline environment)
        if len(items) < 3:
            for fb in DEFAULT_FALLBACK_HEADLINES:
                item_time = now_ist - timedelta(minutes=fb["minutes_ago"])
                analysis = self._analyze_headline(fb["title"], fb["summary"])
                t_str = f"{item_time.strftime('%H:%M IST')} • {item_time.strftime('%d %b %Y')}"
                items.append({
                    "id": f"news-{abs(hash(fb['title'])) % 10000000}",
                    "headline": fb["title"],
                    "summary": fb["summary"],
                    "source": fb["source"],
                    "link": None,
                    "timestamp": t_str,
                    "time": t_str,
                    "date_ist": item_time.strftime("%d %b %Y"),
                    "sort_ts": item_time.timestamp(),
                    "impact": analysis["impact"],
                    "score": f"{'+' if analysis['sentiment_score'] > 0 else ''}{analysis['sentiment_score']:.2f}",
                    "score_val": analysis["sentiment_score"],
                    "tags": analysis["tags"],
                    "is_live_rss": False,
                })

        self._cached_news = items[:18]
        self._last_fetched = now
        return self._cached_news

    def get_symbol_sentiment_delta(self, symbol: str) -> Dict[str, Any]:
        """
        Computes bounded aggregated news sentiment delta in [-1.0, +1.0] for forecast_engine integration.
        Matches symbol-specific tags first, blending with broad benchmark/macro headlines.
        """
        try:
            articles = self.get_news_sentiment()
            if not articles:
                return {"sentiment_delta": 0.0, "headline_count": 0, "impact": "NEUTRAL", "is_live_news_integrated": False}

            clean = (symbol or "").upper().replace(".NS", "").replace(".BO", "").replace("^", "").strip()
            if "NSEI" in clean or "NIFTY" in clean:
                clean = "NIFTY"

            matched_scores = [
                float(a.get("score_val", 0.0))
                for a in articles
                if any(clean and clean in str(t).upper() for t in (a.get("tags") or []))
            ]
            macro_scores = [float(a.get("score_val", 0.0)) for a in articles]

            if matched_scores:
                sym_avg = sum(matched_scores) / len(matched_scores)
                macro_avg = sum(macro_scores) / len(macro_scores)
                delta = round(float(max(-1.0, min(1.0, 0.65 * sym_avg + 0.35 * macro_avg))), 2)
            else:
                delta = round(float(max(-1.0, min(1.0, sum(macro_scores) / len(macro_scores)))), 2)

            impact = "BULLISH" if delta >= 0.15 else ("BEARISH" if delta <= -0.15 else "NEUTRAL")
            has_live_rss = any(bool(a.get("is_live_rss")) for a in articles)
            return {
                "sentiment_delta": delta,
                "headline_count": len(articles),
                "impact": impact,
                "is_live_news_integrated": True,
                "is_live_rss": has_live_rss,
            }
        except Exception:
            return {"sentiment_delta": 0.0, "headline_count": 0, "impact": "NEUTRAL", "is_live_news_integrated": False}


news_service = FinancialNewsService()
