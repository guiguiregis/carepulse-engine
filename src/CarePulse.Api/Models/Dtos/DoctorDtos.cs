using System.ComponentModel.DataAnnotations;

namespace CarePulse.Api.Models.Dtos;

public record PractitionerSummaryDto
{
    public Guid Id { get; init; }
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string? Specialty { get; init; }
    public string? OfficeStart { get; init; }
    public string? OfficeEnd { get; init; }
    public string? OfficeWeekdays { get; init; }
    public double? AverageRating { get; init; }
    public int ReviewCount { get; init; }
}

public record DoctorReviewDto
{
    public Guid Id { get; init; }
    public Guid PractitionerId { get; init; }
    public string AuthorName { get; init; } = string.Empty;
    public bool IsMine { get; init; }
    public int Rating { get; init; }
    public string Note { get; init; } = string.Empty;
    public DateTime CreatedAt { get; init; }
}

public record PractitionerDetailDto
{
    public Guid Id { get; init; }
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string? Specialty { get; init; }
    public string? OfficeStart { get; init; }
    public string? OfficeEnd { get; init; }
    public string? OfficeWeekdays { get; init; }
    public double? AverageRating { get; init; }
    public int ReviewCount { get; init; }
    public IReadOnlyList<DoctorReviewDto> Reviews { get; init; } = [];
    public DoctorReviewDto? Mine { get; init; }
}

public record UpsertDoctorReviewDto
{
    [Range(1, 5)]
    public int Rating { get; init; }

    [Required]
    [MaxLength(1000)]
    public string Note { get; init; } = string.Empty;
}
