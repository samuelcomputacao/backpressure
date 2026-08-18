package org.example;

import com.fasterxml.jackson.core.JsonProcessingException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.example.service.SemaphoreBackPressureService;
import org.example.service.SemaphoreRedisBackPressureService;
import org.springframework.amqp.core.Message;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.stereotype.Component;

import java.time.Duration;

@Component
@EnableAsync
@Slf4j
@RequiredArgsConstructor
public class ProcessoRunner {

    private final SemaphoreRedisBackPressureService backPressureService;

    @Async("defaultExec")
    public void executarLogicaProcesso(Message message, String chave) throws InterruptedException, JsonProcessingException {
        String conteudo = new String(message.getBody());
        log.info("Executando processo {}", conteudo);
        Thread.sleep(Duration.ofSeconds(20));
        backPressureService.liberaLock(chave, message.getMessageProperties().getHeader("x-id"));
    }
}
