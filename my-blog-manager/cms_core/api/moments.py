import os
from fastapi import APIRouter
from pydantic import BaseModel, Field
from pathlib import Path
from cms_core.storage import write_bytes
from cms_core.revisions import document, identifier, republish
from typing import List, Optional

router = APIRouter()
PROJECT_ROOT = Path(__file__).resolve().parents[2]


class MomentPayload(BaseModel):
    id: str
    date: str
    content: str
    location: Optional[str] = ""
    images: List[str] = Field(default_factory=list)
    revisionVersion: Optional[str] = None
    revisionId: Optional[str] = None


@router.post("/save")
def save_moment(payload: MomentPayload):
    try:
        if payload.revisionId:
            slug = republish(PROJECT_ROOT, payload.revisionId, "moment",
                             {"images": payload.images, "location": payload.location,
                              "revisionVersion": payload.revisionVersion}, payload.content)
            return {"success": True, "id": slug, "message": "说说已按原地址恢复"}
        slug = identifier(payload.id)
        fields = {"id": slug, "date": payload.date}
        if payload.location:
            fields["location"] = payload.location
        if payload.images:
            fields["images"] = payload.images
        write_bytes(PROJECT_ROOT / "moments" / (slug + ".md"), document(fields, payload.content))
        return {"success": True, "message": "说说已保存"}
    except (OSError, ValueError) as error:
        return {"success": False, "message": str(error)}


class DeletePayload(BaseModel):
    id: str

@router.post("/delete")
def delete_moment(payload: DeletePayload):
    try:
        current_dir = os.path.dirname(os.path.abspath(__file__))
        project_root = os.path.abspath(os.path.join(current_dir, "..", ".."))
        MOMENTS_DIR = os.path.join(project_root, "moments")

        file_path = os.path.join(MOMENTS_DIR, f"{payload.id}.md")

        if os.path.exists(file_path):
            os.remove(file_path)
            print(f"\n[删除成功] 物理文件已粉碎：{file_path}\n")
            return {"success": True, "message": "文件已删除"}
        else:
            return {"success": False, "message": "文件不存在，无法删除"}

    except Exception as e:
        print(f"\n[删除报错] {str(e)}\n")
        return {"success": False, "message": f"删除失败: {str(e)}"}