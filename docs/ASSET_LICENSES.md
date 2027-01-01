# NM-02 asset licenses

The following sources were downloaded on 2026-12-30. The model-specific metadata and license files govern redistribution. The two runtime files are served locally under `apps/web/public/lab`. No remote models, tracking scripts or external textures are loaded.

| Model and source | Creator and terms | Original GLB | Runtime GLB | Use and changes |
| --- | --- | ---: | ---: | --- |
| [GlamVelvetSofa](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/GlamVelvetSofa) · [license](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/GlamVelvetSofa/LICENSE.md) | Eric Chadwick, Wayfair LLC, 2021 · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) | 3,149,844 B | 102,904 B | Indoor seating. 4,196 triangles. Retained legs, feet and fabric, removed key light, replaced materials and fitted to the plinth. |
| [Sheen Chair](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SheenChair) · [license](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/SheenChair/LICENSE.md) | Eric Chadwick, Wayfair LLC, 2020 · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | 4,125,648 B | 778,916 B | Indoor chairs. 39,808 triangles. Retained fabric, wood and metal, removed label, replaced materials and scaled the instance. |
| [Toy Car](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/ToyCar) · [license](https://github.com/KhronosGroup/glTF-Sample-Assets/blob/main/Models/ToyCar/LICENSE.md) | Guido Odendahl and Eric Chadwick, 2020 · CC0 1.0 | 5,422,412 B | Excluded | Evaluated locally. Baked wheel geometry prevents independently driven wheels. No redistribution. |

Keep the sofa credit, original link, license link and modification notice with redistributions. The chair needs no attribution under CC0. Credits also appear in the in-app field guide. No endorsement is implied. Source paths within each linked directory are `glTF-Binary/<model name>.glb`. Use the exact original filenames without spaces.

Run `python scripts/nm02_assets.py <source_directory>` from the repository root. The script checks both original SHA-256 values and repacks positions, normals and indices. Textures, UVs and variants are excluded. The geometry uses local flat PBR materials. See [output digests](../reports/NM-02/assets/manifest.json).

Sketchfab, CGTrader, Kenney, Quaternius, Poly Haven and ambientCG were considered for drive assemblies, electronics, corridor modules, floors, test barriers, props and lighting. No additional package was selected. Direct redistribution rights and a workable mesh hierarchy were the deciding constraints. The robot, treaded wheels, caster, sensor pair, range line, lab surfaces, walls, safety barriers, device drawings and brand artwork are procedural or original vector work. Device illustrations carry no manufacturing claims.

Manrope, Inter and IBM Plex Mono are self-hosted through Fontsource. See the installed package LICENSE files for the SIL Open Font License. Standard icons come from Lucide React under its package license.
