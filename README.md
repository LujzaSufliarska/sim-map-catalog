# Publish Pedestrian Map Catalog

The website and the Pedestrian client use the same `catalog.json`. Use a general repository name such as `pedestrian-map-catalog` so it can contain many maps. Use a separate `pedestrian-map-builder` repository to release the authoring application and SDK independently. A single repository with separate source and `docs/` directories also works.

## Map catalog repository

1. Create an empty repository such as `OWNER/pedestrian-map-catalog` when you are ready to publish.
2. Run the exporter locally from the Map Builder folder. On Windows use the bundled `runtime\python.exe` or installed Python.

   ```powershell
   .\runtime\python.exe tools/export_github_catalog.py LOCAL_CATALOG OWNER/pedestrian-map-catalog NEW_EXPORT_FOLDER
   ```

   On Linux or macOS run `python3 tools/export_github_catalog.py LOCAL_CATALOG OWNER/pedestrian-map-catalog NEW_EXPORT_FOLDER`. Set `LOCAL_CATALOG` to the directory served by the local catalog. The script verifies sizes and SHA-256, preserves map and package versions, and writes a Pages-ready `docs/` folder. This step performs no remote operations.
3. Read the local `release-upload-plan.json`. For each distinct `release_tag`, use the corresponding tag on GitHub Releases and upload the listed PAK files. Preserve the listed file names. Upload shared assets once under their own tag. GitHub allows files smaller than 2 GiB and up to 1000 assets per release. See [GitHub release limits](https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases).
4. Publish the release assets, then add `docs/`, `README.md`, and `.gitignore` to the repository. The upload plan contains local filesystem paths and stays local. In **Settings → Pages**, choose **Deploy from a branch**, select `main` and `/docs`, and save. See [Configure the GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
5. Open the stated Pages URL. For a standard project site, the client catalog URL is `https://OWNER.github.io/pedestrian-map-catalog/catalog.json`. Check the URL in the client before sharing it. Users need access to the page and its release assets. The client supports public download URLs without account sign-in.
6. On updates, preserve existing catalog records and release tags so clients can still install older geometry revisions.

## Map Builder repository

Put `map_builder/`, `tools/`, `tests/`, `sdk/` source and manifests, `catalog-site/`, the launcher and the documentation in the Builder repository. Follow its `.gitignore` for generated Unreal files, the portable runtime, outputs, and local paths. Publish the portable Windows author ZIP as a release asset. Share any SDK editor asset pack under its recorded version with its manifest and license. Use the catalog repository's Releases for cooked map content.

Distribute the initial Windows pedestrian base separately from authoring tools. For GitHub Releases use the base application ZIP with the common PAKs as separate assets below the per-file limit. Users put those PAKs at their original paths under `WindowsNoEditor/Pedestrian/Content/Paks/`. Each new map goes into its own releases.
