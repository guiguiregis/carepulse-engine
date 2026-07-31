using System.ComponentModel.DataAnnotations;

namespace CarePulse.Api.Models.Dtos;

public record PatientDto
{
    public Guid Id { get; init; }
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string Email { get; init; } = string.Empty;
    public string? PhoneNumber { get; init; }
    public DateOnly? DateOfBirth { get; init; }
    public string? BloodType { get; init; }
    public string? MedicalNotes { get; init; }
    public DateTime CreatedAt { get; init; }
}

public record CreatePatientDto
{
    [Required]
    [MaxLength(100)]
    public string FirstName { get; init; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string LastName { get; init; } = string.Empty;

    [Required]
    [EmailAddress]
    [MaxLength(256)]
    public string Email { get; init; } = string.Empty;

    [MaxLength(32)]
    [Phone]
    public string? PhoneNumber { get; init; }

    public DateOnly? DateOfBirth { get; init; }

    [MaxLength(8)]
    public string? BloodType { get; init; }

    [MaxLength(4000)]
    public string? MedicalNotes { get; init; }
}

public record UpdatePatientDto
{
    [Required]
    [MaxLength(100)]
    public string FirstName { get; init; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string LastName { get; init; } = string.Empty;

    [Required]
    [EmailAddress]
    [MaxLength(256)]
    public string Email { get; init; } = string.Empty;

    [MaxLength(32)]
    [Phone]
    public string? PhoneNumber { get; init; }

    public DateOnly? DateOfBirth { get; init; }

    [MaxLength(8)]
    public string? BloodType { get; init; }

    [MaxLength(4000)]
    public string? MedicalNotes { get; init; }
}
