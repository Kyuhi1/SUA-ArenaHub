import logging
import os
import uuid

import httpx

from .models import Match

logger = logging.getLogger("uvicorn.error")

SUBSCRIBERS = [url.strip() for url in os.getenv("MATCH_COMPLETED_SUBSCRIBERS", "").split(",") if url.strip()]
TIMEOUT = float(os.getenv("EVENT_TIMEOUT_SECONDS", "2"))


def match_completed_payload(match: Match) -> dict:
    return {
        "event_id": str(uuid.uuid4()),
        "match_id": str(match.id),
        "tournament_id": str(match.tournament_id),
        "round": match.round,
        "game": match.game,
        "team_a_id": str(match.team_a_id),
        "team_a_player_ids": match.team_a_player_ids,
        "team_b_id": str(match.team_b_id),
        "team_b_player_ids": match.team_b_player_ids,
        "score_a": match.score_a,
        "score_b": match.score_b,
        "winner_team_id": str(match.winner_team_id) if match.winner_team_id else None,
        "completed_at": match.completed_at.isoformat(),
    }


def publish_match_completed(match: Match, authorization: str | None):
    payload = match_completed_payload(match)
    headers = {"Authorization": authorization} if authorization else {}
    for url in SUBSCRIBERS:
        try:
            response = httpx.post(url, json=payload, headers=headers, timeout=TIMEOUT)
            response.raise_for_status()
            logger.info("MatchCompleted %s delivered to %s", match.id, url)
        except httpx.HTTPError as exc:
            logger.error("MatchCompleted %s not delivered to %s: %s", match.id, url, exc)
