# cartoon-dense-prompt-skill — 漫剧高密度提示词

## 用途

视频高密度或首尾帧高密度打开时，按分镜写中文正向、负向提示词与对白/音效备注。不改 ComfyUI 节点图，不提交出图。对应开关关掉时仍走 `cartoon-prompt-skill`。

平台合同读取 `cartoon-prompt-skill/templates/loop-system.md` 的缩短正文，再追加本目录 `templates/loop-system.md` 里不超过 30 行的密度说明：写满姿态、受力，以及姿态导致的身体、衣料和头发变化。有参考图时不重写脸型、身材尺寸和常服，大小和长相跟图。没有参考图时按 `asset_facts` 写可见外形。`templates/av-loop.md` 和公共动作知识库只在项目勾选 AV 时并入。`phraseMap.json` 由人维护，落库前整句替换，对白原句不换。

## 执行动作

| action | 说明 | 必填参数 |
| draft | 写提示词 | shots |

## 入参说明

- `shots`：分镜数组
- `visual_style` / `visual_style_label` / `visual_style_prompt`
- `genre` / `genre_subcategory` / `is_xianxia`
- `package_id`、`package_version` 或 `copy_block_id`：两者不能同时出现
- `content_type`：内容类型
- `dialect_id` / `target_model` / `width` / `height`：可选。有则按对应方言包写参考图叫法、尺寸和负向；不传或对不上时走 `generic`

## 出参说明

- `output.prompts`：一次只写一项。`prompt_part=positive` 写 positive_zh；`frame_start` 写首帧，定格已写好的 positive_zh 在 0.0 秒的起幅；`frame_end` 写尾帧，定格最后一拍的落点。景别和框入范围跟对应那一拍走。negative_zh 跟视频提示词一起写。`shot.source_excerpt` 是这一镜对应的原文段。

重启 Agent 服务后新合同才会生效。
