"""Apply a stable GlassBlog release. No checkout, merge or push."""
import hashlib
import json
from pathlib import Path
import os
import re
import shutil
import subprocess
import tempfile
import urllib.request
import uuid
import zipfile

ROOT = Path(__file__).resolve().parent
PROJECT = "1-xiaocaikun/GlassBlog-Starter"
MANIFEST = "glassblog-release.json"


def version(tag):
    if not re.fullmatch(r"v\d+\.\d+\.\d+", tag):
        raise ValueError("需要稳定版本号 vX.Y.Z")
    return tuple(map(int,tag[1:].split(".")))


def digest(path):
    if not path.exists():
        return None
    raw = path.read_bytes()
    if path.suffix not in (".png",".webp",".webm",".jpg"):
        raw = raw.replace(b"\r\n",b"\n")
    return hashlib.sha256(raw).hexdigest()


def managed(name):
    if "\\" in name or ":" in name or any(s in ("",".","..") for s in name.split("/")):
        return False
    if name in {"LICENSE","update.py","update.bat","NOTICE.md","README.md","README_en.md"}:
        return True
    if name.startswith(("docs/","tests/")):
        return name.endswith((".md",".png",".py",".mjs"))
    app, _, rel = name.partition("/")
    if app not in ("XHBlogs","my-blog-manager"):
        return False
    if rel in ("package.json","package-lock.json","next.config.ts","tsconfig.json","tsconfig.briefing.json",
               "eslint.config.mjs","postcss.config.mjs","run_me.py","launcher.py","Start.bat",
               "public/briefing_agent.py","public/LICENSE.txt","public/NOTICE.txt","public/icons-license.txt",
               "public/siamese-cat.png","public/images/briefing-default.svg","data/dailyBriefing.ts",
               "data/fishActions.json"):
        return True
    if rel.startswith("public/pets/xhblogs-big-fish/"):
        return rel.endswith((".webp",".png",".txt",".webm"))
    return rel.startswith(("app/","components/","context/","cms_core/","lib/","scripts/")) and rel.endswith(
        (".py",".ts",".tsx",".css",".js",".mjs"))


def load(folder):
    info = json.loads((folder/MANIFEST).read_text("utf-8"))
    if info["project"] != PROJECT or not all(managed(n) for n in info["files"]):
        raise ValueError("仅支持 GlassBlog-Starter，请勿跨项目更新")
    version(info["version"])
    return info


def install(folder):
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        raise RuntimeError("未找到 npm")
    for app in ("XHBlogs","my-blog-manager"):
        subprocess.run([npm,"ci"], cwd=folder/app,check=True)


def apply(root, source, installer=install):
    old, new = load(root), load(source)
    if version(new["version"]) <= version(old["version"]):
        return None
    changes = []
    for name in sorted(set(old["files"]) | set(new["files"])):
        a,b = old["files"].get(name),new["files"].get(name)
        for folder in (root,source):
            if (folder/name).resolve() != folder.resolve()/name:
                raise ValueError("拒绝链接路径 " + name)
        if digest(source/name) != b:
            raise ValueError("发行包文件不匹配 " + name)
        if a == b:
            continue
        current = digest(root/name)
        if current == b:
            continue
        if current != a:
            raise ValueError("本地与新版本均有修改，请先合并 " + name)
        changes.append(name)
    changes.append(MANIFEST)
    backup = root/".update-backups"/(old["version"]+"-"+uuid.uuid4().hex[:10])
    backup.mkdir(parents=True)
    before = {}
    for name in changes:
        before[name] = (root/name).exists()
        if before[name]:
            (backup/name).parent.mkdir(parents=True,exist_ok=True)
            shutil.copy2(root/name,backup/name)
    (backup/"changes.json").write_text(json.dumps(before,indent=2),encoding="utf-8")
    try:
        for name in changes:
            dst = root/name
            if (source/name).exists():
                dst.parent.mkdir(parents=True,exist_ok=True)
                shutil.copy2(source/name,dst)
            else:
                dst.unlink()
        installer(root)
    except BaseException:
        for name, existed in before.items():
            if existed:
                shutil.copy2(backup/name,root/name)
            else:
                (root/name).unlink(missing_ok=True)
        print("文件已回滚。如安装中断，请在两个程序目录分别运行 npm ci。备份",backup)
        raise
    return backup


def main():
    current = load(ROOT)
    with urllib.request.urlopen("https://api.github.com/repos/"+PROJECT+"/releases/latest",timeout=30) as res:
        release = json.load(res)
    tag = release["tag_name"]
    if release["prerelease"] or release["draft"] or version(tag)<=version(current["version"]):
        print("已是最新稳定版",current["version"])
        return
    with tempfile.TemporaryDirectory() as temp:
        dest = Path(temp)
        address = "https://codeload.github.com/"+PROJECT+"/zip/refs/tags/"+tag
        with urllib.request.urlopen(address,timeout=90) as res, (dest/"release.zip").open("wb") as out:
            shutil.copyfileobj(res,out)
        with zipfile.ZipFile(dest/"release.zip") as archive:
            prefix = archive.namelist()[0].split("/")[0]+"/"
            for entry in archive.infolist():
                name = entry.filename.removeprefix(prefix)
                if name == MANIFEST or managed(name):
                    (dest/name).parent.mkdir(parents=True,exist_ok=True)
                    with archive.open(entry) as src,(dest/name).open("wb") as out:
                        shutil.copyfileobj(src,out)
        if load(dest)["version"] != tag:
            raise ValueError("发行标签不匹配")
        backup = apply(ROOT,dest)
        print("已更新至",tag,"，本地备份",backup)
        print("请检查改动并通过 Git 提交升级文件。未自动发布。")


if __name__ == "__main__":
    main()
