package org.example.backpressure;

import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executor;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class DbmsSchedulerService {

    private Set<Processo> poolExecucao = ConcurrentHashMap.newKeySet();
    private final DbmsSchedulerCore dbmsSchedulerCore;
    private final SimpMessagingTemplate template;
    private final Configuracao configuracao;

    private final Executor poolExec;
    private final ConsumoRepository repository;

    public void executaProcesso(Processo processo) {
        poolExecucao.add(processo);
        processo.setStatus(Status.AGENDADO);
        try {
            dbmsSchedulerCore.realizaExecucao(processo, () -> {
                poolExecucao.remove(processo);
                template.convertAndSend("/bp/remove-prc", processo);
            });
        } catch (Exception e) {
            log.error("Erro ao executar processo {}", processo.getId(), e);
        }
    }

    @Scheduled(fixedDelay = 1000, initialDelay = 500)
    @Transactional
    public void armazenaConsumoPool() {
        if (configuracao.isPaused()) return;
        LocalDateTime agora = LocalDateTime.now();

        Map<String, Map<Status, Long>> agrupado = poolExecucao.stream()
                .collect(Collectors.groupingBy(
                        Processo::getTipo,
                        Collectors.groupingBy(Processo::getStatus, Collectors.counting())
                ));

        List<ConsumoPool> paraSalvar = new ArrayList<>();
        agrupado.forEach((tipo, statusMap) -> {
            statusMap.forEach((status, qtd) -> {
                ConsumoPool consumoPool = ConsumoPool.builder()
                        .timestamp(agora)
                        .tipo(tipo)
                        .status(status)
                        .quantidade(qtd)
                        .build();
                paraSalvar.add(consumoPool);
            });
        });

        if (!paraSalvar.isEmpty()) {
            repository.saveAll(paraSalvar);
        } else {
            repository.save(ConsumoPool.builder().timestamp(agora).quantidade(0L).build());
        }
    }

    @Scheduled(fixedDelay = 1000, initialDelay = 1000)
    public void sendConsumoPool() {
        if (configuracao.isPaused()) return;
        LocalDateTime doisMinutosAtras = LocalDateTime.now().minusMinutes(2);
        template.convertAndSend("/bp/data-prc", repository.findByTimestampGreaterThanEqualOrderByTimestamp(doisMinutosAtras));
    }

    public Map<String, Long> getUsoAtual() {
        return poolExecucao.stream().collect(Collectors.groupingBy(Processo::getTipo, Collectors.counting()));
    }

    public int getPoolExecucaoSize() {
        return Math.toIntExact(poolExecucao.stream().filter(p -> !"G1".equals(p.getTipo())).count());
    }

    public Map<String, List<Processo>> getPoolExecucaoAgregado() {
        return poolExecucao.stream().collect(Collectors.groupingBy(Processo::getTipo));
    }

    @Transactional
    public void reset() {
        this.poolExecucao = ConcurrentHashMap.newKeySet();
        this.resetPoll();
        repository.deleteByTimestampBefore(LocalDateTime.now());
    }

    private void resetPoll() {
        ThreadPoolTaskExecutor pool = (ThreadPoolTaskExecutor) poolExec;

        // Tenta parar as tarefas que estão esperando e interromper as que estão rodando
        pool.getThreadPoolExecutor().shutdownNow();

        // Reinicializa se precisar usar o bean novamente (opcional)
        pool.initialize();
    }
}
