package si.feri.arenahub.statusmonitor.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import si.feri.arenahub.statusmonitor.dto.HeartbeatDTO.*;
import si.feri.arenahub.statusmonitor.model.Heartbeat;
import si.feri.arenahub.statusmonitor.repository.HeartbeatRepository;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;

@Service
@Transactional
public class HeartbeatService {
    private final HeartbeatRepository heartbeats;
    private final Duration maxSilence;

    public HeartbeatService(
            HeartbeatRepository heartbeats,
            @Value("${status-monitor.max-silence:PT90S}") Duration maxSilence
    ) {
        this.heartbeats = heartbeats;
        this.maxSilence = maxSilence;
    }

    public HeartbeatResponse saveHeartbeat(HeartbeatRequest request) {
        Heartbeat heartbeat = heartbeats.save(new Heartbeat(
                request.imeStoritve().trim(),
                request.status().toUpperCase(Locale.ROOT),
                request.odzivniCasMs()
        ));
        return toResponse(heartbeat, heartbeat.getStatus());
    }

    @Transactional(readOnly = true)
    public List<HeartbeatResponse> listCurrentStatuses() {
        return heartbeats.findServiceNames()
                .stream()
                .map(this::getCurrentStatus)
                .toList();
    }

    @Transactional(readOnly = true)
    public HeartbeatResponse getCurrentStatus(String imeStoritve) {
        Heartbeat last = heartbeats.findFirstByImeStoritveOrderByCasDesc(imeStoritve)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "No heartbeat received from service " + imeStoritve
                ));
        return toResponse(last, currentStatus(last));
    }

    @Transactional(readOnly = true)
    public List<HeartbeatResponse> getHistory(String imeStoritve) {
        return heartbeats.findTop100ByImeStoritveOrderByCasDesc(imeStoritve)
                .stream()
                .map(heartbeat -> toResponse(heartbeat, heartbeat.getStatus()))
                .toList();
    }

    // Storitev je DOWN, če je tako javila sama ali če predolgo ni poslala heartbeata.
    private String currentStatus(Heartbeat last) {
        if (last.getCas().isBefore(Instant.now().minus(maxSilence))) {
            return "DOWN";
        }
        return last.getStatus();
    }

    private HeartbeatResponse toResponse(Heartbeat heartbeat, String status) {
        return new HeartbeatResponse(
                heartbeat.getId(),
                heartbeat.getImeStoritve(),
                status,
                heartbeat.getOdzivniCasMs(),
                heartbeat.getCas()
        );
    }
}
