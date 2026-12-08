package si.feri.arenahub.playerauth.model.gameAccount;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import si.feri.arenahub.playerauth.model.user.User;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "game_accounts",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_game_accounts_provider_external",
                columnNames = {"provider", "external_id"}
        )
)
@Getter
@Setter
@NoArgsConstructor
public class GameAccount {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "provider", nullable = false, length = 20)
    private AccountProvider accountProvider;

    @Column(name = "external_id", nullable = false, length = 100)
    private String externalId;

    @Column(name = "display_name", length = 100)
    private String displayName;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }
}
