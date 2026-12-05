import React, { useState } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import { Search, TrendingUp, TrendingDown, Target, ShieldCheck } from 'lucide-react';

export const StockAnalysisPage: React.FC = () => {
  const [selectedStock, setSelectedStock] = useState('RELIANCE');

  const stocks = [
    { sym: 'RELIANCE', name: 'Reliance Industries', price: '₹1,280.40', chg: '+1.15%', bias: 'BULLISH', rsi: '62.4', vwap: '₹1,274' },
    { sym: 'HDFCBANK', name: 'HDFC Bank Ltd', price: '₹1,745.20', chg: '+0.68%', bias: 'BULLISH', rsi: '58.1', vwap: '₹1,738' },
    { sym: 'TCS', name: 'Tata Consultancy Services', price: '₹4,120.00', chg: '-0.42%', bias: 'BEARISH', rsi: '44.8', vwap: '₹4,135' },
    { sym: 'INFY', name: 'Infosys Ltd', price: '₹1,890.30', chg: '-0.55%', bias: 'BEARISH', rsi: '42.3', vwap: '₹1,902' },
    { sym: 'ICICIBANK', name: 'ICICI Bank Ltd', price: '₹1,295.50', chg: '+0.84%', bias: 'BULLISH', rsi: '64.2', vwap: '₹1,289' },
  ];

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <h1 className="text-2xl font-bold text-silver-bright font-sans">Single Stock AI Decomposition</h1>
          <p className="text-xs text-silver-muted mt-1">Deep microstructural breakdown of key Nifty heavyweight components</p>
        </div>
        <DataStatusTag status="CALIBRATION_PREVIEW" note="Order Book & Option Delta" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Stock List Selector */}
        <div className="space-y-2">
          {stocks.map((stock) => (
            <div
              key={stock.sym}
              onClick={() => setSelectedStock(stock.sym)}
              className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                selectedStock === stock.sym
                  ? 'bg-charcoal-surface border-gold/50 shadow-gold-glow'
                  : 'bg-charcoal/60 border-charcoal-border hover:border-gold/30'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="font-bold text-silver-bright">{stock.sym}</span>
                  <span className="text-[10px] text-silver-muted block">{stock.name}</span>
                </div>
                <div className="text-right">
                  <span className="font-bold text-silver-bright">{stock.price}</span>
                  <span className={`text-[11px] block font-semibold ${
                    stock.chg.startsWith('+') ? 'text-emerald-bull' : 'text-crimson-bear'
                  }`}>{stock.chg}</span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Selected Stock Detailed Analytical Deep Dive */}
        <div className="lg:col-span-2 space-y-4">
          <GlassCard variant="gold" className="p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-charcoal-border pb-4">
              <div>
                <span className="text-xs text-gold font-bold">NSE HEAVYWEIGHT COMPONENT</span>
                <h2 className="text-xl font-bold text-silver-bright mt-0.5">{selectedStock}</h2>
              </div>
              <span className="px-3 py-1 rounded bg-emerald-glow text-emerald-bull font-bold text-xs border border-emerald-bull/40">
                AI CONVICTION: BULLISH
              </span>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border">
                <span className="text-[10px] text-silver-muted block">14-PERIOD RSI</span>
                <span className="text-lg font-bold text-silver-bright">62.4</span>
                <span className="text-[10px] text-emerald-bull block">Momentum Expansion</span>
              </div>
              <div className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border">
                <span className="text-[10px] text-silver-muted block">ANCHORED VWAP</span>
                <span className="text-lg font-bold text-silver-bright">₹1,274.00</span>
                <span className="text-[10px] text-emerald-bull block">+0.5% Above VWAP</span>
              </div>
              <div className="p-3.5 rounded-xl bg-charcoal-surface border border-charcoal-border">
                <span className="text-[10px] text-silver-muted block">DELIVERY VOLUME</span>
                <span className="text-lg font-bold text-silver-bright">58.2%</span>
                <span className="text-[10px] text-gold-light block">Institutional Inflow</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-obsidian border border-charcoal-border space-y-2 text-xs">
              <span className="text-gold font-bold uppercase tracking-wider block">Option Chain Delta Shift</span>
              <p className="text-silver-muted leading-relaxed">
                Significant short build-up flushed at At-The-Money Call options with substantial Put additions between ₹1,260 - ₹1,280 strike corridor, providing strong statistical downside support over the next 30 minutes.
              </p>
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
};
