from fastapi import APIRouter, Depends, UploadFile, File

from app.core.deps import get_current_user
from app.models import User
from app.schemas import UploadOut
from app.services.uploads import save_upload

router = APIRouter(prefix="/uploads", tags=["uploads"])


@router.post("", response_model=UploadOut)
async def upload_file(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
):
    url = await save_upload(file)
    return UploadOut(url=url)
