namespace CarePulse.Api.Models.Enums;

/// <summary>
/// Lifecycle states for a clinical appointment.
/// </summary>
public enum AppointmentStatus
{
    Scheduled = 0,
    Confirmed = 1,
    InProgress = 2,
    Completed = 3,
    Cancelled = 4,
    NoShow = 5
}
