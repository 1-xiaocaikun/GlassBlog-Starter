"""Keep withdrawn documents in the private draft store until explicitly republished."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import json
import re
import time
from uuid import uuid4

import yaml

from .content import markdown_to_editor_html
from .storage import save_json, write_bytes

FOLDERS = {"post": ("posts",), "chatter": ("chatters",), "moment": ("moments", "posts/moments")}
BEIJING = timezone(timedelta(hours=8))
FRONTMATTER = re.compile(r"\A---[ \t]*\r?\n(.*?)^---[ \t]*(?:\r?\n|\Z)", re.S | re.M)


def identifier(value):
    if not isinstance(value, str) or not value or value.startswith(".") or re.search(r'[/\\:\x00]', value):
        raise ValueError("无效的内容编号")
    return value


def split_document(raw):
    match = FRONTMATTER.match(raw)
    if not match:
        if raw.startswith("---\n") or raw.startswith("---\r\n"):
            raise ValueError("文章头部不完整，原文件未修改")
        return {}, raw
    fields = yaml.safe_load(match[1]) or {}
    if not isinstance(fields, dict):
        raise ValueError("文章头部格式无效")
    return fields, raw[match.end():].lstrip("\r\n")


def document(fields, content):
    return ("---\n" + yaml.safe_dump(fields, allow_unicode=True, sort_keys=False)
            + "---\n\n" + content).encode("utf8")


def withdraw(root, kind, slug):
    slug = identifier(slug)
    if kind not in FOLDERS:
        raise ValueError("仅支持文章、杂谈与说说")
    matches = [root / folder / (slug + ".md") for folder in FOLDERS[kind]]
    files = [file for file in matches if file.is_file()]
    if len(files) != 1:
        raise ValueError("未找到唯一的原帖，请先同步并检查是否有重名文件")
    source = files[0]
    drafts = root / "manager_data" / "drafts"
    if (drafts / (slug + ".json")).exists():
        raise ValueError("已存在同名草稿，请先处理草稿，避免覆盖修改")
    original = source.read_bytes()
    raw = original.decode("utf-8-sig")
    meta, body = split_document(raw)
    if meta.get("published") is False or any(meta.get(key) for key in ("draft", "hidden", "private")):
        raise ValueError("原帖并非公开内容")
    draft_id = "revision_" + uuid4().hex
    tags = meta.get("tags") or []
    data = {
        "id": draft_id, "type": kind, "isRevision": True, "revisionVersion": uuid4().hex, "sourceSlug": slug,
        "title": str(meta.get("title") or (body.strip()[:36] if kind == "moment" else slug)),
        "content": body.strip() if kind == "moment" else markdown_to_editor_html(body),
        "date": str(meta.get("date") or ""), "tags": tags if isinstance(tags, list) else [tags],
        "cover": meta.get("cover") or "", "description": meta.get("description") or "",
        "mood": meta.get("mood") or "", "location": meta.get("location") or "",
        "images": meta.get("images") or [], "lastModified": int(time.time() * 1000),
        "_revision": {"original": raw, "folder": source.parent.relative_to(root).as_posix(),
                      "withdrawn": datetime.now(BEIJING).isoformat(timespec="seconds")},
    }
    path = drafts / (draft_id + ".json")
    save_json(path, data)
    if json.loads(path.read_text(encoding="utf8")) != data or source.read_bytes() != original:
        raise ValueError("原文已变化或草稿校验失败，未下线")
    source.unlink()
    return draft_id


def load_revision(draft_path, kind):
    saved = json.loads(draft_path.read_text(encoding="utf8"))
    if not saved.get("isRevision") or saved.get("type") != kind or kind not in FOLDERS:
        raise ValueError("修改帖类型不一致")
    if saved["_revision"]["folder"] not in FOLDERS[kind]:
        raise ValueError("修改帖原始目录不匹配")
    return saved


def check_version(saved, changes):
    if saved.get("revisionVersion") != changes.get("revisionVersion"):
        raise ValueError("修改帖已更新，已保留最新草稿，请从草稿箱重新打开后再提交")


def republish(root: Path, draft_id, kind, changes, body):
    path = root / "manager_data" / "drafts" / (identifier(draft_id) + ".json")
    saved = load_revision(path, kind)
    check_version(saved, changes)
    original = saved["_revision"]
    slug = identifier(saved["sourceSlug"])
    target = root / original["folder"] / (slug + ".md")
    if any((root / folder / (slug + ".md")).exists() for folder in FOLDERS[kind]):
        raise ValueError("原地址已有内容，已保留修改帖，请先核对两端版本")
    fields, old_body = split_document(original["original"])
    if kind != "moment" and changes.get("content") == markdown_to_editor_html(old_body):
        body = old_body
    keys = ("images", "location") if kind == "moment" else ("title", "tags", "cover", "description", "mood")
    fields.update({key: changes[key] for key in keys if key in changes})
    now = datetime.now(BEIJING).isoformat(timespec="seconds")
    history = fields.get("revisionHistory", [])
    if not isinstance(history, list):
        raise ValueError("历史记录格式异常，已保留修改帖")
    fields["revisionHistory"] = history + [{"withdrawn": original["withdrawn"], "republished": now}]
    if not fields.get("date"):
        fields["date"] = saved.get("date") or now
    write_bytes(target, document(fields, body))
    path.unlink()
    return slug
