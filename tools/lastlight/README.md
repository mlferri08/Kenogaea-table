# Lastlight district maps

Builds the eight battle maps in `maps/lastlight/` from one model of the whole town, so streets line up across map edges.

- Coordinates are the Lastlight district map's (SVG viewBox 1000 x 720). 1 unit = 2 ft, so a 5 ft square is 2.5 units.
- Maps are 40 px per square and start on the same global grid.
- `geo.py`: wall, river, streets, radial lanes, blocks and lots. `landmarks.py`: the numbered places. `render.py`: the painter. `tex.py`: shared textures.
- Run `python3 make_all.py` (or name districts: `python3 make_all.py market docks`). Needs numpy, scipy, opencv-python, shapely, Pillow. Output goes to `out/`.
- Everything is seeded, so a rerun gives the same town. After changing a map, raise its `?v=` in `PRESET_MAPS` in `app.js` and update the map's entry in the live database.
