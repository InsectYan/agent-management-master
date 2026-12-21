# cartoon-prompt-skill — 漫剧提示词

## 用途

按分镜写中文正向、负向提示词与对白/音效备注。不改 ComfyUI 节点图，不提交出图。

要求描写丰富、动人、场景齐全。写法以 `templates/loop-system.md` 的核心概念为准：有需要时可以用一镜到底，有需要时可以不切镜头，运镜按这一镜实际需要；一次性肢体动作约 0.5 秒并保持姿态；同一场的 `scene_sheet` 原样作为【场记】。不要写【风格】。对白按镜头 dialogue 的原句写入，不改词、不漏句。脸、发型、体态和常服交给参考图。`production_note` 核对对白并写音效。镜头里出现动作时，读取公共动作知识库里对应的模版；亲密模版只在双方都已写明满二十一岁时调用。项目勾选 AV 且这一镜描述了性爱时，按性爱模版写动作路径，并写出从轻到重和动作之间的过渡；没有描述性爱的镜头不走这套收口。`phraseMap.json` 由人维护：生成提示词时，视频提示词、首帧、尾帧里命中左侧原句的文字会换成右侧说法，长句优先。「」里的对白原句不换。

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

- `output.prompts`：一次只写一项。`prompt_part=positive` 写 positive_zh；`frame_start` 写首帧，可参考已写好的 positive_zh；`frame_end` 写尾帧。negative_zh 跟视频提示词一起写。`shot.source_excerpt` 是这一镜对应的原文段。

重启 Agent 服务后新合同才会生效。
