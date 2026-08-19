package org.example.backpressure;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface ConsumoRepository extends JpaRepository<ConsumoPool, Long> {

    // Busca dados recentes para o gráfico
    List<ConsumoPool> findByTimestampAfter(LocalDateTime tempo);

    List<ConsumoPool> findByTimestampGreaterThanEqualOrderByTimestamp(LocalDateTime inicio);

    // Método para limpeza de dados antigos (Manutenção)
    void deleteByTimestampBefore(LocalDateTime tempo);
}
