package si.feri.arenahub.teamservice.monitoring;

// En log. V RabbitMQ se pošlje kot JSON v dogovorjeni obliki; čas je v UTC.
public record LogEntry(
        String timestamp,
        String level,
        String url,
        String correlationId,
        String application,
        String message
) {}
