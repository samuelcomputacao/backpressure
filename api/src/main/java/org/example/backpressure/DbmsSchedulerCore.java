package org.example.backpressure;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;

import java.util.Deque;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.*;
import java.util.stream.Collectors;

@Slf4j
@Component
@RequiredArgsConstructor
public class DbmsSchedulerCore {

    private final SimpMessagingTemplate template;

    @Async("poolExec")
    public void realizaExecucao(Processo processo, Runnable callback) {
        processo.setStatus(Status.EXECUTANDO);
        processo.run(() -> template.convertAndSend("/bp/update-prc", processo));
        processo.setStatus(Status.FINALIZADO);
        callback.run();
    }
}
