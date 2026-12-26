// 🛡️ 本文件由 XingHuiSama 控制台自动生成，请勿手动修改
export interface Photo { url: string; caption?: string; }
export interface Album { id: string; title: string; description: string; cover: string; date: string; photos: Photo[]; }

export const albums: Album[] = [
  {
    "id": "night",
    "title": "鲸落星海",
    "description": "灯塔亮起时，抬头看一看。",
    "date": "2026-08-18",
    "cover": "/images/island.webp",
    "photos": [
      {
        "url": "/images/island.webp",
        "caption": "流星划过的那晚，港口多了一头鲸。"
      },
      {
        "url": "/images/bridge.webp",
        "caption": "桥上每盏灯都藏着一尾金鱼。"
      },
      {
        "url": "/images/cranes.webp",
        "caption": "月上山巅，白鹤归来。"
      }
    ]
  },
  {
    "id": "postcards",
    "title": "沿海慢车",
    "description": "一张车票，三个盖邮戳的地方。",
    "date": "2026-07-26",
    "cover": "/images/tide.webp",
    "photos": [
      {
        "url": "/images/letter.webp",
        "caption": "第一站，替一封蓝色的信找主人。"
      },
      {
        "url": "/images/desk.webp",
        "caption": "第二站，值班的猫不收邮费。"
      },
      {
        "url": "/images/tide.webp",
        "caption": "终点站，面包店刚好开灯。"
      }
    ]
  }
];
