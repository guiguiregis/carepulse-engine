using CarePulse.Api.Data;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Services;

/// <summary>
/// Clinic-scoped search across patients, appointments, and audit events.
/// Query filters on the DbContext keep results inside the caller's clinic.
/// </summary>
public sealed class SearchService : ISearchService
{
    private const int Limit = 5;

    private readonly ApplicationDbContext _db;

    public SearchService(ApplicationDbContext db)
    {
        _db = db;
    }

    public async Task<SearchResultsDto> SearchAsync(
        string? query,
        CancellationToken cancellationToken = default)
    {
        var term = query?.Trim().ToLowerInvariant() ?? string.Empty;
        if (term.Length < 2)
        {
            return new SearchResultsDto([], [], []);
        }

        var patients = await _db.Patients.AsNoTracking()
            .Where(p =>
                p.FirstName.ToLower().Contains(term)
                || p.LastName.ToLower().Contains(term)
                || p.Email.ToLower().Contains(term)
                || (p.PhoneNumber != null && p.PhoneNumber.ToLower().Contains(term)))
            .OrderBy(p => p.LastName)
            .ThenBy(p => p.FirstName)
            .Take(Limit)
            .Select(p => new SearchHitDto(
                p.Id,
                (p.FirstName + " " + p.LastName).Trim(),
                p.Email,
                "Patient",
                "/dashboard/patients?q=" + p.LastName))
            .ToListAsync(cancellationToken);

        var appointments = await _db.Appointments.AsNoTracking()
            .Include(a => a.Patient)
            .Include(a => a.Practitioner)
            .Where(a =>
                (a.Reason != null && a.Reason.ToLower().Contains(term))
                || (a.Notes != null && a.Notes.ToLower().Contains(term))
                || (a.Patient != null && (
                    a.Patient.FirstName.ToLower().Contains(term)
                    || a.Patient.LastName.ToLower().Contains(term)))
                || (a.Practitioner != null && (
                    a.Practitioner.FirstName.ToLower().Contains(term)
                    || a.Practitioner.LastName.ToLower().Contains(term))))
            .OrderByDescending(a => a.ScheduledAt)
            .Take(Limit)
            .ToListAsync(cancellationToken);

        var appointmentHits = appointments.Select(a =>
        {
            var patientName = a.Patient is null
                ? "Appointment"
                : $"{a.Patient.FirstName} {a.Patient.LastName}".Trim();
            var when = a.ScheduledAt.ToString("u");
            var subtitle = string.IsNullOrWhiteSpace(a.Reason) ? when : $"{a.Reason} · {when}";
            return new SearchHitDto(
                a.Id,
                patientName,
                subtitle,
                "Appointment",
                "/dashboard/appointments");
        }).ToList();

        var audits = await _db.AuditLogs.AsNoTracking()
            .Where(a =>
                a.EntityName.ToLower().Contains(term)
                || (a.UserEmail != null && a.UserEmail.ToLower().Contains(term))
                || a.Action.ToLower().Contains(term))
            .OrderByDescending(a => a.Timestamp)
            .Take(Limit)
            .Select(a => new SearchHitDto(
                a.Id,
                a.Action + " " + a.EntityName,
                a.UserEmail ?? "System",
                "Audit",
                "/dashboard/audit-logs?q=" + (a.UserEmail ?? a.EntityName)))
            .ToListAsync(cancellationToken);

        return new SearchResultsDto(patients, appointmentHits, audits);
    }
}
