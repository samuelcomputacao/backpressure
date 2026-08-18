# Estágio de build
FROM gradle:8.5-jdk21-alpine AS build

WORKDIR /app

# Copia os arquivos do Gradle primeiro (para cache de dependências)
COPY build.gradle settings.gradle ./
COPY gradle ./gradle
COPY gradlew ./

# Baixa as dependências (cache)
RUN gradle dependencies --no-daemon

# Copia o código fonte
COPY src ./src

# Build da aplicação
RUN gradle build --no-daemon -x test

# Estágio de execução
FROM openjdk:21-jdk-slim

WORKDIR /app

# Copia o JAR gerado do estágio de build
COPY --from=build /app/build/libs/*.jar app.jar

# Cria um usuário não-root para segurança
RUN addgroup --system --gid 1001 appuser && \
    adduser --system --uid 1001 --gid 1001 appuser

USER appuser

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]
ENTRYPOINT ["java", "-jar", "app.jar"]