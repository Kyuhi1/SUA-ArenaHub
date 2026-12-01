from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import Match, MatchStatus


def get_match(db: Session, match_id: int) -> Match:
    match = db.get(Match, match_id)
    if match is None:
        raise HTTPException(status_code=404, detail="Match not found")
    return match


def require_status(match: Match, *allowed: MatchStatus):
    if match.status not in [s.value for s in allowed]:
        raise HTTPException(
            status_code=409,
            detail=f"Match is {match.status}, expected one of: {', '.join(s.value for s in allowed)}",
        )


def require_team(match: Match, team_id: int):
    if team_id not in (match.team_a_id, match.team_b_id):
        raise HTTPException(status_code=400, detail="Team does not play in this match")
