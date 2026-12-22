package si.feri.arenahub.teamservice.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.FanoutExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

// Skupni exchange in vrsta za loge vseh storitev (korenski README).
// Ustvarita se ob prvi povezavi na RabbitMQ, če še ne obstajata, zato se logi ne izgubijo,
// tudi kadar Gateway in Log Service ne tečeta.
@Configuration
public class RabbitConfiguration {
    public static final String LOGS_EXCHANGE = "arenahub.logs";
    public static final String LOGS_QUEUE = "arenahub.logging";

    @Bean
    FanoutExchange logsExchange() {
        return new FanoutExchange(LOGS_EXCHANGE);
    }

    @Bean
    Queue logsQueue() {
        return new Queue(LOGS_QUEUE);
    }

    @Bean
    Binding logsBinding(FanoutExchange logsExchange, Queue logsQueue) {
        return BindingBuilder.bind(logsQueue).to(logsExchange);
    }
}
