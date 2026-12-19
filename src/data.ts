// Everything about the world that never changes during a run.

export interface District { min: number; name: string; short: string; hindi: string; path: string; ground: string }
export interface Ride { id: string; name: string; desc: string; cost: number }
export interface Mission { id: string; label: string; target: number }
export type TrafficType = "bus" | "auto" | "rickshaw" | "cow" | "pothole" | "barricade" | "puddle" | "baraat" | "vip" | "wrongway";
export interface TrafficSpec { w: number; h: number; sf: number; name: string; tip: string }
export type ItemType = "samosa" | "chai" | "lassi" | "mirchi" | "bike" | "car";

// Anything that takes up room in a lane, as far as the fairness checks care
export interface Body { lane: number; y: number; h: number; sf: number; solid: boolean; run?: number; hit?: boolean }
export interface Thing extends Body {
  type: TrafficType; x: number; w: number; phase: number;
  hit: boolean; near: boolean; passed: boolean; run: number; gone?: boolean; horned?: boolean;
}
export interface Warning extends Thing { t: number }
export interface Item extends Body { type: ItemType; x: number; phase: number; gone?: boolean }
export interface Drop extends Body { done: boolean }
export interface Wreck { type: string; x: number; y: number; vx: number; vy: number; spin: number; a: number; life: number }
export interface Bit { x: number; y: number; vx: number; vy: number; size: number; life: number; color: string }
export interface Popup { x: number; y: number; text: string; color: string; life: number }
export interface Parcel { x: number; y: number; t: number }
export interface Player {
  lane: number; x: number; vx: number; y: number; tilt: number; squash: number; invuln: number; mirchi: number;
  shield: boolean; vehicle: "scooter" | "bike" | "car"; metres: number; slip: number; lift: number;
}
export interface Entry { tag: string; score: number; deliveries: number }

export const LOCATIONS: District[] = [
  { min: 0, name: "Uttam Nagar", short: "Uttam Nagar", hindi: "उत्तम नगर", path: "#cdbfae", ground: "#8a6a58" },
  { min: 500, name: "Janakpuri", short: "Janakpuri", hindi: "जनकपुरी", path: "#d6c4a6", ground: "#8d5a4a" },
  { min: 1000, name: "Rajouri Garden", short: "Rajouri", hindi: "राजौरी गार्डन", path: "#cdb794", ground: "#8f7450" },
  { min: 1600, name: "Karol Bagh", short: "Karol Bagh", hindi: "करोल बाग", path: "#d0b0a8", ground: "#85525f" },
  { min: 2300, name: "Connaught Place", short: "CP", hindi: "कनॉट प्लेस", path: "#e5dac3", ground: "#a8987c" },
  { min: 3200, name: "India Gate", short: "India Gate", hindi: "इंडिया गेट", path: "#ecd6a8", ground: "#7cc46a" }
];

export const RIDES: Ride[] = [
  { id: "chetak", name: "Chetak Classic", desc: "The trusty all-rounder", cost: 0 },
  { id: "rocket", name: "Delivery Rocket", desc: "Boost refills 35% faster", cost: 25 },
  { id: "auto", name: "Delhi Auto", desc: "Starts every run with a lassi shield", cost: 50 }
];

export const MISSIONS: Mission[] = [
  { id: "closeCalls", label: "Get 3 close calls", target: 3 },
  { id: "curbside", label: "Make 2 drops from the right lane", target: 2 },
  { id: "rajouri", label: "Reach Rajouri Garden", target: 1 },
  { id: "honk", label: "Honk 3 cows or rickshaws away", target: 3 },
  { id: "drops", label: "Make 4 drops in one run", target: 4 },
  { id: "smash", label: "Smash 3 things with mirchi or a car", target: 3 }
];

// w/h are hit sizes. sf is how fast it comes at you compared with the road itself.
export const TRAFFIC: Record<TrafficType, TrafficSpec> = {
  bus: { w: 48, h: 86, sf: 0.68, name: "A DTC bus", tip: "Buses are long. Change lanes early." },
  auto: { w: 38, h: 48, sf: 0.78, name: "An auto", tip: "Look two vehicles ahead, not one." },
  rickshaw: { w: 34, h: 46, sf: 0.84, name: "A cycle rickshaw", tip: "Honk and rickshaws pull over." },
  cow: { w: 42, h: 32, sf: 0.96, name: "A cow", tip: "Honk and cows walk off the road." },
  pothole: { w: 38, h: 22, sf: 1, name: "A pothole", tip: "Potholes never move. You have to." },
  barricade: { w: 44, h: 24, sf: 1, name: "A police barricade", tip: "A lassi shield would have taken that hit." },
  puddle: { w: 46, h: 26, sf: 1, name: "A puddle", tip: "Puddles soak the box. Steer around them." },
  baraat: { w: 50, h: 46, sf: 0.9, name: "A baraat", tip: "A baraat always leaves one lane open." },
  vip: { w: 40, h: 58, sf: 1.38, name: "A VIP car", tip: "When a lane flashes red, get out of it." },
  wrongway: { w: 36, h: 46, sf: 1.45, name: "A wrong-side e-rickshaw", tip: "When a lane flashes red, get out of it." }
};
export const COMMON: TrafficType[] = ["auto", "auto", "cow", "pothole", "bus", "rickshaw", "barricade", "puddle"];
export const POWER_SPRITE: Record<string, string> = { shield: "lassi", mirchi: "mirchi", bike: "bike", car: "car" };

export const C = { ink: "#14283c", gold: "#ffc629", orange: "#ff7a1f", mint: "#7ff0c4", red: "#ff4a55", blue: "#4aa5f5", cream: "#fff8ea", sky: "#a6ddff" };
