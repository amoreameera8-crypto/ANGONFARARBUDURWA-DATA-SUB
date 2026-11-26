import React, { useMemo, useState } from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { Language, ThemeMode, TransactionRecord } from '../types';
import { t } from '../i18n/translations';

interface DataSpendChartProps {
  lang: Language;
  theme: ThemeMode;
  transactions: TransactionRecord[];
}

interface MonthlySpendPoint {
  key: string;
  monthLabel: string;
  fullMonthLabel: string;
  dataSpend: number;
  otherSpend: number;
  trendAvg: number;
  dataCount: number;
}

export function DataSpendChart({ lang, theme, transactions }: DataSpendChartProps) {
  const [chartMode, setChartMode] = useState<'data' | 'all'>('data');

  const isDark = theme === 'dark';

  const monthlyData = useMemo<MonthlySpendPoint[]>(() => {
    const now = new Date();
    const buckets: MonthlySpendPoint[] = [];

    for (let offset = 5; offset >= 0; offset--) {
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const monthLabel = d.toLocaleDateString('en-US', { month: 'short' });
      const fullMonthLabel = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      buckets.push({
        key,
        monthLabel,
        fullMonthLabel,
        dataSpend: 0,
        otherSpend: 0,
        trendAvg: 0,
        dataCount: 0,
      });
    }

    const byKey = new Map(buckets.map((b) => [b.key, b]));

    for (const tx of transactions) {
      if (tx.status !== 'success') continue;
      if (tx.type === 'wallet_fund' || tx.type === 'referral_claim') continue;

      const d = new Date(tx.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = byKey.get(key);
      if (!bucket) continue;

      if (tx.type === 'data') {
        bucket.dataSpend = Number((bucket.dataSpend + tx.amount).toFixed(2));
        bucket.dataCount += 1;
      } else {
        bucket.otherSpend = Number((bucket.otherSpend + tx.amount).toFixed(2));
      }
    }

    // 2-month rolling trend average for smooth expenditure trajectory
    for (let i = 0; i < buckets.length; i++) {
      if (i === 0) {
        buckets[i].trendAvg = buckets[i].dataSpend;
      } else {
        buckets[i].trendAvg = Math.round((buckets[i - 1].dataSpend + buckets[i].dataSpend) / 2);
      }
    }

    return buckets;
  }, [transactions]);

  const sixMonthDataTotal = useMemo(
    () => monthlyData.reduce((sum, m) => sum + m.dataSpend, 0),
    [monthlyData]
  );

  const currentMonth = monthlyData[monthlyData.length - 1];
  const prevMonth = monthlyData[monthlyData.length - 2];

  const monthDeltaPct = useMemo(() => {
    if (!currentMonth || !prevMonth || prevMonth.dataSpend <= 0) return null;
    return ((currentMonth.dataSpend - prevMonth.dataSpend) / prevMonth.dataSpend) * 100;
  }, [currentMonth, prevMonth]);

  const activeMonthsCount = monthlyData.filter((m) => m.dataSpend > 0).length || 1;
  const monthlyAvg = sixMonthDataTotal / Math.max(1, activeMonthsCount);

  const hasAnyData = monthlyData.some((m) => m.dataSpend > 0 || m.otherSpend > 0);

  const axisTickColor = isDark ? '#B4A7C9' : '#6B5F7A';
  const gridStroke = isDark ? '#2E2144' : '#ECE6F5';
  const dataBarColor = isDark ? '#A855F7' : '#581C87';
  const otherBarColor = isDark ? '#4C3673' : '#DDD6FE';
  const trendStrokeColor = isDark ? '#F3D27A' : '#CA8A04';

  return (
    <section className="bg-white dark:bg-[#191127] rounded-2xl border border-[#E6DDF2] dark:border-[#2E2144] p-6 space-y-5">
      {/* Header + Segmented View Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#F1ECF8] dark:border-[#2E2144]">
        <div>
          <h3 className="font-display font-bold text-base sm:text-lg text-[#1A1025] dark:text-[#F5F2FA]">
            {t(lang, 'dataSpendTrendsTitle')}
          </h3>
          <p className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9] mt-0.5">
            {t(lang, 'dataSpendTrendsDesc')}
          </p>
        </div>

        <div className="inline-flex p-1 bg-[#F4F0FA] dark:bg-[#130C20] border border-[#E6DDF2] dark:border-[#2E2144] rounded-xl self-start">
          <button
            type="button"
            onClick={() => setChartMode('data')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              chartMode === 'data'
                ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                : 'text-[#6B5F7A] dark:text-[#B4A7C9] hover:text-[#1A1025] dark:hover:text-[#F5F2FA]'
            }`}
          >
            {t(lang, 'dataOnlyMode')}
          </button>
          <button
            type="button"
            onClick={() => setChartMode('all')}
            className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              chartMode === 'all'
                ? 'bg-white dark:bg-[#231836] text-[#3B0764] dark:text-[#F3D27A] shadow-sm'
                : 'text-[#6B5F7A] dark:text-[#B4A7C9] hover:text-[#1A1025] dark:hover:text-[#F5F2FA]'
            }`}
          >
            {t(lang, 'dataVsBillsMode')}
          </button>
        </div>
      </div>

      {/* 3-Metric Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div>
          <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'thisMonthData')}</div>
          <div className="flex items-baseline gap-2.5 mt-1">
            <span className="font-mono font-bold text-2xl text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
              ₦{(currentMonth?.dataSpend || 0).toLocaleString('en-NG')}
            </span>
            {monthDeltaPct !== null && (
              <span
                className={`inline-flex items-center gap-1 text-xs font-mono font-semibold tabular-nums ${
                  monthDeltaPct <= 0
                    ? 'text-[#15803D] dark:text-emerald-400'
                    : 'text-[#CA8A04] dark:text-[#F3D27A]'
                }`}
              >
                {monthDeltaPct <= 0 ? (
                  <TrendingDown className="w-3.5 h-3.5" />
                ) : (
                  <TrendingUp className="w-3.5 h-3.5" />
                )}
                <span>
                  {monthDeltaPct > 0 ? '+' : ''}
                  {monthDeltaPct.toFixed(1)}%
                </span>
              </span>
            )}
          </div>
        </div>

        <div className="sm:border-l sm:border-[#F1ECF8] dark:sm:border-[#2E2144] sm:pl-5">
          <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'sixMonthTotal')}</div>
          <div className="font-mono font-bold text-2xl text-[#1A1025] dark:text-[#F5F2FA] tabular-nums mt-1">
            ₦{sixMonthDataTotal.toLocaleString('en-NG')}
          </div>
        </div>

        <div className="sm:border-l sm:border-[#F1ECF8] dark:sm:border-[#2E2144] sm:pl-5">
          <div className="text-xs text-[#6B5F7A] dark:text-[#B4A7C9]">{t(lang, 'monthlyAverage')}</div>
          <div className="font-mono font-bold text-2xl text-[#1A1025] dark:text-[#F5F2FA] tabular-nums mt-1">
            ₦{Math.round(monthlyAvg).toLocaleString('en-NG')}
          </div>
        </div>
      </div>

      {/* Recharts Visualization */}
      {!hasAnyData ? (
        <div className="py-10 text-center text-xs text-[#6B5F7A] dark:text-[#B4A7C9] leading-relaxed">
          {t(lang, 'noSpendingDataYet')}
        </div>
      ) : (
        <div className="w-full h-[270px] pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={monthlyData} margin={{ top: 10, right: 10, left: -8, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridStroke} />
              <XAxis
                dataKey="monthLabel"
                tick={{ fill: axisTickColor, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: axisTickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(val: number) => (val >= 1000 ? `₦${(val / 1000).toFixed(1)}k` : `₦${val}`)}
              />
              <Tooltip
                cursor={{ fill: isDark ? 'rgba(212, 175, 55, 0.08)' : 'rgba(88, 28, 135, 0.05)' }}
                content={({ active, payload }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const point = payload[0].payload as MonthlySpendPoint;
                  return (
                    <div className="rounded-xl bg-white dark:bg-[#191127] border border-[#E6DDF2] dark:border-[#362752] shadow-xl px-3.5 py-2.5 text-xs space-y-1.5">
                      <div className="font-display font-bold text-[#1A1025] dark:text-[#F5F2FA]">
                        {point.fullMonthLabel}
                      </div>
                      <div className="flex items-center justify-between gap-4 text-[#4A3F57] dark:text-[#B4A7C9]">
                        <span>{t(lang, 'dataSpendLabel')}</span>
                        <span className="font-mono font-bold text-[#3B0764] dark:text-[#F3D27A] tabular-nums">
                          ₦{point.dataSpend.toLocaleString('en-NG')} ({point.dataCount}{' '}
                          {t(lang, 'bundlesCountLabel')})
                        </span>
                      </div>
                      {chartMode === 'all' && (
                        <div className="flex items-center justify-between gap-4 text-[#4A3F57] dark:text-[#B4A7C9]">
                          <span>{t(lang, 'otherBillsLabel')}</span>
                          <span className="font-mono font-semibold text-[#1A1025] dark:text-[#F5F2FA] tabular-nums">
                            ₦{point.otherSpend.toLocaleString('en-NG')}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-4 text-[#4A3F57] dark:text-[#B4A7C9]">
                        <span>{t(lang, 'trendLineLabel')}</span>
                        <span className="font-mono font-semibold text-[#CA8A04] dark:text-[#F3D27A] tabular-nums">
                          ₦{point.trendAvg.toLocaleString('en-NG')}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px', color: axisTickColor }}
              />
              <Bar
                dataKey="dataSpend"
                name={t(lang, 'dataSpendLabel')}
                fill={dataBarColor}
                radius={[6, 6, 0, 0]}
                maxBarSize={38}
              />
              {chartMode === 'all' && (
                <Bar
                  dataKey="otherSpend"
                  name={t(lang, 'otherBillsLabel')}
                  fill={otherBarColor}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={38}
                />
              )}
              <Line
                type="monotone"
                dataKey="trendAvg"
                name={t(lang, 'trendLineLabel')}
                stroke={trendStrokeColor}
                strokeWidth={2.5}
                dot={{ r: 4, fill: trendStrokeColor, strokeWidth: 0 }}
                activeDot={{ r: 6 }}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
