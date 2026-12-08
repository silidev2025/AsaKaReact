// Settings for step-by-step routes (the Route feature).

export const ROUTE_CONFIG = {
  /**
   * With live GPS, a step counts as reached when the user is this close to
   * the next one, in meters. Phone GPS is often 5 to 10 meters off.
   */
  arrivalRadiusMeters: 10,

  /** Distances under this many meters are shown in meters, longer in km. */
  showKilometersFrom: 1000,

  /** How the map camera follows the route: close, tilted, facing the next step. */
  camera: {
    zoom: 19.3,
    pitch: 65,
    flyDurationMs: 900,
  },

  /**
   * The words of a route's steps. Routes are worked out from the building's
   * floor plan (src/lib/roomRoutes.ts), and each instruction says what to do
   * next from that step. "floor" arrives as "2nd", "3rd" and so on.
   */
  text: {
    startLabel: "Your location",
    entranceLabel: (building: string) => `${building} Entrance`,
    doorLabel: (roomCode: string) => `${roomCode} Door`,
    walkToEntrance: (buildingTitle: string) => `Walk to the ${buildingTitle} entrance.`,
    takeStairs: (stairs: string, floor: string) => `Go in and take the ${stairs} up to the ${floor} floor.`,
    walkToRoom: (roomCode: string) => `Go in and follow the corridor to ${roomCode}.`,
    climbToRoom: (floor: string, roomCode: string) => `Go up to the ${floor} floor, then follow the corridor to ${roomCode}.`,
    arrived: (roomCode: string, floor: string) => `${roomCode} is right here, on the ${floor} floor.`,
  },
};
