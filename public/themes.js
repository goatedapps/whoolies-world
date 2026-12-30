export const MENU_THEMES = {
  pink: { label: "Baby pink", color: "#f5c8e0", shift: 0 },
  blue: { label: "Sky blue", color: "#b9d9f6", shift: -120 },
  green: { label: "Mint green", color: "#c0e9cc", shift: -180 },
  purple: { label: "Lavender", color: "#d9c5f6", shift: -55 },
  peach: { label: "Peach", color: "#fad3b6", shift: 55 },
  cream: { label: "Butter yellow", color: "#f9e4b3", shift: 85 },
};

export const VEHICLE_COLORS = {
  teal: { label: "Teal", color: "#2c9caa" },
  pink: { label: "Rose pink", color: "#e681ad" },
  blue: { label: "Sky blue", color: "#5e9ddd" },
  purple: { label: "Lavender", color: "#a48ad7" },
  green: { label: "Mint", color: "#73c5a1" },
  red: { label: "Crimson", color: "#ca3446" },
  white: { label: "Pearl white", color: "#f5f5ed" },
  black: { label: "Midnight black", color: "#24262b" },
  yellow: { label: "Sunshine", color: "#efc14b" },
};

export const normalizeMenuTheme = (value) =>
  typeof value === "string" && Object.hasOwn(MENU_THEMES, value) ? value : "pink";

export const normalizeVehicleColor = (value) =>
  typeof value === "string" && Object.hasOwn(VEHICLE_COLORS, value) ? value : "teal";
