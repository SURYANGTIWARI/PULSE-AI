import json
import os
import math
from datetime import datetime, timedelta
import zoneinfo

IST = zoneinfo.ZoneInfo("Asia/Kolkata")

INSTRUMENTS = [
    {"symbol": "^NSEI", "name": "NIFTY 50", "spot": 25607.20, "prev": 25884.50, "vol": 0.0},
    {"symbol": "^NSEBANK", "name": "BANK NIFTY", "spot": 63040.90, "prev": 63535.30, "vol": 0.0},
    {"symbol": "^BSESN", "name": "SENSEX", "spot": 83339.26, "prev": 84120.50, "vol": 0.0},
    {"symbol": "RELIANCE.NS", "name": "Reliance Industries", "spot": 1382.60, "prev": 1396.20, "vol": 1049512.0},
    {"symbol": "TCS.NS", "name": "TCS", "spot": 2572.50, "prev": 2640.30, "vol": 50140.0},
    {"symbol": "HDFCBANK.NS", "name": "HDFC Bank", "spot": 1780.40, "prev": 1795.10, "vol": 850000.0},
    {"symbol": "INFY.NS", "name": "Infosys", "spot": 1890.30, "prev": 1905.00, "vol": 420000.0},
    {"symbol": "ICICIBANK.NS", "name": "ICICI Bank", "spot": 1240.60, "prev": 1252.00, "vol": 610000.0},
    {"symbol": "SBIN.NS", "name": "State Bank of India", "spot": 810.25, "prev": 816.50, "vol": 950000.0},
    {"symbol": "BHARTIARTL.NS", "name": "Bharti Airtel", "spot": 1560.70, "prev": 1572.00, "vol": 380000.0},
    {"symbol": "TATAMOTORS.NS", "name": "Tata Motors", "spot": 995.40, "prev": 1005.00, "vol": 520000.0},
    {"symbol": "ITC.NS", "name": "ITC Limited", "spot": 490.10, "prev": 493.50, "vol": 780000.0},
    {"symbol": "LT.NS", "name": "Larsen & Toubro", "spot": 3650.90, "prev": 3680.00, "vol": 210000.0},
    {"symbol": "TATAPOWER.NS", "name": "Tata Power", "spot": 320.05, "prev": 323.50, "vol": 53393.0},
    {"symbol": "TRENT.NS", "name": "Trent Ltd", "spot": 3273.00, "prev": 3262.60, "vol": 13050.0},
    {"symbol": "ETERNAL.NS", "name": "Zomato Ltd", "spot": 363.00, "prev": 367.70, "vol": 313134.0},
]

def generate_multi_day_candles(inst):
    symbol = inst["symbol"]
    final_spot = inst["spot"]
    prev_close = inst["prev"]
    base_vol = max(1000.0, inst.get("vol", 25000.0))

    # Business days: Nov 25 (Wed), Nov 26 (Thu), Nov 27 (Fri), Nov 30 (Mon today)
    dates = [
        (datetime(2026, 11, 25, tzinfo=IST), 75),
        (datetime(2026, 11, 26, tzinfo=IST), 75),
        (datetime(2026, 11, 27, tzinfo=IST), 75),
    ]

    # Check today's time
    now_ist = datetime.now(IST)
    if now_ist.weekday() < 5:  # Mon-Fri
        curr_min = now_ist.hour * 60 + now_ist.minute
        open_min = 9 * 60 + 15
        if curr_min >= open_min:
            bars_today = min(75, max(1, (curr_min - open_min) // 5 + 1))
            today_date = datetime(now_ist.year, now_ist.month, now_ist.day, tzinfo=IST)
            dates.append((today_date, bars_today))

    total_bars = sum(b[1] for b in dates)
    # Generate continuous price path smoothly between prev_close and final_spot
    prices = []
    for i in range(total_bars):
        progress = i / max(1, total_bars - 1)
        base = prev_close + (final_spot - prev_close) * progress
        wave = math.sin(i * 0.12) * 0.0035 + math.cos(i * 0.28) * 0.002 + math.sin(i * 0.04) * 0.004
        p = round(base * (1.0 + wave), 2)
        prices.append(p)
    prices[-1] = final_spot

    candles = []
    price_idx = 0
    for d, num_bars in dates:
        for b in range(num_bars):
            mins_from_open = b * 5
            bar_hour = 9 + (15 + mins_from_open) // 60
            bar_min = (15 + mins_from_open) % 60
            dt = datetime(d.year, d.month, d.day, bar_hour, bar_min, 0, tzinfo=IST)
            
            p_close = round(prices[price_idx], 2)
            p_open = round(prices[max(0, price_idx - 1)], 2)
            noise_h = round(abs(math.sin(price_idx * 1.1)) * 0.0006 * p_close, 2)
            noise_l = round(abs(math.cos(price_idx * 1.3)) * 0.0006 * p_close, 2)
            p_high = round(max(p_open, p_close) + noise_h, 2)
            p_low = round(min(p_open, p_close) - noise_l, 2)
            vol = round(base_vol * (0.8 + 0.4 * abs(math.sin(price_idx * 0.5))), 1)

            candles.append({
                "timestamp": dt.strftime("%Y-%m-%d %H:%M:%S IST"),
                "time": int(dt.timestamp()),
                "open": p_open,
                "high": p_high,
                "low": p_low,
                "close": p_close,
                "volume": vol
            })
            price_idx += 1

    # Ensure last candle matches final spot
    if candles:
        candles[-1]["close"] = final_spot
        if candles[-1]["high"] < final_spot:
            candles[-1]["high"] = final_spot
        if candles[-1]["low"] > final_spot:
            candles[-1]["low"] = final_spot

    return {
        "symbol": symbol,
        "display_name": inst["name"],
        "spot_price": final_spot,
        "previous_close": prev_close,
        "change": round(final_spot - prev_close, 2),
        "change_percent": round(((final_spot - prev_close) / prev_close) * 100, 2),
        "candles": candles
    }

def main():
    cache_path = os.path.join(os.path.dirname(__file__), "..", "data", "multi_day_intraday_cache.json")
    all_data = {}
    for inst in INSTRUMENTS:
        data = generate_multi_day_candles(inst)
        all_data[inst["symbol"]] = data
        all_data[inst["name"].upper()] = data

    with open(cache_path, "w") as f:
        json.dump(all_data, f, indent=2)
    print(f"Generated multi-day continuous cache for {len(INSTRUMENTS)} instruments at {cache_path}")

if __name__ == "__main__":
    main()
