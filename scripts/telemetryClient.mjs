#!/usr/bin/env node
import { setTimeout as delay } from "node:timers/promises";

const DEFAULT_BASE_URL = "http://localhost:3000";
const numericFields = ["temperature", "humidity", "battery", "rssi"];

function parseArgs(argv) {
  const options = {
    baseUrl: process.env.TELEMETRY_BASE_URL ?? DEFAULT_BASE_URL,
    count: 3,
    delayMs: 500,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--count" && argv[i + 1]) {
      options.count = clampInt(argv[++i], 1, 50, "count");
    } else if (arg === "--delay" && argv[i + 1]) {
      options.delayMs = clampInt(argv[++i], 0, 60_000, "delay");
    } else if (arg === "--base" && argv[i + 1]) {
      options.baseUrl = argv[++i];
    } else if (arg === "--help") {
      printUsage();
      process.exit(0);
    }
  }

  return options;
}

function clampInt(value, min, max, fieldName) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    throw new Error(`Invalid ${fieldName} value: ${value}`);
  }
  return Math.max(min, Math.min(max, Math.trunc(parsed)));
}

function printUsage() {
  console.log(`Usage: npm run verify:telemetry -- [options]

Options:
  --count <n>   Number of payloads to send (default 3, max 50)
  --delay <ms>  Delay between payloads in milliseconds (default 500)
  --base <url>  Base URL for the API (default ${DEFAULT_BASE_URL})

You can also set TELEMETRY_BASE_URL env variable.`);
}

function buildPayload() {
  return {
    temperature: randomNumber(18, 30, 1),
    humidity: randomNumber(35, 70, 1),
    battery: randomNumber(40, 100, 0),
    rssi: randomNumber(-70, -40, 0),
    timestamp: Date.now(),
  };
}

function randomNumber(min, max, precision) {
  const value = Math.random() * (max - min) + min;
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

async function sendTelemetry(baseUrl, payload) {
  const response = await fetch(`${baseUrl}/api/telemetry`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`POST failed (${response.status}): ${text}`);
  }

  const json = await response.json();
  if (!json?.reading?.id) {
    throw new Error("POST response missing reading.id field");
  }
  return json.reading;
}

async function verifyTelemetry(baseUrl, reading) {
  const response = await fetch(`${baseUrl}/api/telemetry`);
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`GET failed (${response.status}): ${text}`);
  }

  const json = await response.json();
  if (!Array.isArray(json?.data)) {
    throw new Error("GET response is missing the data array");
  }

  const found = json.data.find((entry) => entry.id === reading.id);
  if (!found) {
    throw new Error(`Reading ${reading.id} not found in GET response`);
  }

  for (const key of numericFields) {
    if (!Number.isFinite(found[key])) {
      throw new Error(`Reading ${reading.id} is missing numeric field ${key}`);
    }
  }

  return found;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  console.log(`Sending ${options.count} telemetry payload(s) to ${options.baseUrl}`);

  for (let i = 0; i < options.count; i += 1) {
    const payload = buildPayload();
    console.log(`POST #${i + 1}`, payload);
    const reading = await sendTelemetry(options.baseUrl, payload);
    const verified = await verifyTelemetry(options.baseUrl, reading);
    console.log(
      `[OK] Verified reading ${reading.id} at ${new Date(verified.timestamp).toISOString()}`,
    );

    if (i < options.count - 1 && options.delayMs > 0) {
      await delay(options.delayMs);
    }
  }

  console.log("All telemetry payloads delivered and verified.");
}

main().catch((error) => {
  console.error("Telemetry verification failed:", error);
  process.exit(1);
});
