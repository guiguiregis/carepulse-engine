namespace CarePulse.Api.Models.Dtos;

public record AuditLogDto
{
    public Guid Id { get; init; }
    public string? UserId { get; init; }
    public string? UserEmail { get; init; }
    public string Action { get; init; } = string.Empty;
    public string EntityName { get; init; } = string.Empty;
    public string EntityId { get; init; } = string.Empty;
    public string? Changes { get; init; }
    public DateTime Timestamp { get; init; }
    public string? IpAddress { get; init; }
}

public record PagedResult<T>
{
    public required IReadOnlyList<T> Items { get; init; }
    public int Page { get; init; }
    public int PageSize { get; init; }
    public int TotalCount { get; init; }
    public int TotalPages { get; init; }
}
