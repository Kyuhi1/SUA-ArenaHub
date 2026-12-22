# Build stage
FROM maven:3.9.14-eclipse-temurin-17 AS build
WORKDIR /app

COPY pom.xml .
RUN mvn -B -ntp dependency:go-offline

COPY src ./src
RUN mvn -B -ntp -DskipTests package

# Run stage
# Liberica JRE 17 na Alpine: majhna slika, podpira amd64 in arm64 (Apple Silicon)
FROM bellsoft/liberica-openjre-alpine:17 AS run
WORKDIR /app

COPY --from=build --chown=10001:10001 /app/target/*.jar /app/app.jar

USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
