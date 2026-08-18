package org.example.config;

import org.redisson.Redisson;
import org.redisson.api.RedissonClient;
import org.redisson.config.Config;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RedissonConfig {
//    @Bean
//    public RedissonClient redisson() {
//        Configuracao config = new Configuracao();
//        config.useSingleServer()
//                .setAddress("redis://127.0.0.1:6379")
//                .setPassword("");
//
//        return Redisson.create(config);
//    }
}