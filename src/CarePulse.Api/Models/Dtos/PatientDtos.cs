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
    public string? Sex { get; init; }
    public string? Gender { get; init; }
    public string? GenderDetail { get; init; }
    public IReadOnlyList<string> Medications { get; init; } = [];
    public string? ProblemCode { get; init; }
    public string? ProblemLabel { get; init; }
    public string? ProblemDetail { get; init; }
    public string? Allergies { get; init; }
    public string? EmergencyContactName { get; init; }
    public string? EmergencyContactPhone { get; init; }
    public Guid? AssignedPractitionerId { get; init; }
    public string? AssignedPractitionerName { get; init; }
    public string? MedicalNotes { get; init; }
    public DateTime CreatedAt { get; init; }
}

public record PatientFileDto
{
    public Guid Id { get; init; }
    public string FileName { get; init; } = string.Empty;
    public string ContentType { get; init; } = string.Empty;
    public long SizeBytes { get; init; }
    public DateTime UploadedAt { get; init; }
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

    [MaxLength(32)]
    public string? Sex { get; init; }

    [MaxLength(32)]
    public string? Gender { get; init; }

    [MaxLength(80)]
    public string? GenderDetail { get; init; }

    public IReadOnlyList<string> Medications { get; init; } = [];

    [MaxLength(64)]
    public string? ProblemCode { get; init; }

    [MaxLength(500)]
    public string? ProblemDetail { get; init; }

    [MaxLength(500)]
    public string? Allergies { get; init; }

    [MaxLength(100)]
    public string? EmergencyContactName { get; init; }

    [MaxLength(32)]
    public string? EmergencyContactPhone { get; init; }

    public Guid? AssignedPractitionerId { get; init; }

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

    [MaxLength(32)]
    public string? Sex { get; init; }

    [MaxLength(32)]
    public string? Gender { get; init; }

    [MaxLength(80)]
    public string? GenderDetail { get; init; }

    public IReadOnlyList<string> Medications { get; init; } = [];

    [MaxLength(64)]
    public string? ProblemCode { get; init; }

    [MaxLength(500)]
    public string? ProblemDetail { get; init; }

    [MaxLength(500)]
    public string? Allergies { get; init; }

    [MaxLength(100)]
    public string? EmergencyContactName { get; init; }

    [MaxLength(32)]
    public string? EmergencyContactPhone { get; init; }

    public Guid? AssignedPractitionerId { get; init; }

    [MaxLength(4000)]
    public string? MedicalNotes { get; init; }
}
