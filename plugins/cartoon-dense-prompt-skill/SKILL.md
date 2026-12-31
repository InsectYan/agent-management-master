# cartoon-dense-prompt-skill — 漫剧高密度提示词

## 用途

视频高密度或首尾帧高密度打开时，按分镜写中文正向、负向提示词与对白/音效备注。不改 ComfyUI 节点图，不提交出图。对应开关关掉时仍走 `cartoon-prompt-skill`。

写法以 `templates/loop-system.md` 为准：保留【场记】【时长】【时间轴】、对白原句、时长和动作受力。高密度稿写满姿态、受力、光影，以及姿态导致的身体、衣料和头发变化。有参考图时不重写脸型、身材尺寸和常服，大小和长相跟图。表情和视线按这一拍写。没有参考图时按 `asset_facts` 写可见外形。不要写成设定图排版。镜头对准人物时按这一拍动作写清面向镜头、侧脸或背对；身体侧转时不能只写侧身。`production_note` 核对对白并写音效。`templates/av-loop.md` 和公共动作知识库只在项目勾选 AV（`av_mode` 或 topics 含 `av`）时并入；未勾选不引入。勾选后，这一镜描述了性爱才调用性爱模版，先写高密度常规稿再走 AV 收口；收口保留姿态物理，不把不变体征补回去。勾选健身时，健身收口同样保留姿态物理。`phraseMap.json` 由人维护：生成提示词时，视频提示词、首帧、尾帧里命中左侧原句的文字会换成右侧说法，长句优先。「」里的对白原句不换。

## 执行动作

| action | 说明 | 必填参数 |
| draft | 写提示词 | shots |

## 入参说明

- `shots`：分镜数组
- `visual_style` / `visual_style_label` / `visual_style_prompt`
- `genre` / `genre_subcategory` / `is_xianxia`
- `package_id`、`package_version` 或 `copy_block_id`：两者不能同时出现
- `content_type`：内容类型

## 出参说明

- `output.prompts`：一次只写一项。`prompt_part=positive` 写 positive_zh；`frame_start` 写首帧，定格已写好的 positive_zh 在 0.0 秒的起幅；`frame_end` 写尾帧，定格最后一拍的落点。景别和框入范围跟对应那一拍走。negative_zh 跟视频提示词一起写。`shot.source_excerpt` 是这一镜对应的原文段。

重启 Agent 服务后新合同才会生效。
