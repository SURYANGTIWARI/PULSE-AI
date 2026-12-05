import React, { useState } from 'react';
import { useMarket } from '../context/MarketContext';
import { isNseMarketOpen } from '../utils/marketSession';
import { InteractiveCandleChart } from '../components/terminal/InteractiveCandleChart';
import { ActivePositionGuard } from '../components/terminal/ActivePositionGuard';
import { MarketSentienceCanvas } from '../components/three/MarketSentienceCanvas';
import { MarketHeatmap } from '../components/dashboard/MarketHeatmap';
import { TopMoversCard } from '../components/dashboard/TopMoversCard';
import { GlassCard } from '../components/ui/GlassCard';
import { MarketInstrument, SentienceState, InteractiveCandle, ForecastCone } from '../types';
import { 
  Sparkles, 
  ShieldCheck, 
  TrendingUp, 
  Layers, 
  Maximize2, 
  Minimize2,
  Activity,
  Clock
} from 'lucide-react';

export const TerminalPage: React.FC = () => {
  const { selectedInstrument, refSpotPrice, setRefSpotPrice, dayChangePct, setDayChangePct } = useMarket();
  const [sentienceState, setSentienceState] = useState<SentienceState>('NEUTRAL_EQUILIBRIUM');
  const [show3dCompanion, setShow3dCompanion] = useState(true);
  const [latestBarTime, setLatestBarTime] = useState<string>('');

  const handleSpotPriceUpdate = (price: number, chg: number, barTime?: string) => {
    setRefSpotPrice(price);
    setDayChangePct(chg);
    if (barTime) {
      setLatestBarTime(barTime);
    }
  };

  const activeInstrument = (selectedInstrument.name as MarketInstrument) || 'NIFTY 50';
  const marketOpen = isNseMarketOpen();

  return (
    <div className="space-y-5 max-w-7xl mx-auto pt-1 pb-12 font-mono select-none">
      {/* Terminal Title Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-gold px-2 py-0.5 rounded bg-gold/10 border border-gold/30">
              PULSE TERMINAL 3.0
            </span>
            <span className="text-xs text-silver-muted">• TradingView Lightweight Charts + ML Exit-Guard</span>
            {latestBarTime && (
              <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-charcoal border border-charcoal-border text-[11px] text-silver-muted font-mono">
                <Clock className="w-3 h-3 text-gold" />
                <span>LAST BAR: <strong className="text-silver-bright">{latestBarTime}</strong></span>
                <span
                  className={`text-[10px] font-semibold flex items-center gap-1 ${
                    marketOpen ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      marketOpen ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
                    }`}
                  />
                  {marketOpen ? 'LIVE NSE FEED • REAL-TIME IST' : 'SESSION CLOSED • LAST NSE CLOSE'}
                </span>
              </span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-silver-bright font-sans mt-0.5">
            PULSE AI — Market Intelligence & Smart Exit Terminal
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => setShow3dCompanion(!show3dCompanion)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-charcoal border border-charcoal-border text-xs text-silver-muted hover:text-gold transition-colors"
          >
            {show3dCompanion ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{show3dCompanion ? 'Hide 3D Sentience' : 'Show 3D Sentience'}</span>
          </button>
        </div>
      </div>

      {/* Main Terminal Grid: Chart + Position Guard */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left / Center: Interactive Candlestick Chart */}
        <div className={show3dCompanion ? "xl:col-span-8 space-y-4" : "xl:col-span-12 space-y-4"}>
          <InteractiveCandleChart
            instrument={activeInstrument}
            symbol={selectedInstrument.symbol}
            onSpotPriceUpdate={handleSpotPriceUpdate}
            onLatestBarUpdate={setLatestBarTime}
          />
        </div>

        {/* Right: Active Position Guard & Smart Exit Alerts */}
        <div className={show3dCompanion ? "xl:col-span-4 space-y-4" : "xl:col-span-12 space-y-4"}>
          <ActivePositionGuard
            currentSpotPrice={refSpotPrice}
            currentInstrument={activeInstrument}
            onSentienceStateChange={setSentienceState}
          />

          {/* 3D Real-Time Companion Stage reacting to Position Guard */}
          {show3dCompanion && (
            <GlassCard className="p-3 space-y-2 h-72 relative overflow-hidden">
              <div className="flex items-center justify-between text-[11px] border-b border-charcoal-border pb-1.5">
                <span className="text-gold font-bold flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5" />
                  <span>3D SENTIENCE POLARITY</span>
                </span>
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                  sentienceState === 'BULLISH_PROFIT' ? 'bg-emerald-glow text-emerald-bull' :
                  sentienceState === 'EXIT_ALERT' ? 'bg-crimson-glow text-crimson-bear animate-pulse' :
                  sentienceState === 'BEARISH_WARNING' ? 'bg-crimson-glow text-crimson-bear' :
                  'bg-charcoal text-silver-muted'
                }`}>
                  {sentienceState}
                </span>
              </div>

              <div className="w-full h-56 rounded-lg overflow-hidden bg-obsidian">
                <MarketSentienceCanvas
                  sentienceMode={sentienceState}
                  interactiveControls={false}
                />
              </div>
            </GlassCard>
          )}
        </div>
      </div>

      {/* Institutional Market Pulse: Live NSE Heatmap & Top Movers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-2">
        <div className="lg:col-span-2">
          <MarketHeatmap limit={10} />
        </div>
        <div>
          <TopMoversCard />
        </div>
      </div>
    </div>
  );
};
