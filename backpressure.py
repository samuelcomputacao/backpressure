import threading
import time
import random
from flask import Flask, render_template, jsonify, request
from collections import deque, defaultdict
from flask_cors import CORS  # Importe isso

app = Flask(__name__)
CORS(app)


def calculaLimitePorTipo(disponivel):
    return int(disponivel * 50 / 100)


log = "log.txt"

# Configurações
LIMITE_POOL = 300
fila_banco_dados = []  # Simula a tabela do banco
processos_executando = []
lock = threading.Lock()
ultimo_indice_tipo = 0
TIPOS_ESTATICOS = []
PRIORIDADE_TIPOS = {"B": 2}

ordemEntrada = []

prioridadesAtuais = {
    t: PRIORIDADE_TIPOS[t] if t in PRIORIDADE_TIPOS.keys() else 1
    for t in TIPOS_ESTATICOS
}


class Processo:
    def __init__(self, id_tipo):
        self.id = random.randint(1000, 9999)
        self.id_tipo = id_tipo
        self.tempo_restante = random.randint(20, 50)
        self.status = "ENFILEIRADO"


# --- MÓDULO DE RECEBIMENTO (Simulando RabbitMQ) ---
def simular_chegada_mensagens():
    while True:
        novo_p = Processo(random.choice(TIPOS_ESTATICOS))
        with lock:
            fila_banco_dados.append(novo_p)
        time.sleep(0.5)  # Chega um novo processo a cada 0.5s


def resetPrioridadeAtual(tipo):
    global prioridadesAtuais
    prioridadesAtuais[tipo] = (
        PRIORIDADE_TIPOS[tipo] if tipo in PRIORIDADE_TIPOS.keys() else 1
    )


# --- MÓDULO DE ESCALONAMENTO (Round-Robin + Backpressure) ---
def escalonador_backpressure():
    global ultimo_indice_tipo
    global prioridadesAtuais
    global ordemEntrada
    arquivoLog = open(log, "w")
    while True:
        with lock:
            vagas_disponiveis = calculaLimitePorTipo(
                LIMITE_POOL - len(processos_executando)
            )
            if vagas_disponiveis > 0 and fila_banco_dados:
                # 1. Mapeia o que temos na fila agora
                por_tipo = defaultdict(deque)
                for p in fila_banco_dados:
                    por_tipo[p.id_tipo].append(p)

                # 2. Mapeia ocupação atual do pool para respeitar cotas
                uso_atual = defaultdict(int)
                for p in processos_executando:
                    uso_atual[p.id_tipo] += 1

                # Tentaremos preencher as vagas disponíveis
                for _ in range(vagas_disponiveis):
                    processo_alocado_nesta_iteracao = False
                    # Fazemos um giro completo nos tipos a partir de onde paramos
                    for _ in range(len(TIPOS_ESTATICOS)):

                        # Calcula o próximo índice de forma circular
                        idx_atual = (ultimo_indice_tipo + 1) % len(TIPOS_ESTATICOS)
                        tipo_da_vez = TIPOS_ESTATICOS[idx_atual - 1]

                        if por_tipo[tipo_da_vez] and uso_atual[
                            tipo_da_vez
                        ] < calculaLimitePorTipo(LIMITE_POOL):
                            #     cotaMaxPorTipo + uso_atual[tipo_da_vez]
                            #     <= calculaLimitePorTipo(LIMITE_POOL)
                            # ):

                            # TIRA DA FILA
                            p = por_tipo[tipo_da_vez].popleft()
                            fila_banco_dados.remove(p)

                            # COLOCA NO POOL
                            p.status = "EXECUTANDO"
                            processos_executando.append(p)
                            uso_atual[tipo_da_vez] += 1

                            # Dispara a thread de execução
                            threading.Thread(
                                target=executar_processo, args=(p,), daemon=True
                            ).start()
                            ordemEntrada.append(tipo_da_vez)

                            prioridadesAtuais[tipo_da_vez] -= 1
                            arquivoLog.write(tipo_da_vez + "\n")
                            arquivoLog.flush()
                            if prioridadesAtuais[tipo_da_vez] == 0:
                                # ATUALIZA O PONTEIRO: "Eu parei aqui"
                                ultimo_indice_tipo = idx_atual
                                resetPrioridadeAtual(tipo_da_vez)
                            processo_alocado_nesta_iteracao = True
                            break  # Sai do loop de tipos para buscar o próximo processo da vaga

                        else:
                            # Se não puder alocar este tipo, apenas avança o ponteiro para tentar o próximo no próximo ciclo de busca
                            ultimo_indice_tipo = idx_atual
                            resetPrioridadeAtual(tipo_da_vez)

                    # Se deu um giro completo e ninguém pôde ser alocado, interrompe para não travar em loop infinito
                    if not processo_alocado_nesta_iteracao:
                        break

                arquivoLog.write("------\n")
                arquivoLog.flush()
        time.sleep(1)


def executar_processo(processo):
    while processo.tempo_restante > 0:
        time.sleep(1)
        processo.tempo_restante -= 1

    with lock:
        processos_executando.remove(processo)


# --- ROTAS WEB ---
@app.route("/")
def index():
    return render_template("index.html")


@app.route("/adicionar", methods=["POST"])
def adicionar_processo():
    dados = request.json
    tipo = dados.get("tipo")

    if tipo not in TIPOS_ESTATICOS:
        TIPOS_ESTATICOS.append(tipo)
        resetPrioridadeAtual(tipo)

    novo_p = Processo(tipo)
    with lock:
        fila_banco_dados.append(novo_p)
    return jsonify({"sucesso": True, "id": novo_p.id})


@app.route("/status")
def status():
    with lock:
        # Agrupa Fila
        fila_agrupada = {}
        for p in fila_banco_dados:
            if not p.id_tipo in fila_agrupada.keys():
                fila_agrupada[p.id_tipo] = []
            fila_agrupada[p.id_tipo].append(p.__dict__)

        # Agrupa Executando
        exec_agrupado = {}
        for p in processos_executando:
            if not p.id_tipo in exec_agrupado.keys():
                exec_agrupado[p.id_tipo] = []
            exec_agrupado[p.id_tipo].append(p.__dict__)
        return jsonify(
            {
                "fila": fila_agrupada,
                "executando": exec_agrupado,
                "total_f": len(fila_banco_dados),
                "total_p": len(processos_executando),
                "pool": LIMITE_POOL,
                "tipos": sorted(list(fila_agrupada.keys() | exec_agrupado.keys())),
                "ordem_entrada": ordemEntrada[-15:],
            }
        )


if __name__ == "__main__":
    # Inicia as threads de suporte
    # threading.Thread(target=simular_chegada_mensagens, daemon=True).start()
    threading.Thread(target=escalonador_backpressure, daemon=True).start()
    app.run(debug=False, port=5000)
