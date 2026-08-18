package org.example.scheduler;

import lombok.RequiredArgsConstructor;
import org.example.config.RabbitConfig;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class TesteFila {

    private final RabbitTemplate rabbitTemplate;

//    @Scheduled(fixedRate = 50000)
    public void rodarTesteCarga() {

        for (int i = 1; i <= 100; i++) {
            enviarMensagem("PROCESSO_A", "Corpo da tarefa A nº " + i);
        }

        for (int i = 1; i <= 10; i++) {
            enviarMensagem("PROCESSO_B", "Corpo da tarefa B nº " + i);
        }

    }

    public void enviarMensagem(String tipo, String conteudo) {
        MessageProperties props = new MessageProperties();
        props.setHeader("tipo_processo", tipo); // O header que o seu Listener lê

        Message message = new Message(conteudo.getBytes(), props);

        // Enviando para a fila principal (usando a constante que definimos na configuração)
        rabbitTemplate.send(RabbitConfig.FILA_PRINCIPAL, message);
    }
}
