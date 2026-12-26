"""Optimistic three-way content reconciliation. No checkout, reset or force push."""
from pathlib import Path
from tempfile import TemporaryDirectory
import difflib
import hashlib
import json
import os
import re
import subprocess
import threading
import uuid

from cms_core.storage import write_bytes

LOCK = threading.Lock()
CONTENT = re.compile(r"(?:posts|chatters|(?:posts/)?moments)/[^./\\][^/\\]*\.md$")
MEDIA = re.compile(r"public/uploads/mobile/[a-f0-9-]+\.webp$")
SETTINGS = {"data/contacts.json", "app/about/about.md", "data/albums.ts", "data/projects.ts", "siteConfig.ts", "data/friends.ts", "data/photoActivity.json"}
PREFIX = "XHBlogs/"
EXTRA_SOURCE = frozenset()
RETIRED = frozenset()
ROOT = Path(__file__).resolve().parents[3]


def public_document(raw):
    if raw is None:
        return True
    import yaml
    text = raw.decode("utf-8-sig").replace("\r\n", "\n")
    if not text.startswith("---"):
        return True
    parts = re.split(r"(?m)^---[ \t]*$", text, maxsplit=2)
    if len(parts) != 3 or parts[0].strip():
        raise ValueError("文章头格式无效，请使用两行 --- 包围 YAML")
    props = yaml.safe_load(parts[1]) or {}
    return isinstance(props, dict) and not any(props.get(k) for k in
        ("draft","private","hidden")) and props.get("published") is not False


def files(root):
    for folder in ("posts","chatters","moments","posts/moments"):
        for file in (root/folder).glob("*.md"):
            name = file.relative_to(root).as_posix()
            if CONTENT.fullmatch(name):
                yield name


def workspace(manager, site, save=False):
    """Initialize ignored editor mirrors and reconcile local edits without Git."""
    marker = manager / "manager_data/private/mirror.json"
    prior = json.loads(marker.read_text("utf-8")) if marker.exists() else {}
    changes, updated = [], {}
    for name in sorted(SETTINGS | set(files(site)) | set(files(manager)) | set(prior)):
        if not (CONTENT.fullmatch(name) or name in SETTINGS):
            raise ValueError("工作区索引无效")
        left, right = read(manager,name), read(site,name)
        a,b = identity(normal(left)),identity(normal(right))
        old = prior.get(name, "-")
        if a == b:
            updated[name] = a
        elif a == old:
            changes.append((manager/name, right))
            updated[name] = b
        elif b == old:
            if save:
                if CONTENT.fullmatch(name) and not public_document(left):
                    raise ValueError("请将未公开内容存入草稿箱：" + name)
                changes.append((site/name, left))
                updated[name] = a
            else:
                updated[name] = b
        elif save:
            raise ValueError("本地两端都已修改，请先对比合并：" + name)
        else:
            updated[name] = old
    for p,data in changes:
        put(p,data)
    put(marker,json.dumps(updated,ensure_ascii=False).encode())
    return {"success":True,"message":"已同步本机目录，尚未发布到 GitHub"}


def target(root):
    if not (root / ".git").is_dir():
        raise ValueError("请先用 Git 克隆自己的模板仓库")
    def get(*args):
        return subprocess.check_output(["git","-C",str(root),*args],stderr=subprocess.PIPE).decode().strip()
    remote = get("remote","get-url","origin")
    branch = get("symbolic-ref","--short","HEAD")
    if (not re.fullmatch(r"(?:https://github\.com/|git@github\.com:)[\w.-]+/[\w.-]+",remote)
        or remote.lower().removesuffix(".git").endswith("1-xiaocaikun/glassblog-starter")
        or get("remote","get-url","--push","origin") != remote):
        raise ValueError("origin 必须是自己站点的 GitHub HTTPS 或 SSH 地址，不可包含凭据或指向模板")
    return remote,branch


def normal(data):
    return None if data is None else data.replace(b"\r\n", b"\n")


def identity(data):
    return hashlib.sha256(data).hexdigest() if data is not None else "-"


def put(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if data is None:
        path.unlink(missing_ok=True)
    else:
        write_bytes(path, data)


def read(root, name):
    path = root / name
    if root not in path.resolve().parents or path.is_symlink():
        raise ValueError("拒绝越界或链接文件 " + name)
    return path.read_bytes() if path.is_file() else None


def choose(base, previous, manager, site, remote):
    # previous is the last reconciled local file, which may still await publication.
    changes = {v for v in (manager, site) if v != previous}
    if len(changes) > 1:
        return False, None
    local = next(iter(changes), previous)
    if remote != base and local not in (base, remote):
        return False, None
    return True, remote if local == base else local


def report(name, versions, fingerprint):
    def lines(b):
        return ["（已删除）"] if b is None else b.decode("utf-8",errors="replace").splitlines()
    differences = []
    for key in ("manager","site"):
        differences.extend(difflib.unified_diff(lines(versions["remote"]), lines(versions[key]),
                                                "GitHub", key, lineterm=""))
    return {"success":False, "message":"检测到不同版本，未覆盖文件",
            "conflict":{"name":name, "fingerprint":fingerprint, "diff":"\n".join(differences)}}


def pending_summary(pending):
    return {"changes": len(pending), "deletions": sum(value is None for value in pending.values())}


def last_pending(site):
    try:
        state = json.loads((site.parent / ".git/mobile-sync/state.json").read_text(encoding="utf-8"))
        return pending_summary(state["pending"])
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return None


def reconcile(manager, site, remote, branch, publish=False, resolutions=None, settings=False, content_only=False, deletion_key=None):
    manager, site = Path(manager).resolve(), Path(site).resolve()
    if not (site.parent / ".git").is_dir() or not (site / "package.json").is_file() or manager == site:
        raise ValueError("请指定模板仓库中的 XHBlogs 目录")
    env = os.environ.copy()
    env["GCM_INTERACTIVE"] = "never"
    env["GIT_TERMINAL_PROMPT"] = "0"

    def git(*args, data=None, index=None):
        custom = dict(env, GIT_INDEX_FILE=str(index)) if index else env
        result = subprocess.run(["git", "-C", str(site.parent), *args], env=custom, input=data,
                                capture_output=True, timeout=90, check=False)
        if result.returncode:
            raise RuntimeError("Git " + args[0] + " 失败。请检查网络、SSH 和分支版本，未强制推送。")
        return result.stdout

    def rev(name):
        return git("rev-parse", name).decode().strip()

    def tree(ref):
        out = {}
        for row in git("ls-tree","-r","-z",ref+":XHBlogs").split(b"\0"):
            if not row: continue
            mode, name = row.split(b"\t",1)
            if mode.startswith(b"100"):
                out[name.decode()] = mode.split()[-1].decode()
        return out

    def get(files, name):
        return git("cat-file","blob",files[name]) if name in files else None

    state_dir = site.parent / ".git" / "mobile-sync"
    state_file = state_dir / "state.json"
    state = json.loads(state_file.read_text(encoding="utf-8")) if state_file.exists() else {}
    if state and (state["remote"], state["branch"]) != (remote, branch):
        raise ValueError("仓库或分支已切换，请重新核对同步基准")
    git("fetch","--no-tags",remote,"refs/heads/"+branch)
    head = rev("FETCH_HEAD")
    base = state.get("base",rev("HEAD"))
    git("merge-base","--is-ancestor",base,head)
    before, online = tree(base), tree(head)
    paths = {n for n in set(before) | set(online) if CONTENT.fullmatch(n)}
    for root in (manager,site):
        for folder in ("posts","moments","chatters","posts/moments"):
            for path in (root / folder).glob("*.md"):
                name = path.relative_to(root).as_posix()
                if CONTENT.fullmatch(name):
                    paths.add(name)
    edits, publish_files, pending = [], {}, {}
    for name in sorted(paths):
        old = normal(get(before,name))
        previous = old
        if name in state.get("pending",{}):
            value = state["pending"][name]
            previous = None if value is None else value.encode("utf-8")
        local, web = read(manager,name), read(site,name)
        remote_data = normal(get(online,name))
        if not all(public_document(v) for v in (local,web,remote_data)):
            if content_only and (normal(local) != remote_data or normal(web) != remote_data):
                raise ValueError("发现草稿或私密文件，请移至草稿箱后发布：" + name)
            continue
        versions = dict(manager=normal(local),site=normal(web),remote=remote_data)
        ok, result = choose(old,previous,**versions)
        if not ok:
            key = identity((name + head + "".join(map(identity,versions.values()))).encode())
            decision = (resolutions or {}).get(key)
            if decision not in versions:
                return report(name,versions,key)
            result = versions[decision]
        for root, raw in ((manager,local),(site,web)):
            if normal(raw) != result: edits.append((root,name,raw,result))
        if result != remote_data:
            pending[name] = None if result is None else result.decode("utf-8")
            if content_only:
                publish_files[name] = result

    for name in online:
        if not MEDIA.fullmatch(name): continue
        for root in (site,manager):
            raw = read(root,name)
            if raw is None:
                edits.append((root,name,None,get(online,name)))
            elif hashlib.sha1(b"blob %d\0" % len(raw) + raw).hexdigest() != online[name]:
                raise ValueError("同名配图内容不同，已停止同步 " + name)

    deleted = sorted(name for name,data in publish_files.items() if data is None)
    if content_only and deleted:
        key = identity(json.dumps([remote,branch,head,deleted]).encode())
        if deletion_key != key:
            return {"success":False,"deletions":deleted,"deletionKey":key,
                    "message":"请核对即将从网站删除的内容"}

    if settings:
        for name in SETTINGS:
            src, dst = read(manager,name), read(site,name)
            if src is None: continue
            if name == "siteConfig.ts":
                src = b"".join(line for line in src.splitlines(keepends=True)
                               if not any(key in line for key in (b"picBedName:",b"picBedUrl:",b"picBedToken:","图床核心配置".encode())))
            if normal(src) != normal(dst):
                if normal(dst) != normal(get(online,name)) and normal(dst) != normal(get(before,name)):
                    raise ValueError("网站配置另有本地修改，请先合并 " + name)
                if before.get(name) != online.get(name) and normal(src) != normal(get(online,name)):
                    raise ValueError("远端配置有更新，请先合并 " + name)
                edits.append((site,name,dst,src))

    # Keep the original source publishing feature, comparing only locally changed
    # tracked files. A remote-only package update must never be rolled back.
    if publish and not content_only:
        baseline = tree("HEAD")
        names = {n[len(PREFIX):] for n in git("diff","HEAD","--name-only","-z","--",PREFIX).decode().split("\0") if n.startswith(PREFIX)}
        names.update(state.get("source",{}))
        names.update(EXTRA_SOURCE)
        source = dict(state.get("source",{}))
        for name in sorted(names):
            if not name or CONTENT.fullmatch(name) or MEDIA.fullmatch(name): continue
            if name in ('data/picbed.json','public/image-mirrors.json') or name.startswith(
                    ('public/uploads/editor/', 'public/uploads/mirrors/', '.picbed-cache/')):
                continue
            if name not in baseline or name.startswith(("posts/","chatters/","moments/","public/uploads/")): continue
            current = read(site,name)
            if current is None and name not in RETIRED:
                raise ValueError("缺少源码文件，已停止发布 " + name)
            if name.endswith((".ts",".tsx",".json",".md",".css",".js",".mjs")): current = normal(current)
            if name == "siteConfig.ts" and current and any(field in current for field in (b"picBedToken:", b"clientSecret:", b"DEEPSEEK_API_KEY")):
                raise ValueError("请先过滤图床私密配置")
            prior = source.get(name,baseline.get(name))
            digest = git("hash-object","--stdin",data=current).decode().strip() if current is not None else None
            if digest == prior: continue
            if online.get(name) not in (prior,digest):
                raise ValueError("源码冲突，请在电脑端合并 " + name)
            if digest != online.get(name): publish_files[name] = current
            source[name] = digest
        state["source"] = source

    summary = ''
    if publish and (publish_files or not content_only):
        from cms_core.image_manager import prepare_publish
        summary = prepare_publish(head, publish_files, content_only) or ''
        for name in list(publish_files):
            if name == "data/picbed.json" or name.startswith("public/uploads/mirrors/"):
                if publish_files[name] == get(online,name):
                    del publish_files[name]

    pushed = False
    backup = state_dir / "backups" / uuid.uuid4().hex
    for root,name,raw,new in edits:
        if read(root,name) != raw: raise ValueError("文件刚刚被改动，请重试 " + name)
        if raw is not None:
            put(backup / ("manager" if root == manager else "site") / name,raw)
    applied = []
    try:
        for root,name,raw,new in edits:
            put(root/name,new)
            applied.append((root,name,raw))
        if publish and publish_files:
            with TemporaryDirectory(dir=site.parent/".git") as temp:
                index = Path(temp)/"index"
                git("read-tree",head,index=index)
                for name,data in publish_files.items():
                    if data is None:
                        git("update-index","--force-remove","--",PREFIX+name,index=index)
                    else:
                        oid = git("hash-object","-w","--stdin",data=data).decode().strip()
                        git("update-index","--add","--cacheinfo","100644",oid,PREFIX+name,index=index)
                root_tree = git("write-tree",index=index).decode().strip()
                commit = git("commit-tree",root_tree,"-p",head,"-m","Sync desktop blog updates").decode().strip()
                git("push",remote,commit+":refs/heads/"+branch)
                pushed = True
                head = commit
                if content_only:
                    pending = {}
    except Exception:
        for root,name,raw in reversed(applied): put(root/name,raw)
        raise
    state.update(remote=remote,branch=branch,base=head,pending=pending)
    git("update-ref","refs/mobile-sync/base",head)
    put(state_file,json.dumps(state,ensure_ascii=False).encode("utf-8"))
    counts = pending_summary(pending)
    if not publish:
        message = "已同步两端，尚未推送 GitHub"
    elif pushed:
        message = ("已推送内容" if content_only else "已推送源码") + "，等待网站部署"
    else:
        message = "没有需要推送的" + ("内容" if content_only else "源码") + "，未产生新提交"
    if pending:
        message += f" · ⚠ {len(pending)} 项内容待发布（含 {counts['deletions']} 项删除），请在仓库设置点「发布内容」"
    return {"success": True, "pendingSummary": counts, "pushed": pushed,
            "message": message + " · " + head[:8] + (" · " + summary if summary else "")}


def run(manager, payload, publish=False):
    try:
        manager = Path(manager).resolve()
        site = manager.parent/"XHBlogs"
        if site.resolve()!=site or Path(payload["blogPath"]).resolve()!=site:
            raise ValueError("站点路径不匹配")
        mode = payload.get("mode","source")
        if mode not in ("source","content","pull"):
            raise ValueError("未知操作")
        with LOCK:
            if not publish and mode != "pull":
                return workspace(manager,site,save=True)
            remote,branch = target(manager.parent)
            cfg = json.loads((manager/"data/deploy_config.json").read_text(encoding="utf-8"))
            if (remote,branch) != (cfg.get("sourceRepoUrl"),cfg.get("sourceBranch")):
                raise ValueError("发布目标已变化，请在仓库设置中核对")
            result = reconcile(manager,site,remote,branch,publish,payload.get("resolutions"),
                               content_only=publish and mode=="content",deletion_key=payload.get("deletionKey"))
            if result.get("success"):
                workspace(manager,site)
            return result
    except FileNotFoundError:
        return {"success":False,"message":"请安装 Git 并在仓库设置中确认目标"}
    except Exception as exc:
        return {"success":False,"message":str(exc)}
