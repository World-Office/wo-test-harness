# REVIEW — X16-AUDIT: the review itself (measurement, zero code changed)

Measured: 2026-12-28T23:40:07Z · server base: `/home/weiss/git/World-Office/server` · driver: `census/ledger/review-audit.py` (this artifact is its output; every figure names its command).

> A review does not refactor. This tree is measured, triaged and named — nothing here touches source. Zero invented numbers: anything not measurable at this base is quoted from the pinned roadmap measurements with the citation inline.

## 1. The measured base

| axis | measured here | roadmap (2026-12-28) | command |
|---|---|---|---|
| tracked Rust LOC | **324,864** (485 files) | 323,646 (delta +1,218) | `git ls-files '*.rs' \| xargs wc -l` |
| core crates | **37** | 39 (delta -2) | `ls core/crates/*/Cargo.toml \| wc -l` |
| wasm apps | **6** | 6 | `ls apps/web/apps/*/Cargo.toml \| wc -l` |
| services | **7 + 3 enterprise** | — | `ls services/*/Cargo.toml` |
| debt markers | **3** | 3 | `git ls-files '*.rs' \| xargs grep -c 'TODO\|FIXME\|todo!\|unimplemented!'` |
| release profile | opt-level=3, lto="thin", codegen-units=1, strip=true | tuned (same) | `sed -n '/\[profile.release\]/,/\[/p' Cargo.toml` |
| benches | **1** — services/coauthoring-service/benches/crdt_bench.rs | ONE (same) | `find . -type d -name benches` |
| clippy code lints | **0** (was 33) | CLEAN at 7403faa62 | `cargo clippy --workspace --all-targets` |

## 2. Dead code — BY NAME

Method (pinned): rustc/clippy unused analysis + a repo-wide callers scan — every `pub fn` token-counted across `core/`, `apps/`, `services/`, `services-enterprise/` (comments stripped, `#[cfg(test)]` regions and `#[test]` fns excluded, declaration lines subtracted). **A pub fn whose only hits are its own definition and its tests is DEAD.** Evidence command per entry: `rg -n '\b<fn>\b' --type rust` → only the definition.

**307 dead pub fn(s):**

| crate | dead `pub fn` | location |
|---|---|---|
| `pdf-leptos` | `bar_control_id` | `apps/web/apps/pdf-leptos/src/ops.rs:1415` |
| `presentation-leptos` | `bar_control_id` | `apps/web/apps/presentation-leptos/src/ops.rs:2694` |
| `ribbon-leptos` | `set_app_handle` | `apps/web/apps/ribbon-leptos/src/lib.rs:74` |
| `ribbon-leptos` | `panel_open` | `apps/web/apps/ribbon-leptos/src/ribbon/sidebar.rs:67` |
| `sheet-leptos` | `set_kind` | `apps/web/apps/sheet-leptos/src/charts.rs:136` |
| `sheet-leptos` | `envelope_for_op` | `apps/web/apps/sheet-leptos/src/cloud.rs:19` |
| `sheet-leptos` | `bar_control_id` | `apps/web/apps/sheet-leptos/src/ops.rs:2505` |
| `sheet-leptos` | `all_modules` | `apps/web/apps/sheet-leptos/src/ops.rs:2764` |
| `wo-chart` | `from_bridge_json` | `core/crates/wo-chart/src/model.rs:524` |
| `wo-chart` | `to_bridge_json` | `core/crates/wo-chart/src/model.rs:530` |
| `wo-chart` | `add_series` | `core/crates/wo-chart/src/model.rs:535` |
| `wo-chart` | `series_mut` | `core/crates/wo-chart/src/model.rs:554` |
| `wo-common` | `from_bom` | `core/crates/wo-common/src/encoding.rs:48` |
| `wo-common` | `from_path` | `core/crates/wo-common/src/format.rs:136` |
| `wo-common` | `is_zip_based` | `core/crates/wo-common/src/format.rs:198` |
| `wo-common` | `is_phase2` | `core/crates/wo-common/src/format.rs:212` |
| `wo-core-math` | `fit_width_pct` | `core/crates/wo-core-math/src/lib.rs:81` |
| `wo-djvu` | `is_djvu_file` | `core/crates/wo-djvu/src/lib.rs:21` |
| `wo-djvu` | `parse_to_document` | `core/crates/wo-djvu/src/parser.rs:179` |
| `wo-docserver` | `save_form` | `core/crates/wo-docserver/src/render.rs:177` |
| `wo-docx-renderer` | `set_tab_stops` | `core/crates/wo-docx-renderer/src/layout.rs:655` |
| `wo-docx-renderer` | `layout_multicolumn` | `core/crates/wo-docx-renderer/src/layout.rs:667` |
| `wo-docx-renderer` | `layout_float` | `core/crates/wo-docx-renderer/src/layout.rs:690` |
| `wo-docx-renderer` | `format_current` | `core/crates/wo-docx-renderer/src/layout.rs:1550` |
| `wo-docx-renderer` | `renumber_footnotes` | `core/crates/wo-docx-renderer/src/layout.rs:1584` |
| `wo-docx-renderer` | `renumber_endnotes` | `core/crates/wo-docx-renderer/src/layout.rs:1611` |
| `wo-docx-renderer` | `layout_header_footer` | `core/crates/wo-docx-renderer/src/layout.rs:1642` |
| `wo-docx-renderer` | `set_config` | `core/crates/wo-docx-renderer/src/pipeline.rs:238` |
| `wo-docx-renderer` | `with_config` | `core/crates/wo-docx-renderer/src/roundtrip.rs:33` |
| `wo-editor-shell` | `is_server_backed` | `core/crates/wo-editor-shell/src/app_frame.rs:68` |
| `wo-editor-shell` | `open_new_document` | `core/crates/wo-editor-shell/src/app_frame.rs:148` |
| `wo-editor-shell` | `converge_once` | `core/crates/wo-editor-shell/src/coedit.rs:804` |
| `wo-editor-shell` | `refusals` | `core/crates/wo-editor-shell/src/command_bus.rs:158` |
| `wo-epub` | `is_epub_file` | `core/crates/wo-epub/src/lib.rs:18` |
| `wo-epub` | `parse_to_document` | `core/crates/wo-epub/src/parser.rs:494` |
| `wo-fb2` | `is_fb2_file` | `core/crates/wo-fb2/src/lib.rs:21` |
| `wo-fb2` | `parse_to_document` | `core/crates/wo-fb2/src/parser.rs:432` |
| `wo-fonts` | `register_font` | `core/crates/wo-fonts/src/cache.rs:31` |
| `wo-fonts` | `get_font_data` | `core/crates/wo-fonts/src/cache.rs:45` |
| `wo-fonts` | `list_families` | `core/crates/wo-fonts/src/cache.rs:50` |
| `wo-fonts` | `font_count` | `core/crates/wo-fonts/src/cache.rs:57` |
| `wo-fonts` | `find_best_match` | `core/crates/wo-fonts/src/cache.rs:73` |
| `wo-fonts` | `with_style` | `core/crates/wo-fonts/src/cache.rs:179` |
| `wo-fonts` | `with_weight` | `core/crates/wo-fonts/src/cache.rs:185` |
| `wo-fonts` | `with_size` | `core/crates/wo-fonts/src/cache.rs:191` |
| `wo-fonts` | `glyph_metrics` | `core/crates/wo-fonts/src/loader.rs:86` |
| `wo-fonts` | `is_font_file` | `core/crates/wo-fonts/src/loader.rs:135` |
| `wo-fonts` | `detect_format` | `core/crates/wo-fonts/src/loader.rs:146` |
| `wo-fonts` | `from_font_info` | `core/crates/wo-fonts/src/metrics.rs:35` |
| `wo-fonts` | `font_units_to_pixels` | `core/crates/wo-fonts/src/metrics.rs:71` |
| `wo-fonts` | `font_units_to_pixels_u` | `core/crates/wo-fonts/src/metrics.rs:76` |
| `wo-fonts` | `strikethrough_position` | `core/crates/wo-fonts/src/metrics.rs:86` |
| `wo-fonts` | `underline_position` | `core/crates/wo-fonts/src/metrics.rs:91` |
| `wo-fonts` | `underline_thickness` | `core/crates/wo-fonts/src/metrics.rs:96` |
| `wo-fonts` | `weight_to_css` | `core/crates/wo-fonts/src/metrics.rs:107` |
| `wo-fonts` | `style_to_css` | `core/crates/wo-fonts/src/metrics.rs:123` |
| `wo-fonts` | `css_to_weight` | `core/crates/wo-fonts/src/metrics.rs:132` |
| `wo-formula` | `dependencies_of` | `core/crates/wo-formula/src/dep_graph.rs:78` |
| `wo-formula` | `dependents_of` | `core/crates/wo-formula/src/dep_graph.rs:83` |
| `wo-formula` | `would_create_cycle` | `core/crates/wo-formula/src/dep_graph.rs:169` |
| `wo-formula` | `all_cells` | `core/crates/wo-formula/src/dep_graph.rs:186` |
| `wo-formula` | `parse_expr` | `core/crates/wo-formula/src/parser.rs:67` |
| `wo-html` | `is_html_file` | `core/crates/wo-html/src/lib.rs:20` |
| `wo-html` | `parse_to_document` | `core/crates/wo-html/src/parser.rs:1115` |
| `wo-hwp` | `is_hwp_file` | `core/crates/wo-hwp/src/lib.rs:25` |
| `wo-hwp` | `parse_to_document` | `core/crates/wo-hwp/src/parser.rs:345` |
| `wo-msbinary` | `is_msbinary_file` | `core/crates/wo-msbinary/src/detector.rs:132` |
| `wo-msbinary` | `get_entry` | `core/crates/wo-msbinary/src/ole.rs:112` |
| `wo-msbinary` | `root_entry` | `core/crates/wo-msbinary/src/ole.rs:233` |
| `wo-msbinary` | `children_of` | `core/crates/wo-msbinary/src/ole.rs:240` |
| `wo-odf` | `is_odf_file` | `core/crates/wo-odf/src/lib.rs:21` |
| `wo-odf` | `parse_to_document` | `core/crates/wo-odf/src/parser.rs:1759` |
| `wo-odf` | `serialize_svg` | `core/crates/wo-odf/src/serializer.rs:118` |
| `wo-ofd` | `is_ofd_file` | `core/crates/wo-ofd/src/lib.rs:18` |
| `wo-ofd` | `parse_to_document` | `core/crates/wo-ofd/src/parser.rs:342` |
| `wo-office-utils` | `from_file` | `core/crates/wo-office-utils/src/archive.rs:56` |
| `wo-office-utils` | `entry_names` | `core/crates/wo-office-utils/src/archive.rs:61` |
| `wo-ooxml` | `is_ooxml_file` | `core/crates/wo-ooxml/src/lib.rs:58` |
| `wo-ooxml` | `is_bullet` | `core/crates/wo-ooxml/src/model.rs:937` |
| `wo-ooxml` | `tables_mut` | `core/crates/wo-ooxml/src/model.rs:1448` |
| `wo-ooxml` | `images_mut` | `core/crates/wo-ooxml/src/model.rs:1472` |
| `wo-ooxml` | `get_block` | `core/crates/wo-ooxml/src/model.rs:1494` |
| `wo-ooxml` | `push_paragraph` | `core/crates/wo-ooxml/src/model.rs:1504` |
| `wo-ooxml` | `push_table` | `core/crates/wo-ooxml/src/model.rs:1509` |
| `wo-ooxml` | `instruction_token` | `core/crates/wo-ooxml/src/model.rs:2453` |
| `wo-ooxml` | `paragraph_props` | `core/crates/wo-ooxml/src/model.rs:2953` |
| `wo-ooxml` | `run_props` | `core/crates/wo-ooxml/src/model.rs:2959` |
| `wo-ooxml` | `get_paragraph_props` | `core/crates/wo-ooxml/src/model.rs:3129` |
| `wo-ooxml` | `get_run_props` | `core/crates/wo-ooxml/src/model.rs:3141` |
| `wo-ooxml` | `resolve_scheme_color` | `core/crates/wo-ooxml/src/model.rs:4473` |
| `wo-ooxml` | `resolve_font` | `core/crates/wo-ooxml/src/model.rs:4500` |
| `wo-ooxml` | `major_latin_font` | `core/crates/wo-ooxml/src/model.rs:4509` |
| `wo-ooxml` | `minor_latin_font` | `core/crates/wo-ooxml/src/model.rs:4514` |
| `wo-ooxml` | `to_chart_json` | `core/crates/wo-ooxml/src/model.rs:5236` |
| `wo-ooxml` | `builtin_theme_presets` | `core/crates/wo-ooxml/src/model.rs:5455` |
| `wo-ooxml` | `parse_xlsx_charts_from` | `core/crates/wo-ooxml/src/parser/parts/charts.rs:62` |
| `wo-ooxml` | `parse_to_document` | `core/crates/wo-ooxml/src/parser/parts/package.rs:290` |
| `wo-ooxml` | `parse_pptx_groups` | `core/crates/wo-ooxml/src/parser/parts/pptx.rs:414` |
| `wo-ooxml` | `parse_pptx_text_bodies` | `core/crates/wo-ooxml/src/parser/parts/pptx.rs:472` |
| `wo-ooxml` | `parse_pptx_table_styles` | `core/crates/wo-ooxml/src/parser/parts/pptx.rs:730` |
| `wo-ooxml` | `is_protected` | `core/crates/wo-ooxml/src/protection.rs:351` |
| `wo-ooxml` | `serialize_docxf` | `core/crates/wo-ooxml/src/serializer/parts/package.rs:73` |
| `wo-ooxml` | `build_slide_xml_with_groups` | `core/crates/wo-ooxml/src/serializer/parts/pptx.rs:200` |
| `wo-ooxml` | `build_slide_xml_with_text_bodies` | `core/crates/wo-ooxml/src/serializer/parts/pptx.rs:210` |
| `wo-ooxml` | `serialize_group_shape_xml` | `core/crates/wo-ooxml/src/serializer/parts/pptx.rs:874` |
| `wo-ooxml` | `serialize_pptx_table_styles` | `core/crates/wo-ooxml/src/serializer/parts/pptx.rs:881` |
| `wo-ooxml` | `build_styles_xml_from` | `core/crates/wo-ooxml/src/serializer/parts/styles.rs:14` |
| `wo-ooxml` | `serialize_xlsx_with_charts` | `core/crates/wo-ooxml/src/serializer/parts/xlsx.rs:21` |
| `wo-ooxml-ops` | `table_cell_text_direction` | `core/crates/wo-ooxml-ops/src/ops.rs:793` |
| `wo-ooxml-ops` | `span_at` | `core/crates/wo-ooxml-ops/src/revision.rs:176` |
| `wo-ooxml-ops` | `spans_overlapping` | `core/crates/wo-ooxml-ops/src/revision.rs:187` |
| `wo-ooxml-ops` | `untracked_chars` | `core/crates/wo-ooxml-ops/src/revision.rs:204` |
| `wo-pdf` | `parse_to_document` | `core/crates/wo-pdf/src/parser.rs:1682` |
| `wo-pdf-render` | `get_field` | `core/crates/wo-pdf-render/src/acroform.rs:272` |
| `wo-pdf-render` | `set_field_value` | `core/crates/wo-pdf-render/src/acroform.rs:304` |
| `wo-pdf-render` | `field_count` | `core/crates/wo-pdf-render/src/acroform.rs:438` |
| `wo-pdf-render` | `has_form` | `core/crates/wo-pdf-render/src/acroform.rs:452` |
| `wo-pdf-render` | `parse_annotations` | `core/crates/wo-pdf-render/src/annotation.rs:31` |
| `wo-pdf-render` | `filter_by_type` | `core/crates/wo-pdf-render/src/annotation.rs:67` |
| `wo-pdf-render` | `has_annotations` | `core/crates/wo-pdf-render/src/annotation.rs:88` |
| `wo-pdf-render` | `extract_text_all_pages` | `core/crates/wo-pdf-render/src/text.rs:47` |
| `wo-pdf-render` | `verify_text_content` | `core/crates/wo-pdf-render/src/text.rs:73` |
| `wo-pdf-render` | `split_text_into_lines` | `core/crates/wo-pdf-render/src/text.rs:115` |
| `wo-pdf-render` | `count_characters` | `core/crates/wo-pdf-render/src/text.rs:134` |
| `wo-raster` | `read_info` | `core/crates/wo-raster/src/decoder.rs:33` |
| `wo-raster` | `encode_bmp` | `core/crates/wo-raster/src/encoder.rs:66` |
| `wo-raster` | `to_u32` | `core/crates/wo-raster/src/model.rs:125` |
| `wo-raster` | `luminance` | `core/crates/wo-raster/src/model.rs:130` |
| `wo-raster` | `blend_over` | `core/crates/wo-raster/src/model.rs:135` |
| `wo-raster` | `get_pixel` | `core/crates/wo-raster/src/model.rs:215` |
| `wo-raster` | `set_pixel` | `core/crates/wo-raster/src/model.rs:224` |
| `wo-renderer` | `from_page` | `core/crates/wo-renderer/src/canvas.rs:603` |
| `wo-renderer` | `with_background` | `core/crates/wo-renderer/src/canvas.rs:609` |
| `wo-renderer` | `reset_transform` | `core/crates/wo-renderer/src/canvas.rs:647` |
| `wo-renderer` | `set_global_alpha` | `core/crates/wo-renderer/src/canvas.rs:694` |
| `wo-renderer` | `set_blend_mode` | `core/crates/wo-renderer/src/canvas.rs:699` |
| `wo-renderer` | `set_fill_rule` | `core/crates/wo-renderer/src/canvas.rs:704` |
| `wo-renderer` | `fill_rect_gradient` | `core/crates/wo-renderer/src/canvas.rs:831` |
| `wo-renderer` | `fill_path_gradient` | `core/crates/wo-renderer/src/canvas.rs:866` |
| `wo-renderer` | `reset_clip` | `core/crates/wo-renderer/src/canvas.rs:1190` |
| `wo-renderer` | `fill_aa_coverage` | `core/crates/wo-renderer/src/canvas.rs:1198` |
| `wo-renderer` | `stroke_aa_coverage` | `core/crates/wo-renderer/src/canvas.rs:1222` |
| `wo-renderer` | `clip_aa_coverage` | `core/crates/wo-renderer/src/canvas.rs:1246` |
| `wo-renderer` | `rasterize_path_aa` | `core/crates/wo-renderer/src/canvas.rs:1257` |
| `wo-renderer` | `get_pixel` | `core/crates/wo-renderer/src/canvas.rs:1298` |
| `wo-renderer` | `has_clip` | `core/crates/wo-renderer/src/canvas.rs:1326` |
| `wo-renderer` | `blend_over` | `core/crates/wo-renderer/src/color.rs:113` |
| `wo-renderer` | `luminance` | `core/crates/wo-renderer/src/color.rs:130` |
| `wo-renderer` | `query_face` | `core/crates/wo-renderer/src/fonts.rs:190` |
| `wo-renderer` | `quad_to` | `core/crates/wo-renderer/src/path.rs:88` |
| `wo-renderer` | `current_position` | `core/crates/wo-renderer/src/path.rs:163` |
| `wo-renderer` | `layout_text` | `core/crates/wo-renderer/src/text.rs:154` |
| `wo-renderer` | `is_identity` | `core/crates/wo-renderer/src/transform.rs:114` |
| `wo-renderer-wasm` | `field_value` | `core/crates/wo-renderer-wasm/src/chart/mod.rs:229` |
| `wo-renderer-wasm` | `category_count` | `core/crates/wo-renderer-wasm/src/chart/mod.rs:387` |
| `wo-renderer-wasm` | `is_well_formed` | `core/crates/wo-renderer-wasm/src/chart/mod.rs:438` |
| `wo-renderer-wasm` | `text_pool_width` | `core/crates/wo-renderer-wasm/src/chart/mod.rs:499` |
| `wo-renderer-wasm` | `layout_as_float` | `core/crates/wo-renderer-wasm/src/chart/mod.rs:520` |
| `wo-renderer-wasm` | `measure_text_width_pt` | `core/crates/wo-renderer-wasm/src/layout.rs:1445` |
| `wo-renderer-wasm` | `line_height_pt` | `core/crates/wo-renderer-wasm/src/layout.rs:1478` |
| `wo-renderer-wasm` | `last_opened` | `core/crates/wo-renderer-wasm/src/plugins/mod.rs:222` |
| `wo-renderer-wasm` | `para_texts` | `core/crates/wo-renderer-wasm/src/search.rs:209` |
| `wo-route` | `midpoint` | `core/crates/wo-route/src/anchor.rs:37` |
| `wo-route` | `nearest_anchor` | `core/crates/wo-route/src/anchor.rs:196` |
| `wo-route` | `nearest_anchor_on_side` | `core/crates/wo-route/src/anchor.rs:211` |
| `wo-route` | `bounding_box` | `core/crates/wo-route/src/bezier.rs:44` |
| `wo-route` | `cubic_bezier_tangent` | `core/crates/wo-route/src/bezier.rs:98` |
| `wo-route` | `smooth_bezier_default` | `core/crates/wo-route/src/bezier.rs:176` |
| `wo-route` | `smooth_and_flatten` | `core/crates/wo-route/src/bezier.rs:224` |
| `wo-route` | `add_obstacle` | `core/crates/wo-route/src/lib.rs:49` |
| `wo-rtf` | `is_rtf_file` | `core/crates/wo-rtf/src/lib.rs:19` |
| `wo-rtf` | `parse_to_document` | `core/crates/wo-rtf/src/parser.rs:572` |
| `wo-sheet` | `eval_str_with_names` | `core/crates/wo-sheet/src/formula_eval.rs:545` |
| `wo-sheet` | `is_protected` | `core/crates/wo-sheet/src/model.rs:118` |
| `wo-sheet` | `add_exempt_user` | `core/crates/wo-sheet/src/model.rs:154` |
| `wo-sheet` | `add_exempt_group` | `core/crates/wo-sheet/src/model.rs:159` |
| `wo-sheet` | `with_ranges` | `core/crates/wo-sheet/src/model.rs:201` |
| `wo-sheet` | `with_num` | `core/crates/wo-sheet/src/model.rs:327` |
| `wo-sheet` | `with_formula` | `core/crates/wo-sheet/src/model.rs:337` |
| `wo-sheet` | `with_bool` | `core/crates/wo-sheet/src/model.rs:347` |
| `wo-sheet` | `cell_value_string` | `core/crates/wo-sheet/src/model.rs:663` |
| `wo-sheet` | `get_col_width` | `core/crates/wo-sheet/src/model.rs:685` |
| `wo-sheet` | `is_merged` | `core/crates/wo-sheet/src/model.rs:705` |
| `wo-sheet` | `merge_top_left` | `core/crates/wo-sheet/src/model.rs:712` |
| `wo-sheet` | `set_frozen` | `core/crates/wo-sheet/src/model.rs:723` |
| `wo-sheet` | `clear_frozen` | `core/crates/wo-sheet/src/model.rs:728` |
| `wo-sheet` | `protect_sheet` | `core/crates/wo-sheet/src/model.rs:735` |
| `wo-sheet` | `unprotect_sheet` | `core/crates/wo-sheet/src/model.rs:747` |
| `wo-sheet` | `row_passes` | `core/crates/wo-sheet/src/model.rs:921` |
| `wo-sheet` | `get_sheet` | `core/crates/wo-sheet/src/model.rs:1074` |
| `wo-sheet` | `get_sheet_mut` | `core/crates/wo-sheet/src/model.rs:1079` |
| `wo-sheet` | `set_active_sheet` | `core/crates/wo-sheet/src/model.rs:1103` |
| `wo-sheet` | `cell_value` | `core/crates/wo-sheet/src/model.rs:1134` |
| `wo-sheet` | `increment_revision` | `core/crates/wo-sheet/src/model.rs:1144` |
| `wo-sheet` | `current_revision` | `core/crates/wo-sheet/src/model.rs:1149` |
| `wo-sheet` | `invert_sheetop_with_workbook` | `core/crates/wo-sheet/src/ops.rs:1535` |
| `wo-sheet` | `has_grouping` | `core/crates/wo-sheet/src/pivot.rs:163` |
| `wo-slide` | `is_active_at` | `core/crates/wo-slide/src/animation.rs:179` |
| `wo-slide` | `has_started` | `core/crates/wo-slide/src/animation.rs:185` |
| `wo-slide` | `has_finished` | `core/crates/wo-slide/src/animation.rs:191` |
| `wo-slide` | `compute_progress` | `core/crates/wo-slide/src/animation.rs:198` |
| `wo-slide` | `from_animations` | `core/crates/wo-slide/src/animation.rs:405` |
| `wo-slide` | `resolve_mut` | `core/crates/wo-slide/src/chart_embed.rs:79` |
| `wo-slide` | `stored_id` | `core/crates/wo-slide/src/chart_embed.rs:87` |
| `wo-slide` | `inline_chart` | `core/crates/wo-slide/src/chart_embed.rs:95` |
| `wo-slide` | `store_in` | `core/crates/wo-slide/src/chart_embed.rs:107` |
| `wo-slide` | `adjust_count` | `core/crates/wo-slide/src/geometry.rs:801` |
| `wo-slide` | `with_fill` | `core/crates/wo-slide/src/geometry.rs:1087` |
| `wo-slide` | `with_adjust_value` | `core/crates/wo-slide/src/geometry.rs:1130` |
| `wo-slide` | `with_adjust_values` | `core/crates/wo-slide/src/geometry.rs:1137` |
| `wo-slide` | `get_adjust` | `core/crates/wo-slide/src/geometry.rs:1149` |
| `wo-slide` | `path_count` | `core/crates/wo-slide/src/geometry.rs:1157` |
| `wo-slide` | `command_count` | `core/crates/wo-slide/src/geometry.rs:1162` |
| `wo-slide` | `with_size` | `core/crates/wo-slide/src/model.rs:49` |
| `wo-slide` | `add_master` | `core/crates/wo-slide/src/model.rs:64` |
| `wo-slide` | `get_slide` | `core/crates/wo-slide/src/model.rs:74` |
| `wo-slide` | `get_slide_mut` | `core/crates/wo-slide/src/model.rs:79` |
| `wo-spell` | `get_flag` | `core/crates/wo-spell/src/aff.rs:85` |
| `wo-spell` | `get_prefixes_by_name` | `core/crates/wo-spell/src/aff.rs:90` |
| `wo-spell` | `get_suffixes_by_name` | `core/crates/wo-spell/src/aff.rs:97` |
| `wo-spell` | `get_prefix` | `core/crates/wo-spell/src/aff.rs:104` |
| `wo-spell` | `get_suffix` | `core/crates/wo-spell/src/aff.rs:109` |
| `wo-spell` | `has_flag` | `core/crates/wo-spell/src/aff.rs:114` |
| `wo-spell` | `parse_aff` | `core/crates/wo-spell/src/aff.rs:631` |
| `wo-spell` | `parse_aff_bytes` | `core/crates/wo-spell/src/aff.rs:636` |
| `wo-spell` | `contains_base` | `core/crates/wo-spell/src/dic.rs:142` |
| `wo-spell` | `entry_count` | `core/crates/wo-spell/src/dic.rs:147` |
| `wo-spell` | `expanded_count` | `core/crates/wo-spell/src/dic.rs:152` |
| `wo-spell` | `add_pattern` | `core/crates/wo-spell/src/hyphenate.rs:220` |
| `wo-spell` | `pattern_count` | `core/crates/wo-spell/src/hyphenate.rs:233` |
| `wo-spell` | `hyphenate_with_shy` | `core/crates/wo-spell/src/hyphenate.rs:334` |
| `wo-spell` | `hyphenate_display` | `core/crates/wo-spell/src/hyphenate.rs:356` |
| `wo-txt` | `is_txt_file` | `core/crates/wo-txt/src/lib.rs:23` |
| `wo-txt` | `with_encoding` | `core/crates/wo-txt/src/parser.rs:44` |
| `wo-txt` | `parse_to_document` | `core/crates/wo-txt/src/parser.rs:135` |
| `wo-txt` | `utf8_no_bom` | `core/crates/wo-txt/src/serializer.rs:49` |
| `wo-txt` | `utf16le` | `core/crates/wo-txt/src/serializer.rs:57` |
| `wo-txt` | `utf16be` | `core/crates/wo-txt/src/serializer.rs:66` |
| `wo-unicode` | `for_code_page` | `core/crates/wo-unicode/src/converter.rs:43` |
| `wo-unicode` | `to_utf16` | `core/crates/wo-unicode/src/converter.rs:100` |
| `wo-unicode` | `encoding_name` | `core/crates/wo-unicode/src/converter.rs:167` |
| `wo-unicode` | `is_ascii_compatible` | `core/crates/wo-unicode/src/converter.rs:172` |
| `wo-unicode` | `encoding_for_code_page` | `core/crates/wo-unicode/src/encoding.rs:42` |
| `wo-unicode` | `utf16le` | `core/crates/wo-unicode/src/encoding.rs:53` |
| `wo-unicode` | `utf16be` | `core/crates/wo-unicode/src/encoding.rs:58` |
| `wo-unicode` | `all_labels` | `core/crates/wo-unicode/src/encoding.rs:63` |
| `wo-unicode` | `normalize_nfc` | `core/crates/wo-unicode/src/normalizer.rs:10` |
| `wo-unicode` | `normalize_nfd` | `core/crates/wo-unicode/src/normalizer.rs:15` |
| `wo-unicode` | `normalize_nfkc` | `core/crates/wo-unicode/src/normalizer.rs:20` |
| `wo-unicode` | `normalize_nfkd` | `core/crates/wo-unicode/src/normalizer.rs:25` |
| `wo-unicode` | `trim_normalize` | `core/crates/wo-unicode/src/normalizer.rs:60` |
| `wo-unicode` | `normalize_line_endings` | `core/crates/wo-unicode/src/normalizer.rs:65` |
| `wo-unicode` | `with_encoding` | `core/crates/wo-unicode/src/roundtrip.rs:37` |
| `wo-webdav` | `to_prop` | `core/crates/wo-webdav/src/fs.rs:31` |
| `wo-webdav` | `list_collection` | `core/crates/wo-webdav/src/fs.rs:155` |
| `wo-webdav` | `propfind_handler` | `core/crates/wo-webdav/src/handlers.rs:58` |
| `wo-webdav` | `mkcol_handler` | `core/crates/wo-webdav/src/handlers.rs:163` |
| `wo-webdav` | `head_handler` | `core/crates/wo-webdav/src/handlers.rs:326` |
| `wo-webdav` | `move_handler` | `core/crates/wo-webdav/src/handlers.rs:363` |
| `wo-webdav` | `copy_handler` | `core/crates/wo-webdav/src/handlers.rs:422` |
| `wo-webdav` | `lock_handler` | `core/crates/wo-webdav/src/handlers.rs:474` |
| `wo-webdav` | `unlock_handler` | `core/crates/wo-webdav/src/handlers.rs:560` |
| `wo-webdav` | `with_depth` | `core/crates/wo-webdav/src/lock.rs:80` |
| `wo-webdav` | `refresh_lock` | `core/crates/wo-webdav/src/lock.rs:166` |
| `wo-webdav` | `cleanup_expired` | `core/crates/wo-webdav/src/lock.rs:214` |
| `wo-webdav` | `clear_all` | `core/crates/wo-webdav/src/lock.rs:220` |
| `wo-webdav` | `with_status` | `core/crates/wo-webdav/src/models.rs:259` |
| `wo-wopi` | `add_token` | `core/crates/wo-wopi/src/handlers.rs:55` |
| `wo-wopi` | `wopi_operation` | `core/crates/wo-wopi/src/handlers.rs:373` |
| `wo-wopi` | `handle_wopi_error` | `core/crates/wo-wopi/src/handlers.rs:420` |
| `wo-wopi` | `with_user_friendly_name` | `core/crates/wo-wopi/src/models.rs:152` |
| `wo-wopi` | `with_last_modified_time` | `core/crates/wo-wopi/src/models.rs:157` |
| `wo-wopi` | `with_breadcrumb_doc_name` | `core/crates/wo-wopi/src/models.rs:162` |
| `wo-wopi` | `with_close_url` | `core/crates/wo-wopi/src/models.rs:167` |
| `wo-wopi` | `with_host_authentication_id` | `core/crates/wo-wopi/src/models.rs:172` |
| `wo-wopi` | `with_supports_coauth` | `core/crates/wo-wopi/src/models.rs:177` |
| `wo-wopi` | `with_duration` | `core/crates/wo-wopi/src/models.rs:237` |
| `wo-wopi` | `with_config` | `core/crates/wo-wopi/src/server.rs:45` |
| `wo-wopi` | `run_on` | `core/crates/wo-wopi/src/server.rs:86` |
| `wo-x2t` | `docx_to_odf` | `core/crates/wo-x2t/src/converters/helpers.rs:2975` |
| `wo-x2t` | `odf_to_ooxml` | `core/crates/wo-x2t/src/converters/helpers.rs:3100` |
| `wo-xps` | `is_xps_file` | `core/crates/wo-xps/src/lib.rs:17` |
| `wo-xps` | `parse_to_document` | `core/crates/wo-xps/src/parser.rs:177` |
| `coauthoring-service` | `is_selection` | `services/coauthoring-service/src/cursor.rs:107` |
| `coauthoring-service` | `is_caret` | `services/coauthoring-service/src/cursor.rs:112` |
| `coauthoring-service` | `collapse_to_caret` | `services/coauthoring-service/src/cursor.rs:127` |
| `coauthoring-service` | `remove_cursor` | `services/coauthoring-service/src/cursor.rs:200` |
| `coauthoring-service` | `others_cursors` | `services/coauthoring-service/src/cursor.rs:215` |
| `coauthoring-service` | `all_cursors` | `services/coauthoring-service/src/cursor.rs:224` |
| `coauthoring-service` | `cursor_count` | `services/coauthoring-service/src/cursor.rs:229` |
| `coauthoring-service` | `has_cursor` | `services/coauthoring-service/src/cursor.rs:234` |
| `coauthoring-service` | `user_ids` | `services/coauthoring-service/src/cursor.rs:239` |
| `coauthoring-service` | `from_state` | `services/coauthoring-service/src/cursor.rs:291` |
| `coauthoring-service` | `agent_index` | `services/coauthoring-service/src/document.rs:94` |
| `coauthoring-service` | `serialize_ops` | `services/coauthoring-service/src/document.rs:281` |
| `coauthoring-service` | `load_ops` | `services/coauthoring-service/src/document.rs:289` |
| `coauthoring-service` | `to_json` | `services/coauthoring-service/src/model_op.rs:140` |
| `coauthoring-service` | `to_json_pretty` | `services/coauthoring-service/src/model_op.rs:145` |
| `coauthoring-service` | `with_token` | `services/coauthoring-service/src/replay.rs:159` |
| `coauthoring-service` | `complete_replay` | `services/coauthoring-service/src/replay.rs:319` |
| `coauthoring-service` | `has_active_session` | `services/coauthoring-service/src/replay.rs:329` |
| `coauthoring-service` | `ops_sent_for` | `services/coauthoring-service/src/replay.rs:334` |
| `coauthoring-service` | `active_session_count` | `services/coauthoring-service/src/replay.rs:339` |
| `coauthoring-service` | `active_client_ids` | `services/coauthoring-service/src/replay.rs:344` |
| `identity-service` | `list_providers` | `services/identity-service/src/main.rs:535` |
| `identity-service` | `list_providers` | `services/identity-service/src/main.rs:763` |
| `webhook-service` | `list_deliveries_for_webhook` | `services-enterprise/webhook-service/src/repository.rs:169` |

Separated from the dead list: **52** `wasm_bindgen`/`no_mangle` exports carry zero *rust* callers — that is the JS API surface (the harness census scripts drive it, e.g. word-dom's `wo_status`/`wo_caret`/`wo_model`), so the pinned rust-only rule must NOT name it dead. Names: `exported_surface_zero_rust_callers.names` in the JSON.

rustc unused analysis (`cargo rustc -p <crate> --profile release --lib -- -W unused 2>&1 | grep -E 'never used|unused'`): **7** never-used findings (the pinned per-crate -W unused pass, executed for the crates clippy flagged plus the two largest libs; the workspace-wide equivalent ran inside the clippy --workspace --all-targets pass (rustc lints are on by default there) and emitted ZERO never-used warnings — quoted from clippy-workspace.txt.)

cgc cross-check (`cgc index && cgc dead-code`): **UNAVAILABLE** — tool not found on PATH — the pinned cross-check could NOT run; the disagreement leg is recorded as an unrun finding, not skipped silently

Core crates **not reachable** from any wasm app or service binary (cargo tree -e normal --prefix none per root (wasm app + every service binary), roots: core/wo-docserver, core/wo-pdf-render, core/wo-renderer-wasm, core/wo-x2t-wasm, services/api-gateway, services/coauthoring-service, services/conversion-service, services/identity-service, services/mcp-server, services/session-service, services/storage-service, services-enterprise/audit-service, services-enterprise/scim-service, services-enterprise/webhook-service, apps/pdf-leptos, apps/presentation-leptos, apps/ribbon-leptos, apps/sheet-leptos, apps/visio-leptos, apps/word-dom):

- `wo-core-math` — `core/crates/wo-core-math`
- `wo-route` — `core/crates/wo-route`
- `wo-slide` — `core/crates/wo-slide`
- `wo-unicode` — `core/crates/wo-unicode`
- `wo-webdav` — `core/crates/wo-webdav`
- `wo-wopi` — `core/crates/wo-wopi`

## 3. Clippy debt — triaged, counted

**Premise check.** The roadmap's 33 warnings: measured today as **0 code lints** — 33 code warnings were fixed on 2026-12-28 at 7403faa62 (cargo fmt 242 files, clippy --fix class, OpenField pub(crate), 3 unused workspace deps removed, get_mut(0)->first_mut) — today's run emits ZERO clippy:: code lints. Of the 13 unused-dependency notices, 3 (cxx/dirs/rustc-hash) were removed in that same fix; the remaining 10 are quoted verbatim below and triaged.

Warning blocks in the log: 19 = 10 unused-dependency lints + 7 manifest summary lines + 2 build-script stderr lines (pdfium download — not lints) + 0 code lints.

Triage totals: **FIX 0 · ACCEPT 0 · DEFER 10**

The 13 unused dependencies, as clippy names them today (quoted verbatim — the roadmap's 13 minus the 3 removed at 7403faa62):

```
warning: unused dependency `chrono`
  --> services/api-gateway/Cargo.toml:21:1
   |
21 | chrono = { workspace = true }
   | ^^^^^^
   |
   = note: `cargo::unused_dependencies` is set to `warn` by default
help: consider removing the dependency on `chrono`

warning: unused dependency `openidconnect`
  --> services/identity-service/Cargo.toml:29:1
   |
29 | openidconnect = { version = "4.1.0", optional = true }
   | ^^^^^^^^^^^^^
   |
   = note: `cargo::unused_dependencies` is set to `warn` by default
help: consider removing the dependency on `openidconnect`

warning: unused dependency `quick-xml`
  --> services/identity-service/Cargo.toml:36:1
   |
36 | quick-xml = { version = "0.41.0", features = ["serialize"] }
   | ^^^^^^^^^
   |
help: consider removing the dependency on `quick-xml`

warning: unused dependency `tempfile`
  --> services/session-service/Cargo.toml:23:1
   |
23 | tempfile = { workspace = true }
   | ^^^^^^^^
   |
   = note: `cargo::unused_dependencies` is set to `warn` by default
help: consider removing the dependency on `tempfile`

warning: unused dependency `tokio`
  --> services-enterprise/webhook-service/Cargo.toml:18:1
   |
18 | tokio = { workspace = true }
   | ^^^^^
   |
   = note: `cargo::unused_dependencies` is set to `warn` by default
help: consider removing the dependency on `tokio`

warning: unused dependency `anyhow`
 --> core/crates/wo-raster/Cargo.toml:8:1
  |
8 | anyhow = { workspace = true }
  | ^^^^^^
  |
  = note: `cargo::unused_dependencies` is set to `warn` by default
help: consider removing the dependency on `anyhow`

warning: unused dependency `thiserror`
 --> core/crates/wo-raster/Cargo.toml:9:1
  |
9 | thiserror = { workspace = true }
  | ^^^^^^^^^
  |
help: consider removing the dependency on `thiserror`

warning: unused dependency `console_error_panic_hook`
  --> core/crates/wo-renderer-wasm/Cargo.toml:28:1
   |
28 | console_error_panic_hook = { workspace = true, optional = true }
   | ^^^^^^^^^^^^^^^^^^^^^^^^
   |
   = note: `cargo::unused_dependencies` is set to `warn` by default
help: consider removing the dependency on `console_error_panic_hook`

warning: unused dependency `console_error_panic_hook`
  --> core/crates/wo-x2t-wasm/Cargo.toml:18:1
   |
18 | console_error_panic_hook = { workspace = true, optional = true }
   | ^^^^^^^^^^^^^^^^^^^^^^^^
   |
   = note: `cargo::unused_dependencies` is set to `warn` by default
help: consider removing the dependency on `console_error_panic_hook`

warning: unused dependency `js-sys`
  --> core/crates/wo-x2t-wasm/Cargo.toml:15:1
   |
15 | js-sys = { workspace = true }
   | ^^^^^^
   |
help: consider removing the dependency on `js-sys`

```

| verdict | dep | manifest | reason (measured) |
|---|---|---|---|
| **DEFER** | `chrono` | `services/api-gateway/Cargo.toml:21` | not matched against a measured usage pattern — needs case-by-case care |
| **DEFER** | `openidconnect` | `services/identity-service/Cargo.toml:29` | not matched against a measured usage pattern — needs case-by-case care |
| **DEFER** | `quick-xml` | `services/identity-service/Cargo.toml:36` | not matched against a measured usage pattern — needs case-by-case care |
| **DEFER** | `tempfile` | `services/session-service/Cargo.toml:23` | not matched against a measured usage pattern — needs case-by-case care |
| **DEFER** | `tokio` | `services-enterprise/webhook-service/Cargo.toml:18` | not matched against a measured usage pattern — needs case-by-case care |
| **DEFER** | `anyhow` | `core/crates/wo-raster/Cargo.toml:8` | not matched against a measured usage pattern — needs case-by-case care |
| **DEFER** | `thiserror` | `core/crates/wo-raster/Cargo.toml:9` | not matched against a measured usage pattern — needs case-by-case care |
| **DEFER** | `console_error_panic_hook` | `core/crates/wo-renderer-wasm/Cargo.toml:28` | not matched against a measured usage pattern — needs case-by-case care |
| **DEFER** | `console_error_panic_hook` | `core/crates/wo-x2t-wasm/Cargo.toml:18` | not matched against a measured usage pattern — needs case-by-case care |
| **DEFER** | `js-sys` | `core/crates/wo-x2t-wasm/Cargo.toml:15` | not matched against a measured usage pattern — needs case-by-case care |

## 4. Complexity hot spots

Files (`git ls-files '*.rs' | xargs wc -l | sort -rn | head -40`), top 15 shown; full 40 in the JSON:

| lines | file | why it is big |
|---|---|---|
| 12,407 | `core/crates/wo-x2t/src/converters/tests.rs` | legitimate: exhaustive fixture/corpus tables — data, not logic |
| 9,615 | `core/crates/wo-renderer-wasm/src/lib.rs` | known monolith: wasm entry surface + render pipeline in one file (X17/X18 extraction candidate, not a review defect) |
| 6,859 | `core/crates/wo-renderer-wasm/src/layout.rs` | layout engine — algorithmic core, large by nature; split deferred to X18 with profile evidence |
| 6,437 | `core/crates/wo-x2t/src/converters/helpers.rs` | converter helper shelf — grab-bag; X18 extraction candidate |
| 5,908 | `core/crates/wo-ooxml/src/model.rs` | OOXML schema mirror — generated-shaped model, legitimately big |
| 4,994 | `apps/web/apps/word-dom/src/lib.rs` | DOM census/enumeration surface — breadth, not depth |
| 4,112 | `apps/web/apps/sheet-leptos/src/ops.rs` | command dispatch switchboard — table pattern, legitimately big |
| 4,034 | `core/crates/wo-x2t/tests/converter_gaps.rs` | legitimate: exhaustive fixture/corpus tables — data, not logic |
| 3,687 | `apps/web/apps/presentation-leptos/src/ops.rs` | command dispatch switchboard — table pattern, legitimately big |
| 3,602 | `apps/web/apps/ribbon-leptos/src/ribbon/spec.rs` | ribbon spec tables — declarative data |
| 3,482 | `core/crates/wo-docx-renderer/src/layout.rs` | docx layout engine — algorithmic core |
| 3,128 | `core/crates/wo-sheet/src/ops.rs` | spreadsheet op semantics — the engine's core switchboard |
| 3,087 | `core/crates/wo-docserver/src/wopi_tests.rs` | large module — needs a look before any X17/X18 touch |
| 2,928 | `core/crates/wo-sheet/src/model.rs` | large module — needs a look before any X17/X18 touch |
| 2,663 | `services/coauthoring-service/src/main.rs` | entry point gathering the module surface |

Functions (pinned span scan: line delta between consecutive `fn` declarations), top 20:

| span | fn | location | reason |
|---|---|---|---|
| 3,573 | `tabs` | `apps/web/apps/ribbon-leptos/src/ribbon/spec.rs:6` | declarative table body |
| 898 | `layout_document_sized` | `core/crates/wo-renderer-wasm/src/layout.rs:1520` | render/layout walker — needs X16/X17 profile evidence before extraction |
| 608 | `layout_paragraph` | `core/crates/wo-renderer-wasm/src/layout.rs:2635` | render/layout walker — needs X16/X17 profile evidence before extraction |
| 563 | `hsl_to_rgb` | `core/crates/wo-ooxml/src/model.rs:4605` | long body — X17/X18 extraction candidate |
| 561 | `build_xlsx_sheet_xml` | `core/crates/wo-ooxml/src/serializer/parts/xlsx.rs:417` | long body — X17/X18 extraction candidate |
| 491 | `default` | `core/crates/wo-ooxml/src/model.rs:329` | long body — X17/X18 extraction candidate |
| 440 | `html_to_ooxml` | `core/crates/wo-x2t/src/converters/helpers.rs:851` | conversion walker — one document-shaped loop |
| 426 | `serialize_paragraph` | `core/crates/wo-ooxml/src/serializer/parts/document.rs:472` | long body — X17/X18 extraction candidate |
| 418 | `apply_to_sheet` | `core/crates/wo-sheet/src/ops.rs:474` | long body — X17/X18 extraction candidate |
| 413 | `fmt` | `core/crates/wo-odf/src/model.rs:17` | long body — X17/X18 extraction candidate |
| 395 | `build_xlsx_styles_xml` | `core/crates/wo-ooxml/src/serializer/parts/xlsx.rs:1242` | long body — X17/X18 extraction candidate |
| 380 | `metrics_handler` | `services/coauthoring-service/src/main.rs:59` | entry point wiring |
| 372 | `handle_ws` | `services/coauthoring-service/src/main.rs:1557` | entry point wiring |
| 367 | `format_exec` | `apps/web/apps/sheet-leptos/src/ops.rs:726` | long body — X17/X18 extraction candidate |
| 348 | `PageDom` | `apps/web/apps/word-dom/src/lib.rs:4192` | long body — X17/X18 extraction candidate |
| 348 | `parse_xlsx_worksheet` | `core/crates/wo-ooxml/src/parser/parts/xlsx.rs:333` | parser body — single-pass walk; splitting risks perf regression without a profile |
| 345 | `gap_pptx_textbody_roundtrip` | `core/crates/wo-x2t/tests/converter_gaps.rs:2430` | legitimate: fixture table / test corpus |
| 342 | `gap_xlsx_cf_ext_roundtrip` | `core/crates/wo-x2t/tests/converter_gaps.rs:1630` | legitimate: fixture table / test corpus |
| 326 | `apply` | `core/crates/wo-ooxml-ops/src/ops.rs:157` | long body — X17/X18 extraction candidate |
| 325 | `render_page_to_canvas` | `core/crates/wo-renderer-wasm/src/layout.rs:3243` | render/layout walker — needs X16/X17 profile evidence before extraction |

## 5. Test health

The 2,831 figure was **core-only**. Re-measured over the whole tree: **4,651** test attributes — core **3,588**, services **361**, services-enterprise **35**, apps **654**. The roadmap's own single-level glob (`core/crates/*/src/*.rs`) re-measures at 2,833: roadmap glob core/crates/*/src/*.rs is single-level and misses nested test files (e.g. converters/tests.rs); the whole-tree denominator is the recursive count.

Crates with **ZERO tests** (0): none

Roundtrip/parity coverage map (harness ledger, the measurement side of this campaign):

- ledger: **544** feature rows — parity split {'?': 544}, fidelity split {'2': 171, '4': 222, '3': 151} (`census/ledger/ledger.json`)
- leptos roundtrip (2026-12-28): **28/28 survived**, lost 0, not driven {'convertTextToTable': 'no Convert-Text-to-Table control on the Leptos ribbon (the React probe clicked cmd convertTextToTable + #ttt-sep dialog)', 'applyHeading1-demote': 'no Body/Normal demote control in the Leptos style gallery (only #heading1/2/3) — H1->P not drivable'} (`census/ledger/roundtrip-results.json`)

## 6. The perf surface, measured

- word (ribbon-leptos) wasm: **8,178,890 B raw today** (roadmap 2026-12-28: 8,168,268 B) — `ls -la apps/web/apps/*/dist/*_bg.wasm`
- gzip -9 re-measured today: **3,142,754 B = 38.4% of raw** (roadmap: 38.5%) — `gzip -9 -c apps/web/apps/ribbon-leptos/dist/*_bg.wasm | wc -c`
- wasm-opt sweep (quoted, binaryen 120, 2026-12-28; binaryen NOT on PATH today): -O2 100.1% (GREW), -O3 100.3%, -Os 100.0%, -Oz 98.1% — **NOT a win — best case 1.9%; folklore '30% win' REJECTED on evidence**
- first paint (quoted, 3-run medians, house boot check): raw 648 ms / runtime-gzip 1635 ms (2.5x REGRESSION) / precompressed 246 ms (2.6x WIN)
- all six dist bundles today: pdf-leptos 722,584 B, presentation-leptos 1,215,860 B, ribbon-leptos 8,178,890 B, sheet-leptos 2,371,589 B, visio-leptos 917,172 B, word-dom 2,194,190 B
- benches in tree: 1 (`services/coauthoring-service/benches/crdt_bench.rs`) — the `paint` baseline does NOT exist yet; recorded as a floor finding in the JSON (`floors`).

## 7. Findings (numbered — a red gate is a finding, recorded, never loosened)

1. core crate count measured 37 at this base vs the roadmap's 39 (2026-12-28): the base moved; the delta is recorded, not silently absorbed.
2. tracked Rust LOC measured 324864 vs roadmap 323,646 (2026-12-28): +1218 drift between the roadmap's measurement and this base — quoted honestly, both figures carried.
3. 307 dead pub fn(s) named in dead_code_pub_fns (crate + file:line each) — removal is X17's act, not the review's.
4. wo-docserver::save_form (core/crates/wo-docserver/src/render.rs:177) is wired ONLY into a test router (render.rs:549, inside the #[cfg(test)] module that starts at line 286); its own doc comment claims 'the full create_app router wires it in lib.rs', but grep 'save_form|save-form' over wo-docserver/src finds NO production wiring — the /api/documents/{id}/save-form endpoint does not ship. A route that does not ship, plus a doc comment asserting that it does, is precisely what this review exists to name.
5. 6 core crate(s) not reachable from any wasm app or service binary: wo-core-math, wo-route, wo-slide, wo-unicode, wo-webdav, wo-wopi — dead weight by the roadmap's own definition.
6. cgc is not installed on this host: the roadmap's rustc-vs-cgc disagreement cross-check could not be executed. Recorded as an unrun finding (NO-SKIP rule); the callers-scan result stands alone.

## 8. Commands (every figure's provenance)

```
tracked_rs_files: git ls-files '*.rs' | wc -l
files_top40: git ls-files '*.rs' | xargs wc -l | sort -rn | head -40
fns_top20: per-file scan of ^(pub )?fn declarations; span = line delta to next fn decl (review-audit.py span scan)
debt_markers: git ls-files '*.rs' | xargs grep -n 'TODO\|FIXME\|todo!\|unimplemented!' | wc -l
test_counts: grep -rn '#\[test\]\|#[tokio::test\]' core/ services/ services-enterprise/ apps/ --include='*.rs' (recursive; per-file in review-audit.py)
release_profile: sed -n '/\[profile.release\]/,/\[/p' Cargo.toml
benches: find . -type d -name benches -not -path './target/*'
dead_pub_fns: review-audit.py repo-wide callers scan: every `pub fn` token-counted across core/, apps/, services/, services-enterprise/ (comments stripped, #[cfg(test)] regions and #[test] fns excluded, declaration lines subtracted, wasm-bindgen/no_mangle exports separated); a pub fn whose non-test, non-definition refs == 0 is DEAD (test-only callers count as dead per the pinned rule). Pinned roadmap method: cargo rustc --profile release -- -W unused per crate PLUS rg '\b<fn>\b' callers check.
clippy_unused_deps: cargo clippy --workspace --all-targets 2>&1 | grep 'unused dependency'
unreachable_crates: cargo tree --manifest-path <root>/Cargo.toml -e normal --prefix none (union over 6 wasm apps + all service binaries)
dist_sizes: ls -la apps/web/apps/*/dist/*_bg.wasm (byte sizes via os.path.getsize)
word_gzip9: gzip -9 -c apps/web/apps/ribbon-leptos/dist/*_bg.wasm | wc -c
```
