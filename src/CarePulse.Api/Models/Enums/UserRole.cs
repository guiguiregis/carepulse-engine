namespace CarePulse.Api.Models.Enums;

/// <summary>
/// Application roles used for JWT claims and RBAC authorization policies.
/// </summary>
public enum UserRole
{
    Admin = 0,
    Practitioner = 1,
    Patient = 2
}
