package si.feri.arenahub.teamservice.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import si.feri.arenahub.teamservice.model.TeamMember;
import si.feri.arenahub.teamservice.model.TeamRole;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TeamMemberRepository extends JpaRepository<TeamMember, UUID> {
    List<TeamMember> findAllByTeam_Id(UUID teamId);
    Optional<TeamMember> findByTeam_IdAndPlayerId(UUID teamId, UUID playerId);
    Optional<TeamMember> findByTeam_IdAndRole(UUID teamId, TeamRole role);

    boolean existsByTeam_IdAndPlayerId(UUID teamId, UUID playerId);
    long countByTeam_Id(UUID teamId);
    void deleteAllByTeam_Id(UUID teamId);
    void deleteByTeam_IdAndPlayerId(UUID teamId, UUID playerId);

    @Query("""
        select case when count(m) > 0 then true else false end
        from TeamMember m
        where lower(m.team.game) = lower(:game)
          and m.playerId = :playerId
        """)
    boolean existsPlayerInGame(
            @Param("game") String game,
            @Param("playerId") UUID playerId
    );
}