# cartoon-asset-desc-skill — 资产描述

## 用途

按项目指定的一种画风，套用人物、场景或道具公式，写成一条可直接生图的描述。人物一律按最高完成度写满外形、光线、色彩、材质受光和风格质感。人物正面图不写三视图。视角图里的三视图写成左侧大幅面部特写、右侧正面、侧面、背面全身。提示词不写画幅比例。提交出图时，人物会另生成正面图、面部特写和这张设定三视图，场景只生成一张全景。

## 执行动作

| action | 说明 | 必填参数 |
|--------|------|----------|
| draft | 写一条资产描述 | kind、name |

## 入参

- `kind`：`character`、`scene` 或 `prop`
- `name`：资产名称
- `notes`：已有外形、空间或备注
- `visual_style`：项目画风取值，只抽取这一条风格知识
- `visual_style_label` / `visual_style_prompt`：项目风格名称和说明。只用来选服装、光影和材质用词，不要写进描述开头。出图时再加在提示词最前面。
- `av_nude`：为 true 时人物描述写成全裸
- `dialect_id` / `target_model` / `width` / `height`：可选。有则按对应生图方言写参考图叫法和尺寸；不传或对不上时走 `generic`

## 出参

`output.description`：一段中文生图描述。人物另有 `output.consistency_note`，先写【面部特写】，再写【三视图】。三视图是横幅设定图：左侧大幅面部特写，右侧正面、侧面、背面全身。场景另有 `output.consistency_note`（设定说明）、`output.grid_camera_note`（九宫格提示词）、`output.overhead_note`（俯视图说明）。
