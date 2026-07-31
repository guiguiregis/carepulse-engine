namespace CarePulse.Api.Middlewares;

/// <summary>
/// Lightweight request middleware that stamps correlation metadata used by
/// downstream auditing. The EF Core <c>AuditSaveChangesInterceptor</c> remains
/// the system of record for entity mutations; this middleware ensures the
/// HTTP pipeline always has a stable TraceIdentifier and logs access context.
/// </summary>
public sealed class AuditContextMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<AuditContextMiddleware> _logger;

    public AuditContextMiddleware(RequestDelegate next, ILogger<AuditContextMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        // Ensure a correlation id is always present for log / audit stitching.
        if (!context.Request.Headers.ContainsKey("X-Correlation-ID"))
        {
            context.Response.Headers["X-Correlation-ID"] = context.TraceIdentifier;
        }
        else
        {
            context.Response.Headers["X-Correlation-ID"] =
                context.Request.Headers["X-Correlation-ID"].ToString();
        }

        var user = context.User?.Identity?.IsAuthenticated == true
            ? context.User.Identity!.Name ?? "authenticated"
            : "anonymous";

        _logger.LogDebug(
            "Request {Method} {Path} by {User} TraceId={TraceId}",
            context.Request.Method,
            context.Request.Path,
            user,
            context.TraceIdentifier);

        await _next(context);
    }
}
