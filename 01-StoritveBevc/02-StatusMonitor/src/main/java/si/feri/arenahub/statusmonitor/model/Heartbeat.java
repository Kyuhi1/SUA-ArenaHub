package si.feri.arenahub.statusmonitor.model;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

// En prejet heartbeat. Imena polj so enaka kot v dogovorjenem zahtevku (imeStoritve, status, odzivniCasMs).
@Entity
@Table(
        name = "heartbeats",
        indexes = @Index(name = "idx_heartbeats_service_time", columnList = "ime_storitve, cas")
)
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Heartbeat {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "ime_storitve", nullable = false, length = 80)
    private String imeStoritve;

    @Column(nullable = false, length = 10)
    private String status;

    @Column(name = "odzivni_cas_ms", nullable = false)
    private long odzivniCasMs;

    @Column(nullable = false, updatable = false)
    private Instant cas;

    public Heartbeat(String imeStoritve, String status, long odzivniCasMs) {
        this.imeStoritve = imeStoritve;
        this.status = status;
        this.odzivniCasMs = odzivniCasMs;
    }

    @PrePersist
    protected void onCreate() {
        if (cas == null) {
            cas = Instant.now();
        }
    }
}
