package si.feri.arenahub.playerauth.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import si.feri.arenahub.playerauth.model.gameAccount.GameAccount;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GameAccountRepository extends JpaRepository<GameAccount, UUID> {
    List<GameAccount> findAllByUserId(UUID userId);
    Optional<GameAccount> findByIdAndUserId(UUID id, UUID userId);
}
