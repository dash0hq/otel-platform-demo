package xyz.kaspernissen.todo_java;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.reactive.function.client.WebClient;
import io.opentelemetry.api.GlobalOpenTelemetry;
import io.opentelemetry.api.trace.Tracer;
import io.opentelemetry.api.trace.Span;
import io.opentelemetry.api.trace.StatusCode;
import io.opentelemetry.context.Scope;

import java.time.Duration;

@Service
public class ValidationService {

    private final WebClient webClient;
    private final Tracer tracer;
    private final boolean validationEnabled;
    private final Duration timeout;

    public ValidationService(WebClient.Builder webClientBuilder,
                           @Value("${validation.service.url:http://localhost:3001}") String validationServiceUrl,
                           @Value("${validation.service.enabled:false}") boolean validationEnabled,
                           // An LLM-backed validator (validation-agent) needs longer than the Node.js one.
                           @Value("${validation.service.timeout:5s}") Duration timeout) {
        this.webClient = webClientBuilder
            .baseUrl(validationServiceUrl)
            .build();
        this.tracer = GlobalOpenTelemetry.get().getTracer("todo-service-validation-client");
        this.validationEnabled = validationEnabled;
        this.timeout = timeout;
    }

    public boolean isValidTodoName(String todoName) {
        return validate(todoName).isValid();
    }

    /**
     * Asks the validator and returns its verdict, including the reason. A rejection is
     * an HTTP 400 with a JSON body, so the body is read for every status: with an LLM
     * validator the reason is the interesting part.
     */
    public ValidationResponse validate(String todoName) {
        // If validation is disabled, everything is valid
        if (!validationEnabled) {
            return new ValidationResponse(true, "validation disabled");
        }

        Span span = tracer.spanBuilder("call_validation_service")
            .setAttribute("todo.name", todoName)
            .setAttribute("service.call", "validation-service")
            .startSpan();

        // makeCurrent() so the outgoing HTTP call nests under this span.
        try (Scope scope = span.makeCurrent()) {
            ValidationRequest request = new ValidationRequest(todoName);

            ValidationResponse response = webClient
                .post()
                .uri("/validate/todo-name")
                .bodyValue(request)
                .exchangeToMono(r -> r.bodyToMono(ValidationResponse.class))
                .timeout(timeout)
                .doOnSuccess(res -> span.addEvent("Validation service responded"))
                .doOnError(err -> { span.recordException(err); span.setStatus(StatusCode.ERROR); })
                .onErrorReturn(new ValidationResponse(false, "Validation service error"))
                .block();

            boolean isValid = response != null && response.isValid();
            span.setAttribute("validation.result", isValid);
            if (response != null) {
                span.setAttribute("validation.message", response.getMessage());
            }

            return response != null ? response : new ValidationResponse(false, "Validation service error");

        } catch (Exception e) {
            span.recordException(e);
            span.setStatus(StatusCode.ERROR);
            span.setAttribute("validation.result", false);
            return new ValidationResponse(false, "Validation service error");
        } finally {
            span.end();
        }
    }
}