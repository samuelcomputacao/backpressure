# Estágio de build
FROM gradle:8.5-jdk21-alpine AS build

WORKDIR /app

# Copia os arquivos do Gradle primeiro para otimizar o cache de camadas
COPY build.gradle settings.gradle ./
COPY gradle ./gradle
COPY gradlew ./

RUN chmod +x gradlew

# Baixa as dependências sem compilar
RUN ./gradlew dependencies --no-daemon

# Copia o código-fonte
COPY src ./src

# Build da aplicação ignorando testes unitários
RUN ./gradlew bootJar --no-daemon -x test

# Estágio de execução
FROM eclipse-temurin:21-jre-alpine

WORKDIR /app

# Cria o usuário não-root ANTES de copiar os arquivos
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# Copia o JAR do estágio de build ajustando a propriedade (chown)
COPY --from=build /app/build/libs/*[!-plain].jar app.jar
RUN chown appuser:appgroup app.jar

# Define o usuário não-root para execução
USER appuser

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]