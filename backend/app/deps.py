"""Dependencias compartidas por los endpoints.

CurrentUser es el equivalente de [Authorize] en ASP.NET: cualquier endpoint que lo
reciba como parámetro exige sesión iniciada y obtiene el usuario logueado.
Todas las consultas de datos tienen que filtrar por ese usuario.
"""

from typing import Annotated

from fastapi import Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import User
from app.security import read_session_token, set_session_cookie

DbSession = Annotated[Session, Depends(get_db)]


def get_current_user(request: Request, response: Response, db: DbSession) -> User:
    not_authenticated = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Sesión no iniciada o vencida",
    )

    token = request.cookies.get(settings.cookie_name)
    if not token:
        raise not_authenticated

    user_id = read_session_token(token)
    if user_id is None:
        raise not_authenticated

    user = db.get(User, user_id)
    if user is None:
        raise not_authenticated

    # Sesión deslizante: cada request válido renueva el token por otros SESSION_MINUTES
    set_session_cookie(response, user.id)
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
