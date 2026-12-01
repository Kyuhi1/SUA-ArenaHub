from datetime import datetime, timedelta

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from .models import (
    INITIAL_RATING,
    PROVISIONAL_GAMES,
    EntityType,
    Rating,
    RatingHistory,
    Season,
    SeasonStatus,
    utcnow,
)
from .schemas import MatchCompletedEvent


def k_factor(rating: Rating) -> int:
    return 40 if rating.games_played < PROVISIONAL_GAMES else 20


def expected_score(rating: float, opponent: float) -> float:
    return 1 / (1 + 10 ** ((opponent - rating) / 400))


def find_rating(db: Session, entity_type: EntityType, entity_id: int, game: str, season_id: int | None) -> Rating | None:
    query = select(Rating).where(
        Rating.entity_type == entity_type.value,
        Rating.entity_id == entity_id,
        Rating.game == game,
        Rating.season_id.is_(None) if season_id is None else Rating.season_id == season_id,
    )
    return db.scalar(query)


def default_rating(entity_type: EntityType, entity_id: int, game: str, season_id: int | None, name: str | None = None) -> Rating:
    return Rating(
        entity_type=entity_type.value,
        entity_id=entity_id,
        entity_name=name,
        game=game,
        season_id=season_id,
        rating=INITIAL_RATING,
        games_played=0,
        wins=0,
        losses=0,
    )


def get_or_create_rating(db: Session, entity_type: EntityType, entity_id: int, game: str, season_id: int | None, name: str | None = None) -> Rating:
    rating = find_rating(db, entity_type, entity_id, game, season_id)
    if rating is None:
        rating = default_rating(entity_type, entity_id, game, season_id, name)
        db.add(rating)
    elif name:
        rating.entity_name = name
    return rating


def active_season(db: Session, game: str) -> Season | None:
    return db.scalar(select(Season).where(Season.game == game, Season.status == SeasonStatus.ACTIVE.value))


def apply_result(db: Session, rating: Rating, opponent: float, score: float, match_id: int, played_at: datetime):
    old = rating.rating
    new = round(old + k_factor(rating) * (score - expected_score(old, opponent)))
    rating.rating = new
    rating.games_played += 1
    if score == 1:
        rating.wins += 1
    elif score == 0:
        rating.losses += 1
    rating.last_played_at = played_at
    db.add(RatingHistory(
        entity_type=rating.entity_type,
        entity_id=rating.entity_id,
        game=rating.game,
        season_id=rating.season_id,
        old_rating=old,
        new_rating=new,
        match_id=match_id,
        created_at=played_at,
    ))


def is_processed(db: Session, match_id: int) -> bool:
    return db.scalar(select(RatingHistory.id).where(RatingHistory.match_id == match_id).limit(1)) is not None


def process_match_completed(db: Session, event: MatchCompletedEvent) -> bool:
    if is_processed(db, event.match_id):
        return False
    if event.winner_team_id == event.team_a_id:
        score_a = 1.0
    elif event.winner_team_id == event.team_b_id:
        score_a = 0.0
    else:
        score_a = 0.5
    season = active_season(db, event.game)
    for season_id in [None] + ([season.id] if season else []):
        team_a = get_or_create_rating(db, EntityType.TEAM, event.team_a_id, event.game, season_id, event.team_a_name)
        team_b = get_or_create_rating(db, EntityType.TEAM, event.team_b_id, event.game, season_id, event.team_b_name)
        rating_a, rating_b = team_a.rating, team_b.rating
        apply_result(db, team_a, rating_b, score_a, event.match_id, event.completed_at)
        apply_result(db, team_b, rating_a, 1 - score_a, event.match_id, event.completed_at)
        if event.team_a_player_ids and event.team_b_player_ids:
            players_a = [get_or_create_rating(db, EntityType.PLAYER, pid, event.game, season_id) for pid in event.team_a_player_ids]
            players_b = [get_or_create_rating(db, EntityType.PLAYER, pid, event.game, season_id) for pid in event.team_b_player_ids]
            average_a = sum(p.rating for p in players_a) / len(players_a)
            average_b = sum(p.rating for p in players_b) / len(players_b)
            for player in players_a:
                apply_result(db, player, average_b, score_a, event.match_id, event.completed_at)
            for player in players_b:
                apply_result(db, player, average_a, 1 - score_a, event.match_id, event.completed_at)
    db.commit()
    return True


def apply_decay(db: Session, days: int, amount: int, game: str | None) -> list[Rating]:
    cutoff = utcnow() - timedelta(days=days)
    query = (
        select(Rating)
        .outerjoin(Season, Rating.season_id == Season.id)
        .where(
            Rating.last_played_at < cutoff,
            Rating.rating > INITIAL_RATING,
            or_(Rating.season_id.is_(None), Season.status == SeasonStatus.ACTIVE.value),
        )
    )
    if game is not None:
        query = query.where(Rating.game == game)
    ratings = db.scalars(query).all()
    for rating in ratings:
        old = rating.rating
        rating.rating = max(INITIAL_RATING, old - amount)
        db.add(RatingHistory(
            entity_type=rating.entity_type,
            entity_id=rating.entity_id,
            game=rating.game,
            season_id=rating.season_id,
            old_rating=old,
            new_rating=rating.rating,
        ))
    db.commit()
    return ratings
