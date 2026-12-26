from pathlib import Path
import json
from fastapi import APIRouter, Request, Depends
from starlette.concurrency import run_in_threadpool
from .config import check_console
from .mobile_sync import last_pending, target, run
from ..storage import save_json

router = APIRouter(dependencies=[Depends(check_console)])
MANAGER = Path(__file__).resolve().parents[2]
SITE = MANAGER.parent / "XHBlogs"
CONFIG = MANAGER / "data/deploy_config.json"


@router.get("/config")
def config():
    result = dict(blogPath=str(SITE),sourceRepoUrl="",sourceBranch="",confirmed=False,
                  pendingSummary=last_pending(SITE))
    try:
        remote, branch = target(MANAGER.parent)
        result.update(sourceRepoUrl=remote,sourceBranch=branch)
        if CONFIG.exists():
            saved = json.loads(CONFIG.read_text("utf8"))
            result["confirmed"] = (saved.get("sourceRepoUrl"),saved.get("sourceBranch")) == (remote,branch)
    except Exception:
        result["message"] = "本地模式。请克隆自己的 GitHub 仓库，并检查 origin 和当前分支。"
    return result


@router.post("/config")
async def confirm(request: Request):
    data = await request.json()
    current = config()
    if not current["sourceRepoUrl"] or any(data.get(k)!=current[k] for k in
                                          ("blogPath","sourceRepoUrl","sourceBranch")):
        return dict(success=False,message="仓库已变化，请刷新并核对")
    save_json(CONFIG,{k:current[k] for k in ("blogPath","sourceRepoUrl","sourceBranch")})
    return dict(success=True,message="已确认目标")


@router.post("/source")
async def publish(request: Request):
    data = await request.json()
    if data.get("mode") not in ("content","source"):
        return dict(success=False,message="未知发布方式")
    return await run_in_threadpool(run, MANAGER, data, publish=True)
