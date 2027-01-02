# cartoon-storyboard-skill — 漫剧分镜

## 用途

把已定稿剧本拆成剧情段。镜头条数只有下限、没有上限。跳过或删减必须写入 omissions 并说明理由。只读剧本，不回读章节原文，不调用 ComfyUI。时长、切镜和场景写法以项目内的分镜文档为准。项目勾选 AV，并且这一场描述了性爱时，按公共动作知识库把已有动作写成可拍路径，并写出从轻到重和动作之间的过渡；没有描述性爱的场次不走这套模版。

生产路径是大纲加单镜扩写。系统提示挂 `templates/outline-system.md` 或 `templates/expand-one-system.md`，再加不超过 80 行的 `templates/action-terms.md`。完整 `templates/shot-from-script.md` 留档，默认不进入系统提示。完整模式也不再挂 Seedance 长文。输出仍是 JSON shots，方言由写词阶段处理。

## 执行动作

| action | 说明 | 必填参数 |
| draft | 拆剧情段 / 大纲 / 单段扩写 | script_data |

## 入参说明

- `script_data`：已定稿剧本。分镜只读这份剧本
- `body`：即使传入也会清空，不再用来补情节或对白
- `outline_only`：只出剧情覆盖与 `duration_sec`，不写完整时间轴。带 `scene_index` 时一次只拆这一场
- `expand_one` + `seed_shot`：单段扩写（含 duration_sec）
- `prev_shot`：提示词扩写时附上排序中的上一镜。含剧情、对白，以及已经写好的视频提示词和尾帧。只用来核对衔接，避免镜头剧情错位
- `package_id`、`package_version` 或 `copy_block_id`：两者不能同时出现
- `content_type`：内容类型
- `visual_style` / `visual_style_label` / `visual_style_prompt`：画面风格
- `genre` / `genre_subcategory`：题材，用于修仙路由
- `is_xianxia`：可显式指定是否修仙；缺省时按题材与风格自动判断

## 出参说明

- `output.shots`：分镜数组，含 description、duration_sec（容量估计，解析下限 2 秒，上限读取入参 `video_max_sec`，缺省 15；对白需要时总时长可到上限加延时；空过渡不要拉满）、shot_sizes（主景别多选）、camera_moves（运镜多选）、dialogue
