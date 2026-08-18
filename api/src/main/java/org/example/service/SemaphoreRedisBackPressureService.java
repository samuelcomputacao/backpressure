package org.example.service;

import lombok.RequiredArgsConstructor;
import org.redisson.api.RSemaphore;
import org.redisson.api.RedissonClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;

@Service
@RequiredArgsConstructor
public class SemaphoreRedisBackPressureService implements BackPressureService{

    private final RedissonClient redisson;

    @Value("${rate-limit}")
    private int rateLimit;

    /**
     * Tenta reservar um slot no Set.
     * @param messageId Identificador único da mensagem (ex: UUID ou ID do RabbitMQ)
     * @return true se foi adicionado, false se o limite foi atingido
     */
    @Override
    public boolean obterLock(String chave, String messageId) {
        RSemaphore semaphore = redisson.getSemaphore(chave);
        semaphore.trySetPermits(rateLimit);
        try {
            return semaphore.tryAcquire(1, TimeUnit.SECONDS);
        } catch (Exception e) {
            Thread.currentThread().interrupt();
            return false;
        }
    }

    /**
     * Remove o ID do Set, liberando espaço para novas mensagens.
     * @param messageId Identificador único que terminou o processamento
     */
    @Override
    public void liberaLock(String chave, String messageId) {
        RSemaphore semaphore = redisson.getSemaphore(chave);
        if (semaphore != null) {
            semaphore.release();
        }
    }

}
