package org.example.service;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.util.Set;

@Service
@RequiredArgsConstructor
public class RedisBackPressureService implements BackPressureService{

    private final StringRedisTemplate redisTemplate;

    @Value("${rate-limit}")
    private int MAX_SLOTS;

    /**
     * Tenta reservar um slot no Set.
     * @param messageId Identificador único da mensagem (ex: UUID ou ID do RabbitMQ)
     * @return true se foi adicionado, false se o limite foi atingido
     */
    @Override
    public boolean obterLock(String chave, String messageId) {
        Long currentSize = redisTemplate.opsForSet().size(chave);
        if (currentSize != null && currentSize < MAX_SLOTS) {
            Long added = redisTemplate.opsForSet().add(chave, messageId);
            return added != null && added > 0;
        }
        return false;
    }

    /**
     * Remove o ID do Set, liberando espaço para novas mensagens.
     * @param messageId Identificador único que terminou o processamento
     */
    @Override
    public void liberaLock(String chave, String messageId) {
        redisTemplate.opsForSet().remove(chave, messageId);
    }

    /**
     * Retorna a lista de IDs que estão "travados" ou em processamento agora.
     * Útil para monitoramento.
     */
    public Set<String> listarMensagensAtivas(String chave) {
        return redisTemplate.opsForSet().members(chave);
    }
}
