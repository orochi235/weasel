import { asNodeId, createScene, type AddNodeSpec, type Scene } from '@weasel-js/core';
import { quatFromAxisAngle } from '@weasel-js/geom/3d';
import { POSE3_COMPOSITION, createCamera, pose3, type Camera3d, type OrbitLimits, type Pose3 } from '@weasel-js/kernel3d';

/** A node of the room: the floor or a box, its name for the readout, and its color as red, green, and blue from 0 to
 *  255. The colors are the document's, as a box's fill is in Stoat, so no theme changes them. */
export interface RoomData {
  role: 'floor' | 'box';
  name: string;
  rgb: readonly [number, number, number];
}

/** The room's one layer. */
export type RoomLayer = 'room';

/** A scene whose third type parameter, its pose, is kernel3d's `Pose3`. */
export type RoomScene = Scene<RoomData, RoomLayer, Pose3>;

/** Node ids are branded strings: `asNodeId` makes one from a name the app chooses. */
export const ID = { floor: asNodeId('floor'), red: asNodeId('red'), blue: asNodeId('blue'), green: asNodeId('green') };

/** The world's up, which the kernel takes as +y unless told otherwise. */
const UP = { x: 0, y: 1, z: 0 };

// --8<-- [start:room]
/** What the room holds. Each pose scales a unit cube centered on its position, so a box of height 1 standing on the
 *  floor has its center half a unit up. The floor is a thin slab whose top is at height 0; like Stoat's labels, it
 *  takes no press, so a click on it reaches nothing and clears the selection, and the room's pick stops at it, so a
 *  box sunk below it is not picked through it. */
const ROOM: AddNodeSpec<RoomData, RoomLayer, Pose3>[] = [
  {
    id: ID.floor, kind: 'mark', layer: 'room', pickable: false,
    pose: pose3({ x: 0, y: -0.05, z: 0 }, { x: 8, y: 0.1, z: 6 }),
    data: { role: 'floor', name: 'Floor', rgb: [178, 170, 158] },
  },
  {
    id: ID.red, kind: 'mark', layer: 'room',
    pose: pose3({ x: -2, y: 0.5, z: 0.5 }),
    data: { role: 'box', name: 'Red', rgb: [224, 108, 79] },
  },
  {
    id: ID.blue, kind: 'mark', layer: 'room',
    pose: pose3({ x: 0.5, y: 0.75, z: -1 }, { x: 1, y: 1.5, z: 1 }),
    data: { role: 'box', name: 'Blue', rgb: [79, 157, 224] },
  },
  {
    // Turned a twelfth of a turn about the world's up.
    id: ID.green, kind: 'mark', layer: 'room',
    pose: pose3({ x: 2, y: 0.4, z: 1.2 }, { x: 1.2, y: 0.8, z: 1.2 }, quatFromAxisAngle(UP, Math.PI / 6)),
    data: { role: 'box', name: 'Green', rgb: [111, 191, 115] },
  },
];
// --8<-- [end:room]

// --8<-- [start:create-room]
/** A new room. `POSE3_COMPOSITION` is how a `Pose3` folds into a container's frame: position, rotation, and scale
 *  all reach the children. A scene of any pose but a rect has to name its composition. */
export function createRoom(): RoomScene {
  return createScene<RoomData, RoomLayer, Pose3>({
    composition: POSE3_COMPOSITION,
    systemLayers: [{ id: 'room' }],
    initial: ROOM,
  });
}
// --8<-- [end:create-room]

// --8<-- [start:camera-home]
/** Where the camera opens, and where a double click takes it back to: looking down at the room's middle from its
 *  front right. Angles are in radians. */
export const HOME: Camera3d = createCamera({ target: { x: 0, y: 0.5, z: 0 }, yaw: 0.6, pitch: 0.5, distance: 11 });

/** How far the camera may go: no nearer than 4 units to its target or further than 30, and always a little above
 *  its target, looking down. */
export const LIMITS: Partial<OrbitLimits> = { minDistance: 4, maxDistance: 30, minPitch: 0.05 };
// --8<-- [end:camera-home]
