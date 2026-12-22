package si.feri.arenahub.playerauth.monitoring;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;

// Beleženje storitve: log izpiše v konzolo in ga doda v čakalno vrsto za RabbitMQ.
// Oblika v konzoli: 2026-12-22 16:26:04,797 INFO <url> Correlation: <id> [PlayerAuthService] - <sporočilo>
@Component
public class ServiceLogger {
    private static final DateTimeFormatter CONSOLE_TIME = DateTimeFormatter
            .ofPattern("yyyy-MM-dd HH:mm:ss,SSS")
            .withZone(ZoneOffset.UTC);

    private final LogSender logSender;
    private final String application;

    public ServiceLogger(
            LogSender logSender,
            @Value("${arenahub.application-name}") String application
    ) {
        this.logSender = logSender;
        this.application = application;
    }

    public void info(String message) {
        log("INFO", CurrentRequest.url(), CurrentRequest.correlationId(), message);
    }

    public void warn(String message) {
        log("WARN", CurrentRequest.url(), CurrentRequest.correlationId(), message);
    }

    public void error(String message) {
        log("ERROR", CurrentRequest.url(), CurrentRequest.correlationId(), message);
    }

    public void log(
            String level,
            String url,
            String correlationId,
            String message
    ) {
        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        System.out.println(CONSOLE_TIME.format(now) + " " + level + " " + url
                + " Correlation: " + correlationId + " [" + application + "] - " + message);

        logSender.add(new LogEntry(
                now.toString(),
                level,
                url,
                correlationId,
                application,
                message
        ));
    }
}
