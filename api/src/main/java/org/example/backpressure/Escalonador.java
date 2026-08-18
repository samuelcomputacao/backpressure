package org.example.backpressure;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.*;

@Slf4j
@Component
@RequiredArgsConstructor
public class Escalonador {


    private final BackPressureService backPressureService;
    private final SimpMessagingTemplate template;
    private final Configuracao configuracao;

    @Scheduled(fixedDelay = 500)
    public void backpressure() {
        if (!configuracao.isPaused()) {
            backPressureService.dispachaParaExecucao();
            backPressureService.realizaBuferizacao();
        }

    }

    //    @Scheduled(fixedDelay = 1000)
    public void status() {
        template.convertAndSend("/bp/status", backPressureService.montaStatus());
    }
}
