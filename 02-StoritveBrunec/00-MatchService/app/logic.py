import uuid

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .models import Dispute, Match, MatchStatus, utcnow


def get_match(db: Session, match_id: uuid.UUID) -> Match:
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


def require_team(match: Match, team_id: uuid.UUID):
    if team_id not in (match.team_a_id, match.team_b_id):
        raise HTTPException(status_code=400, detail="Team does not play in this match")


def require_no_draw(score_a: int, score_b: int):
    if score_a == score_b:
        raise HTTPException(status_code=400, detail="Draws are not allowed")


def complete_match(match: Match, score_a: int, score_b: int):
    match.score_a = score_a
    match.score_b = score_b
    match.winner_team_id = match.team_a_id if score_a > score_b else match.team_b_id
    match.status = MatchStatus.COMPLETED.value
    match.completed_at = utcnow()


def open_dispute(db: Session, match: Match, team_id: uuid.UUID, reason: str, evidence_url: str | None = None) -> Dispute:
    dispute = Dispute(match_id=match.id, opened_by_team_id=team_id, reason=reason, evidence_url=evidence_url)
    db.add(dispute)
    match.status = MatchStatus.DISPUTED.value
    return dispute


def reset_for_rematch(match: Match):
    match.report_a_score_a = match.report_a_score_b = None
    match.report_b_score_a = match.report_b_score_b = None
    match.score_a = match.score_b = match.winner_team_id = None
    match.scheduled_at = match.proposed_at = match.proposed_by_team_id = None
    match.status = MatchStatus.SCHEDULED.value
