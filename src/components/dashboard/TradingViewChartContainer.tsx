import React, { useEffect, useRef } from 'react';
import { createChart, IChartApi, ISeriesApi, CandlestickData, TickMarkType, Time } from 'lightweight-charts';
import { MarketInstrument } from '../../types';
import { formatEpochToIstCrosshair, formatEpochToIstTick } from '../../utils/marketSession';

interface TradingViewChartProps {
  instrument: MarketInstrument;
}

export const TradingViewChartContainer: React.FC<TradingViewChartProps> = ({ instrument }) => {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Initialize Lightweight Chart styled in Obsidian #101010 and Charcoal #191919
    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 380,
      layout: {
        background: { color: '#101010' },
        textColor: '#C8C8C8',
        fontSize: 11,
        fontFamily: 'JetBrains Mono, monospace',
      },
      localization: {
        locale: 'en-IN',
        timeFormatter: (time: Time): string => {
          if (typeof time === 'number') return formatEpochToIstCrosshair(time);
          return typeof time === 'string' ? (time.includes('IST') ? time : `${time} IST`) : String(time);
        },
      },
      grid: {
        vertLines: { color: '#1F1F1F' },
        horzLines: { color: '#1F1F1F' },
      },
      crosshair: {
        vertLine: {
          color: '#D6A344',
          width: 1,
          style: 3,
          labelBackgroundColor: '#191919',
        },
        horzLine: {
          color: '#D6A344',
          width: 1,
          style: 3,
          labelBackgroundColor: '#191919',
        },
      },
      rightPriceScale: {
        borderColor: '#2A2A2A',
        textColor: '#C8C8C8',
      },
      timeScale: {
        borderColor: '#2A2A2A',
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time: Time, tickMarkType: TickMarkType): string | null => {
          if (typeof time === 'number') return formatEpochToIstTick(time, tickMarkType);
          return typeof time === 'string' ? time : null;
        },
      },
    });

    // Candlestick series with Neon Emerald (#00D978) and Crimson Red (#FF453A)
    const candlestickSeries = chart.addCandlestickSeries({
      upColor: '#00D978',
      downColor: '#FF453A',
      borderVisible: false,
      wickUpColor: '#00D978',
      wickDownColor: '#FF453A',
    });

    // Realistic OHLCV Sample Dataset for NIFTY / BANK NIFTY
    const basePrice = instrument === 'NIFTY 50' ? 24200 : 51800;
    const now = Math.floor(Date.now() / 1000) - 100 * 1800; // 100 half-hour candles
    const sampleCandles: CandlestickData[] = [];
    let currentClose = basePrice;

    for (let i = 0; i < 80; i++) {
      const time = (now + i * 1800) as any;
      const variation = (Math.sin(i * 0.4) + (Math.random() - 0.48)) * (instrument === 'NIFTY 50' ? 25 : 65);
      const open = currentClose;
      const close = Math.round((open + variation) * 10) / 10;
      const high = Math.round((Math.max(open, close) + Math.random() * (instrument === 'NIFTY 50' ? 15 : 40)) * 10) / 10;
      const low = Math.round((Math.min(open, close) - Math.random() * (instrument === 'NIFTY 50' ? 15 : 40)) * 10) / 10;
      currentClose = close;

      sampleCandles.push({ time, open, high, low, close });
    }

    candlestickSeries.setData(sampleCandles);
    chart.timeScale().fitContent();

    chartRef.current = chart;
    seriesRef.current = candlestickSeries;

    // Resize observer
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.remove();
    };
  }, [instrument]);

  return (
    <div className="w-full relative rounded-xl overflow-hidden border border-charcoal-border bg-obsidian">
      {/* Chart Header Bar */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-charcoal-border bg-charcoal/60">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-bold text-silver-bright">{instrument} • 30M CANDLES</span>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-charcoal-border text-gold-light border border-gold/20">
            TRADINGVIEW ENGINE
          </span>
        </div>
        <div className="text-[11px] font-mono text-silver-muted flex items-center gap-3">
          <span>O: <strong className="text-silver">24,340</strong></span>
          <span>H: <strong className="text-emerald-bull">24,395</strong></span>
          <span>L: <strong className="text-crimson-bear">24,310</strong></span>
          <span>C: <strong className="text-silver-bright">24,360.50</strong></span>
        </div>
      </div>

      {/* Chart Canvas */}
      <div ref={chartContainerRef} className="w-full h-[380px]" />
    </div>
  );
};
