'use strict';

const GUIDES = {
  ai_short: {
    label: '短剧',
    script: '开场尽快进入冲突，人物和场景收拢，这一章的最后一场留下还没解决的钩子。能拍的情节仍按正文保留，不要为了快节奏改掉故事顺序。',
    storyboard: '镜头可以更密，但仍按动作和对白估秒。没有新事件的站立、对视不要单开一条长镜头。',
    prompt: '时间轴按实际动作写。短对白说完就停，不要为了短剧节奏把动作加速成闪切。',
  },
  ai_comic: {
    label: '漫剧',
    script: '按小说故事写可拍剧本。人称和事件顺序跟原文。能正常做剧的情节留下，拍不成又不影响因果的细节可以舍去。不要改成短视频钩子开场。',
    storyboard: '同一空间、同一组人、没有新事件的连续段落可以合并。秒数按动作和镜头状态估，不要逐段各开一条长镜头。',
    prompt: '时间轴按这一镜实际动作写。站立、对视、下行这类状态镜用短秒数，不要写满容量。',
  },
  ai_long: {
    label: '长剧',
    script: '按长剧章节写。保留人物关系、过场和伏笔，场次按地点和时间拆，不要压成短剧节奏，也不要为钩子提前剧透。',
    storyboard: '过场和反应可以留，但仍按动作估秒。同一场里连续的小事合并，不要把一句反应拆成十几秒。',
    prompt: '表演和对白按长剧节奏写完整，时长仍按实际动作和对白，不要注水。',
  },
  ai_film: {
    label: '电影',
    script: '按电影场次写。保留因果、人物选择和场面调度所需的空间信息。不要开场抛短视频钩子，也不要删掉建立场面所需的合理内容。',
    storyboard: '一场可以有建立镜头和反应镜头，但每条仍是一段能单独生成的视频。秒数按动作和镜头状态估，静止建立镜头不要拉满上限。',
    prompt: '镜头状态、站位和场面调度写清楚。时长跟动作走，建立镜头和反应镜头用实际需要的短秒数。',
  },
  ai_documentary: {
    label: '纪录片',
    script: '按可拍事实和现场动作写。旁白和画面分开，不要编造原文没有的情节。',
    storyboard: '按现场动作和信息揭示拆镜。空镜按实际需要给短秒数。',
    prompt: '画面写看得见的现场，不要写成剧情解说。时长按动作和旁白实际长度。',
  },
};

function normalizeType(value) {
  return String(value || '').trim();
}

function contentTypeGuide(contentType, stage = 'script') {
  const id = normalizeType(contentType);
  const hit = GUIDES[id];
  const label = hit?.label || (id ? id : '未指定');
  const body = hit?.[stage] || '按这一章故事写可拍内容。人称和事件顺序跟原文。能正常做剧的情节留下，拍不成又不影响因果的细节可以舍去。不要按短视频去改开场和节奏。';
  return [
    `项目类型：${label}${id ? `（${id}）` : ''}。`,
    body,
    '类型只决定节奏、场次松紧和镜头疏密。对白原句、人物关系和已经发生的情节仍按正文。',
  ].join('\n');
}

module.exports = {
  contentTypeGuide,
  GUIDES,
};
