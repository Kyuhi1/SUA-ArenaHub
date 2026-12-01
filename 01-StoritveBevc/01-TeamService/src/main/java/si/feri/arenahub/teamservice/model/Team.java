package si.feri.arenahub.teamservice.model;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "teams",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_team_game_name",
                columnNames = {"game", "name"}
        )
)
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Team {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 80)
    private String name;

    @Column(nullable = false, length = 40)
    private String game;

    @Column(name = "max_size", nullable = false)
    private int maxSize;

    @Column(nullable = false)
    private int wins = 0;

    @Column(nullable = false)
    private int losses = 0;

    @Column(name = "roster_locked", nullable = false)
    private boolean rosterLocked = false;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public Team(String name, String game, int maxSize) {
        this.name = name;
        this.game = game;
        this.maxSize = maxSize;
    }

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}