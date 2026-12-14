"""Passkeys: activar Face ID (registro) y entrar con Face ID (login).

Cada operación tiene dos pasos, como un apretón de manos:
1. /opciones  → el servidor genera un desafío aleatorio y le dice al navegador qué pedir.
2. /verificar → el navegador devuelve el desafío firmado por el dispositivo, y el servidor
                comprueba la firma con la clave pública (registro: la guarda; login: la usa).
"""

import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import APIRouter, HTTPException, Request, Response, status
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from webauthn import (
    generate_authentication_options,
    generate_registration_options,
    verify_authentication_response,
    verify_registration_response,
)
from webauthn.helpers import base64url_to_bytes, generate_challenge, options_to_json_dict
from webauthn.helpers.exceptions import WebAuthnException
from webauthn.helpers.structs import (
    AuthenticatorSelectionCriteria,
    PublicKeyCredentialDescriptor,
    ResidentKeyRequirement,
    UserVerificationRequirement,
)

from app.config import settings
from app.deps import CurrentUser, DbSession
from app.models import Passkey, User, WebAuthnChallenge
from app.models.enums import ChallengePurpose
from app.schemas.auth import UserResponse
from app.schemas.passkey import PasskeyLoginRequest, PasskeyRegistrationRequest, PasskeyResponse
from app.security import set_session_cookie

router = APIRouter(prefix="/auth/passkeys", tags=["passkeys"])

CHALLENGE_COOKIE = "vtm_webauthn"
CHALLENGE_COOKIE_PATH = "/api/auth/passkeys"
CHALLENGE_MINUTES = 5


# ---------- Desafíos ----------


def _create_challenge(
    db: Session, response: Response, purpose: ChallengePurpose, user_id: uuid.UUID | None = None
) -> bytes:
    """Genera un desafío, lo guarda en la base y deja su id en una cookie del navegador."""
    # Limpieza de desafíos vencidos (así la tabla no crece)
    db.execute(delete(WebAuthnChallenge).where(WebAuthnChallenge.expires_at < func.now()))

    challenge = generate_challenge()
    row = WebAuthnChallenge(
        id=uuid.uuid4(),
        challenge=challenge,
        purpose=purpose,
        user_id=user_id,
        expires_at=datetime.now(UTC) + timedelta(minutes=CHALLENGE_MINUTES),
    )
    db.add(row)
    db.commit()

    response.set_cookie(
        key=CHALLENGE_COOKIE,
        value=str(row.id),
        max_age=CHALLENGE_MINUTES * 60,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
        path=CHALLENGE_COOKIE_PATH,
    )
    return challenge


def _consume_challenge(
    db: Session, request: Request, purpose: ChallengePurpose, user_id: uuid.UUID | None = None
) -> bytes:
    """Recupera el desafío de este navegador y lo borra (se puede usar una sola vez)."""
    expired = HTTPException(status.HTTP_400_BAD_REQUEST, "La solicitud venció. Probá de nuevo.")

    try:
        challenge_id = uuid.UUID(request.cookies.get(CHALLENGE_COOKIE, ""))
    except ValueError:
        raise expired from None

    # DELETE ... RETURNING: borra y devuelve en un solo paso, así dos pedidos simultáneos
    # no pueden usar el mismo desafío
    row = db.execute(
        delete(WebAuthnChallenge)
        .where(
            WebAuthnChallenge.id == challenge_id,
            WebAuthnChallenge.purpose == purpose,
            WebAuthnChallenge.expires_at > func.now(),
        )
        .returning(WebAuthnChallenge.challenge, WebAuthnChallenge.user_id)
    ).one_or_none()
    db.commit()

    if row is None or row.user_id != user_id:
        raise expired
    return row.challenge


def _clear_challenge_cookie(response: Response) -> None:
    response.delete_cookie(
        key=CHALLENGE_COOKIE,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="strict",
        path=CHALLENGE_COOKIE_PATH,
    )


# ---------- Registro (activar Face ID; requiere sesión iniciada) ----------


@router.post("/registro/opciones")
def registration_options(user: CurrentUser, response: Response, db: DbSession) -> dict[str, Any]:
    # Las passkeys que ya tiene: el dispositivo avisa si intenta registrar la misma dos veces
    existing_ids = db.scalars(select(Passkey.credential_id).where(Passkey.user_id == user.id)).all()

    challenge = _create_challenge(db, response, ChallengePurpose.REGISTRATION, user.id)
    options = generate_registration_options(
        rp_id=settings.webauthn_rp_id,
        rp_name=settings.webauthn_rp_name,
        user_id=user.id.bytes,
        user_name=user.email,
        user_display_name=user.name,
        challenge=challenge,
        authenticator_selection=AuthenticatorSelectionCriteria(
            # "Descubrible": se puede entrar sin escribir el email
            resident_key=ResidentKeyRequirement.REQUIRED,
            # Exige Face ID / huella / PIN, no alcanza con tocar el botón
            user_verification=UserVerificationRequirement.REQUIRED,
        ),
        exclude_credentials=[PublicKeyCredentialDescriptor(id=cid) for cid in existing_ids],
    )
    return options_to_json_dict(options)


@router.post("/registro/verificar", response_model=PasskeyResponse, status_code=status.HTTP_201_CREATED)
def verify_registration(
    data: PasskeyRegistrationRequest, user: CurrentUser, request: Request, response: Response, db: DbSession
) -> Passkey:
    challenge = _consume_challenge(db, request, ChallengePurpose.REGISTRATION, user.id)
    _clear_challenge_cookie(response)

    try:
        verified = verify_registration_response(
            credential=data.credential,
            expected_challenge=challenge,
            expected_rp_id=settings.webauthn_rp_id,
            expected_origin=settings.webauthn_origin_list,
            require_user_verification=True,
        )
    except WebAuthnException as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "No se pudo verificar el dispositivo.") from exc

    transports = data.credential.get("response", {}).get("transports")
    passkey = Passkey(
        user_id=user.id,
        credential_id=verified.credential_id,
        public_key=verified.credential_public_key,
        sign_count=verified.sign_count,
        backed_up=verified.credential_backed_up,
        transports=transports if isinstance(transports, list) else None,
        name=data.name.strip() or "Mi dispositivo",
    )
    db.add(passkey)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "Este dispositivo ya está registrado.") from None
    return passkey


# ---------- Login (entrar con Face ID; sin sesión) ----------


@router.post("/login/opciones")
def login_options(response: Response, db: DbSession) -> dict[str, Any]:
    challenge = _create_challenge(db, response, ChallengePurpose.LOGIN)
    options = generate_authentication_options(
        rp_id=settings.webauthn_rp_id,
        challenge=challenge,
        # Sin allow_credentials: el dispositivo ofrece las passkeys que tenga para este dominio
        user_verification=UserVerificationRequirement.REQUIRED,
    )
    return options_to_json_dict(options)


@router.post("/login/verificar", response_model=UserResponse)
def verify_login(data: PasskeyLoginRequest, request: Request, response: Response, db: DbSession) -> User:
    challenge = _consume_challenge(db, request, ChallengePurpose.LOGIN)
    _clear_challenge_cookie(response)

    failed = HTTPException(status.HTTP_401_UNAUTHORIZED, "No se pudo verificar tu identidad.")

    try:
        credential_id = base64url_to_bytes(str(data.credential.get("rawId", "")))
    except ValueError:
        raise failed from None

    passkey = db.scalar(select(Passkey).where(Passkey.credential_id == credential_id))
    if passkey is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "Este dispositivo no está registrado. Ingresá con tu contraseña y activalo de nuevo.",
        )

    try:
        verified = verify_authentication_response(
            credential=data.credential,
            expected_challenge=challenge,
            expected_rp_id=settings.webauthn_rp_id,
            expected_origin=settings.webauthn_origin_list,
            credential_public_key=passkey.public_key,
            credential_current_sign_count=passkey.sign_count,
            require_user_verification=True,
        )
    except WebAuthnException as exc:
        raise failed from exc

    # El dispositivo informa a qué usuario pertenece la passkey: tiene que coincidir
    user_handle = data.credential.get("response", {}).get("userHandle")
    if user_handle and base64url_to_bytes(user_handle) != passkey.user_id.bytes:
        raise failed

    passkey.sign_count = verified.new_sign_count
    passkey.last_used_at = datetime.now(UTC)
    db.commit()

    user = db.get(User, passkey.user_id)
    if user is None:
        raise failed

    set_session_cookie(response, user.id)
    return user


# ---------- Administrar las passkeys propias ----------


@router.get("", response_model=list[PasskeyResponse])
def list_passkeys(user: CurrentUser, db: DbSession) -> list[Passkey]:
    return list(
        db.scalars(select(Passkey).where(Passkey.user_id == user.id).order_by(Passkey.created_at)).all()
    )


@router.delete("/{passkey_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_passkey(passkey_id: uuid.UUID, user: CurrentUser, db: DbSession) -> None:
    # Filtra por usuario: nadie puede borrar la passkey de otro aunque conozca su id
    passkey = db.scalar(select(Passkey).where(Passkey.id == passkey_id, Passkey.user_id == user.id))
    if passkey is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No encontrado")
    db.delete(passkey)
    db.commit()
