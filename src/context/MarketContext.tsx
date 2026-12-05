import React, { createContext, useContext, useState, ReactNode } from 'react';
import { MarketInstrument } from '../types';
import indianStocksRaw from '../data/indian_stocks.json';

export interface SelectedInstrument {
  symbol: string;
  name: MarketInstrument | string;
  displayName?: string;
  sector?: string;
  cap?: string;
  exchange?: string;
  basePrice?: number;
}

export interface IndianStockItem {
  symbol: string;
  ticker: string;
  name: string;
  sector: string;
  cap: string;
  exchange: string;
  base_price: number;
}

export const ALL_INDIAN_STOCKS: IndianStockItem[] = indianStocksRaw as IndianStockItem[];

// Build fast O(1) lookup dictionary for all 2,660+ Indian instruments
const STOCKS_LOOKUP = new Map<string, SelectedInstrument>();

ALL_INDIAN_STOCKS.forEach(stock => {
  const item: SelectedInstrument = {
    symbol: stock.symbol,
    name: stock.ticker,
    displayName: stock.name,
    sector: stock.sector,
    cap: stock.cap,
    exchange: stock.exchange,
    basePrice: stock.base_price,
  };
  STOCKS_LOOKUP.set(stock.ticker.toUpperCase(), item);
  STOCKS_LOOKUP.set(stock.symbol.toUpperCase(), item);
  STOCKS_LOOKUP.set(stock.name.toUpperCase(), item);
});

export const INSTRUMENTS_CATALOG: Record<string, SelectedInstrument> = {
  'NIFTY 50': { symbol: '^NSEI', name: 'NIFTY 50', displayName: 'NIFTY 50', sector: 'Index', cap: 'INDEX', exchange: 'NSE', basePrice: 25846.90 },
  '^NSEI': { symbol: '^NSEI', name: 'NIFTY 50', displayName: 'NIFTY 50', sector: 'Index', cap: 'INDEX', exchange: 'NSE', basePrice: 25846.90 },
  'BANK NIFTY': { symbol: '^NSEBANK', name: 'BANK NIFTY', displayName: 'BANK NIFTY', sector: 'Index', cap: 'INDEX', exchange: 'NSE', basePrice: 63908.9 },
  '^NSEBANK': { symbol: '^NSEBANK', name: 'BANK NIFTY', displayName: 'BANK NIFTY', sector: 'Index', cap: 'INDEX', exchange: 'NSE', basePrice: 63908.9 },
  'SENSEX': { symbol: '^BSESN', name: 'SENSEX', displayName: 'BSE SENSEX', sector: 'Index', cap: 'INDEX', exchange: 'BSE', basePrice: 80120.5 },
  '^BSESN': { symbol: '^BSESN', name: 'SENSEX', displayName: 'BSE SENSEX', sector: 'Index', cap: 'INDEX', exchange: 'BSE', basePrice: 80120.5 },
  'RELIANCE': { symbol: 'RELIANCE.NS', name: 'RELIANCE', displayName: 'Reliance Industries', sector: 'Energy & Petrochemicals', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 1382.1 },
  'RELIANCE.NS': { symbol: 'RELIANCE.NS', name: 'RELIANCE', displayName: 'Reliance Industries', sector: 'Energy & Petrochemicals', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 1382.1 },
  'TCS': { symbol: 'TCS.NS', name: 'TCS', displayName: 'Tata Consultancy Services', sector: 'IT Services & Consulting', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 4120.8 },
  'TCS.NS': { symbol: 'TCS.NS', name: 'TCS', displayName: 'Tata Consultancy Services', sector: 'IT Services & Consulting', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 4120.8 },
  'HDFCBANK': { symbol: 'HDFCBANK.NS', name: 'HDFCBANK', displayName: 'HDFC Bank', sector: 'Banking & Financial Services', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 869.85 },
  'HDFCBANK.NS': { symbol: 'HDFCBANK.NS', name: 'HDFCBANK', displayName: 'HDFC Bank', sector: 'Banking & Financial Services', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 869.85 },
  'INFY': { symbol: 'INFY.NS', name: 'INFY', displayName: 'Infosys', sector: 'IT Services & Software', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 1890.3 },
  'INFY.NS': { symbol: 'INFY.NS', name: 'INFY', displayName: 'Infosys', sector: 'IT Services & Software', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 1890.3 },
  'ICICIBANK': { symbol: 'ICICIBANK.NS', name: 'ICICIBANK', displayName: 'ICICI Bank', sector: 'Banking & Financial Services', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 1240.6 },
  'ICICIBANK.NS': { symbol: 'ICICIBANK.NS', name: 'ICICIBANK', displayName: 'ICICI Bank', sector: 'Banking & Financial Services', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 1240.6 },
  'SBIN': { symbol: 'SBIN.NS', name: 'SBIN', displayName: 'State Bank of India', sector: 'Public Sector Banking', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 810.25 },
  'SBIN.NS': { symbol: 'SBIN.NS', name: 'SBIN', displayName: 'State Bank of India', sector: 'Public Sector Banking', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 810.25 },
  'BHARTIARTL': { symbol: 'BHARTIARTL.NS', name: 'BHARTIARTL', displayName: 'Bharti Airtel', sector: 'Telecommunications', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 1560.7 },
  'BHARTIARTL.NS': { symbol: 'BHARTIARTL.NS', name: 'BHARTIARTL', displayName: 'Bharti Airtel', sector: 'Telecommunications', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 1560.7 },
  'TATAMOTORS': { symbol: 'TATAMOTORS.NS', name: 'TATAMOTORS', displayName: 'Tata Motors', sector: 'Automobile & EV', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 995.4 },
  'TATAMOTORS.NS': { symbol: 'TATAMOTORS.NS', name: 'TATAMOTORS', displayName: 'Tata Motors', sector: 'Automobile & EV', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 995.4 },
  'ITC': { symbol: 'ITC.NS', name: 'ITC', displayName: 'ITC Limited', sector: 'FMCG & Conglomerate', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 490.1 },
  'ITC.NS': { symbol: 'ITC.NS', name: 'ITC', displayName: 'ITC Limited', sector: 'FMCG & Conglomerate', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 490.1 },
  'LT': { symbol: 'LT.NS', name: 'LT', displayName: 'Larsen & Toubro', sector: 'Infrastructure & Engineering', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 3650.9 },
  'LT.NS': { symbol: 'LT.NS', name: 'LT', displayName: 'Larsen & Toubro', sector: 'Infrastructure & Engineering', cap: 'LARGE_CAP', exchange: 'NSE', basePrice: 3650.9 },
};

interface MarketContextType {
  selectedInstrument: SelectedInstrument;
  setSelectedInstrument: (inst: SelectedInstrument | string) => void;
  refSpotPrice: number;
  setRefSpotPrice: (price: number) => void;
  dayChangePct: number;
  setDayChangePct: (chg: number) => void;
  probUp: number;
  probDown: number;
  probNeutral: number;
  setForecastProbabilities: (up: number, down: number, neutral: number) => void;
}

const getCachedSpot = (sym: string = '^NSEI', fallback: number = 0): number => {
  try {
    const s = sessionStorage.getItem(`pulse_spot_${sym}`);
    return s ? Number(s) : fallback;
  } catch {
    return fallback;
  }
};

const getCachedChg = (sym: string = '^NSEI', fallback: number = 0): number => {
  try {
    const s = sessionStorage.getItem(`pulse_chg_${sym}`);
    return s ? Number(s) : fallback;
  } catch {
    return fallback;
  }
};

const defaultInstrument: SelectedInstrument = {
  symbol: '^NSEI',
  name: 'NIFTY 50',
  displayName: 'NIFTY 50',
  basePrice: getCachedSpot('^NSEI', 25846.90),
};

const MarketContext = createContext<MarketContextType>({
  selectedInstrument: defaultInstrument,
  setSelectedInstrument: () => {},
  refSpotPrice: getCachedSpot('^NSEI', 25846.90),
  setRefSpotPrice: () => {},
  dayChangePct: getCachedChg('^NSEI', 0.94),
  setDayChangePct: () => {},
  probUp: 0.76,
  probDown: 0.12,
  probNeutral: 0.12,
  setForecastProbabilities: () => {},
});

export const MarketProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [selectedInstrument, setSelectedInstrumentState] = useState<SelectedInstrument>(defaultInstrument);
  const [refSpotPrice, setRefSpotPrice] = useState<number>(() => getCachedSpot('^NSEI', 25846.90));
  const [dayChangePct, setDayChangePct] = useState<number>(() => getCachedChg('^NSEI', 0.94));
  const [probUp, setProbUp] = useState<number>(0.76);
  const [probDown, setProbDown] = useState<number>(0.12);
  const [probNeutral, setProbNeutral] = useState<number>(0.12);

  const setForecastProbabilities = (up: number, down: number, neutral: number) => {
    setProbUp(up);
    setProbDown(down);
    setProbNeutral(neutral);
  };

  const setSelectedInstrument = (inst: SelectedInstrument | string) => {
    if (typeof inst === 'string') {
      const upper = inst.toUpperCase();
      const match = STOCKS_LOOKUP.get(upper) ||
                    INSTRUMENTS_CATALOG[inst] || 
                    INSTRUMENTS_CATALOG[upper] || 
                    Object.values(INSTRUMENTS_CATALOG).find(c => c.symbol.toUpperCase() === upper || (typeof c.name === 'string' && c.name.toUpperCase() === upper));
      if (match) {
        setSelectedInstrumentState(match);
        if (match.basePrice) {
          setRefSpotPrice(match.basePrice);
        }
      } else {
        setSelectedInstrumentState({
          symbol: inst.includes('.') || inst.startsWith('^') ? inst : `${inst}.NS`,
          name: inst,
          displayName: inst,
        });
      }
    } else {
      setSelectedInstrumentState(inst);
      if (inst.basePrice) {
        setRefSpotPrice(inst.basePrice);
      }
    }
  };

  return (
    <MarketContext.Provider
      value={{
        selectedInstrument,
        setSelectedInstrument,
        refSpotPrice,
        setRefSpotPrice,
        dayChangePct,
        setDayChangePct,
        probUp,
        probDown,
        probNeutral,
        setForecastProbabilities,
      }}
    >
      {children}
    </MarketContext.Provider>
  );
};

export const useMarket = () => useContext(MarketContext);
