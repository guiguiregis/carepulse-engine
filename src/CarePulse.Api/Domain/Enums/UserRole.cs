namespace CarePulse.Api.Domain.Enums;

/// <summary>
/// Platform roles used for JWT claims and RBAC authorization policies.
/// </summary>
public enum UserRole
{
    Admin = 0,
    Practitioner = 1,
    Patient = 2
}
