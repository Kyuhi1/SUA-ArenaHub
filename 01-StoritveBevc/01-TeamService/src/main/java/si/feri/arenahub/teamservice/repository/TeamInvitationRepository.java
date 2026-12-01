package si.feri.arenahub.teamservice.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import si.feri.arenahub.teamservice.model.TeamInvitation;

import java.util.UUID;

public interface TeamInvitationRepository extends JpaRepository<TeamInvitation, UUID> {
    boolean existsByTeam_IdAndPlayerId(UUID teamId, UUID playerId);
    void deleteAllByTeam_Id(UUID teamId);
}