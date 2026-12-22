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
import java.util.UUID;

// Poskrbi, da ima vsaka zahteva correlation ID, in jo zabeleži.
// Teče pred Spring Security, zato zabeleži tudi zavrnjene zahteve (401, 403).
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestLogFilter extends OncePerRequestFilter {
    private final ServiceLogger logger;

    public RequestLogFilter(ServiceLogger logger) {
        this.logger = logger;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return request.getRequestURI().equals("/v3/api-docs"); // healthcheck, Docker ga kliče vsakih 10 s
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain chain
    ) throws ServletException, IOException {
        String correlationId = request.getHeader(CurrentRequest.CORRELATION_ID_HEADER);
        if (correlationId == null || correlationId.isBlank()) {
            correlationId = UUID.randomUUID().toString();
        }
        request.setAttribute(CurrentRequest.CORRELATION_ID_HEADER, correlationId);
        response.setHeader(CurrentRequest.CORRELATION_ID_HEADER, correlationId);

        long start = System.currentTimeMillis();
        boolean failed = true;
        try {
            chain.doFilter(request, response); // obdelava zahteve
            failed = false;
        } finally {
            // neujeta izjema konča kot 500, čeprav odgovor še nima nastavljenega statusa
            int status = failed ? 500 : response.getStatus();
            long duration = System.currentTimeMillis() - start;
            String message = request.getMethod() + " → " + status + " (" + duration + " ms)";
            logger.log(level(status), CurrentRequest.url(request), correlationId, message);
        }
    }

    private String level(int status) {
        if (status >= 500) {
            return "ERROR";
        }
        if (status >= 400) {
            return "WARN";
        }
        return "INFO";
    }
}
