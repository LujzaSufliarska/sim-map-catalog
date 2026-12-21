# Pedestrian Map Catalog

Browse [the available maps](https://lujzasufliarska.github.io/sim-map-catalog/). The website and the Pedestrian client use the [same catalog](https://lujzasufliarska.github.io/sim-map-catalog/catalog.json).

## Download the Pedestrian client

- [Windows x64](https://github.com/LujzaSufliarska/sim-map-catalog/releases/tag/pedestrian-1.1-windows-x86_64) — Download the application ZIP and both shared PAKs from the release. Extract the ZIP, place the PAKs in `WindowsNoEditor/Pedestrian/Content/Paks/`, and run `start_pedestrian.cmd`.
- [Linux x64 preview](https://github.com/LujzaSufliarska/sim-map-catalog/releases/tag/pedestrian-1-linux-x86_64) — Download and extract both ZIPs into the same folder. Run `sh start_pedestrian.sh`. The launcher verifies and assembles the included Town10HD PAK on the first run.

## Connect

1. On Windows, open **Browse maps**, enter the catalog URL below, and choose **Refresh maps**. The Linux preview includes Town10HD.
2. When the driver starts a simulator drive, enter the bridge address and port and choose **Check connection**.
3. Install the requested compatible map if prompted. Choose a spawn and select **Connect**.

```text
https://lujzasufliarska.github.io/sim-map-catalog/catalog.json
```

Town01–Town07 and Town10HD have Windows packages for client 1.1. FIIT Height remains available for the older Windows client release and can coexist in the same catalog.

## Release a new map

Build it with the [Pedestrian Map Builder](https://github.com/LujzaSufliarska/map-builder). Export the complete local catalog with the intended GitHub repository name and verify the release assets. Upload each PAK to the exact release tag in the upload plan, then update the contents of `docs/`. Preserve older map revisions and their release tags. The bridge selects the revision configured for its CARLA server.

Keep the local upload plan, uncooked sources and PAK payloads outside Git. The repository publishes the web UI, the catalog, package metadata and previews. The [CARLA asset notice](https://lujzasufliarska.github.io/sim-map-catalog/CARLA-ASSETS-LICENSE.txt) and per-map catalog attributions accompany releases.
