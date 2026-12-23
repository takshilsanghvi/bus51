# WhereIs51

**A driver-phone bus tracking prototype that turns foreground GPS updates into approximate, stop-specific arrival information.**

Built around the Journal Square ↔ Port Authority corridor, WhereIs51 explores a practical transit question: how can commuters see approaching buses when a dedicated vehicle telemetry feed is unavailable?

The prototype connects a driver workflow, a commuter interface, and a route-aware estimation service. It includes English/Spanish interfaces, clearly labeled simulated buses, and explicit handling of unreliable location data.

**Status:** functional demonstration with 30 automated reliability tests. Operator validation and real-device field testing remain pending.

## Project at a glance

| Area | Implementation |
|---|---|
| Product experience | Directional stop selection, arrival ranges, map view, bilingual commuter and driver flows |
| Driver workflow | Sign in, select a bus and direction, start a trip, share foreground GPS, resume or end sharing |
| Backend | Node.js HTTP server, session-scoped trip ownership, in-memory fleet state |
| Location processing | Route projection, reading validation, movement filtering, stale-data handling |
| Frontend | Plain JavaScript, HTML/CSS, bundled Leaflet, service worker |
| Verification | Node's built-in test runner; 30 tests covering API, trip lifecycle, GPS, estimates, and client freshness |

## Product and implementation decisions

- **Use an existing phone as the telemetry source.** This lowers the hardware requirement for a prototype. It also creates a clear operational constraint: the driver page must remain visible and the phone unlocked.
- **Make uncertainty visible.** Arrival ranges disappear when readings are stale, off route, moving backward, or no longer relevant to the selected stop. Last-known positions are labeled separately.
- **Keep the demo understandable.** Synthetic buses are explicitly labeled and isolated from live driver trips. Simulation controls do not modify real GPS estimates.
- **Design for interrupted connections.** Trip creation is idempotent, retries reconcile server state, and ending one trip does not affect another driver.
- **Keep setup small.** The application has no npm package dependencies or database requirement. In-memory state makes it easy to run and inspect, while limiting persistence and multi-instance deployment.

These decisions make the project useful to review across product engineering, full-stack implementation, and field deployment: each visible behavior maps to a user need and an operational constraint.

## Architecture

```mermaid
flowchart LR
    D[Driver browser: foreground GPS] -->|Session-authenticated HTTP| S[Node.js API]
    S --> F[In-memory fleet and trip ownership]
    F --> E[Location validation and arrival estimation]
    R[Static route geometry and directional stops] --> E
    E -->|Board API: two-second polling| C[Commuter browser]
    C --> M[Leaflet map and arrival cards]
```

The service worker caches app assets. The client also saves stop configuration and preferences locally. Live API responses and GPS records are not cached for offline arrivals.

### How arrival estimates work

1. Project the reported coordinates onto the selected direction's route polyline.
2. Validate accuracy, timestamp, ordering, plausible movement, and distance from the route.
3. Measure remaining distance along the route to the selected boarding stop.
4. Use filtered recent forward movement when available; otherwise assume 18 km/h. Include intermediate stop delays and an assumed terminal/tunnel delay.
5. Return a heuristic arrival range only while the reading and route relationship support it.

These are approximate estimates, not a calibrated prediction model or live traffic feed. The route reference is NJ TRANSIT GTFS data; its alignment with the intended Bus51 service is a prototype assumption requiring operator confirmation. See [data sources](DATA-SOURCES.md).

## Run locally

Requires **Node.js 20 or later** and Git. No `npm install` is needed.

```bash
git clone https://github.com/takshilsanghvi/bus51.git
cd bus51
npm test
npm start
```

Open [the commuter view](http://localhost:3000) or [the driver view](http://localhost:3000/driver).

The included local demonstration access code is `1234`. It is a public demo value, not a confidential credential. `DRIVER_CODE` can override it through the environment; the UI currently retains the demo-code hint. `PORT` defaults to `3000`.

For phone GPS, serve the application through an HTTPS endpoint reachable by the phone and grant location permission. A localhost session on a laptop does not exercise actual phone GPS.

## Review the demo in three minutes

1. Select a commuter stop and enable **Show demo buses** to see labeled synthetic arrivals.
2. Try the lost-signal and off-route scenarios; observe when an ETA is suppressed.
3. Switch between English and Spanish.
4. For a real-device check, turn demo mode off, open `/driver` over HTTPS, sign in, select a bus and direction, and start a trip.
5. End the trip and confirm its public location disappears.

A phone outside the mapped corridor should show an off-route state without an ETA. Use simulation to inspect the commuter experience without traveling along the route.

## Verification

`npm test` passes **30 automated tests**, including:

- Authentication, session expiry, cross-origin mutation rejection, and malformed requests.
- Concurrent bus claims, independent drivers, idempotent starts, and safe end-trip retries.
- Old, duplicate, future, inaccurate, and implausible GPS readings.
- Off-route, passed-stop, reverse-motion, and stale-data arrival suppression.
- Client timeout recovery and rejection of stale/offline arrival displays.

The tests use simulated coordinates and clocks. They do not establish real-world arrival accuracy, carrier reliability, or user adoption. The archive's [verification report](TEST-REPORT.md) documents earlier browser checks; [the field checklist](MANUAL-CHECKLIST.md) records outstanding phone and operator validation.

## Scope, privacy, and next steps

The app collects no rider location. Starting a driver trip shares that phone's location with commuter viewers. Sessions and trips live in server memory, clear on restart, and expire after their configured inactivity/session limits. Ending a trip removes its public location.

This repository contains static route reference data and demonstration fixtures, not collected trip histories. The shared demo code is not individual driver identity. Before a rider pilot, the next steps are individual driver authentication, secure hosting, operational monitoring, operator-confirmed stops, real-device testing, and measured arrival-error evaluation. Persistent storage would also require an explicit location-retention policy.

There are no claimed adoption metrics or measured improvements in commuter outcomes. A useful pilot would measure arrival error, freshness of location updates, successful trip completion, and driver workflow friction.

## Code guide

| File | Responsibility |
|---|---|
| [`server.js`](server.js) | HTTP routing, sessions, access checks, and public board API |
| [`lib/engine.js`](lib/engine.js) | Trip lifecycle, GPS validation, estimates, and simulation |
| [`lib/routes.js`](lib/routes.js) | Route geometry, directional stops, and projection |
| [`public/`](public/) | Commuter and driver UI, polling, mapping, and static caching |
| [`tests/reliability.test.js`](tests/reliability.test.js) | Automated reliability coverage |
| [`data/route125.json`](data/route125.json) | Static route reference and provenance |

Third-party data and map attribution are documented in [DATA-SOURCES.md](DATA-SOURCES.md). The bundled Leaflet license is retained in [`public/vendor/LEAFLET-LICENSE.txt`](public/vendor/LEAFLET-LICENSE.txt).
