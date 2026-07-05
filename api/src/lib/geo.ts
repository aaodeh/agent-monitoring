// Continental US bounding box, used to place demo agents on the map when a
// heartbeat doesn't include a lat/lon (e.g. simulator calls that omit it).
const LAT_RANGE: [number, number] = [25.8, 49.0];
const LON_RANGE: [number, number] = [-124.7, -67.0];

function randomInRange([min, max]: [number, number]): number {
  return min + Math.random() * (max - min);
}

export function randomDemoLat(): number {
  return Number(randomInRange(LAT_RANGE).toFixed(4));
}

export function randomDemoLon(): number {
  return Number(randomInRange(LON_RANGE).toFixed(4));
}
