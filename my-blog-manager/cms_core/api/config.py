from fastapi import APIRouter, Body, Request, HTTPException
from pathlib import Path
import os
import re
import json
from typing import Dict, Any

from urllib.parse import urlsplit
from ..config_literals import parse_config, patch_config
from .contacts import PRESETS as CONTACTS, project
from ..storage import save_json, write_bytes

router = APIRouter()
FILING_KEYS = {"icpConfig", "govIcpConfig", "policeIcpConfig"}
CURRENT_API_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(CURRENT_API_DIR, "..", ".."))


def get_config_path():
    possible_paths = [
        os.path.join(PROJECT_ROOT, 'siteConfig.ts'),
        os.path.join(PROJECT_ROOT, 'src', 'siteConfig.ts'),
        os.path.join(os.path.dirname(CURRENT_API_DIR), 'siteConfig.ts')
    ]

    for p in possible_paths:
        if os.path.exists(p):
            return p

    print(f"❌ 警告：在 Manager 目录未找到 siteConfig.ts！正在搜索的根目录是: {PROJECT_ROOT}")
    return None


def dict_to_ts_string(data, indent=2):
    """安全地将字典转为 TypeScript 格式，自动处理多行字符串转义"""
    if isinstance(data, dict):
        lines = ["{"]
        for k, v in data.items():
            # 🌟 核心修复：无论是字典还是外层，全部使用 json.dumps 强制安全转义，彻底消灭 Unterminated string constant
            val = json.dumps(v, ensure_ascii=False)
            lines.append(f"{' ' * (indent + 2)}{k}: {val},")
        lines.append(" " * indent + "}")
        return "\n".join(lines)
    return json.dumps(data, ensure_ascii=False)


def normalize_filing(value):
    if not isinstance(value, dict) or any(not isinstance(value.get(k, ""), str) for k in ("name", "link")):
        raise ValueError("备案信息必须为文字")
    name, link = (value.get(k, "").strip() for k in ("name", "link"))
    if link:
        url = urlsplit(link)
        if url.scheme not in ("http", "https") or not url.hostname or any(c.isspace() for c in link):
            raise ValueError("请填写完整的 http 或 https 备案查询链接，或留空")
    return {"name": name, "link": link}


def private_contacts(config_path):
    return Path(config_path).parent / "manager_data" / "private" / "contacts.json"


def check_console(request: Request):
    if request is None:
        return
    origin = request.headers.get("origin", "")
    if request.url.hostname not in ("localhost", "127.0.0.1", "::1") or (
        origin and not re.fullmatch(r"https?://(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?", origin)
    ):
        raise HTTPException(403, "请从本机控制台访问")


@router.get("/get")
def get_site_config(request: Request = None):
    check_console(request)
    config_path = get_config_path()
    if not config_path:
        return {"success": False, "message": "未能找到 siteConfig.ts 文件"}

    try:
        with open(config_path, 'r', encoding='utf-8') as f:
            content = f.read()

        parsed_config, _ = parse_config(content)
        local = private_contacts(config_path)
        if local.exists():
            hidden = json.loads(local.read_text(encoding="utf8"))
            parsed_config["hiddenContacts"] = [key for key in CONTACTS if key in hidden]
            parsed_config.setdefault("social", {}).update({k:hidden[k] for k in CONTACTS if k in hidden})
        editor = local.with_name("contact-editor.json")
        public = Path(config_path).parent / "data" / "contacts.json"
        if editor.exists():
            parsed_config["contacts"] = json.loads(editor.read_text(encoding="utf8"))
        elif public.exists() and (items := json.loads(public.read_text(encoding="utf8")).get("items")) is not None:
            parsed_config["contacts"] = items
        parsed_config.pop("picBedToken", None)
        return {"success": True, "data": parsed_config}
    except Exception as e:
        return {"success": False, "message": f"解析失败: {str(e)}"}


# =========================================================
# 🚀 接口 2：写入配置 (POST) - 白名单防漏防崩溃版
# =========================================================
@router.post("/update")
def update_site_config(payload: Dict[str, Any] = Body(...), request: Request = None):
    check_console(request)
    updates = payload.get("updates", {})
    if not updates:
        return {"success": False, "message": "没有收到需要更新的数据"}

    config_path = get_config_path()
    if not config_path:
        return {"success": False, "message": "未能扫描到 siteConfig.ts"}

    # 🌟 核心防线：绝对安全的根节点白名单！
    VALID_ROOT_KEYS = {
        "title", "authorName", "bio", "signature", "avatarUrl", "useGradient", "themeColors",
        "bgImages", "defaultPostCover", "photoWallImage", "cloudMusicIds", "social",
        "counts", "chatterTitle", "chatterDescription",
        "danmakuList", "giscusConfig", "buildDate", "footerBadges",
        *FILING_KEYS, "deepseekConfig",
        "faviconUrl",
        "navTitle",
        "navSuffix",
        "navAfter",
        "friendLinkApplyFormat",
        "bgGroups",       # 👈 🌟 壁纸分组系统
        "activeBgGroup"   # 👈 🌟 当前启用的分组 id
    }

    try:
        with open(config_path, 'r', encoding='utf-8') as f:
            content = f.read()

        replacements = {}
        expected = {}
        draft_contacts = None
        if "contacts" in updates:
            updates = dict(updates)
            draft_contacts, visible = project(updates.pop("contacts"))
            # Once migrated, the public manifest is authoritative. Clear old
            # copies so an account hidden in the editor cannot leak via siteConfig.
            updates["social"] = {k: "" for k in CONTACTS}
            updates["hiddenContacts"] = []
        hidden_values = None
        for key, value in updates.items():
            if key == "hiddenContacts":
                continue
            if key in FILING_KEYS:
                value = normalize_filing(value)
            if key == "social":
                local = private_contacts(config_path)
                prior = json.loads(local.read_text(encoding="utf8")) if local.exists() else {}
                hidden = updates.get("hiddenContacts",list(prior))
                if not isinstance(hidden,list) or not set(hidden).issubset(CONTACTS):
                    raise ValueError("联系方式开关无效")
                fields = {k:str(value.get(k, prior.get(k,""))).strip() for k in CONTACTS}
                if any("}" in v or "{" in v for v in fields.values()):
                    raise ValueError("联系方式不能包含花括号")
                if fields["starRail"] and not re.fullmatch(r"[0-9]+", fields["starRail"]):
                    raise ValueError("请输入数字 UID")
                hidden_values = {k:fields[k] for k in hidden}
                value = {k:("" if k in hidden else v) for k,v in fields.items()}
            if key == "giscusConfig":
                value = {k:str(value.get(k,"")).strip() for k in ("repo","repoId","category","categoryId")}
                if (any(value.values()) and not re.fullmatch(r"[\w.-]+/[\w.-]+",value["repo"])) or any("}" in v or "{" in v for v in value.values()):
                    raise ValueError("请检查 Giscus 配置")
            if key == "cloudMusicIds":
                if not isinstance(value,list) or any(not re.fullmatch(r"[0-9]{1,20}",str(x)) for x in value):
                    raise ValueError("歌曲 ID 无效")
                value=list(dict.fromkeys(map(str,value)))
                if len(value)>100:
                    raise ValueError("歌单最多 100 首")


            # 仅写入支持的根字段。
            if key not in VALID_ROOT_KEYS:
                print(f"  🛑 拦截非根节点危险字段 -> [{key}]")
                continue

            if key == "deepseekConfig":
                value = {
                    "modelId": "deepseek-flash",
                    "systemPrompt": str(value.get("systemPrompt", "")),
                    "maxOutputTokens": max(1, min(150, int(value.get("maxOutputTokens", 150)))),
                    "temperature": max(0, min(2, float(value.get("temperature", 0.85)))),
                }

            expected[key] = value
            replacements[key] = (dict_to_ts_string(value) if isinstance(value, dict)
                                 else json.dumps(value, ensure_ascii=False, allow_nan=False))

        if not replacements:
            raise ValueError("没有可保存的配置项")
        content, parsed = patch_config(content, replacements)
        if any(parsed.get(key) != value for key, value in expected.items()):
            raise ValueError("配置回读不一致，已取消保存")
        target = Path(config_path)
        if hidden_values is not None:
            save_json(local, hidden_values)
        if draft_contacts is not None:
            save_json(local.with_name("contact-editor.json"), draft_contacts)
            save_json(target.parent / "data" / "contacts.json", {"items": visible})
        write_bytes(target, content.encode("utf8"))
        return {"success": True, "message": "本地 siteConfig.ts 修改成功！"}

    except Exception as e:
        return {"success": False, "message": f"文件读写错误: {str(e)}"}
