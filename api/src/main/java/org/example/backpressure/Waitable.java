package org.example.backpressure;

import lombok.extern.slf4j.Slf4j;

import java.time.Duration;

@Slf4j
public class Waitable {

    protected void waitBP(){
        try {
            Thread.sleep(Duration.ofMillis(200));
        } catch (InterruptedException e) {
            log.warn("Interrupted");
        }
    }
}
