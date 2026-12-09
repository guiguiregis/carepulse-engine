namespace CarePulse.Api.Configuration;

/// <summary>
/// Custom JWT claim names used for clinic isolation.
/// </summary>
public static class CarePulseClaims
{
    public const string ClinicId = "clinic_id";
    public const string ClinicName = "clinic_name";
    public const string ClinicTimeZone = "clinic_tz";
}
