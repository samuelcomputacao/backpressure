#!/bin/bash
     curl -s -X POST http://127.0.0.1:8080/mvp/backpressure/adicionar \
          -H "Content-Type: application/json" \
          -d "{\"tipo\":\"A\"}"

               curl -s -X POST http://127.0.0.1:8080/mvp/backpressure/adicionar \
          -H "Content-Type: application/json" \
          -d "{\"tipo\":\"B\"}"

for i in {1..500}; do
     
     # Executa o POST
 curl -s -X POST http://127.0.0.1:8080/mvp/backpressure/adicionar \
          -H "Content-Type: application/json" \
          -d "{\"tipo\":\"B\"}"

done

types=(C D E F G)

for i in {1..500}; do
     # Seleciona um item aleatório do array
     tipo="${types[$RANDOM % ${#types[@]}]}"
     
     # Executa o POST
     curl -s -X POST http://127.0.0.1:8080/mvp/backpressure/adicionar \
          -H "Content-Type: application/json" \
          -d "{\"tipo\":\"$tipo\"}"

done


