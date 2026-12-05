export interface PitchSlot {
  slotIndex: number;
  label: string;
  roleGroup: "GK" | "DEF" | "MID" | "FWD";
  x: number; // 0..100 (left to right on vertical pitch)
  y: number; // 0..100 (top attacking end -> bottom own goal)
}

export const FORMATIONS: Record<string, PitchSlot[]> = {
  "4-3-3": [
    { slotIndex: 0, label: "GK", roleGroup: "GK", x: 50, y: 89 },
    { slotIndex: 1, label: "LB", roleGroup: "DEF", x: 16, y: 71 },
    { slotIndex: 2, label: "LCB", roleGroup: "DEF", x: 38, y: 74 },
    { slotIndex: 3, label: "RCB", roleGroup: "DEF", x: 62, y: 74 },
    { slotIndex: 4, label: "RB", roleGroup: "DEF", x: 84, y: 71 },
    { slotIndex: 5, label: "LCM", roleGroup: "MID", x: 27, y: 49 },
    { slotIndex: 6, label: "CDM", roleGroup: "MID", x: 50, y: 55 },
    { slotIndex: 7, label: "RCM", roleGroup: "MID", x: 73, y: 49 },
    { slotIndex: 8, label: "LW", roleGroup: "FWD", x: 20, y: 24 },
    { slotIndex: 9, label: "ST", roleGroup: "FWD", x: 50, y: 18 },
    { slotIndex: 10, label: "RW", roleGroup: "FWD", x: 80, y: 24 },
  ],
  "4-4-2": [
    { slotIndex: 0, label: "GK", roleGroup: "GK", x: 50, y: 89 },
    { slotIndex: 1, label: "LB", roleGroup: "DEF", x: 16, y: 72 },
    { slotIndex: 2, label: "LCB", roleGroup: "DEF", x: 38, y: 75 },
    { slotIndex: 3, label: "RCB", roleGroup: "DEF", x: 62, y: 75 },
    { slotIndex: 4, label: "RB", roleGroup: "DEF", x: 84, y: 72 },
    { slotIndex: 5, label: "LM", roleGroup: "MID", x: 16, y: 47 },
    { slotIndex: 6, label: "LCM", roleGroup: "MID", x: 39, y: 51 },
    { slotIndex: 7, label: "RCM", roleGroup: "MID", x: 61, y: 51 },
    { slotIndex: 8, label: "RM", roleGroup: "MID", x: 84, y: 47 },
    { slotIndex: 9, label: "LST", roleGroup: "FWD", x: 37, y: 21 },
    { slotIndex: 10, label: "RST", roleGroup: "FWD", x: 63, y: 21 },
  ],
  "4-2-3-1": [
    { slotIndex: 0, label: "GK", roleGroup: "GK", x: 50, y: 89 },
    { slotIndex: 1, label: "LB", roleGroup: "DEF", x: 16, y: 72 },
    { slotIndex: 2, label: "LCB", roleGroup: "DEF", x: 38, y: 75 },
    { slotIndex: 3, label: "RCB", roleGroup: "DEF", x: 62, y: 75 },
    { slotIndex: 4, label: "RB", roleGroup: "DEF", x: 84, y: 72 },
    { slotIndex: 5, label: "LDM", roleGroup: "MID", x: 37, y: 57 },
    { slotIndex: 6, label: "RDM", roleGroup: "MID", x: 63, y: 57 },
    { slotIndex: 7, label: "LAM", roleGroup: "MID", x: 20, y: 37 },
    { slotIndex: 8, label: "CAM", roleGroup: "MID", x: 50, y: 39 },
    { slotIndex: 9, label: "RAM", roleGroup: "MID", x: 80, y: 37 },
    { slotIndex: 10, label: "ST", roleGroup: "FWD", x: 50, y: 17 },
  ],
  "3-5-2": [
    { slotIndex: 0, label: "GK", roleGroup: "GK", x: 50, y: 89 },
    { slotIndex: 1, label: "LCB", roleGroup: "DEF", x: 26, y: 74 },
    { slotIndex: 2, label: "CB", roleGroup: "DEF", x: 50, y: 76 },
    { slotIndex: 3, label: "RCB", roleGroup: "DEF", x: 74, y: 74 },
    { slotIndex: 4, label: "LWB", roleGroup: "MID", x: 13, y: 51 },
    { slotIndex: 5, label: "LCM", roleGroup: "MID", x: 34, y: 47 },
    { slotIndex: 6, label: "CDM", roleGroup: "MID", x: 50, y: 57 },
    { slotIndex: 7, label: "RCM", roleGroup: "MID", x: 66, y: 47 },
    { slotIndex: 8, label: "RWB", roleGroup: "MID", x: 87, y: 51 },
    { slotIndex: 9, label: "LST", roleGroup: "FWD", x: 37, y: 21 },
    { slotIndex: 10, label: "RST", roleGroup: "FWD", x: 63, y: 21 },
  ],
  "3-4-3": [
    { slotIndex: 0, label: "GK", roleGroup: "GK", x: 50, y: 89 },
    { slotIndex: 1, label: "LCB", roleGroup: "DEF", x: 26, y: 74 },
    { slotIndex: 2, label: "CB", roleGroup: "DEF", x: 50, y: 76 },
    { slotIndex: 3, label: "RCB", roleGroup: "DEF", x: 74, y: 74 },
    { slotIndex: 4, label: "LM", roleGroup: "MID", x: 15, y: 49 },
    { slotIndex: 5, label: "LCM", roleGroup: "MID", x: 39, y: 52 },
    { slotIndex: 6, label: "RCM", roleGroup: "MID", x: 61, y: 52 },
    { slotIndex: 7, label: "RM", roleGroup: "MID", x: 85, y: 49 },
    { slotIndex: 8, label: "LW", roleGroup: "FWD", x: 22, y: 23 },
    { slotIndex: 9, label: "ST", roleGroup: "FWD", x: 50, y: 17 },
    { slotIndex: 10, label: "RW", roleGroup: "FWD", x: 78, y: 23 },
  ],
  "5-3-2": [
    { slotIndex: 0, label: "GK", roleGroup: "GK", x: 50, y: 89 },
    { slotIndex: 1, label: "LWB", roleGroup: "DEF", x: 12, y: 66 },
    { slotIndex: 2, label: "LCB", roleGroup: "DEF", x: 31, y: 74 },
    { slotIndex: 3, label: "CB", roleGroup: "DEF", x: 50, y: 76 },
    { slotIndex: 4, label: "RCB", roleGroup: "DEF", x: 69, y: 74 },
    { slotIndex: 5, label: "RWB", roleGroup: "DEF", x: 88, y: 66 },
    { slotIndex: 6, label: "LCM", roleGroup: "MID", x: 29, y: 48 },
    { slotIndex: 7, label: "CM", roleGroup: "MID", x: 50, y: 52 },
    { slotIndex: 8, label: "RCM", roleGroup: "MID", x: 71, y: 48 },
    { slotIndex: 9, label: "LST", roleGroup: "FWD", x: 37, y: 21 },
    { slotIndex: 10, label: "RST", roleGroup: "FWD", x: 63, y: 21 },
  ],
  "4-1-4-1": [
    { slotIndex: 0, label: "GK", roleGroup: "GK", x: 50, y: 89 },
    { slotIndex: 1, label: "LB", roleGroup: "DEF", x: 16, y: 72 },
    { slotIndex: 2, label: "LCB", roleGroup: "DEF", x: 38, y: 75 },
    { slotIndex: 3, label: "RCB", roleGroup: "DEF", x: 62, y: 75 },
    { slotIndex: 4, label: "RB", roleGroup: "DEF", x: 84, y: 72 },
    { slotIndex: 5, label: "CDM", roleGroup: "MID", x: 50, y: 59 },
    { slotIndex: 6, label: "LM", roleGroup: "MID", x: 16, y: 41 },
    { slotIndex: 7, label: "LCM", roleGroup: "MID", x: 38, y: 44 },
    { slotIndex: 8, label: "RCM", roleGroup: "MID", x: 62, y: 44 },
    { slotIndex: 9, label: "RM", roleGroup: "MID", x: 84, y: 41 },
    { slotIndex: 10, label: "ST", roleGroup: "FWD", x: 50, y: 18 },
  ],
};

export const FORMATION_NAMES = Object.keys(FORMATIONS);

export function getFormationSlots(formation: string): PitchSlot[] {
  return FORMATIONS[formation] ?? FORMATIONS["4-3-3"];
}
