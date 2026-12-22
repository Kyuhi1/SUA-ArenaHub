package si.feri.arenahub.statusmonitor.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import si.feri.arenahub.statusmonitor.model.Heartbeat;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface HeartbeatRepository extends JpaRepository<Heartbeat, UUID> {
    Optional<Heartbeat> findFirstByImeStoritveOrderByCasDesc(String imeStoritve);
    List<Heartbeat> findTop100ByImeStoritveOrderByCasDesc(String imeStoritve);

    @Query("select distinct h.imeStoritve from Heartbeat h order by h.imeStoritve")
    List<String> findServiceNames();
}
