using System.ComponentModel.DataAnnotations;

namespace CarePulse.Api.Models.Dtos;

public record SearchHitDto(Guid Id, string Title, string Subtitle, string Kind, string Href);

public record SearchResultsDto(
    IReadOnlyList<SearchHitDto> Patients,
    IReadOnlyList<SearchHitDto> Appointments,
    IReadOnlyList<SearchHitDto> AuditLogs);

public record UserSettingsDto
{
    [Required]
    [MaxLength(16)]
    public string Theme { get; init; } = "system";

    [Required]
    [MaxLength(8)]
    public string Language { get; init; } = "en";

    public bool EmailAppointments { get; init; } = true;

    public bool EmailAuditAlerts { get; init; } = true;

    [Range(15, 480)]
    public int SessionTimeoutMinutes { get; init; } = 60;

    public bool AcknowledgeAuditRetention { get; init; }
}
