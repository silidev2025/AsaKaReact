// How the 3D floor plan looks and moves (the FloorPlan feature).
//
// The 3D view is drawn by three.js on a canvas, which can't read CSS, so its
// material colors live here. The maroon of the route line and room labels
// still comes from theme.css (--color-primary), read when the view opens.

export const FLOOR_PLAN_CONFIG = {
  /** Material colors, as hex numbers (0xRRGGBB). */
  colors: {
    background: 0xf5f2ec,
    concrete: 0xb9b6ae,
    ground: 0x595959,
    pillar: 0x8a2d24,
    wall: 0xf2f0e9,
    glass: 0xd8eee6,
    railing: 0xe8e4db,
    ceiling: 0x5b4a3d,
    roomPanel: 0xd9b56e,
    /** The panel beside the door of the room being looked for. */
    roomPanelHighlight: 0xe0893b,
    door: 0x42484d,
    /** Floor labels like "2F". */
    floorLabel: "#333333",
    /** The simple stand-in guide (guideFigure.ts), a student in the CIT-U uniform. The detailed
     *  model's colors are set where it's made, in art/guide/ (see docs/GUIDE.md). */
    guide: {
      skin: 0xc9977b,
      hair: 0x1d1815,
      shirt: 0xbccbe2,
      /** The two-color stripe on the shirt's left chest: maroon over gold. */
      stripeTop: 0x7d1f24,
      stripeBottom: 0xe2b23a,
      tie: 0x6e1d24,
      lanyard: 0x9a2630,
      idCard: 0xf7f6f2,
      trousers: 0x434b53,
      shoes: 0x17181b,
      watch: 0x1b1c1f,
    },
  },

  /** The camera follows the guide (or looks at the room) from behind and above. */
  camera: {
    fieldOfViewDegrees: 48,
    /** Far enough back to see the room's corridor and the floors around it. */
    distance: 17,
    minDistance: 6.5,
    maxDistance: 24,
    /** Kept under the ceiling line: any higher and, from a room door on a
     *  lower floor, the floor above hides the guide's head. */
    height: 4.25,
    /** The camera looks at this spot above the guide's feet. */
    lookHeight: 1.25,
    /** 0 to 1: how quickly the camera catches up each frame. */
    followSpeed: 0.04,
    /** How far a drag turns the view, and how fast the scroll wheel zooms. */
    dragTurnPerPixel: 0.006,
    dragLiftPerPixel: 0.035,
    wheelZoomPerPixel: 0.008,
  },

  guide: {
    /** How tall the guide is, in meters: a bit taller than a real student, so it's easy to see from the camera. */
    height: 2,
    /** 0 to 1: how quickly the guide walks to its next spot each frame. */
    walkSpeed: 0.065,
    /** How far above a floor's height the guide's soles are, in meters: the top of the floor slab. */
    lift: 0.09,
    /** How far in front of a room's door the guide stands (and a route ends), in meters. */
    doorStandOff: 0.45,
  },

  /**
   * The shape of one flight of stairs, from one floor to the next. The 3D
   * view draws the steps with it, and routes walk up the same line.
   */
  stairs: {
    stepsPerFlight: 18,
    /** The bottom step is this far in from the railing, in meters... */
    startInsideRailing: 0.65,
    /** ...and the flight climbs this far across the corridor, toward the rooms... */
    climbAcross: 2.95,
    /** ...while turning this far along it, toward the staircase's "side". */
    turnAlong: 1.8,
  },

  route: {
    /** The route line on the floor: width, and height above the floor. */
    width: 0.22,
    lift: 0.16,
    /** The line fades out over this many meters behind the guide. */
    fadeDistance: 2.75,
    /**
     * When the route starts from the user's position, the 3D view starts it
     * just outside the entrance: this far out from it, in meters, and moved
     * up to startMaxSideways meters toward the side the user comes from.
     */
    startOutside: 1.3,
    startMaxSideways: 7,
  },
};
