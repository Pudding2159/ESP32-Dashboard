"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type TelemetryReading = {
  id: string;
  timestamp: number;
  temperature: number;
  humidity: number;
  battery: number;
  rssi: number;
};

type TelemetryNumericKey = "temperature" | "humidity" | "battery" | "rssi";

type MetricConfig = {
  key: TelemetryNumericKey;
  label: string;
  unit?: string;
  color: string;
  formatter?: (value: number) => string;
};

const metrics: MetricConfig[] = [
  {
    key: "temperature",
    label: "Temperature",
    unit: " degC",
    color: "#fb923c",
  },
  {
    key: "humidity",
    label: "Humidity",
    unit: " %",
    color: "#38bdf8",
  },
  {
    key: "rssi",
    label: "RSSI",
    unit: " dBm",
    color: "#a78bfa",
  },
  {
    key: "battery",
    label: "Battery",
    unit: " %",
    color: "#4ade80",
    formatter: (value) => `${value.toFixed(0)} %`,
  },
];

const REFRESH_INTERVAL = 5000;

export default function Home() {
  const [readings, setReadings] = useState<TelemetryReading[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTelemetry = useCallback(async () => {
    try {
      const response = await fetch("/api/telemetry", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(await response.text());
      }
      const payload = await response.json();
      setReadings(Array.isArray(payload.data) ? payload.data : []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchTelemetry]);

  const latest = readings.length > 0 ? readings[readings.length - 1] : undefined;
  const latestTime = latest ? new Date(latest.timestamp) : null;

  return (
    <div className="min-h-screen bg-slate-950 px-6 py-8 font-sans text-slate-100">
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-slate-400">
              ESP32 Telemetry
            </p>
            <h1 className="text-3xl font-semibold text-white md:text-4xl">
              Sensor Monitoring Dashboard
            </h1>
            <p className="mt-2 text-sm text-slate-400">
              Send POST requests to <code className="rounded bg-white/10 px-1 py-0.5 text-xs">/api/telemetry</code>{" "}
              to watch temperature, RSSI, humidity, and battery trends in real time.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              onClick={fetchTelemetry}
              className="rounded-full bg-white/10 px-5 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              Refresh
            </button>
            <span className="text-sm text-slate-400">
              {latestTime
                ? `Last update: ${latestTime.toLocaleTimeString()}`
                : "Waiting for data"}
            </span>
          </div>
        </header>

        {error && (
          <div className="rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-sm text-red-200">
            {error}
          </div>
        )}

        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <MetricCard key={metric.key} metric={metric} readings={readings} />
          ))}
        </section>

        <section className="rounded-3xl border border-white/5 bg-white/5 px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-white">Measurement History</h2>
            <p className="text-sm text-slate-400">
              Total points: {readings.length}
            </p>
          </div>
          <HistoryTable readings={readings} isLoading={isLoading} />
        </section>
      </div>
    </div>
  );
}

function MetricCard({
  metric,
  readings,
}: {
  metric: MetricConfig;
  readings: TelemetryReading[];
}) {
  const latestValue =
    readings.length > 0 ? readings[readings.length - 1][metric.key] : undefined;

  const chartPoints = useMemo(
    () =>
      readings.map((reading) => ({
        timestamp: reading.timestamp,
        value: reading[metric.key],
      })),
    [readings, metric.key],
  );

  const formattedValue =
    typeof latestValue === "number"
      ? metric.formatter?.(latestValue) ??
        `${latestValue.toFixed(1)}${metric.unit ?? ""}`
      : "--";

  return (
    <article className="rounded-3xl border border-white/5 bg-gradient-to-b from-white/10 to-white/5 p-5 shadow-xl shadow-black/30">
      <div className="flex items-center justify-between text-xs uppercase tracking-[0.2em] text-white/70">
        <span>{metric.label}</span>
        <span>{chartPoints.length} points</span>
      </div>
      <p className="mt-2 text-4xl font-semibold text-white">{formattedValue}</p>
      <Sparkline points={chartPoints} color={metric.color} />
    </article>
  );
}

type ChartPoint = { timestamp: number; value: number };

function Sparkline({ points, color }: { points: ChartPoint[]; color: string }) {
  if (points.length < 2) {
    return (
      <div className="mt-10 text-sm text-white/60">
        {points.length === 0 ? "No data yet" : "Waiting for more samples"}
      </div>
    );
  }

  const width = 320;
  const height = 120;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stepX = (width - 16) / (points.length - 1);

  const path = points
    .map((point, index) => {
      const x = 8 + index * stepX;
      const normalizedY = (point.value - min) / range;
      const y = height - 12 - normalizedY * (height - 24);
      return `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`;
    })
    .join(" ");

  return (
    <svg
      className="mt-6 h-28 w-full"
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="Metric history"
    >
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function HistoryTable({
  readings,
  isLoading,
}: {
  readings: TelemetryReading[];
  isLoading: boolean;
}) {
  if (isLoading && readings.length === 0) {
    return <p className="mt-6 text-sm text-slate-400">Loading...</p>;
  }

  if (readings.length === 0) {
    return <p className="mt-6 text-sm text-slate-400">No entries yet</p>;
  }

  const lastEntries = readings.slice(-8).reverse();

  return (
    <div className="mt-4 overflow-x-auto">
      <table className="min-w-full border-collapse text-left text-sm text-white/90">
        <thead>
          <tr className="text-xs uppercase tracking-[0.2em] text-slate-400">
            <th className="border-b border-white/5 py-3 pr-4 font-normal">Time</th>
            {metrics.map((metric) => (
              <th
                key={metric.key}
                className="border-b border-white/5 py-3 pr-4 font-normal"
              >
                {metric.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lastEntries.map((entry) => (
            <tr key={entry.id} className="border-b border-white/5 last:border-transparent">
              <td className="py-3 pr-4 text-slate-300">
                {new Date(entry.timestamp).toLocaleTimeString()}
              </td>
              {metrics.map((metric) => (
                <td key={metric.key} className="py-3 pr-4">
                  {formatMetricValue(entry[metric.key], metric)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function formatMetricValue(value: number, metric: MetricConfig) {
  if (!Number.isFinite(value)) return "--";
  if (metric.formatter) return metric.formatter(value);
  return `${value.toFixed(1)}${metric.unit ?? ""}`;
}
