# Priključitev storitve: Status Monitor in beleženje

Navodila za Patrika (Java) in Tilna (Python): kako tvoji storitvi začneta pošiljati heartbeate v oblak in loge v skupni RabbitMQ. Koda spodaj je preizkušena na Team Service in Match Service. Zagon celotnega sistema je opisan v [korenskem README](../README.md).

## Kaj naredi vsak član

| # | Naloga | Patrik, Tilen |
|---|---|---|
| 1 | svoj Status Monitor v oblaku | razviješ in objaviš svojega |
| 2 | naslovi `HEARTBEAT_URL_*` | svoj naslov pošlješ ekipi, vse tri vpišeš v korenski `.env` |
| 3 | compose | storitvama dodaš okoljske spremenljivke |
| 4 | heartbeati in logi | storitvama dodaš kodo |

## 1. Svoj Status Monitor

Vsak član razvije svojega v poljubnem ogrodju in ga objavi v oblaku s svojo bazo. Da lahko vse storitve pošiljajo vsem, mora sprejeti enak zahtevek:

```http
POST <HEARTBEAT_URL>
Content-Type: application/json

{ "imeStoritve": "MatchService", "status": "UP", "odzivniCasMs": 42 }
```

Poleg tega potrebuje Swagger in tri klice GET: status vseh storitev, podrobnosti ene in zgodovina ene. Za zgled sta [koda in postopek namestitve na Render](../03-StoritveKuhar/04-StatusMonitor/README.md).

## 2. Naslovi v korenskem `.env`

Iz korena repozitorija (če `.env` že obstaja, vanj samo dodaj spremenljivke):

```bash
cp .env.example .env
```

| Spremenljivka | Vrednost |
|---|---|
| `HEARTBEAT_URL_KUHAR` | `https://sua-arenahub.onrender.com/heartbeat` (že vpisano) |
| `HEARTBEAT_URL_BEVC` | cel naslov POST klica Patrikove storitve |
| `HEARTBEAT_URL_BRUNEC` | cel naslov POST klica Tilnove storitve |

Prazna vrednost pomeni, da se tja ne pošilja. Korenski `.env` velja za compose datoteke vseh članov.

## 3. Compose

V svoj `docker-compose.yml` pri **obeh** storitvah pod `environment` dodaj:

```yaml
      HEARTBEAT_URL_KUHAR: ${HEARTBEAT_URL_KUHAR:-}
      HEARTBEAT_URL_BEVC: ${HEARTBEAT_URL_BEVC:-}
      HEARTBEAT_URL_BRUNEC: ${HEARTBEAT_URL_BRUNEC:-}
```

Patrik še (`player-auth-service` zdaj nima razdelka `environment`, zato ga ustvari):

```yaml
      SPRING_RABBITMQ_HOST: rabbitmq
      SPRING_RABBITMQ_USERNAME: arenahub
      SPRING_RABBITMQ_PASSWORD: arenahub
```

RabbitMQ je že v korenskem `docker-compose.yml`, svojega ne dodajaj. Prav tako ne dodajaj `depends_on: rabbitmq`: posrednik ni v tvoji compose datoteki, koda pa ob izpadu sama poskuša znova.

## 4. Koda

Imena storitev v logih in heartbeatih: `PlayerAuthService`, `TeamService`, `MatchService`, `RatingService`.

### Python (Match, Rating)

1. V `requirements.txt` dodaj `pika==1.3.2`.
2. Ustvari `app/monitoring.py` (v Rating Service spremeni `APPLICATION`):

<details>
<summary>app/monitoring.py</summary>

```python
import json
import os
import queue
import threading
import time
import uuid
from datetime import datetime, timezone

import httpx
import pika

APPLICATION = "MatchService"  # v Rating Service: "RatingService"
RABBITMQ_URL = os.getenv("RABBITMQ_URL", "amqp://arenahub:arenahub@rabbitmq:5672/%2F")
HEARTBEAT_URLS = [
    os.getenv("HEARTBEAT_URL_KUHAR"),
    os.getenv("HEARTBEAT_URL_BEVC"),
    os.getenv("HEARTBEAT_URL_BRUNEC"),
]

logs = queue.Queue()  # logi, ki čakajo na pošiljanje v RabbitMQ


async def log_requests(request, call_next):
    """Zabeleži vsako zahtevo skupaj z njenim correlation ID."""
    if request.url.path == "/health":
        return await call_next(request)

    correlation_id = request.headers.get("X-Correlation-ID") or str(uuid.uuid4())
    start = time.time()
    response = await call_next(request)
    duration = int((time.time() - start) * 1000)

    level = "INFO"
    if response.status_code >= 400:
        level = "WARN"
    if response.status_code >= 500:
        level = "ERROR"

    log = {
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%fZ"),
        "level": level,
        "url": str(request.url),
        "correlationId": correlation_id,
        "application": APPLICATION,
        "message": f"{request.method} → {response.status_code} ({duration} ms)",
    }
    print(f"{log['timestamp']} {level} {log['url']} Correlation: {correlation_id} [{APPLICATION}] - {log['message']}", flush=True)
    logs.put(log)
    return response


def send_logs():
    """Loge iz čakalne vrste pošilja v RabbitMQ; ob izpadu poskusi znova."""
    while True:
        log = logs.get()
        try:
            connection = pika.BlockingConnection(pika.URLParameters(RABBITMQ_URL))
            channel = connection.channel()
            channel.exchange_declare("arenahub.logs", exchange_type="fanout", durable=True)
            channel.basic_publish("arenahub.logs", "", json.dumps(log).encode(), pika.BasicProperties(delivery_mode=2))
            connection.close()
        except Exception as e:
            print(f"RabbitMQ ni dosegljiv: {e}", flush=True)
            logs.put(log)
            time.sleep(5)


def send_heartbeats():
    """Vsakih 30 s preveri svoj /health in stanje javi v oblak."""
    while True:
        time.sleep(30)
        start = time.time()
        try:
            response = httpx.get("http://localhost:8000/health", timeout=10)
            status = "UP" if response.status_code == 200 else "DOWN"
        except httpx.HTTPError:
            status = "DOWN"
        duration = int((time.time() - start) * 1000)

        for url in HEARTBEAT_URLS:
            if not url:
                continue
            try:
                body = {"imeStoritve": APPLICATION, "status": status, "odzivniCasMs": duration}
                httpx.post(url, json=body, timeout=10).raise_for_status()
            except httpx.HTTPError as e:
                print(f"Heartbeat ni poslan na {url}: {e}", flush=True)


def start_monitoring():
    threading.Thread(target=send_logs, daemon=True).start()
    threading.Thread(target=send_heartbeats, daemon=True).start()
```
</details>

3. V `app/main.py` dodaj tri vrstice:

```python
from .monitoring import log_requests, start_monitoring

async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    seed()
    start_monitoring()                      # novo
    yield

app = FastAPI(...)
app.middleware("http")(log_requests)        # novo, takoj za app = FastAPI(...)
```

### Java (Player & Auth, Team)

1. V `pom.xml` dodaj odvisnost. V Spring Boot 4.2 je to `starter-rabbitmq`, ne `starter-amqp`:

```xml
<dependency>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-rabbitmq</artifactId>
</dependency>
```

2. Razredu `Application` dodaj anotacijo `@EnableScheduling` (`org.springframework.scheduling.annotation.EnableScheduling`).
3. Ustvari paket `monitoring` s tremi razredi. V Player & Auth spremeni `package` in `APPLICATION`:

<details>
<summary>HeartbeatSender.java</summary>

```java
package si.feri.arenahub.teamservice.monitoring;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

import java.util.Map;

// Vsakih 30 s preveri, ali se storitev odziva, in stanje javi v oblak.
@Component
public class HeartbeatSender {

    private static final String APPLICATION = "TeamService"; // v Player & Auth: "PlayerAuthService"

    private final RestClient http;

    @Value("${HEARTBEAT_URL_KUHAR:}")
    private String urlKuhar;
    @Value("${HEARTBEAT_URL_BEVC:}")
    private String urlBevc;
    @Value("${HEARTBEAT_URL_BRUNEC:}")
    private String urlBrunec;

    public HeartbeatSender() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(10000);
        factory.setReadTimeout(10000);
        http = RestClient.builder().requestFactory(factory).build();
    }

    @Scheduled(initialDelay = 30000, fixedDelay = 30000)
    public void sendHeartbeats() {
        long start = System.currentTimeMillis();
        String status = "UP";
        try {
            http.get().uri("http://localhost:8080/v3/api-docs").retrieve().toBodilessEntity();
        } catch (Exception e) {
            status = "DOWN";
        }
        long duration = System.currentTimeMillis() - start;

        send(urlKuhar, status, duration);
        send(urlBevc, status, duration);
        send(urlBrunec, status, duration);
    }

    private void send(String url, String status, long duration) {
        if (url.isEmpty()) {
            return;
        }
        try {
            Map<String, Object> body = Map.of("imeStoritve", APPLICATION, "status", status, "odzivniCasMs", duration);
            http.post().uri(url).body(body).retrieve().toBodilessEntity();
        } catch (Exception e) {
            System.out.println("Heartbeat ni poslan na " + url + ": " + e.getMessage());
        }
    }
}
```
</details>

<details>
<summary>LogSender.java</summary>

```java
package si.feri.arenahub.teamservice.monitoring;

import org.springframework.amqp.core.FanoutExchange;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;

import java.util.Map;
import java.util.concurrent.ConcurrentLinkedQueue;

// Vsako sekundo pošlje čakajoče loge v RabbitMQ; ob izpadu ostanejo v čakalni vrsti.
@Component
public class LogSender {

    private final ConcurrentLinkedQueue<Map<String, String>> logs = new ConcurrentLinkedQueue<>();
    private final RabbitTemplate rabbit;
    private final ObjectMapper json;

    public LogSender(RabbitTemplate rabbit, ObjectMapper json) {
        this.rabbit = rabbit;
        this.json = json;
    }

    public void add(Map<String, String> log) {
        logs.add(log);
    }

    @Scheduled(fixedDelay = 1000)
    public void sendLogs() {
        try {
            while (!logs.isEmpty()) {
                rabbit.convertAndSend("arenahub.logs", "", json.writeValueAsString(logs.peek()));
                logs.poll(); // odstrani šele po pošiljanju
            }
        } catch (Exception e) {
            System.out.println("RabbitMQ ni dosegljiv: " + e.getMessage());
        }
    }

    @Configuration
    static class RabbitConfig {
        @Bean
        FanoutExchange logsExchange() {
            return new FanoutExchange("arenahub.logs"); // ustvari ga, če še ne obstaja
        }
    }
}
```
</details>

<details>
<summary>RequestLogFilter.java</summary>

```java
package si.feri.arenahub.teamservice.monitoring;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

// Zabeleži vsako zahtevo skupaj z njenim correlation ID.
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestLogFilter extends OncePerRequestFilter {

    private static final String APPLICATION = "TeamService"; // v Player & Auth: "PlayerAuthService"

    private final LogSender logSender;

    public RequestLogFilter(LogSender logSender) {
        this.logSender = logSender;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        long start = System.currentTimeMillis();
        chain.doFilter(request, response);
        long duration = System.currentTimeMillis() - start;

        if (request.getRequestURI().equals("/v3/api-docs")) {
            return; // healthcheck
        }

        String correlationId = request.getHeader("X-Correlation-ID");
        if (correlationId == null) {
            correlationId = UUID.randomUUID().toString();
        }

        int status = response.getStatus();
        String level = "INFO";
        if (status >= 400) {
            level = "WARN";
        }
        if (status >= 500) {
            level = "ERROR";
        }

        String time = Instant.now().toString();
        String url = request.getRequestURL().toString();
        String message = request.getMethod() + " → " + status + " (" + duration + " ms)";
        System.out.println(time + " " + level + " " + url + " Correlation: " + correlationId + " [" + APPLICATION + "] - " + message);

        logSender.add(Map.of("timestamp", time, "level", level, "url", url,
                "correlationId", correlationId, "application", APPLICATION, "message", message));
    }
}
```
</details>

### Correlation ID v klicih med storitvami

Ko tvoja storitev med obdelavo zahteve kliče drugo (Team → Player & Auth, Match → naročniki `MatchCompleted`), naj v klic prenese glavo `X-Correlation-ID` prejete zahteve. Tega zgornja koda ne naredi sama. Brez tega se sled na tem mestu prekine.

## 5. Preverjanje

Iz korena repozitorija:

```bash
docker compose up --build -d
```

1. **Heartbeati:** po približno 30 s odpri http://localhost:3000/status (deluje brez prijave). Tvoji storitvi morata biti na seznamu s stanjem `UP`. Če je oblačna storitev spala, prvi heartbeat lahko spodleti, naslednji uspe.
2. **Logi** (primer za Match, za Team uporabi `/api/teams`):
   ```bash
   curl -H "X-Correlation-ID: test-1" http://localhost:8080/api/matches
   ```
   ```bash
   curl -X POST http://localhost:8084/logs
   ```
   Na `http://localhost:8084/logs/<danes>/<danes>` (datum `yyyy-MM-dd`) mora biti `test-1` pri `Gateway` in pri tvoji storitvi.

| Težava | Vzrok |
|---|---|
| storitve ni na `/status` | prazen `HEARTBEAT_URL_KUHAR` v korenskem `.env` ali manjkajo vrstice v compose |
| na `/status` piše, da Status Monitor ni dosegljiv | naslov se vgradi ob gradnji: `docker compose up --build -d frontend`; oblačna storitev se lahko zbuja približno minuto |
| logov ni v Log Service | nisi poklical `POST /logs`, ali pa storitev izpisuje »RabbitMQ ni dosegljiv« (`docker compose logs <storitev>`) |
| `POST /logs` vrne `500` | sporočilo v vrsti ni veljaven JSON v dogovorjeni obliki; vrsto izprazni v http://localhost:15672 (*Queues → arenahub.logging → Purge*), s tem izgubiš vse čakajoče loge |

Vsi člani pošiljamo pod istimi imeni storitev, zato `/status` pokaže `UP`, če storitev teče pri komerkoli od nas.
