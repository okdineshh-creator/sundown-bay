# Sundown Bay

A single-player, desktop WebGL 2 game set on a compact stretch of beachfront at night. The Night Shift challenge starts on your first movement. Get into the blue coupe, stop across from Coral Club, collect the record on foot and deliver it to Beach Patrol. The target is 60 seconds. You can finish in overtime or keep exploring.

![Night Shift](docs/night.jpg)

## Play locally

Use Node 22.13 or newer and a current Chrome browser with hardware acceleration.

```sh
npm ci
npm run dev
```

Open the HTTP address printed by Vite. Use `npm run build` and `npm run preview` to play the optimized build. The project uses root-relative URLs, so serve the site at the domain root.

## Controls

| Input | Action |
| --- | --- |
| WASD | Move relative to the camera, or steer, accelerate and reverse |
| Click, then move mouse | Capture the cursor and look around. Drag if capture is unavailable |
| V / wheel | Cycle camera presets / adjust distance independently on foot and in the coupe |
| Hold C | Look behind without changing direction |
| B | Mute or restore music |
| Shift / Left Alt | Sprint / walk slowly |
| Space | Jump or brake |
| E | Enter or leave the car, collect, deliver or greet |
| F or click while captured | Punch |
| M / P | Map / pause and settings |
| R | Retry after completion or in overtime |
| Backtick | Frame time, draw calls, triangles and texture count |

## Music and support

The first gameplay input starts Night Shift, an original 68-second instrumental loop. Adjust music volume in the pause menu. Pausing suspends the sound and resumes from the same point. To regenerate both formats, run `python3 scripts/night_shift.py` with NumPy, SciPy and FFmpeg with AAC and libopus installed.

Press P and select **Support me** to open [the contact page](public/support/index.html) in a separate tab. It offers email and copy-address controls. The game stays paused.

## Hosting

Import the source project in Vercel, keeping the project root at the folder containing package.json. The included vercel.json selects Vite, runs npm run build and serves dist. The game uses static assets with no server, external asset requests, credentials or database. No hosting account is connected by this project.

## Rendering and simulation

- TypeScript and Vite bundle Three.js. The HUD uses DOM and Canvas. The city is assembled into instanced batches. Surface normal maps, projected reflections, a directional shadow map, nearby light selection, and animated water are in src.
- The player and pedestrians use skeletal animation. The coupe uses a separate rig. Cars and people use kinematic controllers with simple collision volumes. Streets and sidewalks share a plane.
- Buildings have textured window displays. There are no enterable interiors. A small bounded district, one job and one drivable car are included. Traffic is lane-based. Health, persistent saves, multiplayer, combat AI and vehicle damage are outside this slice. Progress resets on reload.
- The settings menu offers night or sunset, sound, sensitivity and resolution presets. Auto lowers resolution after repeated slow frames.

## Verification

Run `npm test` for collision, camera, angle, brake and exit checks. With Chrome installed and the dev server running on port 5173, run `node tests/browser.mjs` for the delivery and interaction checks. Run `node tests/experience.mjs` to check music playback, camera reversal, support and resume. The development-only test hooks are excluded from production. To smoke-test the production preview use `GAME_URL=http://127.0.0.1:4173/ node tests/browser.mjs --production`.

## Assets

The original layout, gameplay, procedural environment, signage, HUD and synthesized sound are in src. Generated shop displays and window textures are in public/textures. The visual references supplied in chat guided the sunset, street lighting, reflections and camera framing. They are not distributed with the game.

Character and vehicle GLBs were exported using [Ara 3D Gen](https://github.com/olatunde85/3d-gen) and optimized with glTF Transform. See [asset acknowledgements](public/models/NOTICE.txt) for MakeHuman and CMU motion capture. Three.js, font and Ara notices are under public/licenses.

[Poly Haven](https://polyhaven.com/license) provided the CC0 diffuse and OpenGL normal textures for [asphalt](https://polyhaven.com/a/asphalt_02), [pavement](https://polyhaven.com/a/concrete_pavement), [sand](https://polyhaven.com/a/coast_sand_01), [plaster](https://polyhaven.com/a/rough_plaster_broken), [wood](https://polyhaven.com/a/wood_planks_grey) and [palm bark](https://polyhaven.com/a/palm_bark).

## Blender handoff

[Open the editable scene](blender/Sundown.blend) in Blender 5.3. [The offline Cycles still](blender/night.png) shows the posed street. The browser uses its own live renderer, shadow maps, projected reflections, area lighting baked into public/textures/irradiance.png and a reduced-resolution bloom pass. The night lighting bake is separate from the moving car's headlights. The browser rigs remain in public/models. The Blender scene has static posed copies of moving objects.

The original capture, assembly, modeling, bake, finishing and verification scripts are in blender. The saved scene is packed and can be opened independently. The scripts use a temporary capture directory under .tmp/bake. Capture was performed before adding block.glb to the runtime. Exclude the group named Blender streetscape from any new capture to avoid doubling those objects. Run Blender with factory startup and the project root as the working directory. The scripts write files at the project paths, so work in a copy to keep the delivered art.

The source archive for web deployment excludes Blender working files. These are not needed at runtime.

![Driving on Ocean Avenue](docs/driving.jpg)
