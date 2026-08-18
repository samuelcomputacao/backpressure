package org.example.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;

@Service
@RequiredArgsConstructor
public class SemaphoreBackPressureService implements BackPressureService{

    private final ConcurrentHashMap<String, Semaphore> semaphoreMap = new ConcurrentHashMap<>();

    @Value("${rate-limit}")
    private int rateLimit;

    /**
     * Tenta reservar um slot no Set.
     * @param messageId Identificador único da mensagem (ex: UUID ou ID do RabbitMQ)
     * @return true se foi adicionado, false se o limite foi atingido
     */
    @Override
    public boolean obterLock(String chave, String messageId) {
        Semaphore semaphore = semaphoreMap.computeIfAbsent(
                chave,
                k -> new Semaphore(rateLimit)
        );
        return semaphore.tryAcquire();
    }

    /**
     * Remove o ID do Set, liberando espaço para novas mensagens.
     * @param messageId Identificador único que terminou o processamento
     */
    @Override
    public void liberaLock(String chave, String messageId) {
        Semaphore semaphore = semaphoreMap.get(chave);
        if (semaphore != null) {
            semaphore.release();
        }
    }

}
