import React, { useState, useEffect } from 'react';
import { GlassCard } from '../components/ui/GlassCard';
import { DataStatusTag } from '../components/ui/DataStatusTag';
import { Newspaper, TrendingUp, TrendingDown, Clock, RefreshCw, Filter, Tag, AlertCircle } from 'lucide-react';
import { apiUrl } from '../utils/api';

interface NewsArticle {
  id?: string;
  headline: string;
  source: string;
  time?: string;
  timestamp?: string;
  link?: string | null;
  impact: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  score: string;
  score_val?: number;
  summary: string;
  tags: string[];
  is_live_rss?: boolean;
}

export const NewsSentimentPage: React.FC = () => {
  const [news, setNews] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [filterTag, setFilterTag] = useState<string>('ALL');
  const [lastRefreshed, setLastRefreshed] = useState<string>('Just now');

  const fetchNews = async () => {
    setLoading(true);
    try {
      const res = await fetch(apiUrl('/api/v1/news/sentiment'));
      if (res.ok) {
        const data = await res.json();
        setNews(data);
        setLastRefreshed(new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      }
    } catch (err) {
      console.error('Failed to load news:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();
    const interval = setInterval(fetchNews, 60000);
    return () => clearInterval(interval);
  }, []);

  const allTags = ['ALL', ...Array.from(new Set(news.flatMap(n => n.tags || [])))];
  const filteredNews = filterTag === 'ALL' ? news : news.filter(n => n.tags?.includes(filterTag));

  const bullishCount = news.filter(n => n.impact === 'BULLISH').length;
  const bearishCount = news.filter(n => n.impact === 'BEARISH').length;
  const neutralCount = news.filter(n => n.impact === 'NEUTRAL').length;
  const totalCount = news.length || 1;
  const bullishPct = Math.round((bullishCount / totalCount) * 100);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 font-mono">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-charcoal-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-gold" />
            <h1 className="text-2xl font-bold text-silver-bright font-sans">Institutional News Sentiment Stream</h1>
          </div>
          <p className="text-xs text-silver-muted mt-1">
            Real-time NLP-parsed Indian equity market news, RSS feeds, and weighted financial sentiment delta
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchNews}
            disabled={loading}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-charcoal-surface border border-charcoal-border text-silver-bright hover:border-gold/40 flex items-center gap-1.5 transition-all"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-gold' : 'text-silver-muted'}`} />
            Refresh Feed
          </button>
          <DataStatusTag status="LIVE_STREAM" note={`Updated: ${lastRefreshed}`} />
        </div>
      </div>

      {/* Aggregate Sentiment Gauge Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <GlassCard className="p-4 space-y-1">
          <span className="text-[10px] text-silver-muted block uppercase">Net Market Sentiment</span>
          <div className={`text-2xl font-bold ${bullishPct >= 50 ? 'text-emerald-bull' : 'text-crimson-bear'}`}>
            {bullishPct >= 50 ? 'BULLISH BIAS' : 'BEARISH BIAS'}
          </div>
          <span className="text-[10px] text-silver-muted">
            {bullishPct}% of analyzed items bullish
          </span>
        </GlassCard>

        <GlassCard className="p-4 space-y-1">
          <span className="text-[10px] text-silver-muted block uppercase">Bullish Signals</span>
          <div className="text-2xl font-bold text-emerald-bull">{bullishCount}</div>
          <span className="text-[10px] text-silver-muted">Expansion & positive flows</span>
        </GlassCard>

        <GlassCard className="p-4 space-y-1">
          <span className="text-[10px] text-silver-muted block uppercase">Bearish Signals</span>
          <div className="text-2xl font-bold text-crimson-bear">{bearishCount}</div>
          <span className="text-[10px] text-silver-muted">Macro headwinds & cautions</span>
        </GlassCard>

        <GlassCard className="p-4 space-y-1">
          <span className="text-[10px] text-silver-muted block uppercase">Neutral / Dispatches</span>
          <div className="text-2xl font-bold text-gold-light">{neutralCount}</div>
          <span className="text-[10px] text-silver-muted">Routine filings & announcements</span>
        </GlassCard>
      </div>

      {/* Tag Filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <Filter className="w-3.5 h-3.5 text-silver-muted flex-shrink-0" />
        <span className="text-xs text-silver-muted flex-shrink-0 mr-1">Filter by Sector/Stock:</span>
        {allTags.map(tag => (
          <button
            key={tag}
            onClick={() => setFilterTag(tag)}
            className={`px-2.5 py-1 rounded text-xs transition-colors flex-shrink-0 font-medium ${
              filterTag === tag
                ? 'bg-gold/20 text-gold-light border border-gold/40'
                : 'bg-charcoal-surface text-silver-muted border border-charcoal-border hover:text-silver-bright'
            }`}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* News Feed Stream */}
      <div className="space-y-3">
        {loading && news.length === 0 ? (
          <GlassCard className="p-8 text-center text-silver-muted">
            <RefreshCw className="w-6 h-6 animate-spin text-gold mx-auto mb-2" />
            Analyzing live financial news stream and computing NLP sentiment scores...
          </GlassCard>
        ) : filteredNews.length === 0 ? (
          <GlassCard className="p-8 text-center text-silver-muted">
            No articles match the selected tag filter "{filterTag}".
          </GlassCard>
        ) : (
          filteredNews.map((item, i) => (
            <GlassCard key={i} className="p-4 space-y-2 hover:border-gold/30 transition-all">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1 flex-1">
                  {item.link ? (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-bold text-sm text-silver-bright hover:text-gold font-sans leading-snug block transition-colors"
                    >
                      {item.headline}
                    </a>
                  ) : (
                    <h3 className="font-bold text-sm text-silver-bright font-sans leading-snug">
                      {item.headline}
                    </h3>
                  )}
                  {item.summary && (
                    <p className="text-xs text-silver-muted line-clamp-2">
                      {item.summary}
                    </p>
                  )}
                </div>
                <span className={`px-2.5 py-1 rounded text-[10px] font-bold border flex-shrink-0 ${
                  item.impact === 'BULLISH'
                    ? 'bg-emerald-glow border-emerald-bull/40 text-emerald-bull'
                    : item.impact === 'BEARISH'
                    ? 'bg-crimson-glow border-crimson-bear/40 text-crimson-bear'
                    : 'bg-charcoal-surface border-charcoal-border text-silver-muted'
                }`}>
                  {item.impact} ({item.score})
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-charcoal-border/50 text-[10px] text-silver-muted">
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-silver-bright">{item.source}</span>
                  {item.is_live_rss && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-bull text-[9px] font-bold">
                      LIVE RSS
                    </span>
                  )}
                  <span>•</span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-3 h-3 text-gold" />
                    {item.time || item.timestamp || 'Live IST'}
                  </span>
                </div>

                {item.tags && item.tags.length > 0 && (
                  <div className="flex items-center gap-1.5">
                    {item.tags.map(t => (
                      <span key={t} className="px-1.5 py-0.5 rounded bg-charcoal-surface border border-charcoal-border text-[9px] text-gold-light">
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </GlassCard>
          ))
        )}
      </div>

      {/* SEBI Compliance Notice */}
      <div className="p-3 rounded-lg border border-charcoal-border bg-charcoal-surface/60 text-[10px] text-silver-muted text-center flex items-center justify-center gap-2">
        <AlertCircle className="w-3.5 h-3.5 text-gold flex-shrink-0" />
        Sentiment scores are generated algorithmically via financial dictionary NLP for research and backtesting simulation only. Not investment advice.
      </div>
    </div>
  );
};