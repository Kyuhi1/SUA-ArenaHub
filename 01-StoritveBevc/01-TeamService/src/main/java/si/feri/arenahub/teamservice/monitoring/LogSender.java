package si.feri.arenahub.teamservice.monitoring;

import org.springframework.amqp.AmqpException;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageBuilder;
import org.springframework.amqp.core.MessageDeliveryMode;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import si.feri.arenahub.teamservice.config.RabbitConfiguration;
import tools.jackson.databind.ObjectMapper;

import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;

// Vsako sekundo pošlje čakajoče loge v RabbitMQ.
// Če RabbitMQ ne deluje, logi ostanejo v čakalni vrsti do naslednjega poskusa.
@Component
public class LogSender {
    private static final int MAX_LOGS = 10000; // da ob daljšem izpadu RabbitMQ ne zmanjka pomnilnika

    private final BlockingQueue<LogEntry> logs = new LinkedBlockingQueue<>(MAX_LOGS);
    private final RabbitTemplate rabbit;
    private final ObjectMapper json;

    public LogSender(RabbitTemplate rabbit, ObjectMapper json) {
        this.rabbit = rabbit;
        this.json = json;
    }

    public void add(LogEntry log) {
        logs.offer(log); // ko je vrsta polna, se log zavrže
    }

    @Scheduled(fixedDelay = 1000)
    public void sendLogs() {
        try {
            LogEntry log;
            while ((log = logs.peek()) != null) {
                rabbit.send(RabbitConfiguration.LOGS_EXCHANGE, "", toMessage(log));
                logs.poll(); // iz čakalne vrste ga odstrani šele po pošiljanju
            }
        } catch (AmqpException exception) {
            System.out.println("RabbitMQ ni dosegljiv: " + exception.getMessage());
        }
    }

    private Message toMessage(LogEntry log) {
        return MessageBuilder.withBody(json.writeValueAsBytes(log))
                .setContentType(MessageProperties.CONTENT_TYPE_JSON)
                .setDeliveryMode(MessageDeliveryMode.PERSISTENT) // sporočilo preživi ponovni zagon RabbitMQ
                .build();
    }
}
