# Pedestrian Map Catalog

Browse [Town10HD and FIIT Height](https://lujzasufliarska.github.io/sim-map-catalog/). The website and the Pedestrian client use the [same catalog](https://lujzasufliarska.github.io/sim-map-catalog/catalog.json).

## Play on Windows

1. Download the [Pedestrian base client](https://github.com/LujzaSufliarska/sim-map-catalog/releases/tag/pedestrian-1-windows-x86_64) and both common PAKs. Follow the extraction steps in the release notes.
2. Run `start_pedestrian.cmd`. Open **Browse maps**, enter the catalog URL below, and choose **Refresh maps**.
3. When the driver starts a simulator drive, enter the bridge address and port and choose **Check connection**.
4. Install the map revision offered for that server. Choose a spawn and select **Connect**.

```text
https://lujzasufliarska.github.io/sim-map-catalog/catalog.json
```

Town10HD is the CARLA test map. FIIT Height is a material-preview release. The current base and map packages target Windows x64.

## Release a new map

Build it with the [Pedestrian Map Builder](https://github.com/LujzaSufliarska/map-builder). Export the complete local catalog with the intended GitHub repository name and verify the release assets. Upload each PAK to the exact release tag in the upload plan, then update the contents of `docs/`. Preserve older map revisions and their release tags. The bridge selects the revision configured for its CARLA server.

Keep the local upload plan, uncooked sources and PAK payloads outside Git. The repository publishes the web UI, the catalog, package metadata and previews. The [CARLA asset notice](https://lujzasufliarska.github.io/sim-map-catalog/CARLA-ASSETS-LICENSE.txt) and per-map catalog attributions accompany releases.
