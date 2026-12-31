# cartoon-prompt-skill — 漫剧提示词

## 用途

按分镜写中文正向、负向提示词与对白/音效备注。不改 ComfyUI 节点图，不提交出图。

要求描写丰富、动人、场景齐全。写法以 `templates/loop-system.md` 的核心概念为准：有需要时可以用一镜到底，有需要时可以不切镜头，运镜按这一镜实际需要；一次性肢体动作约 0.5 秒并保持姿态；同一场的 `scene_sheet` 原样作为【场记】。不要写【风格】。对白按镜头 dialogue 的原句写入，不改词、不漏句。常规视频时间轴里脸、发型、体态和常服交给参考图。首帧和尾帧写姿态、表情、视线，以及姿态导致的身体、衣料、头发变化；有参考图时禁止重写脸型、发型和常服，尺寸和长相跟参考图；没有参考图时才按人物卡写可见外形。镜头对准人物时按这一拍动作写清面向镜头、侧脸或背对；身体侧转时不能只写侧身。`production_note` 核对对白并写音效。`templates/av-loop.md` 和公共动作知识库只在项目勾选 AV（`av_mode` 或 topics 含 `av`）时并入；未勾选不引入。勾选后，这一镜描述了性爱才调用性爱模版，并写出从轻到重和动作之间的过渡；没有描述性爱的镜头不走这套收口。`phraseMap.json` 由人维护：生成提示词时，视频提示词、首帧、尾帧里命中左侧原句的文字会换成右侧说法，长句优先。「」里的对白原句不换。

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
