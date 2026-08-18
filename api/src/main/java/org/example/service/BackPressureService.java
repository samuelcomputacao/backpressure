package org.example.service;

public interface BackPressureService {

    boolean obterLock(String chave, String messageId);

    void liberaLock(String chave, String messageId);

}
