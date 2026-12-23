# Data sources and attribution

Route geometry and directional stops came from `data/route125.json`, extracted from the NJ TRANSIT static GTFS bus archive: https://www.njtransit.com/bus_data.zip . The uploaded archive's listing dated its source text files October 21, 2026; extraction metadata is retained in the JSON. Selected directions: pattern-1 / direction 1 / shape 379 / 32 stops toward Journal Square; pattern-2 / direction 0 / shape 378 / 34 stops toward Port Authority. Do not equate scheduled NJ TRANSIT services with private Bus51 vehicle locations or measured travel times. Bus51 service alignment is a prototype assumption and needs operator verification.

Leaflet 1.9.4 is bundled from https://unpkg.com/leaflet@1.9.4/dist/ . See public/vendor/LEAFLET-LICENSE.txt. Browser map tiles come from OpenStreetMap, https://tile.openstreetmap.org/{z}/{x}/{y}.png ; on-map attribution is retained. Review the tile usage policy before a public rollout; no bulk downloading or offline tile cache is implemented.

No route/schedule source branding is shown in the commuter or driver UI. This does not remove source provenance or map-library/map-provider attribution.
