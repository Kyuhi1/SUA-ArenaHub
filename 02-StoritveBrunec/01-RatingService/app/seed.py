import os
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select

from .db import SessionLocal
from .logic import process_match_completed
from .models import EntityType, Rating, Season, SeasonStatus
from .schemas import MatchCompletedEvent

CS2, LOL, RL = "CS2", "League of Legends", "Rocket League"

TEAMS = {
    1: ("Natus Vincere", CS2, 1330, 24, 5),
    2: ("FaZe Clan", CS2, 1290, 22, 5),
    3: ("Team Vitality", CS2, 1380, 26, 4),
    4: ("G2 Esports", CS2, 1310, 21, 4),
    5: ("MOUZ", CS2, 1240, 15, 12),
    6: ("Team Spirit", CS2, 1280, 12, 12),
    7: ("Astralis", CS2, 1150, 18, 45),
    8: ("Heroic", CS2, 1120, 8, 40),
    9: ("T1", LOL, 1400, 14, 10),
    10: ("Gen.G", LOL, 1370, 12, 10),
    11: ("Fnatic", LOL, 1180, 9, 9),
    12: ("G2 Esports LoL", LOL, 1220, 11, 9),
    13: ("Team Liquid", LOL, 1090, 6, 50),
    14: ("Cloud9", LOL, 1060, 4, 35),
    15: ("Team BDS", RL, 1250, 10, 2),
    16: ("Karmine Corp", RL, 1260, 9, 2),
    17: ("Gentle Mates", RL, 1110, 5, 38),
    18: ("Complexity", RL, 980, 3, 57),
}

PLAYERS = {
    1: ["s1mple", "b1t", "jL", "Aleksib", "iM"],
    2: ["karrigan", "rain", "broky", "ropz", "frozen"],
    3: ["apEX", "ZywOo", "flameZ", "mezii", "Spinx"],
    4: ["NiKo", "m0NESY", "huNter-", "Snax", "malbsMd"],
    5: ["torzsi", "xertioN", "Jimpphat", "siuhy", "Brollan"],
    6: ["chopper", "donk", "sh1ro", "magixx", "zont1x"],
    7: ["device", "Staehr", "stavn", "jabbi", "br0"],
    8: ["TeSeS", "sjuush", "nicoodoz", "kyxsan", "NertZ"],
    9: ["Faker", "Zeus", "Oner", "Gumayusi", "Keria"],
    10: ["Kiin", "Canyon", "Chovy", "Peyz", "Lehends"],
    11: ["Oscarinin", "Razork", "Humanoid", "Noah", "Jun"],
    12: ["BrokenBlade", "Yike", "Caps", "Hans Sama", "Mikyx"],
    13: ["Impact", "UmTi", "APA", "Yeon", "CoreJJ"],
    14: ["Fudge", "Blaber", "Jojopyun", "Berserker", "Vulcan"],
    15: ["M0nkey M00n", "ExoTiiK", "Seikoo"],
    16: ["Vatira", "Atow", "dralii"],
    17: ["Rise", "Radosin", "juicy"],
    18: ["Atomic", "Daniel", "Torment"],
}

PLAYER_OFFSETS = [35, 15, 0, -10, -25]

COMPLETED_MATCHES = [
    (9, 2, LOL, 9, 10, 2, 1, 10),
    (10, 2, LOL, 11, 12, 0, 1, 9),
    (1, 1, CS2, 1, 2, 2, 1, 5),
    (2, 1, CS2, 3, 4, 16, 12, 4),
    (12, 3, RL, 15, 16, 3, 2, 2),
]


def player_ids(team_id: int) -> list[int]:
    first = (team_id - 1) * 5 + 1
    return list(range(first, first + len(PLAYERS[team_id])))


def rating_row(entity_type, entity_id, name, game, season_id, rating, games, last_played_at):
    wins = games // 2 + (1 if rating > 1200 else 0) if games else 0
    return Rating(
        entity_type=entity_type.value,
        entity_id=entity_id,
        entity_name=name,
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
    for team_id, (name, game, rating, games, days) in TEAMS.items():
        if game_filter and game != game_filter:
            continue
        team_rating = 1000 + round((rating - 1000) * scale)
        rows.append(rating_row(EntityType.TEAM, team_id, name, game, season_id, team_rating, games_of(games, team_id), last_played_of(days)))
        for index, (player_id, nick) in enumerate(zip(player_ids(team_id), PLAYERS[team_id])):
            rows.append(rating_row(
                EntityType.PLAYER, player_id, nick, game, season_id,
                team_rating + PLAYER_OFFSETS[index], games_of(games, team_id + index), last_played_of(days),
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
        for match_id, tournament_id, game, team_a, team_b, score_a, score_b, days in COMPLETED_MATCHES:
            process_match_completed(db, MatchCompletedEvent(
                match_id=match_id,
                tournament_id=tournament_id,
                round=1,
                game=game,
                team_a_id=team_a,
                team_a_name=TEAMS[team_a][0],
                team_a_player_ids=player_ids(team_a),
                team_b_id=team_b,
                team_b_name=TEAMS[team_b][0],
                team_b_player_ids=player_ids(team_b),
                score_a=score_a,
                score_b=score_b,
                winner_team_id=team_a if score_a > score_b else team_b,
                completed_at=now - timedelta(days=days),
            ))
