package si.feri.arenahub.playerauth.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import si.feri.arenahub.playerauth.model.user.User;
import si.feri.arenahub.playerauth.model.user.UserStatus;

import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByUsername(String canonicalUsername);

    @Query("select u.userStatus from User u where u.id = :id")
    Optional<UserStatus> findStatusById(@Param("id") UUID id);
}
