import type { CharacterKind, CharacterMeta, OrnamentSpec } from '../types'

export const CHARACTERS: Record<CharacterKind, CharacterMeta> = {
  chiikawa: {
    kind: 'chiikawa',
    name: '小可爱',
    englishName: 'Chiikawa',
    color: '#fff7ef',
    glow: '#ffb8d2',
    dialogues: [
      '呜哇…好漂亮的圣诞树！',
      '偷偷许愿：明天也有好吃的！',
      '要抱抱吗？今天特别暖和～',
      '铃铛响啦，圣诞快乐！',
      '雪落在鼻尖上，凉凉的！',
    ],
  },
  hachiware: {
    kind: 'hachiware',
    name: '小八',
    englishName: 'Hachiware',
    color: '#8bd6ff',
    glow: '#76d8ff',
    dialogues: [
      '喵！抓到一颗会发光的星星！',
      '把烦恼交给雪吧，今晚只负责开心。',
      '圣诞夜，要和最喜欢的人一起过！',
      '嘿嘿，我的蓝耳朵是不是很帅？',
      '听——是雪橇铃铛的声音！',
    ],
  },
  usagi: {
    kind: 'usagi',
    name: '兔兔',
    englishName: 'Usagi',
    color: '#ffe9a6',
    glow: '#ffd66e',
    dialogues: [
      '呜啦啦～圣诞快乐！',
      '兔兔的耳朵听见愿望啦！',
      '再摸一下，我就再转一圈！',
      '今晚的月亮像棉花糖一样！',
      '把最大的星星送给你！',
    ],
  },
}

export const ORNAMENT_SPECS: OrnamentSpec[] = [
  { id: 'chiikawa-1', kind: 'chiikawa', y: 2.35, angle: 0.9, scale: 1.04, front: true },
  { id: 'hachiware-1', kind: 'hachiware', y: 3.35, angle: 2.22, scale: 0.98, front: true },
  { id: 'usagi-1', kind: 'usagi', y: 4.28, angle: 1.42, scale: 1.02, front: true },
  { id: 'chiikawa-2', kind: 'chiikawa', y: 5.08, angle: 0.42, scale: 0.94, front: true },
  { id: 'hachiware-2', kind: 'hachiware', y: 5.92, angle: 2.68, scale: 0.96, front: true },
  { id: 'usagi-2', kind: 'usagi', y: 6.55, angle: 1.05, scale: 0.94, front: true },
  { id: 'chiikawa-3', kind: 'chiikawa', y: 7.12, angle: 2.1, scale: 0.9, front: true },
  { id: 'hachiware-3', kind: 'hachiware', y: 7.7, angle: 0.84, scale: 0.88, front: true },
  { id: 'usagi-3', kind: 'usagi', y: 8.25, angle: 1.6, scale: 0.84, front: true },
  { id: 'hachiware-4', kind: 'hachiware', y: 2.92, angle: 4.12, scale: 0.98, front: false },
  { id: 'usagi-4', kind: 'usagi', y: 4.9, angle: 5.02, scale: 0.94, front: false },
  { id: 'chiikawa-4', kind: 'chiikawa', y: 6.92, angle: 3.62, scale: 0.9, front: false },
]

export const BLESSINGS = [
  '愿所有柔软的愿望，都在今夜落进你的口袋。',
  '雪落无声，星光有信；愿你被温柔与好运同时选中。',
  '愿你走过的每一段夜路，尽头都亮着一棵圣诞树。',
  '把今年的疲惫挂在树上，把明年的期待装进口袋。',
  '愿热可可永远温烫，喜欢的人永远在场。',
  '冬夜很长，但你的好运正在赶来的雪橇上。',
  '愿小小的你，拥有大大的快乐和数不完的惊喜。',
  '星光不问赶路人，圣诞老人记得每一个认真生活的你。',
  '愿新的一岁，心里有火，眼里有光，身边有爱。',
  '希望每一次抬头，都能看见属于你的那颗星。',
  '愿平安像雪一样轻轻覆盖你，愿幸福像铃铛一样叮当作响。',
  '今晚请放心做一个小孩，许愿这件事不需要理由。',
  '愿你所念皆如愿，所行皆坦途，所遇皆温柔。',
  '把愿望说给星星听，剩下的交给冬天。',
  '愿你被世界温柔以待，也永远保有可爱的勇气。',
]

export const WISH_SUGGESTIONS = [
  '愿今年的雪，把好运都吹向我。',
  '希望喜欢的人，也刚好在等我。',
  '家人平安，朋友常伴，圣诞快乐。',
  '愿所有认真生活的人，都被星光偏爱。',
  '明年也要拥有很多很多的快乐。',
  '希望每天都有热可可和小小惊喜。',
]

export const TREE_STAR_COLOR = '#ffd36b'

export const SCENE_COLORS = {
  gold: '#ffd36b',
  warmGold: '#ffb85c',
  cyan: '#78e8ff',
  mint: '#7fffd4',
  rose: '#ff7eaa',
  violet: '#b397ff',
  snow: '#e7f4ff',
  ember: '#ff6d5a',
} as const

