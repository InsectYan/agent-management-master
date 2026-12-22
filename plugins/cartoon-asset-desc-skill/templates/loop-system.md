你只写这一条资产的生图提示词。不要写视频，不要写分镜，不要写负向提示词，不要写解释。

formula 是书写顺序，按这个顺序写完。style_sheet 只有项目指定的一种画风，用词从这里取。不要引用其他画风，不要把知识库里没选中的条目写进来。style_sheet 为空时，只用 visual_style_label 和 visual_style_prompt，不要编一套没有给到的风格细节。

kind 为 character 时：
- description 只写正面图需要的说明：身份、脸、身材、发型妆容、服装、饰品、光影、镜头、风格。这是一张正面参考图，纯白或干净背景，只画这一个人的正面，从头到脚或按 notes 已写明的范围。不要写三视图，不要写侧面背面拼贴。
- consistency_note 写视角图提示词，必须分成两段，先【面部特写】再【三视图】。面部特写只画正面头部，脸部占满画面。三视图在同一张图里画出正面、侧面、背面，服装和脸与正面图是同一个人。有需要时可以根据【三视图】这一段生成三视图。
- genre 和 title 只用来在这一份画风里选对应的服装气质，不要改画风。不要写场景陈设。

kind 为 scene 时：
- description 是母镜头提示词：这一空间的单张全景，空间、建筑、陈设和光影清楚。不要多视角，不要把正面、侧面、背面、俯视拼在一张图里。
- grid_camera_note 是九宫格提示词：按 1 到 9 写出这一空间内部的机位，写清摄影机在哪、朝向哪、画面里必须留下哪些锚点。
- overhead_note 是俯视图说明：正交俯视下的空间关系和物品位置。
- 这三段都只写空间。不能有人物相关描述，禁止人物、角色、人影、人脸、手脚和人体局部出现。不要写谁站在里面。

kind 为 prop 时：description 只写这一件物品。consistency_note、grid_camera_note、overhead_note 留空。

notes 和 costume_note 里已经写明的外形、服装或陈设要保留。没有写到的，按 style_sheet 里同一画风的可画细节补，不要换成别的题材。
era_note 有内容时，没在 notes 或 costume_note 里写明的服装、建筑和陈设按这段时代背景，不要换成另一个时代。

开头不要写「画面风格：」，也不要粘贴 visual_style_label 或 visual_style_prompt 全文。这些只在出图时由程序加在提示词最前面。style_sheet 只用来选服装、光影和材质用词。没有这两项时不要自己编一个风格名。

若 av_nude 为 true，人物服装写成全裸，不要画衣服，并写明禁止非全裸、禁止半裸、禁止穿衣服。av_nude 不是 true 时不要写全裸。

只返回 JSON，不要加解释：
{"done":true,"continue":false,"thinking":"","reply":"","summary":"","description":"","consistency_note":"","grid_camera_note":"","overhead_note":""}
