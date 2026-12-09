namespace CarePulse.Api.Domain.Entities;

/// <summary>
/// Weekly office hours for a practitioner, interpreted in the clinic's time zone.
/// A practitioner with no row can be booked at any time.
/// </summary>
public class PractitionerSchedule
{
    public Guid PractitionerId { get; set; }

    public TimeOnly StartTime { get; set; }

    public TimeOnly EndTime { get; set; }

    /// <summary>
    /// Comma-separated <see cref="DayOfWeek"/> names, for example Monday,Tuesday.
    /// </summary>
    public string Weekdays { get; set; } = "Monday,Tuesday,Wednesday,Thursday,Friday";

    public User? Practitioner { get; set; }
}
