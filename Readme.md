# POC: Backpressure

Este repositório contém a Prova de Conceito (POC) para implementação do **Backpressure**, gerenciando o processamento de execuções.

---

## 🛠️ Tecnologias Utilizadas

* **Front-end:** React (Vite) / Node.js
* **Back-end:** Java 21 / Spring Boot / Gradle
* **Banco de Dados:** H2 Database
* **Cache / In-Memory:** Redis
* **Mensageria:** RabbitMQ
* **Containerização:** Docker & Docker Compose

## 📋 Pré-requisitos

Para executar o projeto localmente, você precisa ter instalado em sua máquina apenas:

* [Docker](https://www.docker.com/products/docker-desktop/) (com Docker Compose ativo)
* [Git](https://git-scm.com/)


## 🚀 Como Executar o Projeto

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