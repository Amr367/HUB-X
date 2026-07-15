from sqlalchemy.orm import Session

from app.models import Notification


def notify_user(
    db: Session,
    *,
    user_id: int,
    title: str,
    body: str,
    type: str = "order",
) -> Notification:
    row = Notification(
        user_id=user_id,
        title=title,
        body=body,
        type=type,
        is_read=False,
    )
    db.add(row)
    return row
