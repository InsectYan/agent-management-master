# cartoon-prompt-skill — 漫剧提示词

## 用途

按分镜写中文正向、负向提示词与对白/音效备注。不改 ComfyUI 节点图，不提交出图。

要求描写丰富、动人、场景齐全：`positive_zh` 含场记、时长。场记写日夜、内外、地点名、人名、人数、轴线侧，以及这一镜不动的布局锚点（物件在画面哪一侧，不写材质）。人物左右站位、姿态、景别和运镜只写在时间轴的画面里。不要写【风格】，不要把画面风格全文写进视频提示词、首帧或尾帧。画面风格在生图和生视频提交时加在开头。时间轴从 0.0 写到这一镜的时长。同一画面不要拆成多次切镜，能一镜到底就一条运镜；前后时间档有关联时写承接上一片段。对白按镜头 dialogue 的原句放进对应段，不改词、不漏句。情节改成景别、姿态路径、运镜和光，不要把故事再总结一遍。脸、发型、体态和常服交给参考图，不要在每一拍重写。大段心理收成眉、眼、视线和呼吸。漏掉原句的稿子会打回重写。`production_note` 核对对白并写音效。附录精简条款对本平台不适用。镜头里出现动作时，读取公共动作知识库里对应的模版；亲密模版只在双方都已写明满二十一岁时调用。公共动作知识库里的 `phraseMap.json` 由人维护：生成提示词时，视频提示词、首帧、尾帧里命中左侧原句的文字会换成右侧说法，长句优先。「」里的对白原句不换。表里没有的说法不要另做替换。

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
