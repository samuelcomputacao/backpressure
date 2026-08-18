package org.example.backpressure;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.Executor;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class BackPressureService extends Waitable {

    private Map<String, Queue<Processo>> filas = new ConcurrentHashMap<>();
    private Map<String, Queue<Processo>> buffers = new ConcurrentHashMap<>();
    private Map<String, Boolean> buffered = new ConcurrentHashMap<>();
    private final DbmsSchedulerService dbmsSchedulerService;
    private final Configuracao configuracao;
    private final StringRedisTemplate redisTemplate;
    private final SimpMessagingTemplate template;
    private final Executor poolDefault;


    private final AtomicLong sequencia = new AtomicLong(1L);
    private static final String CACHE_INDICE = "CACHE_INDICE";

    public int calculaVagasDisponiveis() {
        int disponivel = (configuracao.getTamanhoPool() - dbmsSchedulerService.getPoolExecucaoSize());
        return Math.max(0, disponivel);
    }

    private boolean temProcessosNoBuffer() {
        return buffers.values().stream().anyMatch(p -> !p.isEmpty());
    }

    private Map<String, Long> getUsoAtual() {
        return dbmsSchedulerService.getUsoAtual();
    }

    private boolean podeEntrarEmExecucao(String tipo, Long usoAtualDoTipo) {
        int limiteConfig = configuracao.getLimites().getOrDefault(tipo, 100);
        if (limiteConfig == 0) return false;
        int limiteGlobal = (int) Math.floor(configuracao.getTamanhoPool() * (limiteConfig / 100.0));
        return usoAtualDoTipo < limiteGlobal;
    }

    public void enfileiraProcesso(ProcessoDTO processoDTO) {
        if (!"G".equals(processoDTO.tipo())) {
            ProcessoImpl processo = new ProcessoImpl();
            processo.setId(sequencia.getAndIncrement());
            processo.setStatus(Status.ENFILEIRADO);
            processo.setTipo(processoDTO.tipo());
            processo.setTempo(0);
            processo.setConfiguracao(configuracao);
            filas.computeIfAbsent(processoDTO.tipo(), k -> new ConcurrentLinkedQueue<>())
                    .add(processo);
            template.convertAndSend("/bp/add-prc", processo);
        } else {
            ProcessoG processo = new ProcessoG();
            processo.setId(sequencia.getAndIncrement());
            processo.setStatus(Status.ENFILEIRADO);
            processo.setTipo(processoDTO.tipo());
            processo.setTempo(0);

            processo.setSequencia(sequencia);
            processo.setDbmsSchedulerService(dbmsSchedulerService);
            processo.setTemplate(template);
            processo.setConfiguracao(configuracao);
            filas.computeIfAbsent(processoDTO.tipo(), k -> new ConcurrentLinkedQueue<>())
                    .add(processo);
            template.convertAndSend("/bp/add-prc", processo);
        }
    }

    private Map<String, List<Processo>> getProcessos() {
        // 1. Usamos um Set para garantir que processos repetidos entre
        // fila, buffer e pool sejam contados apenas uma vez.
        Set<Processo> listaUnica = new HashSet<>();

        // 2. Adicionar todos do Pool de Execução (Set direto)
        dbmsSchedulerService.getPoolExecucaoAgregado().values().forEach(listaUnica::addAll);

        // 3. Adicionar processos das Filas (Map de Filas)
        filas.values().forEach(listaUnica::addAll);

        // 4. Adicionar processos dos Buffers (Map de Filas)
        buffers.values().forEach(listaUnica::addAll);

        // 5. Retornar como uma lista única
        return listaUnica.stream().collect(Collectors.groupingBy(Processo::getTipo));
    }

    public StatusDTO montaStatus() {
        Map<String, List<Processo>> processos = getProcessos();
        StatusDTO statusDTO = new StatusDTO();
        statusDTO.setConfiguracao(configuracao);
        statusDTO.setProcessos(processos);
        return statusDTO;
    }

    private Processo getProcessoDoBuffer(String tipo) {
        return buffers.get(tipo).poll();
    }

    private Processo getProcessoDaFila(String tipo) {
        Queue<Processo> queue = filas.get(tipo);
        return queue != null ? queue.poll() : null;
    }

    private void adicionaProcessoAoBuffer(Processo processo) {
        processo.setStatus(Status.EM_BUFFER);
        buffers.computeIfAbsent(processo.getTipo(), k -> new ConcurrentLinkedQueue<>())
                .add(processo);
    }

    private boolean podeEntrarNoBuffer(String tipo) {
        return buffers.getOrDefault(tipo, new ArrayDeque<>()).size() < configuracao.getPrioridades().getOrDefault(tipo, 1) && !filas.get(tipo).isEmpty();
    }

    public void realizaBuferizacao() {
        List<String> tipos = filas.keySet().stream().sorted().toList();
        if (!tipos.isEmpty()) {
            for (String tipo : tipos) {
                if (!filas.get(tipo).isEmpty() && Boolean.FALSE.equals(buffered.getOrDefault(tipo, Boolean.FALSE))) {
                    while (podeEntrarNoBuffer(tipo)) {
                        Processo processo = getProcessoDaFila(tipo);
                        if (processo != null) {
                            adicionaProcessoAoBuffer(processo);
                            template.convertAndSend("/bp/update-prc", processo);
                            waitBP();
                        }
                    }
                    buffered.put(tipo, Boolean.TRUE);
                }
            }
        }
    }

    public void dispachaParaExecucao() {
        int vagasDisponiveis = calculaVagasDisponiveis();
        if (vagasDisponiveis > 0 && temProcessosNoBuffer()) {
            int ultimoIndice = Integer.parseInt(Optional.ofNullable(redisTemplate.opsForValue().get(CACHE_INDICE)).orElse("0"));
            List<String> tipos = buffers.keySet().stream().sorted().toList();
            for (int i = 0; i < vagasDisponiveis; i++) {
                // Tenta distribuir a vaga e atualiza o índice
                Integer novoIndice = tentaDistribuirVaga(tipos, ultimoIndice);
                if (novoIndice == null) break; // Nenhum processo pôde ser escalonado
                ultimoIndice = novoIndice;
//                waitBP();
            }
            redisTemplate.opsForValue().set(CACHE_INDICE, String.valueOf(ultimoIndice));
        }
    }

    private Integer tentaDistribuirVaga(List<String> tipos, int ultimoIndice) {
        int n = tipos.size();
        for (int i = 1; i <= n; i++) {
            int indiceAtual = (ultimoIndice + i) % n;
            String tipo = tipos.get(indiceAtual);
            Map<String, Long> usoAtual = getUsoAtual();
            if (buffers.get(tipo) != null && !buffers.get(tipo).isEmpty() && podeEntrarEmExecucao(tipo, usoAtual.getOrDefault(tipo, 0L))) {
                Processo processo = getProcessoDoBuffer(tipo);
                if (processo != null) {
                    dbmsSchedulerService.executaProcesso(processo);
                    boolean bufferVazio = buffers.get(tipo).isEmpty();
                    if (bufferVazio) {
                        buffered.put(tipo, Boolean.FALSE);
                    }
                    template.convertAndSend("/bp/update-prc", processo);
                    return bufferVazio ? indiceAtual : ultimoIndice;
                }
            }

        }
        return null;
    }

    @Async("poolDefault")
    public void enfileiraProcessos(List<ProcessoDTO> processoDTOs) {
        processoDTOs.forEach(this::enfileiraProcesso);
    }

    public void alteraConfiguracao(Configuracao configuracaoDto) {
        configuracao.setTamanhoPool(configuracaoDto.getTamanhoPool());
        configuracao.setPrioridades(configuracaoDto.getPrioridades());
        configuracao.setLimites(configuracaoDto.getLimites());
    }

    public void pause() {
        configuracao.setPaused(true);
    }

    public void start() {
        configuracao.setPaused(false);
    }

    public void reset() {
        filas = new ConcurrentHashMap<>();
        buffers = new ConcurrentHashMap<>();
        buffered = new ConcurrentHashMap<>();
        dbmsSchedulerService.reset();
        configuracao.setPrioridades(new HashMap<>());
        configuracao.setLimites(new HashMap<>());
        configuracao.setPaused(false);
        redisTemplate.opsForValue().set(CACHE_INDICE, String.valueOf(0));
    }
}
