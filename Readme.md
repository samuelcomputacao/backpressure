# POC: Backpressure

Este repositório contém a Prova de Conceito (POC) para implementação do **Backpressure**, gerenciando o processamento de execuções.

---

## ▶️ Executável standalone (recomendado para apresentações)

Para apresentar o funcionamento do mecanismo **não é preciso Docker, Java nem Node** na máquina de quem assiste: basta um navegador.

**Gerar o executável (uma única vez, numa máquina com Node 20+):**

```bash
./build.sh
```

O comando instala as dependências, roda os testes e gera o arquivo **`backpressure.html`** na raiz do repositório.

**Usar:**

1. Envie/copie o `backpressure.html` para a máquina do apresentador (e-mail, pendrive, WhatsApp...).
2. Abra com **duplo clique** — roda 100% offline via `file://`, sem servidor e sem internet.
3. Por padrão a simulação roda **0,5× mais lenta que o tempo real** para dar tempo de acompanhar cada mudança de estado dos processos. No cabeçalho, os botões **−** e **+** (ao lado de Pause/Start) mudam a velocidade em tempo real entre `0,5×`, `1×`, `2×` e `4×`; o **Reset** volta tudo (inclusive a velocidade) para `1×`. A velocidade inicial também pode vir da URL: `backpressure.html?velocidade=4` (padrão `0.5`).

Como funciona: o motor de backpressure (escalonador, buffer, round-robin, pool de execução e gráficos) foi portado para JavaScript e roda dentro do próprio navegador; a interface React é a mesma da versão Docker.

---

## 🛠️ Tecnologias Utilizadas

* **Front-end:** React (Vite) / Node.js
* **Back-end:** Java 21 / Spring Boot / Gradle
* **Banco de Dados:** H2 Database
* **Cache / In-Memory:** Redis
* **Mensageria:** RabbitMQ
* **Containerização:** Docker & Docker Compose
* **Executável standalone:** bundle single-file gerado por Vite (`vite-plugin-singlefile`)

## 📋 Pré-requisitos

Para **apresentar** usando o `backpressure.html`: nenhum — apenas um navegador (Chrome, Firefox ou Edge).

Para **desenvolver** o projeto localmente, você precisa ter instalado em sua máquina:

* [Docker](https://www.docker.com/products/docker-desktop/) (com Docker Compose ativo)
* [Git](https://git-scm.com/)
* [Node.js 20+](https://nodejs.org/) e [Yarn](https://yarnpkg.com/)

## 🚀 Como Executar o Projeto (versão Docker, para desenvolvimento)

**1. Clone o repositório:**
```bash
git clone https://github.com/samuelcomputacao/backpressure
cd backpressure
```

**2. Suba o ambiente com Docker Compose:**
```bash
docker compose up --build -d
```
(O parâmetro --build garante que o front-end e a API compilarão os artefatos atualizados no container).

### Comandos do executável standalone

```bash
./build.sh                      # gera ./backpressure.html
cd app-react && yarn test       # testes do motor de backpressure
cd app-react && yarn lint       # lint do front-end
```

## 🌐 Endereços e Serviços
Após a inicialização de todos os containers, os serviços estarão acessíveis nos seguintes endereços:

| Serviço | Endereço | Credenciais Padrão |
| --- | --- | --- |
| **Aplicação React (Front-end)** | [http://localhost:3000](http://localhost:3000) | N/A |
| **API Spring Boot (Back-end)** | [http://localhost:8080](http://localhost:8080) | N/A |
| **Painel do RabbitMQ** | [http://localhost:15672](http://localhost:15672) | Usuário: `guest` / Senha: `guest` |
| **Console Web do H2** | [http://localhost:8082](http://localhost:8082) | JDBC URL: `jdbc:h2:tcp://h2:1521/./monitor_db` |

## 🛠️ Comandos Úteis

- Acompanhar os logs de um container em tempo real(ex: api):

```bash
docker compose logs -f api
```

- Parar os containers:
```bash
docker compose down
```

- Resetar completamente o ambiente (containers, imagens e volumes de dados):
```bash
docker compose down -v --rmi all
```