package si.feri.arenahub.teamservice.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import si.feri.arenahub.teamservice.model.Team;

import java.util.UUID;

public interface TeamRepository extends JpaRepository<Team, UUID> {
    boolean existsByNameIgnoreCaseAndGameIgnoreCase(String name, String game);
    boolean existsByNameIgnoreCaseAndGameIgnoreCaseAndIdNot(String name, String game, UUID id);
}