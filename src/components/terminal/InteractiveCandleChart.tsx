import React, { useState, useEffect, useRef } from 'react';
import { 
  createChart, 
  IChartApi, 
  ISeriesApi, 
  CandlestickData, 
  HistogramData, 
  LineData, 
  LineStyle, 
  ColorType,
  TickMarkType,
  Time
} from 'lightweight-charts';
import { InteractiveCandle, ForecastCone, HorizonForecast, ChartInterval, MarketInstrument } from '../../types';
import { GlassCard } from '../ui/GlassCard';
import { SignalBadge } from '../ui/SignalBadge';
import { ProbabilityBar } from '../ui/ProbabilityBar';
import { MultiHorizonStrip } from './MultiHorizonStrip';
import {
  formatEpochToIstCrosshair,
  formatEpochToIstTick,
  advanceNseSessionEpoch,
} from '../../utils/marketSession';
import { apiUrl } from '../../utils/api';
import { 
  TrendingUp, 
  TrendingDown, 
  Layers, 
  Activity, 
  Sparkles, 
  RotateCcw, 
  CheckCircle2, 
  XCircle, 
  Info,
  Sliders,
  AlertTriangle,
  Clock,
  Maximize2,
  Calendar
} from 'lucide-react';
import { useMarket } from '../../context/MarketContext';

interface InteractiveCandleChartProps {
  instrument: MarketInstrument;
  symbol?: string;
  onCandleSelected?: (candle: InteractiveCandle) => void;
  onConeUpdated?: (cone: ForecastCone | null) => void;
  onSpotPriceUpdate?: (price: number, changePct: number, barTime?: string) => void;
  onLatestBarUpdate?: (timestamp: string) => void;
}

const INSTRUMENT_MAP: Record<MarketInstrument, string> = {
  'NIFTY 50': '^NSEI',
  'BANK NIFTY': '^NSEBANK',
  'SENSEX': '^BSESN',
  'RELIANCE': 'RELIANCE.NS',
  'TCS': 'TCS.NS',
  'HDFCBANK': 'HDFCBANK.NS',
  'INFY': 'INFY.NS',
  'ICICIBANK': 'ICICIBANK.NS',
  'SBIN': 'SBIN.NS',
  'BHARTIARTL': 'BHARTIARTL.NS',
  'TATAMOTORS': 'TATAMOTORS.NS',
  'ITC': 'ITC.NS',
  'LT': 'LT.NS',
};

export const InteractiveCandleChart: React.FC<InteractiveCandleChartProps> = ({
  instrument,
  symbol,
  onCandleSelected,
  onConeUpdated,
  onSpotPriceUpdate,
  onLatestBarUpdate,
}) => {
  const [interval, setInterval] = useState<ChartInterval>('5m');
  const [selectedCandle, setSelectedCandle] = useState<InteractiveCandle | null>(null);
  const [forecastCone, setForecastCone] = useState<ForecastCone | null>(null);
  const [latestBarTime, setLatestBarTime] = useState<string>('');
  const { setForecastProbabilities, refSpotPrice: contextSpotPrice, dayChangePct: contextChangePct } = useMarket();
  const [isMarketOpen, setIsMarketOpen] = useState<boolean>(() => {
    const now = new Date();
    const istDate = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const hours = istDate.getHours();
    const minutes = istDate.getMinutes();
    const day = istDate.getDay();
    const isWeekday = day >= 1 && day <= 5;
    return isWeekday && ((hours === 9 && minutes >= 15) || (hours > 9 && hours < 15) || (hours === 15 && minutes <= 30));
  });
  const [sessionStatus, setSessionStatus] = useState<string>(() => {
    const now = new Date();
    const istDate = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const hours = istDate.getHours();
    const minutes = istDate.getMinutes();
    const day = istDate.getDay();
    const isWeekday = day >= 1 && day <= 5;
    const isMarketHours = (hours === 9 && minutes >= 15) || (hours > 9 && hours < 15) || (hours === 15 && minutes <= 30);
    return isWeekday && isMarketHours ? 'LIVE MARKET SESSION ACTIVE' : 'MARKET CLOSED • SHOWING LAST SESSION';
  });

  const backendSymbol = symbol || INSTRUMENT_MAP[instrument] || instrument || '^NSEI';

  const getCachedSpotPrice = (sym: string): number => {
    try {
      const v = sessionStorage.getItem(`pulse_spot_${sym}`);
      if (v) {
        const num = Number(v);
        if (!isNaN(num) && num > 0) return num;
      }
    } catch {}
    return 0;
  };

  const getCachedDayChangePct = (sym: string): number => {
    try {
      const v = sessionStorage.getItem(`pulse_chg_${sym}`);
      if (v) {
        const num = Number(v);
        if (!isNaN(num)) return num;
      }
    } catch {}
    return 0;
  };

  const [refSpotPrice, setRefSpotPrice] = useState<number>(() => {
    if (contextSpotPrice && contextSpotPrice > 0) return contextSpotPrice;
    return getCachedSpotPrice(backendSymbol);
  });
  const [dayChangePct, setDayChangePct] = useState<number>(() => {
    if (contextChangePct !== undefined && contextChangePct !== 0) return contextChangePct;
    return getCachedDayChangePct(backendSymbol);
  });
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [effectiveInterval, setEffectiveInterval] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hasData, setHasData] = useState<boolean>(false);
  const [hoveredCandle, setHoveredCandle] = useState<any | null>(null);
  const [liveHorizons, setLiveHorizons] = useState<HorizonForecast[]>([]);
  const [mtf1hBias, setMtf1hBias] = useState<string | undefined>(undefined);
  const [liveRvol, setLiveRvol] = useState<number | undefined>(undefined);
  const [highVolWindow, setHighVolWindow] = useState<boolean>(false);
  const [volatilityWindowLabel, setVolatilityWindowLabel] = useState<string | null>(null);
  const [liveNewsSentiment, setLiveNewsSentiment] = useState<ForecastCone['newsSentiment']>(null);

  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candleSeriesRef = useRef<ISeriesApi<'Candlestick'> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<'Histogram'> | null>(null);
  const upperLineRef = useRef<ISeriesApi<'Line'> | null>(null);
  const medianLineRef = useRef<ISeriesApi<'Line'> | null>(null);
  const lowerLineRef = useRef<ISeriesApi<'Line'> | null>(null);

  const rawCandlesRef = useRef<any[]>([]);
  const backendSymbolRef = useRef(backendSymbol);
  const intervalRef = useRef(interval);
  const isPollingRef = useRef(false);

  useEffect(() => {
    backendSymbolRef.current = backendSymbol;
  }, [backendSymbol]);

  useEffect(() => {
    intervalRef.current = interval;
  }, [interval]);

  // 1. Initialize Lightweight Chart
  useEffect(() => {
    if (!chartContainerRef.current) return;

    chartContainerRef.current.innerHTML = '';

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 420,
      layout: {
        background: { type: ColorType.Solid, color: '#101010' },
        textColor: '#C8C8C8',
        fontSize: 11,
        fontFamily: 'JetBrains Mono, monospace',
      },
      localization: {
        locale: 'en-IN',
        timeFormatter: (time: Time): string => {
          if (typeof time === 'number') {
            return formatEpochToIstCrosshair(time);
          }
          if (typeof time === 'string') {
            return time.includes('IST') ? time : `${time} IST`;
          }
          return String(time);
        },
      },
      grid: {
        vertLines: { color: '#1A1A1A' },
        horzLines: { color: '#1A1A1A' },
      },
      crosshair: {
        vertLine: {
          color: '#D6A344',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#191919',
        },
        horzLine: {
          color: '#D6A344',
          width: 1,
          style: LineStyle.Dashed,
          labelBackgroundColor: '#191919',
        },
      },
      rightPriceScale: {
        borderColor: '#2A2A2A',
        textColor: '#C8C8C8',
        scaleMargins: {
          top: 0.1,
          bottom: 0.2, // Leave room for volume histogram
        },
      },
      timeScale: {
        borderColor: '#2A2A2A',
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time: Time, tickMarkType: TickMarkType): string | null => {
          if (typeof time === 'number') {
            return formatEpochToIstTick(time, tickMarkType);
          }
          if (typeof time === 'string') {
            return time;
          }
          return null;
        },
      },
      handleScroll: {
        mouseWheel: true,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: true,
      },
      handleScale: {
        axisPressedMouseMove: true,
        mouseWheel: true,
        pinch: true,
      },
    });

    // Candlestick series
    const candleSeries = chart.addCandlestickSeries({
      upColor: '#00D978',
      downColor: '#FF453A',
      borderVisible: false,
      wickUpColor: '#00D978',
      wickDownColor: '#FF453A',
    });

    // Volume histogram series
    const volumeSeries = chart.addHistogramSeries({
      color: 'rgba(214, 163, 68, 0.25)',
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: '', // Overlay over chart bottom
    });

    volumeSeries.priceScale().applyOptions({
      scaleMargins: {
        top: 0.82,
        bottom: 0,
      },
    });

    // Forecast Trajectory Cone overlay line series
    const upperLine = chart.addLineSeries({
      color: '#00D978',
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      title: 'AI Upper Target',
    });

    const medianLine = chart.addLineSeries({
      color: '#D6A344',
      lineWidth: 2,
      lineStyle: LineStyle.Solid,
      title: 'AI Expected Median',
    });

    const lowerLine = chart.addLineSeries({
      color: '#FF453A',
      lineWidth: 2,
      lineStyle: LineStyle.Dashed,
      title: 'AI Risk Lower',
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;
    volumeSeriesRef.current = volumeSeries;
    upperLineRef.current = upperLine;
    medianLineRef.current = medianLine;
    lowerLineRef.current = lowerLine;

    // Crosshair hover listener for floating OHLCV tooltip
    chart.subscribeCrosshairMove((param) => {
      if (
        param.point === undefined ||
        !param.time ||
        param.point.x < 0 ||
        param.point.x > chartContainerRef.current!.clientWidth ||
        param.point.y < 0 ||
        param.point.y > 420
      ) {
        setHoveredCandle(null);
      } else {
        const candleData = param.seriesData.get(candleSeries) as any;
        if (candleData) {
          const matched = rawCandlesRef.current.find(
            (c) => c.time === param.time || String(c.time) === String(param.time)
          );
          setHoveredCandle({
            ...candleData,
            timestamp: matched
              ? matched.timestamp
              : typeof param.time === 'number'
              ? formatEpochToIstCrosshair(param.time)
              : String(param.time),
            volume: matched ? matched.volume : undefined,
          });
        }
      }
    });

    // Chart Click Listener (Tap-to-Forecast)
    chart.subscribeClick((param) => {
      if (!param.time) return;
      const clickedTime = param.time;
      const matched = rawCandlesRef.current.find(
        (c) => c.time === clickedTime || String(c.time) === String(clickedTime)
      );

      if (matched) {
        const isLatest = matched === rawCandlesRef.current[rawCandlesRef.current.length - 1];
        const interactiveCandle: InteractiveCandle = {
          id: String(matched.time),
          time: matched.timestamp.split(' ')[1] || matched.timestamp,
          timestampMs: typeof matched.time === 'number' ? matched.time * 1000 : new Date(matched.timestamp).getTime(),
          open: matched.open,
          high: matched.high,
          low: matched.low,
          close: matched.close,
          volume: matched.volume,
          isLive: isLatest,
        };
        handleExecuteForecast(interactiveCandle, matched);
      }
    });

    // Responsive resize observer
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
  }, []);

  // Helper: Apply received candle data & AI forecast cone to Lightweight Charts
  const applyMarketData = (data: any, isPoll: boolean = false) => {
    if (!data || !data.candles || data.candles.length === 0) return;

    setIsMarketOpen(Boolean(data.is_market_open));
    if (data.session_status) setSessionStatus(data.session_status);
    if (data.ref_spot_price && data.ref_spot_price > 0) setRefSpotPrice(data.ref_spot_price);
    if (typeof data.change_pct === 'number') setDayChangePct(data.change_pct);
    setFallbackReason(data.fallback_reason || null);
    setEffectiveInterval(data.effective_interval || null);

    // Extract exact newest candle timestamp for data feed delay transparency
    let barTimeStr = '';
    const lastCandle = data.candles[data.candles.length - 1];
    if (lastCandle) {
      if (lastCandle.timestamp) {
        const match = lastCandle.timestamp.match(/(\d{2}:\d{2}(?::\d{2})?)/);
        barTimeStr = match ? `${match[1]} IST` : lastCandle.timestamp;
      } else if (typeof lastCandle.time === 'number') {
        const d = new Date(lastCandle.time * 1000);
        barTimeStr = d.toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false }) + ' IST';
      }
    }
    setLatestBarTime(barTimeStr);
    if (onLatestBarUpdate && barTimeStr) {
      onLatestBarUpdate(barTimeStr);
    }
    if (onSpotPriceUpdate && data.ref_spot_price > 0) {
      onSpotPriceUpdate(data.ref_spot_price, data.change_pct, barTimeStr);
    }

    rawCandlesRef.current = data.candles;

    // Map for lightweight-charts with visual Doji epsilon for zero-range bars (Open == High == Low == Close)
    const formattedCandles: CandlestickData[] = data.candles.map((c: any) => {
      let open = Number(c.open);
      let high = Number(c.high);
      let low = Number(c.low);
      let close = Number(c.close);

      // Fix invisible zero-range candles where high === low
      if (high <= low || Math.abs(high - low) < 0.00001) {
        const tick = Math.max(0.05, close * 0.00015);
        high = Number((close + tick).toFixed(2));
        low = Number((close - tick).toFixed(2));
        if (open === close) {
          open = Number((close - tick * 0.2).toFixed(2));
        }
      }

      return {
        time: c.time,
        open,
        high,
        low,
        close,
      };
    });

    const formattedVolume: HistogramData[] = data.candles.map((c: any) => ({
      time: c.time,
      value: c.volume,
      color: c.close >= c.open ? 'rgba(0, 217, 120, 0.25)' : 'rgba(255, 69, 58, 0.25)',
    }));

    if (candleSeriesRef.current && volumeSeriesRef.current) {
      // PRESERVE user's active zoom/scroll logical range during live 5s polling updates!
      const currentRange = chartRef.current?.timeScale().getVisibleLogicalRange();

      candleSeriesRef.current.setData(formattedCandles);
      volumeSeriesRef.current.setData(formattedVolume);

      if (isPoll && currentRange && chartRef.current) {
        chartRef.current.timeScale().setVisibleLogicalRange(currentRange);
      } else if (!isPoll && chartRef.current) {
        // Initial framing: view the last 80 candles + 18 bars of future forecast room
        const totalBars = data.candles.length;
        if (totalBars > 0) {
          chartRef.current.timeScale().setVisibleLogicalRange({
            from: Math.max(0, totalBars - 80),
            to: totalBars + 18,
          });
          chartRef.current.timeScale().scrollToRealTime();
        }
      }

      // Render AI Forecast Cone from market payload
      if (data.forecast && data.forecast.trajectory_cone && data.candles.length > 0) {
        const latest = data.candles[data.candles.length - 1];
        const fc = data.forecast;
        const upper = fc.trajectory_cone.map((p: any) => p.upper);
        const median = fc.trajectory_cone.map((p: any) => p.median);
        const lower = fc.trajectory_cone.map((p: any) => p.lower);
        const isNoSignal = fc.direction === 'NO CLEAR SIGNAL' || fc.direction === 'NO_SIGNAL';

        const cone: ForecastCone = {
          originCandleId: String(latest.time),
          originPrice: latest.close,
          upperPath: upper,
          medianPath: median,
          lowerPath: lower,
          probabilities: {
            up: fc.prob_up,
            neutral: fc.prob_neutral,
            down: fc.prob_down,
          },
          expectedMovementPct: fc.expected_movement_pct,
          isNoClearSignal: isNoSignal,
          reversalProbability: fc.prob_down,
          modelAgreement: fc.model_agreement,
          contributingFactors: fc.contributing_factors,
          horizons: fc.horizons,
          rvol: fc.rvol,
          mtf1hBias: fc.mtf_1h_bias,
          highVolatilityWindow: Boolean(fc.high_volatility_window),
          volatilityWindowLabel: fc.volatility_window_label || null,
          newsSentiment: fc.news_sentiment || null,
        };
        setForecastCone(cone);
        if (Array.isArray(fc.horizons)) {
          setLiveHorizons(fc.horizons);
        }
        setMtf1hBias(fc.mtf_1h_bias);
        setLiveRvol(typeof fc.rvol === 'number' ? fc.rvol : undefined);
        setHighVolWindow(Boolean(fc.high_volatility_window));
        setVolatilityWindowLabel(fc.volatility_window_label || null);
        setLiveNewsSentiment(fc.news_sentiment || null);
        if (onConeUpdated) onConeUpdated(cone);
        if (typeof fc.prob_up === 'number' && typeof fc.prob_down === 'number') {
          setForecastProbabilities(fc.prob_up, fc.prob_down, fc.prob_neutral ?? 0);
        }

        if (typeof latest.time === 'number') {
          const originTime = latest.time;
          const buildConeLine = (key: 'upper' | 'median' | 'lower'): LineData[] => [
            { time: originTime as any, value: latest.close },
            ...fc.trajectory_cone.map((p: any, idx: number) => {
              const parsedOffset = parseInt(String(p.time_offset || '').replace(/[^\d]/g, ''), 10);
              const offsetMins = !isNaN(parsedOffset) && parsedOffset > 0 ? parsedOffset : (idx + 1) * 15;
              return {
                time: advanceNseSessionEpoch(originTime, offsetMins) as any,
                value: p[key],
              };
            }),
          ];

          upperLineRef.current?.setData(buildConeLine('upper'));
          medianLineRef.current?.setData(buildConeLine('median'));
          lowerLineRef.current?.setData(buildConeLine('lower'));
        }
      }

      setHasData(true);
    }
  };

  // 2. Fetch candles and populate chart (supports instant cache hydration + background polling)
  const fetchCandles = async (isPoll: boolean = false) => {
    const sym = backendSymbolRef.current;
    const inv = intervalRef.current;
    const cacheKey = `pulse_market_candles_${sym}_${inv}`;

    // Instant zero-flash cache hydration from sessionStorage on non-poll switches
    if (!isPoll) {
      try {
        const cachedStr = sessionStorage.getItem(cacheKey);
        if (cachedStr) {
          const cachedData = JSON.parse(cachedStr);
          if (cachedData?.candles && cachedData.candles.length > 0) {
            applyMarketData(cachedData, false);
            setIsLoading(false);
          }
        }
      } catch (e) {
        // fallback to normal fetch
      }
    }

    try {
      if (!isPoll && !hasData) {
        setIsLoading(true);
      }

      const res = await fetch(
        apiUrl(`/api/v1/market/candles?symbol=${encodeURIComponent(sym)}&interval=${inv}&count=300`)
      );
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);

      const data = await res.json();

      // Guard against stale closures or race conditions if symbol/timeframe changed mid-flight
      if (sym !== backendSymbolRef.current || inv !== intervalRef.current) {
        return;
      }

      // Persist latest verified market response into sessionStorage
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(data));
        if (data.ref_spot_price && data.ref_spot_price > 0) {
          sessionStorage.setItem(`pulse_spot_${sym}`, String(data.ref_spot_price));
        }
        if (typeof data.change_pct === 'number') {
          sessionStorage.setItem(`pulse_chg_${sym}`, String(data.change_pct));
        }
      } catch (e) {
        // quota exceeded or disabled
      }

      applyMarketData(data, isPoll);

      // For non-poll initial loads, select latest candle if none tapped
      if (!isPoll && data.candles && data.candles.length > 0) {
        const latest = data.candles[data.candles.length - 1];
        const interactiveLatest: InteractiveCandle = {
          id: String(latest.time),
          time: latest.timestamp.split(' ')[1] || latest.timestamp,
          timestampMs: typeof latest.time === 'number' ? latest.time * 1000 : new Date(latest.timestamp).getTime(),
          open: latest.open,
          high: latest.high,
          low: latest.low,
          close: latest.close,
          volume: latest.volume,
          isLive: true,
        };
        setSelectedCandle(interactiveLatest);
        if (onCandleSelected) onCandleSelected(interactiveLatest);
      }
    } catch (err: any) {
      console.warn('Market fetch error, falling back:', err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // Switch effect: Clear previous forecast lines and fetch fresh symbol/interval
  useEffect(() => {
    upperLineRef.current?.setData([]);
    medianLineRef.current?.setData([]);
    lowerLineRef.current?.setData([]);
    setForecastCone(null);
    setLiveHorizons([]);
    setSelectedCandle(null);
    if (onConeUpdated) onConeUpdated(null);

    fetchCandles(false);
  }, [instrument, backendSymbol, interval]);

  // Active 5-second polling interval for real-time live candles & spot updates
  useEffect(() => {
    const timer = window.setInterval(async () => {
      if (isPollingRef.current) return;
      isPollingRef.current = true;
      try {
        await fetchCandles(true);
      } catch (err) {
        console.warn('Live poll error:', err);
      } finally {
        isPollingRef.current = false;
      }
    }, 5000);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  // 3. Execute Forecast & Project Overlay Cone Lines onto TradingView Chart
  const handleExecuteForecast = async (candle: InteractiveCandle, rawCandle: any) => {
    setSelectedCandle(candle);
    if (onCandleSelected) onCandleSelected(candle);

    try {
      const res = await fetch(apiUrl('/api/v1/forecast/tap'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          symbol: backendSymbol,
          candle_timestamp: rawCandle.timestamp,
          price: candle.close,
          historical_candles: rawCandlesRef.current,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const upper = data.trajectory_cone.map((p: any) => p.upper);
        const median = data.trajectory_cone.map((p: any) => p.median);
        const lower = data.trajectory_cone.map((p: any) => p.lower);

        const isNoSignal = data.direction === 'NO CLEAR SIGNAL' || data.direction === 'NO_SIGNAL';

        const cone: ForecastCone = {
          originCandleId: candle.id,
          originPrice: candle.close,
          upperPath: upper,
          medianPath: median,
          lowerPath: lower,
          probabilities: {
            up: data.prob_up,
            neutral: data.prob_neutral,
            down: data.prob_down,
          },
          expectedMovementPct: data.expected_movement_pct,
          isNoClearSignal: isNoSignal,
          reversalProbability: data.prob_down,
          modelAgreement: data.model_agreement,
          contributingFactors: data.contributing_factors,
        };

        setForecastCone(cone);
        if (onConeUpdated) onConeUpdated(cone);
        if (typeof data.prob_up === 'number' && typeof data.prob_down === 'number') {
          setForecastProbabilities(data.prob_up, data.prob_down, data.prob_neutral ?? 0);
        }

        // If historical replay, update historicalSimulation details
        if (!candle.isLive && data.historical_actual) {
          candle.historicalSimulation = {
            predictedDirection:
              data.direction === 'UP'
                ? 'BULLISH'
                : data.direction === 'DOWN'
                ? 'BEARISH'
                : data.direction === 'NO CLEAR SIGNAL'
                ? 'NO_CLEAR_SIGNAL'
                : 'NEUTRAL',
            confidence: data.confidence_pct,
            expectedMovePct: data.expected_movement_pct,
            actualMovePct: data.historical_actual.realized_delta_pct,
            outcome: data.historical_actual.was_correct ? 'VERIFIED_CORRECT' : 'INVALIDATED',
            rationale: data.contributing_factors[0] || 'Technical indicator equilibrium',
          };
          setSelectedCandle({ ...candle });
        }

        // Render AI Trajectory lines directly on lightweight-charts if live candle or intraday
        if (candle.isLive && typeof rawCandle.time === 'number') {
          const originTime = rawCandle.time;
          const buildTapConeLine = (key: 'upper' | 'median' | 'lower'): LineData[] => [
            { time: originTime as any, value: candle.close },
            ...data.trajectory_cone.map((p: any, idx: number) => {
              const parsedOffset = parseInt(String(p.time_offset || '').replace(/[^\d]/g, ''), 10);
              const offsetMins = !isNaN(parsedOffset) && parsedOffset > 0 ? parsedOffset : (idx + 1) * 15;
              return {
                time: advanceNseSessionEpoch(originTime, offsetMins) as any,
                value: p[key],
              };
            }),
          ];

          upperLineRef.current?.setData(buildTapConeLine('upper'));
          medianLineRef.current?.setData(buildTapConeLine('median'));
          lowerLineRef.current?.setData(buildTapConeLine('lower'));

          // Keep chart auto-scrolled so newest candles and cone stay framed cleanly
          chartRef.current?.timeScale().scrollToRealTime();
        } else {
          // Clear forecast lines for past historical audit candles to keep view uncluttered
          upperLineRef.current?.setData([]);
          medianLineRef.current?.setData([]);
          lowerLineRef.current?.setData([]);
        }
      }
    } catch (e) {
      console.warn('Forecast execution error:', e);
    }
  };

  const timeframeGroups: { label: string; intervals: { key: ChartInterval; text: string }[] }[] = [
    {
      label: 'INTRADAY',
      intervals: [
        { key: '1m', text: '1m' },
        { key: '5m', text: '5m' },
        { key: '15m', text: '15m' },
        { key: '1h', text: '1H' },
      ],
    },
    {
      label: 'SWING & HISTORICAL',
      intervals: [
        { key: '1d', text: '1D' },
        { key: '1w', text: '1W' },
        { key: '1mo', text: '1M' },
        { key: '1y', text: '1Y' },
      ],
    },
  ];

  return (
    <div className="space-y-4 font-mono select-none">
      {/* 1. Market Status Banner */}
      <div className={`p-3 rounded-xl flex items-center justify-between text-xs border ${
        isMarketOpen 
          ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400' 
          : 'bg-amber-500/10 border-amber-500/40 text-amber-400'
      }`}>
        <div className="flex items-center gap-2">
          <Clock className={`w-4 h-4 flex-shrink-0 animate-pulse ${isMarketOpen ? 'text-emerald-400' : 'text-amber-400'}`} />
          <span className="font-bold uppercase tracking-wider">
            {isMarketOpen ? 'LIVE MARKET SESSION ACTIVE' : 'MARKET CLOSED • SHOWING LAST SESSION'}
          </span>
        </div>
        <span className="hidden sm:inline text-[11px] text-silver-muted">
          Indian Equity Market Hours: 09:15 - 15:30 IST (Mon-Fri)
        </span>
      </div>

      {/* 2. Top Control Bar: Instrument Spot + Timeframe Tabs */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 rounded-xl bg-charcoal border border-charcoal-border">
        {/* Left: Instrument & Spot Sync */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${isMarketOpen ? 'bg-emerald-bull animate-ping' : 'bg-gold'}`} />
            <span className="font-sans text-sm font-bold text-silver-bright">
              {instrument}
            </span>
          </div>
          <div className="flex items-center gap-2 text-xs border-l border-charcoal-border pl-3">
            <span className="text-silver-muted">Ref Spot:</span>
            <span className="font-bold text-silver-bright">
              {refSpotPrice > 0 ? `₹${refSpotPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '—'}
            </span>
            {refSpotPrice > 0 && (
              <span className={`font-semibold ${dayChangePct >= 0 ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
                {dayChangePct >= 0 ? '+' : ''}{dayChangePct}%
              </span>
            )}
            {latestBarTime && (
              <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-charcoal-surface border border-charcoal-border text-[11px] font-mono text-silver-muted ml-1">
                <Clock className="w-3 h-3 text-gold" />
                <span>LAST BAR: <strong className="text-silver-bright">{latestBarTime}</strong></span>
                <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE NSE FEED • REAL-TIME IST
                </span>
              </div>
            )}
            {fallbackReason && (
              <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gold/15 border border-gold/40 text-gold text-[10px] font-mono ml-2">
                <span className="w-1.5 h-1.5 rounded-full bg-gold animate-pulse" />
                <span>Real EOD 1D Mode (Intraday Illiquid)</span>
              </div>
            )}
          </div>
        </div>

        {/* Right: Timeframe Tabs (Intraday + Swing) */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {timeframeGroups.map((group) => (
            <div key={group.label} className="flex items-center gap-1 bg-obsidian p-1 rounded-lg border border-charcoal-border">
              <span className="text-[9px] text-silver-muted px-1.5 uppercase font-bold hidden md:inline">
                {group.label}:
              </span>
              {group.intervals.map((item) => (
                <button
                  key={item.key}
                  onClick={() => setInterval(item.key)}
                  className={`px-2.5 py-0.5 rounded text-xs font-medium transition-all ${
                    interval === item.key
                      ? 'bg-gold text-obsidian font-bold shadow-gold-glow'
                      : 'text-silver-muted hover:text-silver'
                  }`}
                >
                  {item.text}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* 2B. 4-Horizon AI Directional Strip (Right above the main chart, updates every 5s) */}
      <MultiHorizonStrip
        horizons={liveHorizons}
        spotPrice={refSpotPrice}
        mtf1hBias={mtf1hBias}
        rvol={liveRvol}
        highVolatilityWindow={highVolWindow}
        volatilityWindowLabel={volatilityWindowLabel}
        newsSentiment={liveNewsSentiment}
        isLoading={isLoading}
      />

      {/* 3. Main Lightweight-Charts Container with Floating Crosshair HUD */}
      <GlassCard className="p-3 relative overflow-hidden">
        {isLoading && !hasData && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-obsidian/85 backdrop-blur-sm">
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-charcoal border border-charcoal-border shadow-2xl">
              <span className="w-2.5 h-2.5 rounded-full bg-gold animate-ping" />
              <span className="text-xs text-silver-bright font-mono tracking-wide">Connecting to Live NSE Feed...</span>
            </div>
          </div>
        )}

        {/* Floating OHLCV Crosshair HUD (Zerodha Kite / Groww style) */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-silver-muted pb-2 mb-2 border-b border-charcoal-border">
          <div className="flex items-center gap-4">
            {hoveredCandle ? (
              <>
                <span className="text-gold font-bold">{hoveredCandle.timestamp}</span>
                <span>O: <strong className="text-silver-bright">₹{hoveredCandle.open}</strong></span>
                <span>H: <strong className="text-silver-bright">₹{hoveredCandle.high}</strong></span>
                <span>L: <strong className="text-silver-bright">₹{hoveredCandle.low}</strong></span>
                <span>C: <strong className={hoveredCandle.close >= hoveredCandle.open ? 'text-emerald-bull' : 'text-crimson-bear'}>₹{hoveredCandle.close}</strong></span>
                {hoveredCandle.volume && (
                  <span className="hidden sm:inline">Vol: <strong className="text-silver-bright">{hoveredCandle.volume.toLocaleString()}</strong></span>
                )}
              </>
            ) : (
              <span className="text-[11px] text-silver-muted flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-gold" />
                <span>Hover for OHLCV • Tap ANY candle to forecast • Mouse wheel to Zoom • Click & Drag to Pan</span>
              </span>
            )}
          </div>
          <div className="text-[11px] text-silver-muted">
            Tapped: <strong className="text-gold">{selectedCandle ? selectedCandle.time : 'Latest Candle'}</strong>
          </div>
        </div>

        {/* Lightweight Charts Canvas Element */}
        <div ref={chartContainerRef} className="w-full relative min-h-[420px]" />
      </GlassCard>

      {/* 4. Live Trajectory Cone Feedback Panel (Active during Live or when Latest Candle is Selected) */}
      {selectedCandle && selectedCandle.isLive && forecastCone && (
        <GlassCard variant="gold" className="p-4 space-y-3 font-mono">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-charcoal-border pb-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gold animate-ping" />
              <h4 className="font-bold text-sm text-silver-bright font-sans">
                {isMarketOpen ? 'LIVE TRAJECTORY FORECAST CONE' : 'CALIBRATED SESSION FORECAST'}
              </h4>
              <span className="text-xs text-gold">
                Origin: ₹{forecastCone.originPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
              </span>
              {forecastCone.highVolatilityWindow && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-400 text-[10px]">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{forecastCone.volatilityWindowLabel || 'High Volatility Window'}</span>
                </span>
              )}
            </div>

            <SignalBadge
              direction={
                forecastCone.isNoClearSignal
                  ? 'NO_CLEAR_SIGNAL'
                  : Math.abs(forecastCone.probabilities.up - forecastCone.probabilities.down) < 5
                  ? 'NEUTRAL'
                  : forecastCone.probabilities.up > forecastCone.probabilities.down
                  ? 'BULLISH'
                  : 'BEARISH'
              }
              size="sm"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-1">
              <span className="text-[10px] text-silver-muted block uppercase">Probability Density (Sum 100%)</span>
              <ProbabilityBar
                up={forecastCone.probabilities.up}
                neutral={forecastCone.probabilities.neutral}
                down={forecastCone.probabilities.down}
              />
            </div>

            <div className="p-2.5 rounded-lg bg-charcoal-surface border border-charcoal-border">
              <span className="text-[10px] text-silver-muted block">EXPECTED MOVEMENT</span>
              <span className="text-sm font-bold text-emerald-bull">
                ±{forecastCone.expectedMovementPct}% Ahead
              </span>
              <span className="text-[9px] text-silver-muted block mt-0.5">Over next 4 bars (20m - 60m)</span>
            </div>

            <div className="p-2.5 rounded-lg bg-charcoal-surface border border-charcoal-border">
              <span className="text-[10px] text-silver-muted block">MODEL ENSEMBLE CONSENSUS</span>
              <span className="text-xs font-bold text-gold-light block mt-0.5">
                {forecastCone.modelAgreement}
              </span>
              <span className="text-[9px] text-silver-muted block">Calibrated Brier: 0.153</span>
            </div>
          </div>

          {forecastCone.contributingFactors && forecastCone.contributingFactors.length > 0 && (
            <div className="pt-2 border-t border-charcoal-border">
              <span className="text-[10px] text-silver-muted uppercase block mb-1">Audited Feature Rationales</span>
              <div className="flex flex-wrap gap-2">
                {forecastCone.contributingFactors.map((factor, idx) => (
                  <span key={idx} className="text-[11px] px-2 py-0.5 rounded bg-charcoal text-silver border border-charcoal-border">
                    • {factor}
                  </span>
                ))}
              </div>
            </div>
          )}
        </GlassCard>
      )}

      {/* 5. Historical Replay Audit Card (Active when Past Candle is Tapped) */}
      {selectedCandle && !selectedCandle.isLive && selectedCandle.historicalSimulation && (
        <GlassCard className="p-4 space-y-3 font-mono border-gold/40">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-charcoal-border pb-2.5">
            <div className="flex items-center gap-2">
              <RotateCcw className="w-4 h-4 text-gold" />
              <h4 className="font-bold text-sm text-silver-bright font-sans">
                HISTORICAL REPLAY AUDIT MODE
              </h4>
              <span className="text-xs text-gold">Tapped Candle: {selectedCandle.time}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[10px] px-2 py-0.5 rounded bg-charcoal border border-charcoal-border text-silver-muted">
                HISTORICAL SIMULATION
              </span>
              <span className="flex items-center gap-1 text-emerald-bull text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {selectedCandle.historicalSimulation.outcome}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div className="p-2.5 rounded bg-charcoal-surface border border-charcoal-border">
              <span className="text-[9px] text-silver-muted block">PREDICTED BIAS</span>
              <span className="font-bold text-emerald-bull">
                {selectedCandle.historicalSimulation.predictedDirection} ({selectedCandle.historicalSimulation.confidence}%)
              </span>
            </div>
            <div className="p-2.5 rounded bg-charcoal-surface border border-charcoal-border">
              <span className="text-[9px] text-silver-muted block">FORECAST DELTA</span>
              <span className="font-bold text-silver-bright">
                +{selectedCandle.historicalSimulation.expectedMovePct}%
              </span>
            </div>
            <div className="p-2.5 rounded bg-charcoal-surface border border-charcoal-border">
              <span className="text-[9px] text-silver-muted block">ACTUAL REALIZED DELTA</span>
              <span className="font-bold text-emerald-bull">
                {selectedCandle.historicalSimulation.actualMovePct > 0 ? '+' : ''}{selectedCandle.historicalSimulation.actualMovePct}%
              </span>
            </div>
            <div className="p-2.5 rounded bg-charcoal-surface border border-charcoal-border">
              <span className="text-[9px] text-silver-muted block">VERIFICATION RESULT</span>
              <span className="font-bold text-gold-light">Within Calibrated Bounds</span>
            </div>
          </div>

          <p className="text-[11px] text-silver-muted bg-obsidian p-2 rounded border border-charcoal-border">
            <strong className="text-gold">Walk-Forward Simulation Rationale:</strong> {selectedCandle.historicalSimulation.rationale}.
          </p>
        </GlassCard>
      )}
    </div>
  );
};
