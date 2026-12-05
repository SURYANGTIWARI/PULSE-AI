import React, { useState, useEffect, useRef } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import { Play, RotateCcw, AlertCircle, BarChart3, TrendingUp, TrendingDown, ShieldCheck, DollarSign } from 'lucide-react';
import { createChart, IChartApi, ISeriesApi, ColorType, LineStyle } from 'lightweight-charts';
import { apiUrl } from '../utils/api';

interface BacktestResult {
  symbol: string;
  lookback_days: number;
  initial_capital: number;
  final_capital: number;
  cumulative_return_pct: number;
  total_trades: number;
  winning_trades: number;
  losing_trades: number;
  win_rate: number;
  profit_factor: number;
  max_drawdown_pct: number;
  sharpe_ratio: number;
  transaction_costs_paid: number;
  equity_curve: { time: string | number; value: number }[];
}

export const BacktestingPage: React.FC = () => {
  const [symbol, setSymbol] = useState<string>('^NSEI');
  const [lookbackDays, setLookbackDays] = useState<number>(30);
  const [initialCapital, setInitialCapital] = useState<number>(100000);
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.55);
  const [loading, setLoading] = useState<boolean>(false);
  const [results, setResults] = useState<BacktestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const areaSeriesRef = useRef<any>(null);

  const runBacktest = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl('/api/v1/backtest/run'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol,
          lookback_days: lookbackDays,
          initial_capital: initialCapital,
          confidence_threshold: confidenceThreshold,
        }),
      });

      if (!res.ok) {
        throw new Error(`Backtest failed: ${res.statusText}`);
      }

      const data = await res.json();
      setResults(data);
    } catch (err: any) {
      setError(err.message || 'Error executing walk-forward backtest');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runBacktest();
  }, []);

  // Initialize and update Lightweight Chart for Equity Curve
  useEffect(() => {
    if (!chartContainerRef.current || !results || !results.equity_curve || results.equity_curve.length === 0) {
      return;
    }

    if (chartRef.current) {
      chartRef.current.remove();
      chartRef.current = null;
    }

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 320,
      layout: {
        background: { type: ColorType.Solid, color: '#101010' },
        textColor: '#C8C8C8',
        fontSize: 11,
        fontFamily: 'monospace',
      },
      grid: {
        vertLines: { color: 'rgba(42, 42, 42, 0.4)' },
        horzLines: { color: 'rgba(42, 42, 42, 0.4)' },
      },
      timeScale: {
        borderColor: '#2A2A2A',
        timeVisible: true,
        secondsVisible: false,
      },
      rightPriceScale: {
        borderColor: '#2A2A2A',
        scaleMargins: {
          top: 0.1,
          bottom: 0.1,
        },
      },
    });

    const isPositive = results.cumulative_return_pct >= 0;
    const topColor = isPositive ? 'rgba(0, 217, 120, 0.35)' : 'rgba(255, 69, 58, 0.35)';
    const bottomColor = isPositive ? 'rgba(0, 217, 120, 0.0)' : 'rgba(255, 69, 58, 0.0)';
    const lineColor = isPositive ? '#00D978' : '#FF453A';

    const areaSeries = chart.addAreaSeries({
      topColor,
      bottomColor,
      lineColor,
      lineWidth: 2,
      priceFormat: {
        type: 'price',
        precision: 2,
        minMove: 0.01,
      },
    });

    // Format curve data ensuring strictly increasing times
    const formattedData = results.equity_curve
      .filter((pt, idx, arr) => idx === 0 || pt.time > arr[idx - 1].time)
      .map(pt => ({
        time: pt.time as any,
        value: pt.value,
      }));

    if (formattedData.length > 0) {
      areaSeries.setData(formattedData);
      chart.timeScale().fitContent();
    }

    chartRef.current = chart;
    areaSeriesRef.current = areaSeries;

    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({ width: chartContainerRef.current.clientWidth });
      }
    };

    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [results]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-gold" />
            <h1 className="text-2xl font-bold text-silver-bright font-sans">Walk-Forward Backtesting Sandbox</h1>
          </div>
          <p className="text-xs text-silver-muted mt-1">
            Simulate ML Ensemble signals over historical NSE 5m candles with realistic 0.05% Indian transaction costs
          </p>
        </div>
        <DataStatusTag status="LIVE_STREAM" note="Auditable Engine" />
      </div>

      {/* Control Form Bar */}
      <GlassCard className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          {/* Symbol */}
          <div>
            <label className="text-[10px] text-silver-muted uppercase block mb-1">Instrument</label>
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="w-full bg-charcoal-surface border border-charcoal-border text-silver-bright text-xs rounded-lg px-2.5 py-2 focus:border-gold outline-none"
            >
              <option value="^NSEI">NIFTY 50 (^NSEI)</option>
              <option value="^NSEBANK">BANK NIFTY (^NSEBANK)</option>
              <option value="RELIANCE.NS">RELIANCE (RELIANCE.NS)</option>
              <option value="TCS.NS">TCS (TCS.NS)</option>
              <option value="HDFCBANK.NS">HDFC BANK (HDFCBANK.NS)</option>
              <option value="INFY.NS">INFOSYS (INFY.NS)</option>
              <option value="SBIN.NS">STATE BANK (SBIN.NS)</option>
            </select>
          </div>

          {/* Lookback */}
          <div>
            <label className="text-[10px] text-silver-muted uppercase block mb-1">Lookback Window</label>
            <select
              value={lookbackDays}
              onChange={(e) => setLookbackDays(Number(e.target.value))}
              className="w-full bg-charcoal-surface border border-charcoal-border text-silver-bright text-xs rounded-lg px-2.5 py-2 focus:border-gold outline-none"
            >
              <option value={7}>7 Days (Intraday Micro)</option>
              <option value={15}>15 Days (Bi-weekly)</option>
              <option value={30}>30 Days (Full Month)</option>
              <option value={60}>60 Days (Max Intraday)</option>
            </select>
          </div>

          {/* Initial Capital */}
          <div>
            <label className="text-[10px] text-silver-muted uppercase block mb-1">Starting Capital (₹)</label>
            <select
              value={initialCapital}
              onChange={(e) => setInitialCapital(Number(e.target.value))}
              className="w-full bg-charcoal-surface border border-charcoal-border text-silver-bright text-xs rounded-lg px-2.5 py-2 focus:border-gold outline-none"
            >
              <option value={50000}>₹50,000</option>
              <option value={100000}>₹1,00,000</option>
              <option value={500000}>₹5,00,000</option>
              <option value={1000000}>₹10,00,000</option>
            </select>
          </div>

          {/* Confidence Threshold */}
          <div>
            <label className="text-[10px] text-silver-muted uppercase block mb-1">Min AI Conviction</label>
            <select
              value={confidenceThreshold}
              onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
              className="w-full bg-charcoal-surface border border-charcoal-border text-silver-bright text-xs rounded-lg px-2.5 py-2 focus:border-gold outline-none"
            >
              <option value={0.50}>50% (High Frequency)</option>
              <option value={0.55}>55% (Balanced)</option>
              <option value={0.60}>60% (High Conviction)</option>
              <option value={0.65}>65% (Selective Snipe)</option>
            </select>
          </div>

          {/* Submit Button */}
          <div>
            <button
              onClick={runBacktest}
              disabled={loading}
              className="w-full py-2 px-4 rounded-lg bg-gold/20 hover:bg-gold/30 border border-gold text-gold-light font-bold text-xs flex items-center justify-center gap-1.5 transition-all shadow-md disabled:opacity-50"
            >
              {loading ? (
                <>
                  <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                  Simulating...
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-gold-light" />
                  Run Backtest
                </>
              )}
            </button>
          </div>
        </div>
      </GlassCard>

      {error && (
        <div className="p-3 bg-crimson-glow border border-crimson-bear/50 text-crimson-bear text-xs rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Cards */}
      {results && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <GlassCard className="p-4 space-y-1">
            <span className="text-[10px] text-silver-muted block uppercase">Annualized Sharpe</span>
            <div className="text-2xl font-bold text-gold-light">{results.sharpe_ratio}</div>
            <span className="text-[10px] text-silver-muted">Risk-adjusted return benchmark</span>
          </GlassCard>

          <GlassCard className="p-4 space-y-1">
            <span className="text-[10px] text-silver-muted block uppercase">Max Drawdown</span>
            <div className="text-2xl font-bold text-crimson-bear">-{results.max_drawdown_pct}%</div>
            <span className="text-[10px] text-silver-muted">Peak-to-trough capital dip</span>
          </GlassCard>

          <GlassCard className="p-4 space-y-1">
            <span className="text-[10px] text-silver-muted block uppercase">Win Rate / Profit Factor</span>
            <div className="text-2xl font-bold text-emerald-bull">
              {results.win_rate}% <span className="text-sm text-silver-muted font-normal">({results.profit_factor}x)</span>
            </div>
            <span className="text-[10px] text-silver-muted">
              {results.winning_trades} Wins / {results.losing_trades} Losses
            </span>
          </GlassCard>

          <GlassCard className="p-4 space-y-1">
            <span className="text-[10px] text-silver-muted block uppercase">Net Cumulative Return</span>
            <div className={`text-2xl font-bold ${results.cumulative_return_pct >= 0 ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
              {results.cumulative_return_pct >= 0 ? '+' : ''}{results.cumulative_return_pct}%
            </div>
            <span className="text-[10px] text-silver-muted">
              Final: ₹{results.final_capital.toLocaleString('en-IN')} (Costs: ₹{results.transaction_costs_paid})
            </span>
          </GlassCard>
        </div>
      )}

      {/* Equity Curve Chart */}
      <GlassCard variant="gold" className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-charcoal-border pb-3">
          <div>
            <h3 className="font-bold text-sm text-silver-bright font-sans uppercase">
              Walk-Forward Portfolio Equity Curve
            </h3>
            <span className="text-xs text-silver-muted">
              {results?.symbol} Intraday 5m Execution Ledger • Horizon: 30 Mins Per Signal
            </span>
          </div>
          {results && (
            <span className={`text-xs font-bold px-2 py-0.5 rounded border ${
              results.cumulative_return_pct >= 0
                ? 'bg-emerald-glow border-emerald-bull/40 text-emerald-bull'
                : 'bg-crimson-glow border-crimson-bear/40 text-crimson-bear'
            }`}>
              {results.cumulative_return_pct >= 0 ? '+' : ''}{results.cumulative_return_pct}% Cumulative Alpha
            </span>
          )}
        </div>

        <div className="w-full bg-obsidian rounded-xl border border-charcoal-border overflow-hidden">
          <div ref={chartContainerRef} className="w-full h-[320px]" />
        </div>
      </GlassCard>

      {/* SEBI Compliance Footnote */}
      <div className="p-3 rounded-lg border border-charcoal-border bg-charcoal-surface/60 text-[10px] text-silver-muted text-center flex items-center justify-center gap-2">
        <ShieldCheck className="w-3.5 h-3.5 text-gold flex-shrink-0" />
        Simulated walk-forward performance incorporates slippage and 0.05% STT/brokerage fees. Past backtested performance is strictly non-indicative of future results under SEBI regulations.
      </div>
    </div>
  );
};