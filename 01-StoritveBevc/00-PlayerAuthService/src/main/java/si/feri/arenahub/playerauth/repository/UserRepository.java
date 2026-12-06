package si.feri.arenahub.playerauth.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import si.feri.arenahub.playerauth.model.User;
import si.feri.arenahub.playerauth.model.UserStatus;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByUsername(String cannonicalUsername);

    @Query("select u.userStatus from User u where u.id = :id")
    Optional<User> findStatusById(@Param("id") UUID id);
}
