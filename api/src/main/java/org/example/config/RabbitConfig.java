package org.example.config;

import org.springframework.amqp.core.*;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitConfig {

    public static final String FILA_PRINCIPAL = "fila.processos";
    public static final String FILA_ESPERA = "fila.processos.espera";
    public static final String EXCHANGE_PRINCIPAL = "exchange.direta";

    @Bean
    public Queue filaPrincipal() {
        return new Queue(FILA_PRINCIPAL);
    }

    @Bean
    public Queue filaEspera() {
        return QueueBuilder.durable(FILA_ESPERA)
                .deadLetterExchange("")
                .deadLetterRoutingKey(FILA_PRINCIPAL)
                .build();
    }

    @Bean
    public DirectExchange exchange() {
        return new DirectExchange(EXCHANGE_PRINCIPAL);
    }

    @Bean
    public Binding bindingPrincipal(Queue filaPrincipal, DirectExchange exchange) {
        return BindingBuilder.bind(filaPrincipal).to(exchange).with("processo.key");
    }
}
