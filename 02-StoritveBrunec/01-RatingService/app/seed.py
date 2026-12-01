import os
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select

from .db import SessionLocal
from .logic import process_match_completed
from .models import EntityType, Rating, Season, SeasonStatus
from .schemas import MatchCompletedEvent

# Skupni testni ID-ji ekipe ArenaHub (tabela v korenskem README): berljivi UUID-ji po vrstah.
# Rating Service hrani samo ID-je ekip in igralcev – imena so v storitvah, ki so jih lastnice.
CS2, LOL, RL = "CS2", "LEAGUE OF LEGENDS", "ROCKET LEAGUE"
ROSTER_SIZE = {CS2: 5, LOL: 5, RL: 3}

# ekipa → (igra, rating, odigrane tekme, dni od zadnje tekme)
TEAMS = {
    1: (CS2, 1330, 24, 5),
    2: (CS2, 1290, 22, 5),
    3: (CS2, 1380, 26, 4),
    4: (CS2, 1310, 21, 4),
    5: (CS2, 1240, 15, 12),
    6: (CS2, 1280, 12, 12),
    7: (CS2, 1150, 18, 45),
    8: (CS2, 1120, 8, 40),
    9: (LOL, 1400, 14, 10),
    10: (LOL, 1370, 12, 10),
    11: (LOL, 1180, 9, 9),
    12: (LOL, 1220, 11, 9),
    13: (LOL, 1090, 6, 50),
    14: (LOL, 1060, 4, 35),
    15: (RL, 1250, 10, 2),
    16: (RL, 1260, 9, 2),
    17: (RL, 1110, 5, 38),
    18: (RL, 980, 3, 57),
}

PLAYER_OFFSETS = [35, 15, 0, -10, -25]

# (tekma, turnir, igra, ekipa A, ekipa B, rezultat A, rezultat B, dni nazaj)
COMPLETED_MATCHES = [
    (9, 2, LOL, 9, 10, 2, 1, 10),
    (10, 2, LOL, 11, 12, 0, 1, 9),
    (1, 1, CS2, 1, 2, 2, 1, 5),
    (2, 1, CS2, 3, 4, 16, 12, 4),
    (12, 3, RL, 15, 16, 3, 2, 2),
]


def team_id(number: int) -> uuid.UUID:
    return uuid.UUID(f"a0000000-0000-4000-8000-{number:012d}")


def player_id(number: int) -> uuid.UUID:
    return uuid.UUID(f"b0000000-0000-4000-8000-{number:012d}")


def tournament_id(number: int) -> uuid.UUID:
    return uuid.UUID(f"c0000000-0000-4000-8000-{number:012d}")


def match_id(number: int) -> uuid.UUID:
    return uuid.UUID(f"d0000000-0000-4000-8000-{number:012d}")


def player_ids(team: int) -> list[uuid.UUID]:
    first = (team - 1) * 5 + 1
    return [player_id(n) for n in range(first, first + ROSTER_SIZE[TEAMS[team][0]])]


def rating_row(entity_type, entity_id, game, season_id, rating, games, last_played_at):
    wins = games // 2 + (1 if rating > 1200 else 0) if games else 0
    return Rating(
        entity_type=entity_type.value,
        entity_id=entity_id,
        game=game,
        season_id=season_id,
        rating=rating,
        games_played=games,
        wins=min(wins, games),
        losses=games - min(wins, games),
        last_played_at=last_played_at,
    )


def rows_for_scope(season_id, scale, games_of, last_played_of, game_filter=None):
    rows = []
    for team, (game, rating, games, days) in TEAMS.items():
        if game_filter and game != game_filter:
            continue
        team_rating = 1000 + round((rating - 1000) * scale)
        rows.append(rating_row(EntityType.TEAM, team_id(team), game, season_id, team_rating, games_of(games, team), last_played_of(days)))
        for index, player in enumerate(player_ids(team)):
            rows.append(rating_row(
                EntityType.PLAYER, player, game, season_id,
                team_rating + PLAYER_OFFSETS[index], games_of(games, team + index), last_played_of(days),
            ))
    return rows


def seed():
    if os.getenv("SEED_DATA", "false").lower() != "true":
        return
    with SessionLocal() as db:
        if db.scalar(select(func.count()).select_from(Rating)) > 0:
            return
        now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
        season_0 = Season(name="Season 0", game=CS2, status=SeasonStatus.CLOSED.value,
                          started_at=now - timedelta(days=200), ended_at=now - timedelta(days=59))
        db.add(season_0)
        active = {}
        for game in (CS2, LOL, RL):
            active[game] = Season(name="Season 1", game=game, status=SeasonStatus.ACTIVE.value,
                                  started_at=now - timedelta(days=58))
            db.add(active[game])
        db.flush()
        db.add_all(rows_for_scope(None, 1.0, lambda g, i: g, lambda d: now - timedelta(days=d)))
        db.add_all(rows_for_scope(
            season_0.id, 0.8, lambda g, i: max(g - 6, 2) + i % 3, lambda d: now - timedelta(days=60), CS2,
        ))
        for game, season in active.items():
            db.add_all(rows_for_scope(
                season.id, 0.5, lambda g, i: min(g, 3 + i % 4), lambda d: now - timedelta(days=d), game,
            ))
        db.commit()
        for match, tournament, game, team_a, team_b, score_a, score_b, days in COMPLETED_MATCHES:
            process_match_completed(db, MatchCompletedEvent(
                match_id=match_id(match),
                tournament_id=tournament_id(tournament),
                round=1,
                game=game,
                team_a_id=team_id(team_a),
                team_a_player_ids=player_ids(team_a),
                team_b_id=team_id(team_b),
                team_b_player_ids=player_ids(team_b),
                score_a=score_a,
                score_b=score_b,
                winner_team_id=team_id(team_a if score_a > score_b else team_b),
                completed_at=now - timedelta(days=days),
            ))
