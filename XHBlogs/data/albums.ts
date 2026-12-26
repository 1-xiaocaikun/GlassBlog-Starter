// 🛡️ 本文件由 XingHuiSama 控制台自动生成，请勿手动修改
export interface Photo { url: string; caption?: string; }
export interface Album { id: string; title: string; description: string; cover: string; date: string; photos: Photo[]; }

export const albums: Album[] = [
  {
    "id": "album_demo",
    "title": "海岸的两种颜色",
    "description": "同一片海，清晨和傍晚。",
    "date": "2026-01-03",
    "cover": "/images/dusk.webp",
    "photos": [
      {
        "url": "/images/island.webp",
        "caption": "天亮了"
      },
      {
        "url": "/images/dusk.webp",
        "caption": "落日以后"
      }
    ]
  }
];
