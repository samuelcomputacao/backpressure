package org.example.backpressure;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.task.SimpleAsyncTaskExecutor;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

import java.util.HashMap;
import java.util.concurrent.Executor;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.ThreadPoolExecutor;

@Slf4j
@EnableAsync
@EnableScheduling
@Configuration
public class Config {

    @Value("${tamanho-pool:50}")
    private Integer tamanhoPoll;

    @Bean
    public Configuracao configuracao(){
        return Configuracao.builder()
                .tamanhoPool(tamanhoPoll)
                .prioridades(new HashMap<>())
                .limites(new HashMap<>())
                .paused(false)
                .build();
    }
    @Bean(name = "poolDefault")
    public Executor poolDefault() {
        SimpleAsyncTaskExecutor executor = new SimpleAsyncTaskExecutor();

        // Configura o prefixo do nome das threads
        executor.setThreadNamePrefix("defaultExecExecutor-");

        // Define a Factory para criar Virtual Threads manualmente
        ThreadFactory factory = Thread.ofVirtual()
                .name("defaultExecExecutor-", 0)
                .factory();
        executor.setThreadFactory(factory);
        executor.setConcurrencyLimit(100);
        return executor;
    }

    @Bean(name = "poolExec")
    public Executor defaultExecutor() {
        ThreadPoolTaskExecutor executor = new ThreadPoolTaskExecutor();
        executor.setThreadNamePrefix("defaultExecExecutor-");
        executor.setCorePoolSize(tamanhoPoll);
        executor.setMaxPoolSize(tamanhoPoll);
        executor.setKeepAliveSeconds(30);
        executor.setAllowCoreThreadTimeOut(true);

        executor.setWaitForTasksToCompleteOnShutdown(true);
        executor.setAwaitTerminationSeconds(30);
        
        executor.setRejectedExecutionHandler((Runnable r, ThreadPoolExecutor exec) -> log.warn("Tarefa rejeitada no defaultExecExecutor {}", exec));
        executor.initialize();
        return executor;
    }

}
