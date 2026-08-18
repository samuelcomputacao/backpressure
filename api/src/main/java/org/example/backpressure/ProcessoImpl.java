package org.example.backpressure;

import lombok.Setter;

public class ProcessoImpl extends Processo {

    @Override
    public void run(Runnable feedback) {
        int TEMPO_MAXIMO_FAKE = 30;
        while (tempo <= TEMPO_MAXIMO_FAKE) {
            if (Thread.interrupted()) return;
            try {
                Thread.sleep(1000);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return;
            }
            if(!getConfiguracao().isPaused()) {
                setTempo(tempo + 1);
                feedback.run();
            }
        }
    }
}
