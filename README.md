# Bedroom

An editable reconstruction of the bedroom with a white loft bed, removable ladder and a desk that can face the window or move to the straight right-hand wall. The source scan and design drawings stay outside Git. The empty shell with operable door and windows is preserved at Git tag `empty-room` (commit `dbc3a13`).

- Open the hosted viewer at [343max.github.io/bedroom](https://343max.github.io/bedroom/). Every push to `main` rebuilds and deploys it through GitHub Pages.
- Open [viewer/index.html](viewer/index.html) directly for an offline walkthrough. The GLB is embedded. The saved page is a snapshot.
- Import [Bedroom.glb](Bedroom.glb) in a 3D editor. One unit equals one metre. Y points up. X runs from the window wall to the door and Z from the straight long wall towards the recess.
- Edit [room.json](room.json) for dimensions in metres and the six-digit wall paint colour. The geometry generator is [src/model.py](src/model.py).

## Bed height and platform width

Drag **Below bed** in the loft controls or use the arrow keys to change the floor-to-beam clearance from 170 to 225 cm in 1 cm steps. **Mattress to ceiling** shows the full room clearance. **Beam at window wall** and **To arch center** measure vertically from the mattress surface to the underside of the beam above the corner ladder. This is a preview range for comparing layouts.

Drag **Platform width** to move the front edge, rail and pair of posts toward or away from the door in 1 cm steps. The default mattress position follows the front edge with a 7 cm inset. Width is measured from the window wall. The current model spans 208.2 to 251.2 cm. **To door swing** gives the estimated clearance between the platform and the full swept radius of the door including hardware.

Drag **Mattress position** left toward the window or right toward the door. The measurement is from the window wall to the nearest mattress edge. At the window end the surround stops at the cutout. At the door end the mattress stops 7 cm behind the front edge. The 180 × 200 cm mattress, surround, pillows and blankets move together. Widening the platform increases the available travel and preserves the slider’s relative position.

The front ladder stays attached until you choose to store it. The virtual door can pass through the ladder to show potential conflicts. The displayed clearance applies only to the platform. The widest setting leaves about 2.6 cm of estimated clearance to the platform. This margin is for visual comparison and needs checking on site.

In the live viewer, dragging any slider or switching the desk position sends the preview to other connected viewers, including an active Quest session. Use **Revert** to return to the saved dimensions and desk position. **Save changes** updates `loft.clearBelow` in metres, `loft.extensionCm` in centimetres relative to the original platform, `loft.mattressPosition` as a percentage from window to door, and the desk placement in `room.json`, then regenerates the GLB. Run `bun run build` to refresh the offline snapshot. Offline changes are previews only.

## Loft bed study

The model follows the layout of Anna Bormann’s Variant 4 with a 180 × 200 cm mattress. The platform meets the window wall on both sides of a 109 cm wide, 20 cm deep cutout. The mattress remains rectangular. The fixed steps occupy the side recess. The two lowest treads are replaced by a white open-front storage box spanning the full 1.28 m width of the recess and about 38 cm deep × 44 cm high; its top is the new entry landing from the room side at two stair rises, with the remaining run starting one rise higher above it. The graphite railing runs along the exposed front edge, with a central opening for the blue ladder. The corner stair run and its rails are blue too; `loft.ladderColor` in [room.json](room.json) controls the paint colour.

- The loft bed stays visible in every view. **Desk** shows or hides the desk and chair.
- **Store ladder** places the front ladder upright against the long wall. Click the ladder in either position to switch. In Quest, use **Store ladder** on the wrist panel. The trigger on a stored ladder reattaches it.
- Click the sage chair to pull it out by 48 cm or tuck it in. Its seat is 46 cm high. The chair and ladder also move when selected in Plan.
- The desk sample dimensions are 120 × 80 × 74 cm. It has two positions, both facing the window so the chair looks out and both with a 5 cm gap from the window wall: **window**, centred in front of the window, and **right**, moved to the right without turning so its right-hand side sits just to the left of the corner loft beam/post with about 12 cm of clearance.
- Click **To the right** / **To window**, or click the desk in Model, Plan or Quest, to switch between the two positions. The chair follows without rotating. Revert and Save record the chosen position through `desk.wallGap` and `desk.along` in [room.json](room.json).
- The GLB starts with the chair tucked and the front ladder attached. The viewer preserves furniture settings across live geometry updates. Edit `loft` and `desk` in [room.json](room.json) or [src/loft.py](src/loft.py) for the next iteration. For the desk, both positions use `desk.wall: "window"`; `desk.wallGap` is the distance from the window wall in metres and `desk.along` is the centre position along the window wall in metres (about 1.26 m for the centred position, 0.60 m for the right-hand position).

The deck has a 19 mm wood sheet over six exposed white joists, with additional beams around the opening and stair return. The mattress sits on a 2 cm slatted base of 16 slats over three rails. The number, sizes and spacing of these pieces are visual estimates. The height slider measures to the underside of the beams.

The clearance below the platform is adjustable. At 1.85 m, a 10 cm platform, 2 cm slatted frame and 20 cm mattress put the top at 2.17 m. The estimated 3.22 m ceiling leaves 105 cm over the mattress. The beam rises from 2.82 m at both ends to an estimated 2.92 m at the center, leaving 65 cm and 75 cm respectively above mattress level. The underside follows a symmetric parabola across the 1.28 m opening. Change `niche.archRise` in [room.json](room.json) to adjust the estimated rise in metres. The beam is over the stair recess, horizontally offset from the mattress. The ruler at the window wall extends the mattress level across to the beam and measures vertically, excluding bedding. Use the ruler button to toggle it in Model and Walk. The stairs, rail, supports and hardware are visual approximations. This is a layout study. A builder should confirm the structure, access and guard design before fabrication.

The plaster above the window follows the same parabolic shape as the corner beam. The model uses 2.86 m at both sides and an estimated 10 cm rise across the 1.03 m opening. Adjust `window.archRise` in [room.json](room.json) independently of the beam. The window frame stays level at 2.60 m.

The model leaves about 2.2 cm of clearance at the cutout and 11.2 cm above the bare desktop when the windows swing. Objects on the desk can obstruct them. Check actual window projection, handles, frame, ladder and door swing on site. Small changes to these estimates can change the fit.

## Quest controls

- Raise your left controller and press **X** or **A**. The panel faces you when it opens, then moves and rotates with the grip. Close and reopen it to set a fresh reading angle. The wrist position is an estimate based on controller tracking.
- Point the right controller and squeeze the trigger. Drag any slider, tap **−** or **+** for 1 cm height and width steps, use the arrows for 5% mattress shifts, or use the controls for the ladder, desk, door and windows. **Save changes** and **Revert** work like the desktop controls.
- Both controller models use a fixed −63° pitch relative to the grip. Aiming still follows the headset's tracked pointing ray.
- Press **B** or **Y** to switch between the mattress viewpoint and the previous floor position. You can also use **Get on bed** and **Back to floor**. This only changes your virtual viewpoint. Stay on the floor in your physical play area.
- Aim at the attached front ladder, the corner stairs or the white first step, or reach a controller beside them. Hold **grip** or **trigger** to line up, then pull your hand **down** to climb. You follow the Walk route onto the mattress beside that opening, with your head free to turn.
- To descend, aim at the top of either ladder from the mattress, grab it and move your hand **up**. Reverse the hand motion to change direction. You can hand off to the other controller. Release past halfway to finish automatically, or release earlier to return to the start. **B** or **Y** during a climb returns you to the foot of the ladder.
- The left stick moves within the room or across the entire loft platform. You can look up to 25 cm past the front edge and over the stair opening where the walls and beam allow. Physical head tracking stays independent of the stick limits. The right stick turns in 30° steps. The mattress viewpoint follows bed height changes.

## Wireless Quest access through Tailgate

With the Mac and Quest on the same tailnet, keep Tailgate and `bun run dev` running. Open the URL from `tailgate hosts url bedroom` in Quest Browser and choose **Enter VR**. The private host forwards HTTPS and secure WebSockets to port 8080 on loopback. Keep that port dedicated to this project while the host is active.

Run `tailgate hosts stop bedroom` to stop sharing and `tailgate hosts start bedroom` to resume. On a new Mac, create the host with `tailgate hosts add bedroom http://127.0.0.1:8080 --allow-me --start`, then set `BEDROOM_ORIGIN` to its exact HTTPS origin in the untracked `.env.local` file before starting Bun.

## USB workflow on this Mac

From this repository, start the local server with `bun run dev`. Keep that terminal running. Open [localhost:8080](http://localhost:8080) in a browser. The viewer applies live model updates automatically.

1. With developer mode enabled on the Quest, connect it via a USB data cable. Approve USB debugging from this Mac in the headset.
2. In another terminal in this folder, run `bun run quest`. This runs `adb reverse tcp:8080 tcp:8080`. It forwards the headset's loopback port to the Mac. Repeat after reconnecting USB. If needed, use `adb devices` to check the connection.
3. In Quest Browser, open **http://localhost:8080** and select **Enter VR**. Keep the cable connected. Use the left stick for movement and the right stick for 30° turns. Head tracking sets eye height. Keep the physical play area clear and respect the headset boundary. The virtual room is not aligned to your real walls.
4. Save an edit to `room.json`, `src/loft.py` or `src/model.py` on the Mac. For a quick trial, change `paint` from `f6f2e9` to `659188`. Bun regenerates the GLB and pushes it over a local WebSocket. The open viewer replaces the scene and measurements together while keeping your view and headset session. A failed model build leaves the last successful room visible. Browser interface code changes require restarting the server and refreshing the page.
5. Run `bun run build` to regenerate the standalone HTML and GLB and run the checks. Commit the source and regenerated files together. To stop the live server press Control-C. Remove the forwarding rule with `adb reverse --remove tcp:8080`.

The server binds only to the Mac's loopback address. No internet hosting is needed. A private LAN HTTP address can lack the secure context required by WebXR. If port 8080 is busy, use e.g. `PORT=8081 bun run dev` with `adb reverse tcp:8080 tcp:8081`.

## Door and windows

Click or tap the door, its casing or the shaded floor arc to open or close it. The door swings 90° into the room from the right jamb as viewed from inside. Its radius is the estimated 86 cm leaf width. Handles and extra clearance are outside that measurement. The ruler toggles the arc. In Plan, tap the arc or door line. The door toolbar button also works when the near wall is cut away.

Click any window section, the window in Plan or the window button to open all four sections together. Click again to close them. The plan shows the lower pair. Outer side hinges and 90° inward swings are assumptions. The space outside the room is left blank.

In VR aim at a movable part or the floor arc until the green dot appears, then press the controller trigger. Opening states survive live model updates. Virtual walking stays within the bedroom. The interactive clearance overlay lives in the viewer. The exported GLB includes five independent rotation clips with real hinge origins.

## Desktop and phone

In **Walk**, approach the white storage box at the foot of the blue corner ladder. Keep pressing **W** or **↑** to step onto the box, climb and turn onto the mattress. The attached front ladder also works when approached from the door side. Release to pause on a ladder, or reverse direction to retrace your steps.

Once on the mattress, use **WASD** to explore the full platform and look over its exposed edges. To get down, walk forward or backward through either ladder opening. Keep holding the same direction to descend. The front opening is only available when the ladder is attached. Drag to look around. On a touchscreen, push the movement pad forward or pull it back. **R** returns you to the starting position.

Drag to orbit in Model. Scroll or pinch to zoom. Plan shows the interior footprint, a half-metre grid and the dashed overhead return. The ruler toggles dimensions. Walk uses WASD, arrow keys and drag to look. On a touchscreen use the pad to move. R resets the view. Collision limits apply to virtual movement. Physical headset tracking remains independent. The **Room controls** panel collapses with a chevron animation to free the screen on a phone; the choice is remembered, and narrow screens start collapsed.

## Rebuilding on a new machine

Install Bun, Python 3.11 or later and uv. USB use also needs Android platform tools with `adb` available. From this folder run

```sh
bun install --frozen-lockfile
uv venv .venv
uv pip install -r requirements.txt
bun run build
bun run dev
```

Bun handles bundling, the dev server and model updates. It invokes the local Python environment for mesh generation and procedural wood textures. Three.js renders the GLB and handles WebXR. `bun run check` validates the GLB and compares its footprint, floor and ceiling elevations, window width and embedded settings to the input. It also checks movement bounds, the front rail, mattress dimensions, desktop dimensions and post clearance, chair tuck and pull-out, and the window and door swing envelopes.

## How to read the measurements

The **1.03 m window opening** and **2.82 m floor-to-beam height at the ends** use measurements supplied by the owner. The scan indicated approximately 1.04 m between the plaster sides. The opening was changed locally. The remaining room dimensions are scan estimates. Check critical clearances and any built-in furniture dimensions on site.

| Inside measurement | Model |
|---|---:|
| Window wall to door wall | 3.45 m |
| Floor to ceiling | 3.22 m |
| Width at window | 2.48 m |
| Width immediately beyond recess | 2.21 m |
| Width at door | 2.30 m |
| Floor area inside plaster faces | 8.07 m² |
| Side recess length × depth | 1.28 × 0.27 m |
| Beam underside at the ends | 2.82 m |
| Estimated underside at the center | 2.92 m |
| Window width × reveal depth | 1.03 × 0.38 m |
| Window sill / arch ends / estimated crown | 0.80 / 2.86 / 2.96 m |
| Door leaf width × height | 0.86 × 2.24 m |

The original mesh was sampled by height and cross-section. The floor and ceiling cluster near Y = −1.18 and +2.04 m. The fitted end planes diverge with height by several centimetres. The model uses vertical walls and a representative mid-height length. The long wall opposite the straight wall includes a slight taper visible in plan. Scan drift may account for some of this taper. Furniture hid portions of the floor and walls. These surfaces were extended from neighbouring visible sections. The horizontal extent of the beam, sill, door casing and frame details are approximate. Exterior wall thickness is illustrative. The glass uses diffuse daylight and the woods and lighting are procedural.

For calibration, measure the clear distance between the end walls at waist height outside the reveal, the width at both ends, and the floor-to-ceiling height. Enter them independently. Door and window offsets are measured from the straight long wall. The area in the table describes the initial version. The viewer recalculates area from the current footprint.
