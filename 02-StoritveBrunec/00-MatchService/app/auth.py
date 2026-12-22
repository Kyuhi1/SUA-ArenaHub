import os

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

JWKS_URL = os.getenv("PLAYER_AUTH_JWK_SET_URI", "http://player-auth-service:8080/.well-known/jwks.json")
ISSUER = os.getenv("JWT_ISSUER", "http://localhost:8080")

jwks = jwt.PyJWKClient(JWKS_URL, lifespan=300, timeout=5)
bearer = HTTPBearer(auto_error=False)


def unauthorized(detail: str):
    return HTTPException(status_code=401, detail=detail, headers={"WWW-Authenticate": "Bearer"})


def require_jwt(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)) -> dict:
    if credentials is None:
        raise unauthorized("Missing bearer token")
    token = credentials.credentials
    try:
        key = jwks.get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            key.key,
            algorithms=["RS256"],
            issuer=ISSUER,
            options={"require": ["sub", "iat", "exp"]},
        )
    except jwt.ExpiredSignatureError:
        raise unauthorized("Token has expired")
    except jwt.PyJWKClientConnectionError:
        raise HTTPException(status_code=503, detail="Player & Auth Service is not reachable")
    except jwt.PyJWTError:
        raise unauthorized("Invalid token")
