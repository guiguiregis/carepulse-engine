namespace CarePulse.Api.Models.Enums;

/// <summary>
/// Lifecycle states for a clinical appointment.
/// </summary>
public enum AppointmentStatus
{
    Pending = 0,
    Scheduled = 1,
    Confirmed = 2,
    InProgress = 3,
    Completed = 4,
    Cancelled = 5,
    NoShow = 6
}
