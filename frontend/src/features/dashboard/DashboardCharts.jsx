"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  Scatter,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDate } from "@/lib/dates";
import { monthLabel } from "./dashboardMetrics";

const PM_COLOR_KEYS = {
  overdue: "critical",
  scheduled: "inkSubtle",
  done: "low",
  doneLate: "medium",
  breakdown: "high",
};

const RECEIVABLE_BUCKETS = [
  { key: "not_due_0_30", label: "0–30", color: "lineStrong" },
  { key: "d31_60", label: "31–60", color: "accentBright" },
  { key: "d61_90", label: "61–90", color: "high" },
  { key: "above_90", label: "90+", color: "critical" },
];

const SHORT_CUSTOMERS = {
  "Vajra Motors Ltd.": "Vajra Motors",
  "Kestrel Tractors Ltd.": "Kestrel Tractors",
  "Bharat Driveline Systems": "Bharat Driveline",
  "Hartmann Antriebstechnik GmbH": "Hartmann",
  "Other customers": "Other customers",
};

/**
 * Recharts is given the measured pixel width directly instead of relying on
 * ResponsiveContainer, which rendered tiny SVGs under React 19 in this setup.
 */
function useMeasuredWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver((entries) => {
      const next = Math.floor(entries[0]?.contentRect?.width ?? 0);
      setWidth((current) => (current === next ? current : next));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

function tooltipStyles(colors) {
  return {
    contentStyle: {
      backgroundColor: colors.surface,
      border: `1px solid ${colors.line}`,
      borderRadius: 8,
      boxShadow: "0 8px 24px rgba(29, 27, 24, 0.12)",
      color: colors.ink,
      fontSize: 12,
      padding: "8px 10px",
    },
    labelStyle: {
      color: colors.inkMuted,
      fontSize: 11,
      marginBottom: 4,
    },
    itemStyle: {
      color: colors.ink,
      fontSize: 12,
      padding: "1px 0",
    },
    wrapperStyle: { outline: "none", zIndex: 20 },
  };
}

function legendStyle(colors) {
  return {
    fontSize: 12,
    fontWeight: 500,
    color: colors.ink,
    paddingBottom: 4,
  };
}

function tonnes(value) {
  return `${Number(value).toFixed(1)} t`;
}

export function ProductionPlanChart({ lines = [], colors }) {
  const [ref, width] = useMeasuredWidth();
  return (
    <div
      ref={ref}
      role="img"
      aria-label="Grouped bar chart of planned versus actual tonnes by production line for 1 to 28 November 2026"
      className="w-full"
    >
      {width > 0 ? (
        <BarChart
          width={width}
          height={250}
          data={lines}
          margin={{ top: 8, right: 4, left: 0, bottom: 0 }}
          barGap={4}
          barCategoryGap="26%"
        >
          <CartesianGrid vertical={false} stroke={colors.line} strokeDasharray="3 3" />
          <XAxis
            dataKey="line"
            tickLine={false}
            axisLine={{ stroke: colors.line }}
            tick={{ fill: colors.inkMuted, fontSize: 11 }}
            interval={0}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: colors.inkSubtle, fontSize: 11 }}
            width={58}
            tickFormatter={(value) => `${Number(value).toLocaleString("en-IN")} t`}
          />
          <Tooltip
            {...tooltipStyles(colors)}
            cursor={{ fill: colors.surfaceMuted, opacity: 0.55 }}
            formatter={(value, name) => [tonnes(value), name]}
          />
          <Legend
            verticalAlign="top"
            align="right"
            height={30}
            iconType="circle"
            iconSize={10}
            wrapperStyle={legendStyle(colors)}
          />
          <Bar
            dataKey="plan"
            name="Plan"
            fill={colors.inkSubtle}
            radius={[4, 4, 0, 0]}
            maxBarSize={34}
            isAnimationActive={false}
          />
          <Bar
            dataKey="actual"
            name="Actual"
            fill={colors.accent}
            radius={[4, 4, 0, 0]}
            maxBarSize={34}
            isAnimationActive={false}
          />
        </BarChart>
      ) : (
        <div aria-hidden="true" style={{ height: 250 }} />
      )}
    </div>
  );
}

export function ProductionTrendChart({ data = [], plants = [], metric = "oee", colors }) {
  const [ref, width] = useMeasuredWidth();
  const lineColors = [colors.accent, colors.ink];
  const ticks = [0, 7, 14, 21, data.length - 1]
    .map((index) => data[index]?.date)
    .filter(Boolean);

  function formatValue(value) {
    if (value === null || value === undefined) return "—";
    if (metric === "downtime") return `${Number(value).toFixed(0)} min`;
    if (metric === "rejection") return `${Number(value).toFixed(2)}%`;
    return `${Number(value).toFixed(1)}%`;
  }

  return (
    <div
      ref={ref}
      role="img"
      aria-label={`Daily ${metric} trend by plant for 1 to 28 November 2026`}
      className="w-full"
    >
      {width > 0 ? (
        <LineChart width={width} height={230} data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={colors.line} strokeDasharray="3 3" />
          <XAxis
            dataKey="date"
            ticks={ticks}
            tickLine={false}
            axisLine={{ stroke: colors.line }}
            tick={{ fill: colors.inkMuted, fontSize: 11 }}
            tickFormatter={(value) => String(Number(String(value).slice(-2)))}
            minTickGap={16}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: colors.inkSubtle, fontSize: 11 }}
            width={42}
            tickFormatter={(value) => String(Math.round(value))}
          />
          <Tooltip
            {...tooltipStyles(colors)}
            cursor={{ stroke: colors.lineStrong, strokeDasharray: "3 3" }}
            labelFormatter={(label) => formatDate(label)}
            formatter={(value, name) => [formatValue(value), name]}
          />
          <Legend
            verticalAlign="top"
            align="right"
            height={28}
            iconType="plainline"
            iconSize={14}
            wrapperStyle={legendStyle(colors)}
          />
          {plants.map((plant, index) => (
            <Line
              key={plant}
              type="monotone"
              dataKey={plant}
              name={plant}
              stroke={lineColors[index] ?? colors.inkSubtle}
              strokeWidth={1.8}
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      ) : (
        <div aria-hidden="true" style={{ height: 230 }} />
      )}
    </div>
  );
}

export function ReceivablesAgeingChart({ customers = [], colors }) {
  const [ref, width] = useMeasuredWidth();
  const data = customers.map((customer) => ({
    ...customer,
    shortName: SHORT_CUSTOMERS[customer.customer] ?? customer.customer,
  }));

  return (
    <div
      ref={ref}
      role="img"
      aria-label="Stacked bar chart of receivables ageing by customer, as on 15 November 2026"
      className="w-full"
    >
      {width > 0 ? (
        <BarChart
          width={width}
          height={238}
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
          barCategoryGap="27%"
        >
          <CartesianGrid horizontal={false} stroke={colors.line} strokeDasharray="3 3" />
          <XAxis
            type="number"
            tickLine={false}
            axisLine={false}
            tick={{ fill: colors.inkSubtle, fontSize: 11 }}
            tickFormatter={(value) => `${value}`}
          />
          <YAxis
            type="category"
            dataKey="shortName"
            tickLine={false}
            axisLine={false}
            width={96}
            tick={{ fill: colors.inkMuted, fontSize: 11 }}
          />
          <Tooltip
            {...tooltipStyles(colors)}
            cursor={{ fill: colors.surfaceMuted, opacity: 0.55 }}
            labelFormatter={(label, payload) =>
              payload?.[0]?.payload?.customer ?? label
            }
            formatter={(value, name) => [`Rs ${Number(value).toFixed(1)} Cr`, name]}
          />
          <Legend
            verticalAlign="top"
            align="right"
            height={26}
            iconType="circle"
            iconSize={8}
            wrapperStyle={legendStyle(colors)}
          />
          {RECEIVABLE_BUCKETS.map((bucket, index) => (
            <Bar
              key={bucket.key}
              dataKey={bucket.key}
              name={bucket.label}
              stackId="ageing"
              fill={colors[bucket.color]}
              maxBarSize={18}
              radius={index === RECEIVABLE_BUCKETS.length - 1 ? [0, 3, 3, 0] : 0}
              isAnimationActive={false}
            />
          ))}
        </BarChart>
      ) : (
        <div aria-hidden="true" style={{ height: 238 }} />
      )}
    </div>
  );
}

function SteelTooltip({ active, payload, label, colors }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded-control border border-line bg-surface px-2.5 py-2 text-meta shadow-raised"
      style={{ color: colors.ink }}
    >
      <p className="mb-1 font-mono text-[11px] text-ink-muted">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => {
          const point = entry.payload ?? {};
          const isOffer = Boolean(point.supplier);
          const value = entry.value;
          return (
            <div key={`${entry.name}-${point.supplier ?? point.monthLabel ?? ""}`} className="flex items-start gap-2">
              <span
                aria-hidden="true"
                className="mt-1.5 size-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: isOffer ? colors.medium : entry.color }}
              />
              <span className="min-w-0">
                <span className="text-ink">
                  {isOffer ? `${point.grade} · ${point.supplier}` : entry.name}
                </span>
                <span className="ml-1.5 font-mono tabular-nums text-ink">
                  {Number.isFinite(value)
                    ? `Rs ${Number(value).toLocaleString("en-IN")}/t`
                    : "—"}
                </span>
                {isOffer ? (
                  <span className="block text-[11px] text-ink-muted">{point.status}</span>
                ) : null}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function SteelPriceChart({ model, colors }) {
  const [ref, width] = useMeasuredWidth();
  const chartData = model.months.map((month) => {
    const actual = model.actualSeries.find((row) => row.month === month);
    const entry = { month, monthLabel: monthLabel(month) };
    for (const grade of model.grades) {
      entry[grade] = actual ? actual[grade] : null;
    }
    return entry;
  });
  const offers = model.offers.map((offer) => ({
    ...offer,
    price: offer.price,
  }));
  const lineColors = [colors.accent, colors.ink];

  return (
    <div
      ref={ref}
      role="img"
      aria-label="Line chart of monthly actual alloy steel prices for 42CrMo4 and 20MnCr5 from July to November 2026, with December offers shown separately"
      className="w-full"
    >
      {width > 0 ? (
        <ComposedChart
          width={width}
          height={238}
          data={chartData}
          margin={{ top: 4, right: 8, left: -8, bottom: 0 }}
        >
          <CartesianGrid vertical={false} stroke={colors.line} strokeDasharray="3 3" />
          <XAxis
            type="category"
            dataKey="monthLabel"
            ticks={chartData.map((row) => row.monthLabel)}
            allowDuplicatedCategory={false}
            tickLine={false}
            axisLine={{ stroke: colors.line }}
            tick={{ fill: colors.inkMuted, fontSize: 11 }}
            tickFormatter={(value) => String(value).slice(0, 3)}
            interval={0}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={40}
            tick={{ fill: colors.inkSubtle, fontSize: 11 }}
            tickFormatter={(value) => `${Math.round(value / 1000)}k`}
            domain={["auto", "auto"]}
          />
          <Tooltip content={<SteelTooltip colors={colors} />} />
          <Legend
            verticalAlign="top"
            align="right"
            height={28}
            iconType="circle"
            iconSize={8}
            wrapperStyle={legendStyle(colors)}
          />
          {model.grades.map((grade, index) => (
            <Line
              key={grade}
              type="monotone"
              dataKey={grade}
              name={grade}
              stroke={lineColors[index] ?? colors.inkSubtle}
              strokeWidth={1.8}
              dot={{ r: 2.4, strokeWidth: 0, fill: lineColors[index] ?? colors.inkSubtle }}
              activeDot={{ r: 3.5, strokeWidth: 0 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          ))}
          <Scatter
            name="Dec offers"
            data={offers}
            dataKey="price"
            fill={colors.medium}
            shape="circle"
            legendType="circle"
            isAnimationActive={false}
          />
        </ComposedChart>
      ) : (
        <div aria-hidden="true" style={{ height: 238 }} />
      )}
    </div>
  );
}

export function PmStatusDonut({ segments = [], total = 0, colors }) {
  const activeSegments = segments.filter((segment) => segment.count > 0);
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
      <div
        role="img"
        aria-label={`Donut chart of preventive maintenance status across ${total} jobs`}
        className="relative h-[168px] w-[168px] shrink-0"
      >
        <PieChart width={168} height={168}>
          <Pie
            data={activeSegments}
            dataKey="count"
            nameKey="label"
            innerRadius={53}
            outerRadius={76}
            paddingAngle={2}
            stroke="none"
            isAnimationActive={false}
          >
            {activeSegments.map((segment) => (
              <Cell
                key={segment.key}
                fill={colors[PM_COLOR_KEYS[segment.key] ?? "inkSubtle"]}
              />
            ))}
          </Pie>
          <Tooltip
            {...tooltipStyles(colors)}
            formatter={(value, name) => [`${value} jobs`, name]}
          />
        </PieChart>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-title font-medium tabular-nums text-ink">{total}</span>
          <span className="text-meta text-ink-muted">PM jobs</span>
        </div>
      </div>
      <ul className="min-w-[150px] flex-1 space-y-2">
        {segments.map((segment) => (
          <li
            key={segment.key}
            className="flex items-center gap-2 text-secondary text-ink-muted"
          >
            <span
              aria-hidden="true"
              className="size-2 shrink-0 rounded-full"
              style={{ backgroundColor: colors[PM_COLOR_KEYS[segment.key] ?? "inkSubtle"] }}
            />
            <span className="min-w-0 flex-1">{segment.label}</span>
            <span className="font-mono text-[11px] tabular-nums text-ink">
              {segment.count}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
