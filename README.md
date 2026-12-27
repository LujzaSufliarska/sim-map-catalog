# Pedestrian Map Catalog

Browse [the available maps](https://lujzasufliarska.github.io/sim-map-catalog/). The website and the Pedestrian client use the [same catalog](https://lujzasufliarska.github.io/sim-map-catalog/catalog.json).

## Download the Pedestrian client

- [Windows x64 1.1.2](https://github.com/LujzaSufliarska/sim-map-catalog/releases/tag/pedestrian-1.1.2-windows-x86_64) — Download both `Full.zip` parts and `assemble_pedestrian_1.1.2.cmd` into one folder. Run the assembler, extract the verified ZIP, then run `start_pedestrian.cmd`.
- [Linux x64 preview](https://github.com/LujzaSufliarska/sim-map-catalog/releases/tag/pedestrian-1-linux-x86_64) — Download and extract both ZIPs into the same folder. Run `sh start_pedestrian.sh`. The launcher verifies and assembles the included Town10HD PAK on the first run.

## Connect

1. Launch the Pedestrian client. The Linux preview includes Town10HD.
2. When the driver starts a simulator drive, enter the bridge address and port and choose **Check connection**.
3. On Windows, open **Browse maps** and select **Download server map** if prompted. Choose a spawn and select **Connect**.
4. If the download fails, follow the [browser ZIP instructions](https://lujzasufliarska.github.io/sim-map-catalog/#download-location).

```text
https://lujzasufliarska.github.io/sim-map-catalog/catalog.json
```

FIIT Height, Town01–Town07 and Town10HD have Windows packages for client 1.1. Older package revisions remain available in the same catalog.

## Release a new map

Build it with the [Pedestrian Map Builder](https://github.com/LujzaSufliarska/map-builder). Export the complete local catalog with the intended GitHub repository name and verify the release assets. Upload each archive to its exact release tag, then update the contents of `docs/`. Preserve older map revisions and their release tags. The bridge selects the revision configured for its CARLA server.

New Builder packages contain `built_at` in ISO 8601 UTC. After GitHub Releases are public, run `python tools/sync_release_dates.py docs/catalog.json docs/metadata --build-reports PATH_TO_BUILDER_OUTPUT` to copy authoritative GitHub `published_at` values into the catalog and package metadata. For historical packages without a native report, the tool uses the release creation time as the best available build timestamp.

Catalog road-network previews are rendered from the source OpenDRIVE file, not drawn manually. Run `python -m pip install -r tools/requirements.txt`, then `python tools/render_opendrive_previews.py MAP.xodr docs/previews/MAP.png --title MAP`. Reference the PNG in `docs/map-details.json`.

Keep the local upload plan, uncooked sources and PAK payloads outside Git. The repository publishes the web UI, the catalog, package metadata and previews. The [CARLA asset notice](https://lujzasufliarska.github.io/sim-map-catalog/CARLA-ASSETS-LICENSE.txt) and per-map catalog attributions accompany releases.
