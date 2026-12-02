export const APP_NAME = "Tezly";
export const APP_TAGLINE = "Groceries in minutes";
export const CITY = "Hyderabad";

export const PRESET_LOCATIONS = [
  { label: "Gachibowli", lat: 17.4401, lng: 78.3489 },
  { label: "Madhapur", lat: 17.4483, lng: 78.3915 },
  { label: "Kondapur", lat: 17.4615, lng: 78.3635 },
  { label: "Gowlidoddy", lat: 17.4277, lng: 78.3247 },
  { label: "HITEC City", lat: 17.4474, lng: 78.3762 },
] as const;

export const ORDER_SIM_SECONDS = Number(process.env.ORDER_SIM_SECONDS ?? 30);

export const LOCATION_COOKIE = "tz_loc";
