package org.example.backpressure;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "consumo_pool")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ConsumoPool {
    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private Long id;

    private LocalDateTime timestamp;
    private String tipo;
    private Status status;
    private Long quantidade;
    
}
