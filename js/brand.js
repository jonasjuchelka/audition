// Brand colors for canvas and SVG drawing. CSS uses the same values as custom properties (assets/app.css).
export const INK = "#000000";
export const INK_3 = "#626877";
export const RULE = "#d6d9e0";
export const FILL = "#f3f4f6";
export const CHROMA = "#0047bb";
export const CHROMA_LIGHT = "#7fa7ff"; // for marks drawn on top of dark video
export const TALLY = "#e4002b";
export const AWAY = "#f29900";
export const NO_FACE = "#a3a9b4";

// One color per gaze state. On screen is the brand blue, every look-away direction is orange,
// a missing face is grey. Blue and orange stay apart for all common types of color blindness.
export const STATE = { screen: CHROMA, left: AWAY, right: AWAY, up: AWAY, down: AWAY, no_face: NO_FACE };
