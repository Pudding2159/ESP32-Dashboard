# ESP32 Telemetry Dashboard

This project exposes a public HTTP endpoint for ESP32 (or any other device) to push measurements (temperature, humidity, RSSI, battery). The front-end polls the endpoint, stores the latest samples in memory on the server, and renders live trend charts plus a compact history table.

## Development

```bash
npm install
npm run dev
```

Open http://localhost:3000 to see the dashboard. The UI reloads automatically as you edit files.

## Telemetry API

- **Endpoint:** `POST /api/telemetry`
- **Body:** JSON with the following numeric fields
  - `temperature` - degC
  - `humidity` - percentage (0-100)
  - `battery` - percentage (0-100)
  - `rssi` - Wi-Fi RSSI in dBm (typically negative)
  - `timestamp` - optional Unix epoch in milliseconds. When omitted, the server will use its current time.
- **Response:** `{ "status": "ok", "reading": { ... } }`

Data is kept in memory only (roughly the last 288 entries, one day if you push every 5 minutes). Restarting the server clears the history.

### Example request

```bash
curl -X POST http://localhost:3000/api/telemetry \
  -H "Content-Type: application/json" \
  -d '{
    "temperature": 23.4,
    "humidity": 42.1,
    "battery": 87,
    "rssi": -61,
    "timestamp": 1734619173123
  }'
```

### Reading data

- `GET /api/telemetry` returns the full in-memory array.
- The dashboard fetches this endpoint every 5 seconds and renders:
  - sparkline charts for each metric
  - current value cards
  - the latest 8 entries in a table with timestamps and all metrics

## Endpoint verification script

Use the helper to simulate an ESP32 pushing data and to confirm that the API echoes it back:

```bash
npm run verify:telemetry -- --count 5 --delay 1000
```

- `--count` controls how many payloads are sent (default 3, max 50).
- `--delay` adds a pause between payloads in milliseconds (default 500).
- `--base` overrides the base URL; alternatively set `TELEMETRY_BASE_URL`.

The script POSTs random but realistic values, calls `GET /api/telemetry`, and fails if the freshly ingested reading is missing or malformed. This is useful for CI checks or manual endpoint smoke testing.

## Deployment

Deploy as any other Next.js application (Vercel, Docker, etc.). No additional services are required because storage is in-memory. If you need persistence, swap the `lib/telemetryStore.ts` implementation for a database-backed version.
