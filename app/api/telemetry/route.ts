import { NextResponse } from "next/server";
import {
  TelemetryPayload,
  addTelemetry,
  getTelemetry,
} from "@/lib/telemetryStore";

function sanitizePayload(payload: Partial<TelemetryPayload>) {
  const fields: (keyof TelemetryPayload)[] = [
    "temperature",
    "humidity",
    "battery",
    "rssi",
  ];

  const result: Partial<TelemetryPayload> = {};
  const errors: string[] = [];

  fields.forEach((field) => {
    const value = payload[field];
    if (typeof value === "undefined") {
      errors.push(`Missing "${field}"`);
      return;
    }

    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) {
      errors.push(`"${field}" must be a finite number`);
      return;
    }

    result[field] = numericValue;
  });

  if (typeof payload.timestamp !== "undefined") {
    const numericValue = Number(payload.timestamp);
    if (!Number.isFinite(numericValue)) {
      errors.push(`"timestamp" must be a finite number when provided`);
    } else {
      result.timestamp = numericValue;
    }
  }

  return { data: result as TelemetryPayload, errors };
}

export async function GET() {
  return NextResponse.json({ data: getTelemetry() });
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const { data, errors } = sanitizePayload(body as Partial<TelemetryPayload>);

  if (errors.length > 0) {
    return NextResponse.json(
      {
        error: "Payload validation failed",
        details: errors,
      },
      { status: 400 },
    );
  }

  const reading = addTelemetry(data);

  return NextResponse.json({ status: "ok", reading });
}
