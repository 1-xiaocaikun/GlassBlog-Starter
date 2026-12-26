import os
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from uuid import uuid4
from fastapi import APIRouter, Request

router = APIRouter()

# 🌟 核心修复：动态获取项目根目录
# __file__ 是当前文件的绝对路径
# os.path.dirname(__file__) 是 cms_core/api/
# 再向上两级就是项目根目录 my-blog-manager/
CURRENT_API_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(CURRENT_API_DIR, "..", ".."))

# 🌟 根据你提供的位置，目标文件在项目根目录下的 data/albums.ts
ALBUMS_TS_PATH = os.path.join(PROJECT_ROOT, "data", "albums.ts")

# 🌟 照片变更活动日志：供前台「关于-研究动态」展示增/删/改记录
BEIJING = timezone(timedelta(hours=8))
ACTIVITY_LOG_LIMIT = 200


def load_existing_albums():
    """读取保存前的相册。解析失败时保留原文件。"""
    try:
        with open(ALBUMS_TS_PATH, "r", encoding="utf-8") as f:
            content = f.read()
        anchor = content.find("export const albums")
        # 从等号之后找数组起点，避免命中 "Album[]" 类型标注里的方括号
        eq = content.find("=", anchor if anchor != -1 else 0)
        start = content.find("[", eq if eq != -1 else (anchor if anchor != -1 else 0))
        end = content.rfind("]")
        if start == -1 or end == -1 or end <= start:
            return None
        data = json.loads(content[start:end + 1])
        return data if isinstance(data, list) else None
    except Exception:
        return None


def diff_photo_activity(old_albums, new_albums):
    """以 (相册id, 照片url) 为键比对两版相册，产出 新增/删除/修改(描述变更) 记录。"""
    def flatten(albums):
        items = {}
        for album in albums:
            if not isinstance(album, dict):
                continue
            for photo in album.get("photos", []):
                if not isinstance(photo, dict):
                    continue
                url = str(photo.get("url", ""))
                if url:
                    items[(str(album.get("id", "")), url)] = photo.get("caption") or ""
        return items

    before, after = flatten(old_albums), flatten(new_albums)
    changes = []
    if after.keys() - before.keys():
        changes.append("新增")
    if any(before[k] != after[k] for k in before.keys() & after.keys()):
        changes.append("修改")
    if before.keys() - after.keys():
        changes.append("删除")
    return changes


def merge_activity(history, changes, now):
    """相邻同类变更按北京时间合批，保留最后操作时间，不公开照片内容。"""
    batches = []
    latest = {}
    if not isinstance(history, list):
        raise ValueError("照片动态格式异常，已保留原记录")
    events = history + [{"date": now.astimezone(BEIJING).isoformat(timespec="seconds"),
                         "action": action} for action in changes]
    for event in events:
        action, date = event["action"], event["date"]
        if action not in ("新增", "修改", "删除"):
            raise ValueError("照片动态类型无效")
        stamp = datetime.fromisoformat(date.removesuffix("Z") + ("+00:00" if date.endswith("Z") else ""))
        stamp = stamp.astimezone(BEIJING) if stamp.tzinfo else stamp.replace(tzinfo=BEIJING)
        if len(date) == 10 or event.get("estimated"):
            if len(date) == 10:
                stamp = stamp.replace(hour=12)
            batches.append({"id": event.get("id") or "photo-" + uuid4().hex,
                            "date": stamp.isoformat(timespec="seconds"),
                            "action": action, "estimated": True})
            continue
        previous = latest.get(action)
        if (previous and previous[0].date() == stamp.date()
                and timedelta(0) <= stamp - previous[0] <= timedelta(minutes=10)):
            batch = previous[1]
        else:
            batch = {"id": event.get("id") or "photo-" + uuid4().hex, "action": action}
            batches.append(batch)
        batch["date"] = stamp.isoformat(timespec="seconds")
        latest[action] = stamp, batch
    return sorted(batches, key=lambda row: row["date"])[-ACTIVITY_LOG_LIMIT:]


def save_gallery(content, changes):
    target = Path(ALBUMS_TS_PATH)
    log = target.with_name("photoActivity.json")
    target.parent.mkdir(parents=True, exist_ok=True)
    previous = target.read_bytes() if target.exists() else None
    old_log = json.loads(log.read_text(encoding="utf-8")) if log.exists() else []
    updated = merge_activity(old_log, changes, datetime.now(BEIJING))
    log_changed = updated != old_log or not log.exists()
    tmp = target.with_suffix(".ts.tmp")
    pending = log.with_suffix(".json.tmp")
    try:
        tmp.write_text(content, encoding="utf-8")
        if log_changed:
            pending.write_text(json.dumps(updated, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        tmp.replace(target)
        try:
            if log_changed:
                pending.replace(log)
        except OSError:
            if previous is None:
                target.unlink()
            else:
                tmp.write_bytes(previous)
                tmp.replace(target)
            raise
    finally:
        tmp.unlink(missing_ok=True)
        pending.unlink(missing_ok=True)


@router.post("/sync")
async def sync_gallery(request: Request):
    """
    接收前端传来的全量相册数组，并将其物理重写回 data/albums.ts
    """
    try:
        payload = await request.json()
        albums_data = payload.get("albums")

        if not isinstance(albums_data, list):
            return {"success": False, "message": "数据格式非法，预期为数组"}

        # 校验整个批次后再写入，避免覆盖可用的相册文件。
        for number, album in enumerate(albums_data, 1):
            if not isinstance(album, dict) or not isinstance(album.get("photos"), list):
                return {"success": False, "message": f"第 {number} 个相册缺少照片列表"}
            for key in ("id", "title", "date", "description", "cover"):
                if key in ("description", "cover"):
                    album.setdefault(key, "")
                if not isinstance(album.get(key), str) or (key in ("id", "title", "date") and not album[key].strip()):
                    return {"success": False, "message": f"第 {number} 个相册的 {key} 无效"}
            for index, photo in enumerate(album["photos"], 1):
                if not isinstance(photo, dict) or not isinstance(photo.get("url"), str) or not photo["url"].strip():
                    return {"success": False, "message": f"相册「{album['title']}」第 {index} 张照片缺少地址，请重新选图"}
                if "caption" in photo and not isinstance(photo["caption"], str):
                    return {"success": False, "message": f"相册「{album['title']}」第 {index} 张照片的描述应为文字"}
                photo["url"] = photo["url"].strip()

        # 🌟 在覆盖前读取旧数据并 diff 出照片增/删/改，供「关于」栏目同步展示
        old_albums = load_existing_albums()
        if old_albums is None and os.path.exists(ALBUMS_TS_PATH):
            raise ValueError("原相册无法解析，未覆盖相册或活动记录")
        activity_entries = diff_photo_activity(old_albums or [], albums_data)

        # 1. 序列化数据（确保中文不乱码，缩进漂亮）
        json_str = json.dumps(albums_data, ensure_ascii=False, indent=2)

        # 2. 构造标准的 TypeScript 导出模板
        # 🛡️ 这种方式不依赖于绝对路径，只要相对位置不变，哪里都能跑
        ts_content = (
            "// 🛡️ 本文件由 XingHuiSama 控制台自动生成，请勿手动修改\n"
            "export interface Photo { url: string; caption?: string; }\n"
            "export interface Album { id: string; title: string; description: string; cover: string; date: string; photos: Photo[]; }\n\n"
            f"export const albums: Album[] = {json_str};"
        )

        save_gallery(ts_content, activity_entries)

        return {
            "success": True,
            "message": f"📸 画廊物理文件已更新！已同步 {len(albums_data)} 个相册。"
                       + ("已同步照片动态，相邻 10 分钟内的同类变更会合并。" if activity_entries else "")
        }
    except Exception as e:
        # 这里把具体的报错抛给前端方便排查
        return {"success": False, "message": f"同步失败: {str(e)}"}


@router.get("/debug_path")
async def debug_path():
    """用于检查当前后端锁定的物理路径"""
    return {
        "project_root": PROJECT_ROOT,
        "target_file": ALBUMS_TS_PATH,
        "exists": os.path.exists(ALBUMS_TS_PATH)
    }
