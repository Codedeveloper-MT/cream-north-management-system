const STORE_LOCATION = {
  latitude: -28.88553,
  longitude: 31.88652,
};

const EARTH_RADIUS_KM = 6371.0088;

export type DeliveryEstimate = {
  distanceKm: number;
  fee: number;
};

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function calculateDeliveryEstimate(
  latitude: number,
  longitude: number,
): DeliveryEstimate {
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error("The location provided by your device is invalid.");
  }

  const latitudeDifference = toRadians(latitude - STORE_LOCATION.latitude);
  const longitudeDifference = toRadians(longitude - STORE_LOCATION.longitude);
  const originLatitude = toRadians(STORE_LOCATION.latitude);
  const destinationLatitude = toRadians(latitude);
  const haversine =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(originLatitude) *
      Math.cos(destinationLatitude) *
      Math.sin(longitudeDifference / 2) ** 2;
  const boundedHaversine = Math.min(1, Math.max(0, haversine));
  const distanceKm =
    Math.round(
      EARTH_RADIUS_KM *
        2 *
        Math.atan2(
          Math.sqrt(boundedHaversine),
          Math.sqrt(1 - boundedHaversine),
        ) *
        100,
    ) / 100;
  const fee = Math.round(Math.max(10, 5 + distanceKm * 5) * 100) / 100;

  return { distanceKm, fee };
}
