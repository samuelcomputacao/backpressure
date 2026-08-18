package org.example.backpressure;

import lombok.Setter;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

@Slf4j
@Setter
public class ProcessoG extends Processo{

    private DbmsSchedulerService dbmsSchedulerService;
    private AtomicLong sequencia;
    private SimpMessagingTemplate template;
    
    @Override
    public void run(Runnable feedback) {
        Set<Processo> processos = new HashSet<>();
        try {
            Thread.sleep(10000);
        } catch (InterruptedException e) {
            log.warn("InterruptedException");
        }
        for(int i  =0; i < 30; i++){
            if (Thread.interrupted()) return;
            ProcessoImpl processo = new ProcessoImpl();
            processo.setId(sequencia.getAndIncrement());
            processo.setStatus(Status.AGENDADO);
            processo.setTipo("G1");
            processo.setTempo(0);
            processo.setConfiguracao(getConfiguracao());
            dbmsSchedulerService.executaProcesso(processo);
            processos.add(processo);
            template.convertAndSend("/bp/add-prc", processo);
        }

        while(processos.stream().anyMatch(p -> Status.EXECUTANDO.equals(p.getStatus()) || Status.AGENDADO.equals(p.getStatus()))){
            if (Thread.interrupted()) return;
            try {
                Thread.sleep(1000);
                if(!getConfiguracao().isPaused()) {
                    setTempo(tempo + 1);
                    feedback.run();
                }
            } catch (InterruptedException e) {
                log.warn("Interrupted");
            }
        }
    }
}
