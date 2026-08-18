package org.example.controller;

import lombok.RequiredArgsConstructor;
import org.example.config.RabbitConfig;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/enfileira")
public class TestController {

    private final RabbitTemplate rabbitTemplate;

    @PostMapping("/tipo/{tipo}")
    public void enfileira(@PathVariable String tipo, @RequestBody String body){
        enviarMensagem(tipo, "%s %s".formatted(tipo, body));
    }

    public void enviarMensagem(String tipo, String conteudo) {
        MessageProperties props = new MessageProperties();
        props.setHeader("tipo_processo", tipo); // O header que o seu Listener lê
        props.setHeader("x-id", UUID.randomUUID().toString());

        Message message = new Message(conteudo.getBytes(), props);

        // Enviando para a fila principal (usando a constante que definimos na configuração)
        rabbitTemplate.send(RabbitConfig.FILA_PRINCIPAL, message);
    }

}
