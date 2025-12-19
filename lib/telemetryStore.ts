export type TelemetryReading = {
  id: string;
  timestamp: number;
  temperature: number;
  humidity: number;
  battery: number;
  rssi: number;
};

export type TelemetryPayload = {
  temperature: number;
  humidity: number;
  battery: number;
  rssi: number;
  timestamp?: number;
};

const MAX_POINTS = 288; // roughly one day's worth at 5 minute cadence

type GlobalWithStore = typeof globalThis & {
  telemetryStore?: TelemetryReading[];
};

const globalWithStore = globalThis as GlobalWithStore;

if (!globalWithStore.telemetryStore) {
  globalWithStore.telemetryStore = [];
}

const store = globalWithStore.telemetryStore;

export function getTelemetry(): TelemetryReading[] {
  return [...store];
}

export function addTelemetry(payload: TelemetryPayload): TelemetryReading {
  const timestamp = Number.isFinite(payload.timestamp)
    ? Math.trunc(payload.timestamp!)
    : Date.now();

  const reading: TelemetryReading = {
    id: `${timestamp}-${crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)}`,
    timestamp,
    temperature: Number(payload.temperature),
    humidity: Number(payload.humidity),
    battery: Number(payload.battery),
    rssi: Number(payload.rssi),
  };

  store.push(reading);

  if (store.length > MAX_POINTS) {
    store.splice(0, store.length - MAX_POINTS);
  }

  return reading;
}

export function clearTelemetry() {
  store.splice(0, store.length);
}
