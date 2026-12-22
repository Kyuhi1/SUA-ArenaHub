package si.feri.arenahub.statusmonitor.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.UUID;

public final class HeartbeatDTO {
    private HeartbeatDTO() {
    }

    // Dogovorjen zahtevek vseh članov: { "imeStoritve": "TeamService", "status": "UP", "odzivniCasMs": 42 }
    public record HeartbeatRequest(
            @NotBlank @Size(max = 80) String imeStoritve,
            @NotBlank @Pattern(regexp = "(?i)UP|DOWN") String status,
            @Min(0) long odzivniCasMs
    ) {
    }

    public record HeartbeatResponse(
            UUID id,
            String imeStoritve,
            String status,
            long odzivniCasMs,
            Instant cas
    ) {
    }
}
