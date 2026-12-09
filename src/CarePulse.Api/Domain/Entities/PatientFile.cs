using System.ComponentModel.DataAnnotations;

namespace CarePulse.Api.Domain.Entities;

/// <summary>
/// A file attached to a patient chart. Bytes live on disk; this row is the index.
/// </summary>
public class PatientFile
{
    public Guid Id { get; set; }

    public Guid PatientId { get; set; }

    public Patient? Patient { get; set; }

    public Guid ClinicId { get; set; }

    [Required]
    [MaxLength(180)]
    public string FileName { get; set; } = string.Empty;

    [Required]
    [MaxLength(120)]
    public string ContentType { get; set; } = string.Empty;

    public long SizeBytes { get; set; }

    /// <summary>
    /// Path relative to the file store root. Never taken from the client.
    /// </summary>
    [Required]
    [MaxLength(300)]
    public string StoredPath { get; set; } = string.Empty;

    public DateTime UploadedAt { get; set; } = DateTime.UtcNow;
}
