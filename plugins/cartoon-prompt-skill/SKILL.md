# cartoon-prompt-skill — 漫剧提示词

## 用途

按分镜写中文正向、负向提示词与对白/音效备注。不改 ComfyUI 节点图，不提交出图。

写法以缩短后的 `templates/loop-system.md` 为准：时长上限、一镜到底、运镜、0.5 秒动作、场记、对白原句。朝向规则只在 `facingLine` 出现一次；外貌锁只在 `lookLockLine` 出现一次。不要写【风格】。常规视频时间轴里脸、发型、体态和常服交给参考图。首帧和尾帧有参考图时不重写脸型、发型和常服。`production_note` 核对对白并写音效。`templates/av-loop.md` 和公共动作知识库只在项目勾选 AV 时并入。`phraseMap.json` 由人维护，落库前整句替换，对白原句不换。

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
- 视频稿解析会检查【场记】【时长】【时间轴】、时长与时间轴结束秒一致、对白原句，以及镜头对准人物时的面向镜头、侧脸或背对。缺项会重写；最后一步仍收束，避免死循环。

重启 Agent 服务后新合同才会生效。
