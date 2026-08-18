package org.example.listener;


import com.fasterxml.jackson.core.JsonProcessingException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.ProcessoRunner;
import org.example.config.RabbitConfig;
import org.example.service.SemaphoreBackPressureService;
import org.example.service.SemaphoreRedisBackPressureService;
import org.springframework.amqp.core.Message;
import org.springframework.amqp.core.MessageProperties;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

@Component
@Slf4j
@RequiredArgsConstructor
public class Listener {

//    private final RedisBackPressureService backPressureService;

//    private final SemaphoreBackPressureService backPressureService;

    private final SemaphoreRedisBackPressureService backPressureService;

    private final RabbitTemplate rabbitTemplate;

    private final ProcessoRunner processoRunner;

    @Value("${base-delay}")
    private  int baseDelay;

    @Value("${max-delay}")
    private  int maxDelay;

    @RabbitListener(queues = RabbitConfig.FILA_PRINCIPAL, concurrency = "10")
    public void onMessage(Message message, @Header("x-id") String id) throws InterruptedException, JsonProcessingException {
        String tipoProcesso = (String) message.getMessageProperties().getHeaders().get("tipo_processo");
        String chaveRedis = "backpressure:processo:" + tipoProcesso;

        if (backPressureService.obterLock(chaveRedis, id)) {
            processoRunner.executarLogicaProcesso(message, chaveRedis);

        } else {

            long retryCount = obterQuantidadeDeRetentativas(message);

            long proximoDelay = (long) (baseDelay * Math.pow(2, retryCount));
            proximoDelay = Math.min(proximoDelay, maxDelay);

            log.info("Retry: {}: Delay: {}", retryCount, proximoDelay);

            MessageProperties properties = message.getMessageProperties();
            properties.setExpiration(String.valueOf(proximoDelay));

            String conteudo = new String(message.getBody()) + " ->  espera";
            Message nMessage =new Message(conteudo.getBytes(), properties);
            rabbitTemplate.send(RabbitConfig.FILA_ESPERA, nMessage);
        }
    }

    private long obterQuantidadeDeRetentativas(Message message) {
        List<Map<String, Object>> xDeath = (List<Map<String, Object>>) message.getMessageProperties().getHeaders().get("x-death");
        if (xDeath != null && !xDeath.isEmpty()) {
            // O RabbitMQ incrementa o contador no cabeçalho x-death
            return (Long) xDeath.getFirst().get("count");
        }
        return 0;
    }
}
