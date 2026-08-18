package org.example.backpressure;

import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/backpressure")
public class Controller {
    
    private final BackPressureService backPressureService;

    @PostMapping("/adicionar")
    public ResponseEntity<Void> enfileiraProcesso(@RequestBody ProcessoDTO processoDTO){
        backPressureService.enfileiraProcesso(processoDTO);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/simulacao")
    public ResponseEntity<Void> realizaSimulacao(@RequestBody List<ProcessoDTO> processoDTOs){
        backPressureService.enfileiraProcessos(processoDTOs);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/configuracao")
    public ResponseEntity<Void> alteraConfiguracao(@RequestBody Configuracao configuracao){
        backPressureService.alteraConfiguracao(configuracao);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/status")
    public ResponseEntity<StatusDTO> status(){
        return ResponseEntity.ok(backPressureService.montaStatus());
    }

    @PostMapping("/pause")
    public ResponseEntity<StatusDTO> pause(){
        backPressureService.pause();
        return ResponseEntity.ok(backPressureService.montaStatus());
    }

    @PostMapping("/start")
    public ResponseEntity<StatusDTO> start(){
        backPressureService.start();
        return ResponseEntity.ok(backPressureService.montaStatus());
    }

    @PostMapping("/reset")
    public ResponseEntity<StatusDTO> reset(){
        backPressureService.reset();
        return ResponseEntity.ok(backPressureService.montaStatus());
    }

}
