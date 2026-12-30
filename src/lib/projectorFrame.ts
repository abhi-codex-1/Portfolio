// Where the projector stands in the approved 1440 by 810 picture. The scene films only this part of it,
// and the page finds the lens inside it to join the beam to the picture.
export const VIEW = { width: 1440, height: 810 };
export const FRAME = { x: 0, y: 310, width: 624, height: 390 };

/** Two circles of the lens as the camera sees them at rest: the edge of the glass, and the mouth of the hood in front of it. */
export const GLASS = { x: 449, y: 449, long: 61, short: 16 };
export const MOUTH = { x: 469, y: 446, long: 72, short: 18 };
/** How far both lean, in degrees: the direction of their long side. */
export const TILT = 82.5;
