# cartoon-debug-chat-skill — 调试提示词对话

## 用途

给 AI 视频调试窗用。按当前首帧、尾帧或视频，以及选中的生成模型和尺寸，和用户对话并改提示词。约束从宽，以用户诉求为主。参考图叫法读取与生产写词同一份方言包。改词结果默认不写回镜头原文；确认生成走 `preserve_prompt`，这次提交只用于出图出视频。

## 执行动作

| action | 说明 | 必填参数 |
| chat | 调试对话 | message |

## 入参说明

- `message`：用户这一句
- `part`：`start`、`end` 或 `video`
- `target_model`：当前生成模型名称
- `dialect_id`：可选。与生产写词同一套方言。不传时按 `target_model` 解析，对不上走 `generic`
- `width` / `height`：当前尺寸
- `prompt` / `image_text`：当前提示词和图片文本
- `gallery`：当前勾选的图集说明
- `project_brief`：勾选项目信息时的项目简介和人物卡片
- `history`：此前对话
- `expert`：当前使用的提示词专家名称

## 出参说明

- `output.reply`：对话回复
- `output.prompt`：改过的完整提示词，没改则为空。这里不写图1、图2这类图片清单
- `output.image_text`：改过的图片文本，没改则为空

重启 Agent 服务后新技能才会生效。
