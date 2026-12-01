import os
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select

from .db import SessionLocal
from .models import Dispute, Match, MatchStatus

# Skupni testni ID-ji ekipe ArenaHub (tabela v korenskem README): berljivi UUID-ji po vrstah.
# Match Service hrani samo ID-je ekip, igralcev in turnirjev – imena so v storitvah, ki so jih lastnice.
CS2, LOL, RL = "CS2", "LEAGUE OF LEGENDS", "ROCKET LEAGUE"
ROSTER_SIZE = {CS2: 5, LOL: 5, RL: 3}


def team_id(number: int) -> uuid.UUID:
    return uuid.UUID(f"a0000000-0000-4000-8000-{number:012d}")


def player_id(number: int) -> uuid.UUID:
    return uuid.UUID(f"b0000000-0000-4000-8000-{number:012d}")


def tournament_id(number: int) -> uuid.UUID:
    return uuid.UUID(f"c0000000-0000-4000-8000-{number:012d}")


def match_id(number: int) -> uuid.UUID:
    return uuid.UUID(f"d0000000-0000-4000-8000-{number:012d}")


def players(team: int, game: str) -> list[str]:
    first = (team - 1) * 5 + 1
    return [str(player_id(n)) for n in range(first, first + ROSTER_SIZE[game])]


def build_match(number, tournament, game, round_, team_a, team_b, status, **fields):
    return Match(
        id=match_id(number),
        tournament_id=tournament_id(tournament),
        game=game,
        round=round_,
        team_a_id=team_id(team_a),
        team_a_player_ids=players(team_a, game),
        team_b_id=team_id(team_b),
        team_b_player_ids=players(team_b, game),
        status=status.value,
        **fields,
    )


def completed(number, tournament, game, round_, team_a, team_b, score_a, score_b, at):
    return build_match(
        number, tournament, game, round_, team_a, team_b, MatchStatus.COMPLETED,
        scheduled_at=at - timedelta(hours=2),
        report_a_score_a=score_a, report_a_score_b=score_b,
        report_b_score_a=score_a, report_b_score_b=score_b,
        score_a=score_a, score_b=score_b,
        winner_team_id=team_id(team_a if score_a > score_b else team_b),
        completed_at=at,
    )


def seed_matches():
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    return [
        completed(1, 1, CS2, 1, 1, 2, 2, 1, now - timedelta(days=5)),
        completed(2, 1, CS2, 1, 3, 4, 16, 12, now - timedelta(days=4)),
        build_match(
            3, 1, CS2, 1, 5, 6, MatchStatus.DISPUTED,
            scheduled_at=now - timedelta(days=3),
            report_a_score_a=2, report_a_score_b=1,
            report_b_score_a=1, report_b_score_b=2,
        ),
        build_match(
            4, 1, CS2, 1, 7, 8, MatchStatus.AWAITING_CONFIRMATION,
            scheduled_at=now - timedelta(days=1),
            report_a_score_a=13, report_a_score_b=16,
        ),
        build_match(5, 1, CS2, 2, 1, 3, MatchStatus.IN_PROGRESS, scheduled_at=now - timedelta(hours=1)),
        build_match(6, 1, CS2, 2, 2, 4, MatchStatus.READY, scheduled_at=now + timedelta(days=2)),
        build_match(
            7, 1, CS2, 2, 5, 7, MatchStatus.SCHEDULED,
            proposed_at=now + timedelta(days=3, hours=18), proposed_by_team_id=team_id(5),
        ),
        build_match(8, 1, CS2, 2, 6, 8, MatchStatus.SCHEDULED),
        completed(9, 2, LOL, 1, 9, 10, 2, 1, now - timedelta(days=10)),
        completed(10, 2, LOL, 1, 11, 12, 0, 1, now - timedelta(days=9)),
        build_match(11, 2, LOL, 1, 13, 14, MatchStatus.READY, scheduled_at=now + timedelta(days=1)),
        completed(12, 3, RL, 1, 15, 16, 3, 2, now - timedelta(days=2)),
        build_match(13, 3, RL, 1, 17, 18, MatchStatus.SCHEDULED),
    ]


def seed():
    if os.getenv("SEED_DATA", "false").lower() != "true":
        return
    with SessionLocal() as db:
        if db.scalar(select(func.count()).select_from(Match)) > 0:
            return
        matches = seed_matches()
        for match in matches:
            db.add(match)
            db.flush()
        db.add(Dispute(
            match_id=matches[2].id,
            opened_by_team_id=team_id(6),
            reason="Map 3 (Ancient) was abandoned after a server crash while Team Spirit led 12:7; MOUZ reported it as their win.",
            evidence_url="https://www.twitch.tv/videos/2201945736",
        ))
        db.commit()
