package si.feri.arenahub.playerauth.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import si.feri.arenahub.playerauth.model.session.RefreshSession;

import java.util.*;

public interface RefreshSessionRepository extends JpaRepository<RefreshSession, UUID> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from RefreshSession s join fetch s.user where s.tokenHash = :hash")
    Optional<RefreshSession> findByTokenHashForUpgrade(@Param("hash") String hash);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<RefreshSession> findAllByFamilyIdAndRevokedAtIsNull(UUID familyId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    List<RefreshSession> findAllByUserIdAndRevokedAtIsNull(UUID userId);
}
