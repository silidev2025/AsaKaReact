// Small helpers for map coordinates. No React here, just math.

/**
 * A point as [longitude, latitude]. MapLibre always wants longitude first,
 * which is the opposite of how people usually say "lat, long".
 */
export type LngLat = [number, number];

/** A point the way the JSON data files write it. */
export type Coordinates = { lng: number; lat: number };

/** A rectangle on the map, given by its four edges. */
export type Bounds = { west: number; south: number; east: number; north: number };

export function toLngLat(point: Coordinates): LngLat {
  return [point.lng, point.lat];
}

export function isInsideBounds([lng, lat]: LngLat, bounds: Bounds) {
  return (
    lng >= bounds.west &&
    lng <= bounds.east &&
    lat >= bounds.south &&
    lat <= bounds.north
  );
}

const EARTH_RADIUS_METERS = 6371000;

/** Meters in one degree of latitude (north-south). */
const METERS_PER_DEGREE_LAT = (Math.PI / 180) * EARTH_RADIUS_METERS;

export function toRadians(degrees: number) {
  return (degrees * Math.PI) / 180;
}

/**
 * How far apart two points are, in meters, along the Earth's surface (the
 * "haversine" formula). Exact enough for walking around a campus.
 */
export function distanceMeters([fromLng, fromLat]: LngLat, [toLng, toLat]: LngLat) {
  const deltaLat = toRadians(toLat - fromLat);
  const deltaLng = toRadians(toLng - fromLng);
  const a =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(fromLat)) * Math.cos(toRadians(toLat)) * Math.sin(deltaLng / 2) ** 2;
  return EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * The compass direction from one point to another, in degrees: 0 is north,
 * 90 east. The map uses it to face the way the user walks next.
 */
export function bearingDegrees([fromLng, fromLat]: LngLat, [toLng, toLat]: LngLat) {
  const lat1 = toRadians(fromLat);
  const lat2 = toRadians(toLat);
  const deltaLng = toRadians(toLng - fromLng);
  const y = Math.sin(deltaLng) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Meters in one degree of longitude (east-west), which shrinks away from the equator. */
function metersPerDegreeLng(lat: number) {
  return METERS_PER_DEGREE_LAT * Math.cos(toRadians(lat));
}

/**
 * The point some meters east and north of another. It treats the ground as
 * flat, which is exact enough across a campus.
 */
export function offsetByMeters([lng, lat]: LngLat, eastMeters: number, northMeters: number): LngLat {
  return [lng + eastMeters / metersPerDegreeLng(lat), lat + northMeters / METERS_PER_DEGREE_LAT];
}

/** How far one point is east and north of another, in meters: the reverse of offsetByMeters. */
export function metersEastNorth([fromLng, fromLat]: LngLat, [toLng, toLat]: LngLat) {
  return {
    east: (toLng - fromLng) * metersPerDegreeLng(fromLat),
    north: (toLat - fromLat) * METERS_PER_DEGREE_LAT,
  };
}

/** Bounds in the [west, south, east, north] array form MapLibre accepts. */
export function boundsToArray(bounds: Bounds): [number, number, number, number] {
  return [bounds.west, bounds.south, bounds.east, bounds.north];
}

/**
 * Map tiles are square images numbered by column (x) and row (y). At zoom z
 * the whole world is 2^z tiles wide and 2^z tiles tall. These two functions
 * find which column and row a coordinate falls in (the standard "slippy map"
 * formula used by OpenStreetMap).
 */
export function lngToTileX(lng: number, zoom: number) {
  return Math.floor(((lng + 180) / 360) * 2 ** zoom);
}

export function latToTileY(lat: number, zoom: number) {
  const latRadians = (lat * Math.PI) / 180;
  const mercatorY =
    Math.log(Math.tan(latRadians) + 1 / Math.cos(latRadians)) / Math.PI;
  return Math.floor(((1 - mercatorY) / 2) * 2 ** zoom);
}

/** Every tile at the given zoom that covers part of the bounds. */
export function tilesCovering(bounds: Bounds, zoom: number) {
  const tiles: { z: number; x: number; y: number }[] = [];
  // Rows count downward from the north, so north gives the smaller y.
  for (let x = lngToTileX(bounds.west, zoom); x <= lngToTileX(bounds.east, zoom); x++) {
    for (let y = latToTileY(bounds.north, zoom); y <= latToTileY(bounds.south, zoom); y++) {
      tiles.push({ z: zoom, x, y });
    }
  }
  return tiles;
}
