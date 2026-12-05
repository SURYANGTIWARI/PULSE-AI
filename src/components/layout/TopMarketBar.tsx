import React, { useState, useEffect } from 'react';
import { MarketInstrument, SessionStatus } from '../../types';
import { useMarket } from '../../context/MarketContext';
import {
  getIstClockParts,
  isNseMarketOpen,
  getSecondsUntilNextMarketOpen,
  formatMarketCountdown,
} from '../../utils/marketSession';
import { apiUrl } from '../../utils/api';
import { Clock, Radio } from 'lucide-react';
import { AssetDropdownCombobox } from './AssetDropdownCombobox';

interface TopMarketBarProps {
  currentInstrument?: MarketInstrument;
  onInstrumentChange?: (inst: MarketInstrument) => void;
}

export const TopMarketBar: React.FC<TopMarketBarProps> = ({
  currentInstrument,
  onInstrumentChange,
}) => {
  const { selectedInstrument, setSelectedInstrument, refSpotPrice, dayChangePct } = useMarket();
  const activeInstrument = (selectedInstrument.name as MarketInstrument) || currentInstrument || 'NIFTY 50';

  const [istTime, setIstTime] = useState('');
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>('LIVE MARKET SESSION ACTIVE');
  const [secondsUntilNextHorizon, setSecondsUntilNextHorizon] = useState(1280);
  const [spotPrices, setSpotPrices] = useState<Record<string, { price: number; change: number }>>({
    'NIFTY 50': { price: 25846.90, change: 0.94 },
    'BANK NIFTY': { price: 52180.20, change: 0.46 },
    'SENSEX': { price: 80120.50, change: 0.45 },
    'RELIANCE': { price: 1382.10, change: 0.52 },
    'TCS': { price: 4120.80, change: -0.18 },
    'HDFCBANK': { price: 869.85, change: 0.25 },
    'INFY': { price: 1890.30, change: 0.42 },
    'ICICIBANK': { price: 1240.60, change: 0.65 },
    'SBIN': { price: 810.25, change: -0.12 },
    'BHARTIARTL': { price: 1560.70, change: 0.88 },
    'TATAMOTORS': { price: 995.40, change: 1.15 },
    'ITC': { price: 490.10, change: 0.05 },
    'LT': { price: 3650.90, change: 0.34 },
  });

  // Fetch real instrument prices from backend
  useEffect(() => {
    fetch(apiUrl('/api/v1/market/instruments'))
      .then(res => res.json())
      .then((data: any[]) => {
        const map: Record<string, { price: number; change: number }> = {};
        data.forEach(inst => {
          let cleanKey = inst.display_name;
          if (cleanKey.includes('Reliance')) cleanKey = 'RELIANCE';
          if (cleanKey.includes('TCS')) cleanKey = 'TCS';
          if (cleanKey.includes('HDFC')) cleanKey = 'HDFCBANK';
          if (cleanKey.includes('Infosys')) cleanKey = 'INFY';
          if (cleanKey.includes('ICICI')) cleanKey = 'ICICIBANK';
          if (cleanKey.includes('SBI')) cleanKey = 'SBIN';
          if (cleanKey.includes('Airtel')) cleanKey = 'BHARTIARTL';
          if (cleanKey.includes('Tata Motors')) cleanKey = 'TATAMOTORS';
          if (cleanKey.includes('ITC')) cleanKey = 'ITC';
          if (cleanKey.includes('Larsen')) cleanKey = 'LT';
          map[cleanKey] = { price: inst.last_price, change: inst.change_pct };
        });
        setSpotPrices(prev => ({ ...prev, ...map }));
      })
      .catch(() => {});
  }, []);

  // Live IST Clock (UTC + 5:30) & Indian Market Session Tracker
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      // Format to IST explicitly
      const istString = now.toLocaleTimeString('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setIstTime(`${istString} IST`);

      // Indian Equity Market Hours: Monday - Friday, 09:15 to 15:30 IST
      const ist = getIstClockParts(now);
      const marketOpen = isNseMarketOpen(now);

      if (marketOpen) {
        setSessionStatus('LIVE MARKET SESSION ACTIVE');
        const currentSecondsInHalfHour = (ist.minutes % 30) * 60 + ist.seconds;
        setSecondsUntilNextHorizon(1800 - currentSecondsInHalfHour);
      } else {
        setSessionStatus('MARKET CLOSED • SHOWING LAST SESSION');
        setSecondsUntilNextHorizon(getSecondsUntilNextMarketOpen(now));
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const isMarketOpen = sessionStatus === 'LIVE MARKET SESSION ACTIVE';

  const formatCountdown = (secs: number) => formatMarketCountdown(secs);

  return (
    <header className="h-16 bg-charcoal border-b border-charcoal-border px-4 flex items-center justify-between gap-2.5 z-20 select-none">
      {/* Left: Instrument Selector & Market Spot Reference */}
      <div className="flex items-center gap-2.5 shrink-0">
        <AssetDropdownCombobox onInstrumentChange={onInstrumentChange} />

        {/* Spot Benchmark Indicative Level */}
        <div className="hidden sm:flex items-center gap-1.5 font-mono text-xs whitespace-nowrap shrink-0">
          <span className="text-silver-muted">Ref Spot:</span>
          <span className="font-bold text-silver-bright">
            ₹{(refSpotPrice || spotPrices[activeInstrument]?.price || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
          <span className={`text-[11px] font-semibold ${(dayChangePct ?? spotPrices[activeInstrument]?.change ?? 0) >= 0 ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
            {(dayChangePct ?? spotPrices[activeInstrument]?.change ?? 0) >= 0 ? '+' : ''}{(dayChangePct ?? spotPrices[activeInstrument]?.change ?? 0)}%
          </span>
        </div>
      </div>

      {/* Center: Compact Single-Line Market Session Status Pill */}
      <div className="flex items-center justify-center min-w-0 shrink-0">
        <div
          className={`px-2.5 py-1 rounded-full text-[10px] font-mono font-bold tracking-[0.06em] whitespace-nowrap flex items-center gap-1.5 border shrink-0 ${
            isMarketOpen
              ? 'bg-emerald-glow border-emerald-bull/50 text-emerald-bull'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
          }`}
        >
          <Radio className="w-3 h-3 animate-pulse shrink-0" />
          <span>
            {isMarketOpen
              ? 'LIVE SESSION • 09:15–15:30 IST'
              : 'MARKET CLOSED • 09:15–15:30 IST'}
          </span>
        </div>
      </div>

      {/* Right: IST Clock + Countdown + Next Open Pill */}
      <div className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
        {/* IST Clock */}
        <div className="hidden md:flex items-center gap-1.5 bg-obsidian/80 px-2.5 py-1 rounded-lg border border-charcoal-border text-xs font-mono text-silver-bright whitespace-nowrap shrink-0">
          <Clock className="w-3.5 h-3.5 text-gold shrink-0" />
          <span>{istTime || 'LOADING IST...'}</span>
        </div>

        {/* Countdown */}
        <div className="text-right font-mono hidden sm:block shrink-0 whitespace-nowrap">
          <span className="text-[10px] text-silver-muted block uppercase tracking-wider leading-tight">
            {isMarketOpen ? 'Next 30m Horizon' : 'Opens In'}
          </span>
          <span className={`text-sm font-bold leading-tight ${isMarketOpen ? 'text-gold-light' : 'text-amber-400'}`}>
            {formatCountdown(secondsUntilNextHorizon)}
          </span>
        </div>

        {/* Horizon / Next Market Open Pill */}
        <div
          className={`px-2.5 py-1.5 rounded-lg border text-[10px] font-mono font-semibold tracking-wide whitespace-nowrap shrink-0 ${
            isMarketOpen
              ? 'bg-charcoal-surface border-gold/30 text-gold-light'
              : 'bg-amber-500/10 border-amber-500/40 text-amber-400'
          }`}
        >
          {isMarketOpen ? '30-MIN IST HORIZON' : 'NEXT OPEN • 09:15 IST'}
        </div>
      </div>
    </header>
  );
};
