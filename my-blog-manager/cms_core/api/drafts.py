import os
import json
import time
from pathlib import Path
from uuid import uuid4
from cms_core.revisions import BEIJING, check_version, withdraw, republish, identifier, load_revision, split_document, document
from .config import check_console
from cms_core.storage import save_json, write_bytes
import yaml
from fastapi import APIRouter, Request
from datetime import datetime
import re
from cms_core.content import editor_html_to_markdown, markdown_to_editor_html

router = APIRouter()

# 🌟 终极物理锁死防线：绝对定位到 my-blog-manager 根目录，无视任何全局目录切换！
CURRENT_API_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(CURRENT_API_DIR, "..", ".."))


def get_manager_drafts_dir() -> str:
    # 🌟 修复：用 PROJECT_ROOT 替换 os.getcwd()
    drafts_dir = os.path.join(PROJECT_ROOT, "manager_data", "drafts")
    if not os.path.exists(drafts_dir):
        os.makedirs(drafts_dir)
    return drafts_dir


@router.post("/withdraw")
async def withdraw_post(request: Request):
    check_console(request)
    payload = await request.json()
    try:
        draft_id = withdraw(Path(PROJECT_ROOT), payload.get("type"), payload.get("id"))
        return {"success": True, "id": draft_id, "message": "已退回草稿箱。同步两端并发布内容后，线上才会下线。"}
    except (OSError, ValueError, yaml.YAMLError) as error:
        return {"success": False, "message": str(error)}


@router.post("/save")
async def save_draft(request: Request):
    try:
        payload = await request.json()
    except Exception:
        return {"success": False, "message": "后端无法解析传来的 JSON 数据"}

    drafts_dir = get_manager_drafts_dir()
    draft_id = payload.get("id")

    if not draft_id or draft_id == 'new':
        draft_id = f"draft_{int(time.time() * 1000)}_{uuid4().hex[:8]}"
    elif payload.get("type") == "about":
        draft_id = "about"

    draft_data = {
        "id": draft_id,
        "type": payload.get("type", "post"),
        "title": payload.get("title", ""),
        "description": payload.get("description", ""),
        "content": payload.get("content", ""),
        "cover": payload.get("cover", ""),
        "tags": payload.get("tags", []),
        "mood": payload.get("mood", ""),
        "date": payload.get("date", ""),
        "lastModified": int(time.time() * 1000)
    }

    file_path = os.path.join(drafts_dir, f"{draft_id}.json")
    try:
        identifier(draft_id)
        if draft_id.startswith("revision_"):
            saved = load_revision(Path(file_path), draft_data["type"])
            check_version(saved, payload)
            draft_data["revisionVersion"] = uuid4().hex
            for key in ("_revision", "sourceSlug", "date", "isRevision"):
                draft_data[key] = saved[key]
            if draft_data["type"] == "moment":
                draft_data.update(location=payload.get("location", ""), images=payload.get("images", []),
                                  title=draft_data["content"][:36] or "说说")
        save_json(Path(file_path), draft_data)
        return {"success": True, "message": "草稿已安全落盘", "id": draft_id,
                "revisionVersion": draft_data.get("revisionVersion")}
    except Exception as e:
        return {"success": False, "message": f"草稿保存失败: {str(e)}"}


@router.post("/list")
async def list_drafts(request: Request):
    drafts_dir = get_manager_drafts_dir()
    drafts = []
    if not os.path.exists(drafts_dir):
        return {"success": True, "drafts": []}

    for filename in os.listdir(drafts_dir):
        if filename.endswith(".json"):
            file_path = os.path.join(drafts_dir, filename)
            try:
                with open(file_path, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    content = data.get("content", "")
                    data["contentPreview"] = content[:100] if content else ""
                    if "content" in data: del data["content"]
                    data.pop("_revision", None)
                    drafts.append(data)
            except Exception:
                continue
    drafts.sort(key=lambda x: x.get("lastModified", 0), reverse=True)
    return {"success": True, "drafts": drafts}


@router.post("/get")
async def get_draft(request: Request):
    try:
        payload = await request.json()
    except Exception:
        return {"success": False, "message": "JSON 解析失败"}

    raw_id = payload.get("id", "").removesuffix(".md")
    try:
        identifier(raw_id)
    except ValueError as error:
        return {"success": False, "message": str(error)}
    doc_type = payload.get("type", "post")
    # 🌟 修复：用 PROJECT_ROOT 替换 os.getcwd()
    base_dir = PROJECT_ROOT
    drafts_dir = get_manager_drafts_dir()

    # 1. 优先从草稿箱读取 JSON
    file_path = os.path.join(drafts_dir, f"{raw_id}.json")
    if os.path.exists(file_path):
        with open(file_path, "r", encoding="utf-8") as f:
            draft = json.load(f)
            draft.pop("_revision", None)
            return {"success": True, "draft": draft}
    if raw_id.startswith("revision_"):
        return {"success": False, "message": "修改帖已重新发布或已移除"}

    # 2. 如果没有草稿，从物理 MD 文件读取并解析
    target_md = None
    if raw_id == "about" or doc_type == "about":
        target_md = os.path.join(base_dir, "app", "about", "about.md")
    else:
        folder = "posts" if doc_type == "post" else "chatters"
        target_md = os.path.join(base_dir, folder, f"{raw_id}.md")

    if target_md and os.path.exists(target_md):
        try:
            with open(target_md, "r", encoding="utf-8") as f:
                raw_content = f.read()

            fm, md_body = split_document(raw_content)
            title, cover, description, mood, date = (str(fm.get(k) or "") for k in
                                                     ("title", "cover", "description", "mood", "date"))
            tags = fm.get("tags") or []
            if not isinstance(tags, list):
                tags = [tags]

            # 🌟 将 Markdown 转换为编辑器认识的 HTML
            html_content = markdown_to_editor_html(md_body)

            draft_data = {
                "id": raw_id,
                "type": doc_type,
                "title": title or ("关于我" if doc_type == "about" else ""),
                "content": html_content,
                "tags": tags,
                "cover": cover,
                "description": description,
                "mood": mood,
                "date": date
            }
            return {"success": True, "draft": draft_data}
        except Exception as e:
            return {"success": False, "message": f"解析物理文件失败: {str(e)}"}

    return {"success": False, "message": "未找到相关文件"}


@router.post("/delete")
async def delete_draft(request: Request):
    try:
        payload = await request.json()
    except Exception:
        return {"success": False, "message": "JSON 解析失败"}

    raw_id = payload.get("id", "").replace(".md", "").replace(".json", "")
    # 🌟 修复：用 PROJECT_ROOT 替换 os.getcwd()
    base_dir = PROJECT_ROOT
    drafts_dir = get_manager_drafts_dir()

    # mobile: typed deletion
    if not raw_id or os.path.basename(raw_id) != raw_id or ":" in raw_id:
        return {"success": False, "message": "内容标识无效"}
    folder = payload.get("folder")
    if folder in ("posts", "chatters"):
        possible_paths = [os.path.join(base_dir, folder, raw_id + ".md")]
    else:
        possible_paths = [os.path.join(drafts_dir, raw_id + ".json")]

    deleted_count = 0
    for p in possible_paths:
        if os.path.exists(p):
            try:
                os.remove(p)
                deleted_count += 1
            except:
                continue

    if deleted_count > 0:
        return {"success": True, "message": f"已彻底销毁相关文件"}
    return {"success": False, "message": "未找到相关文件"}


@router.post("/sync_local")
async def sync_local_operations(request: Request):
    payload = await request.json()
    operations = payload.get("operations", [])
    # 🌟 修复：用 PROJECT_ROOT 替换 os.getcwd()
    base_dir = PROJECT_ROOT
    drafts_dir = get_manager_drafts_dir()
    results = []

    for op in operations:
        if op.get("type") == "publish_article":
            data = op.get("value", {})
            doc_type = data.get("type", "post")
            doc_id = data.get("id", "")

            if doc_id:
                try:
                    identifier(doc_id)
                except ValueError as error:
                    return {"success": False, "message": str(error)}
            final_id = doc_id
            if not final_id or final_id == 'new':
                final_id = f"{doc_type}_{int(time.time())}"

            md_content = editor_html_to_markdown(data.get("content", ""))

            if final_id.startswith("revision_"):
                try:
                    slug = republish(Path(base_dir), final_id, doc_type, data, md_content)
                except (ValueError, OSError, yaml.YAMLError) as error:
                    return {"success": False, "message": str(error)}
                results.append(f"已按原地址重新发布到本地：{slug}")
                continue

            input_date = str(data.get("date") or "").strip()
            now = datetime.now(BEIJING).strftime("%Y-%m-%d %H:%M:%S")
            final_date = input_date or now
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", input_date):
                final_date = input_date + now[10:]

            fm = {
                "title": data.get("title", ""),
                "date": final_date,
                "tags": data.get("tags", []),
                "mood": data.get("mood", ""),
                "cover": data.get("cover", ""),
                "description": data.get("description", "")
            }
            if doc_type == "about":
                save_path = os.path.join(base_dir, "app", "about", "about.md")
            else:
                folder = "posts" if doc_type == "post" else "chatters"
                save_path = os.path.join(base_dir, folder, f"{final_id}.md")

            target = Path(save_path)
            if doc_type != "about" and (not doc_id or doc_id == "new") and target.exists():
                # Two new entries in the same publish queue can share a second.
                target = target.with_stem(f"{target.stem}_{uuid4().hex[:8]}")
            try:
                if target.exists():
                    prior, _ = split_document(target.read_text(encoding="utf-8-sig"))
                    if prior.get("revisionHistory"):
                        fm["revisionHistory"] = prior["revisionHistory"]
                        fm["date"] = prior.get("date", fm["date"])
                write_bytes(target, document(fm, md_content))
            except (OSError, ValueError, yaml.YAMLError) as error:
                return {"success": False, "message": f"保存文章失败，已保留草稿：{error}"}

            draft_path = os.path.join(drafts_dir, f"{doc_id}.json")
            if os.path.exists(draft_path):
                try:
                    os.remove(draft_path)
                except OSError:
                    results.append("文章已保存，但未能清理旧草稿")

            results.append(f"✅ 已发布: {fm['title']}")

    return {"success": True, "message": "\n".join(results)}


@router.get("/all_tags")
async def get_all_historical_tags():
    # 🌟 修复：用 PROJECT_ROOT 替换 os.getcwd()
    base_dir = PROJECT_ROOT
    scan_dirs = {"post": os.path.join(base_dir, "posts"), "chatter": os.path.join(base_dir, "chatters")}
    tag_collections = {"post": set(), "chatter": set()}
    fm_regex = re.compile(r'---\s*\n(.*?)\n---\s*', re.DOTALL)

    for doc_type, dir_path in scan_dirs.items():
        if not os.path.exists(dir_path): continue
        for filename in os.listdir(dir_path):
            if filename.endswith(".md"):
                try:
                    with open(os.path.join(dir_path, filename), "r", encoding="utf-8") as f:
                        match = fm_regex.search(f.read())
                        if match:
                            fm = yaml.safe_load(match.group(1))
                            if fm and "tags" in fm:
                                for t in (fm["tags"] if isinstance(fm["tags"], list) else [fm["tags"]]):
                                    tag_collections[doc_type].add(str(t))
                except:
                    continue
    return {"success": True, "postTags": sorted(list(tag_collections["post"])),
            "chatterTags": sorted(list(tag_collections["chatter"]))}
