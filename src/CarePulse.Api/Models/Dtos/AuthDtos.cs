using System.ComponentModel.DataAnnotations;
using CarePulse.Api.Domain.Enums;

namespace CarePulse.Api.Models.Dtos;

/// <summary>
/// Registration payload for Practitioner / Patient accounts.
/// </summary>
public record RegisterDto
{
    [Required]
    [EmailAddress]
    [MaxLength(256)]
    public string Email { get; init; } = string.Empty;

    [Required]
    [MinLength(8)]
    [MaxLength(128)]
    public string Password { get; init; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string FirstName { get; init; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string LastName { get; init; } = string.Empty;

    [Required]
    public UserRole Role { get; init; } = UserRole.Patient;

    /// <summary>
    /// Clinic code issued to the practice (for example HARBOR).
    /// </summary>
    [Required]
    [MaxLength(32)]
    public string ClinicCode { get; init; } = string.Empty;
}

/// <summary>
/// Credential payload for JWT login.
/// </summary>
public record LoginDto
{
    [Required]
    [EmailAddress]
    public string Email { get; init; } = string.Empty;

    [Required]
    public string Password { get; init; } = string.Empty;
}

/// <summary>
/// Presented to exchange a refresh token for a new access token, or to revoke it.
/// </summary>
public record RefreshTokenRequest
{
    [Required]
    public string RefreshToken { get; init; } = string.Empty;
}

/// <summary>
/// Access token plus a rotating refresh token. The refresh token is returned once; the database stores only its hash.
/// </summary>
public record AuthResponseDto(
    string Token,
    string Email,
    string Role,
    string FullName,
    Guid ClinicId,
    string ClinicName,
    string ClinicTimeZone,
    string RefreshToken);

/// <summary>
/// Safe user projection without password material.
/// </summary>
public record UserDto
{
    public Guid Id { get; init; }
    public string Email { get; init; } = string.Empty;
    public string FirstName { get; init; } = string.Empty;
    public string LastName { get; init; } = string.Empty;
    public string Role { get; init; } = string.Empty;
    public string? Specialty { get; init; }
    public DateTime CreatedAt { get; init; }
    public string? OfficeStart { get; init; }
    public string? OfficeEnd { get; init; }
    public string? OfficeWeekdays { get; init; }
}
