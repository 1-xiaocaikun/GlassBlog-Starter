"""Keep editable drafts local and export only the active, visible contact fields."""
import base64
import io
import re
from urllib.parse import urlsplit

PRESETS = ("github", "email", "qq", "wechat", "starRail")


def picture(value, limit):
    if not value:
        return ""
    from PIL import Image
    prefix = "data:image/png;base64,"
    if not isinstance(value, str) or not value.startswith(prefix) or len(value) > 360000:
        raise ValueError("请重新选择本机图片")
    raw = base64.b64decode(value[len(prefix):], validate=True)
    with Image.open(io.BytesIO(raw), formats=["PNG"]) as img:
        if max(img.size) > limit:
            raise ValueError("联系方式图片尺寸过大")
        # Drop metadata and trailing bytes, including private image information.
        out = io.BytesIO()
        clean = img.convert("RGBA")
        clean.info.clear()
        clean.save(out, "PNG", optimize=True)
        return prefix + base64.b64encode(out.getvalue()).decode("ascii")


def project(rows):
    if not isinstance(rows, list):
        raise ValueError("联系方式格式无效")
    drafts, visible, seen = [], [], set()
    for row in rows:
        key = row["id"]
        if key in seen or (key not in PRESETS and not re.fullmatch(r"custom-[a-f0-9-]{1,40}", key)):
            raise ValueError("联系方式标识无效或重复")
        seen.add(key)
        action = row["action"]
        if action not in ("copy", "email", "url", "qr"):
            raise ValueError("请选择有效的点击行为")
        item = {field: str(row.get(field, "")).strip() for field in ("name", "hint", "value")}
        item.update(id=key, action=action, visible=row.get("visible") is True,
                    icon=row.get("icon") if row.get("icon") in PRESETS else "link",
                    image=picture(row.get("image"), 96), qr=picture(row.get("qr"), 512))
        drafts.append(item)
        value = item["value"]
        if not item["visible"] or not item["name"] or not (item["qr"] if action == "qr" else value):
            continue
        if action == "url":
            url = urlsplit(value)
            if (url.scheme != "https" or not url.hostname or url.username is not None
                    or re.search(r"[\s\\]", value)):
                raise ValueError(item["name"] + " 需要有效的 HTTPS 网址")
        if action == "email" and not re.fullmatch(r"[^\s?&#%@]+@[^\s?&#%@]+", value):
            raise ValueError(item["name"] + " 需要有效邮箱")
        if key == "starRail" and action == "copy" and not re.fullmatch("[0-9]+", value):
            raise ValueError("请输入数字 UID")
        # Never include an unused account or old QR when the action is changed.
        visible.append({**item, "value": "" if action == "qr" else value,
                        "qr": item["qr"] if action == "qr" else ""})
    return drafts, visible
