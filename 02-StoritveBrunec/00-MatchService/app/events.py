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
        "match_id": match.id,
        "tournament_id": match.tournament_id,
        "round": match.round,
        "game": match.game,
        "team_a_id": match.team_a_id,
        "team_a_name": match.team_a_name,
        "team_a_player_ids": match.team_a_player_ids,
        "team_b_id": match.team_b_id,
        "team_b_name": match.team_b_name,
        "team_b_player_ids": match.team_b_player_ids,
        "score_a": match.score_a,
        "score_b": match.score_b,
        "winner_team_id": match.winner_team_id,
        "completed_at": match.completed_at.isoformat(),
    }


def publish_match_completed(match: Match):
    payload = match_completed_payload(match)
    for url in SUBSCRIBERS:
        try:
            response = httpx.post(url, json=payload, timeout=TIMEOUT)
            response.raise_for_status()
            logger.info("MatchCompleted %s delivered to %s", match.id, url)
        except httpx.HTTPError as exc:
            logger.error("MatchCompleted %s not delivered to %s: %s", match.id, url, exc)
