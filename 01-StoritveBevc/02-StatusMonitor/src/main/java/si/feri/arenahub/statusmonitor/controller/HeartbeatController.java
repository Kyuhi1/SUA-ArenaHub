package si.feri.arenahub.statusmonitor.controller;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import si.feri.arenahub.statusmonitor.dto.HeartbeatDTO.*;
import si.feri.arenahub.statusmonitor.service.HeartbeatService;

import java.util.List;

@RestController
@RequestMapping("/heartbeat")
public class HeartbeatController {
    private final HeartbeatService service;

    public HeartbeatController(HeartbeatService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Service reports its status (every 30 s)")
    public HeartbeatResponse saveHeartbeat(@Valid @RequestBody HeartbeatRequest request) {
        return service.saveHeartbeat(request);
    }

    @GetMapping
    @Operation(summary = "Current status of all services")
    public List<HeartbeatResponse> listCurrentStatuses() {
        return service.listCurrentStatuses();
    }

    @GetMapping("/{imeStoritve}")
    @Operation(summary = "Status and time of the last heartbeat of one service")
    public HeartbeatResponse getCurrentStatus(@PathVariable String imeStoritve) {
        return service.getCurrentStatus(imeStoritve);
    }

    @GetMapping("/{imeStoritve}/history")
    @Operation(summary = "Last 100 heartbeats of one service, newest first")
    public List<HeartbeatResponse> getHistory(@PathVariable String imeStoritve) {
        return service.getHistory(imeStoritve);
    }
}
