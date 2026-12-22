package si.feri.arenahub.teamservice.monitoring;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

// Podatki zahteve, ki jo storitev trenutno obdeluje: naslov in correlation ID.
// Zunaj zahteve (npr. ob zagonu ali v ozadju) vrne "-".
public final class CurrentRequest {
    public static final String CORRELATION_ID_HEADER = "X-Correlation-ID";

    private CurrentRequest() {
    }

    public static String url() {
        HttpServletRequest request = request();
        if (request == null) {
            return "-";
        }
        return url(request);
    }

    public static String url(HttpServletRequest request) {
        String query = request.getQueryString();
        if (query == null) {
            return request.getRequestURL().toString();
        }
        return request.getRequestURL() + "?" + query;
    }

    // Correlation ID nastavi RequestLogFilter (iz glave zahteve ali nov).
    public static String correlationId() {
        HttpServletRequest request = request();
        if (request == null || request.getAttribute(CORRELATION_ID_HEADER) == null) {
            return "-";
        }
        return request.getAttribute(CORRELATION_ID_HEADER).toString();
    }

    private static HttpServletRequest request() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes attributes) {
            return attributes.getRequest();
        }
        return null;
    }
}
