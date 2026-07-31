using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;
using System.Text.Json;

namespace CarePulse.Api.Data.Interceptors;

/// <summary>
/// EF Core SaveChanges interceptor that automatically writes HIPAA/PIPEDA-style
/// audit trail entries for every insert, update, or delete on sensitive entities.
///
/// Design notes:
/// - AuditLog itself is excluded to prevent recursive auditing.
/// - Runs before the transaction commits so audit rows share the same unit of work.
/// - Captures actor UserId and IP via <see cref="ICurrentUserService"/>.
/// </summary>
public sealed class AuditSaveChangesInterceptor : SaveChangesInterceptor
{
    private static readonly HashSet<string> AuditedEntityNames = new(StringComparer.Ordinal)
    {
        nameof(User),
        nameof(Appointment)
    };

    private readonly ICurrentUserService _currentUser;

    public AuditSaveChangesInterceptor(ICurrentUserService currentUser)
    {
        _currentUser = currentUser;
    }

    public override InterceptionResult<int> SavingChanges(
        DbContextEventData eventData,
        InterceptionResult<int> result)
    {
        AppendAuditEntries(eventData.Context);
        return base.SavingChanges(eventData, result);
    }

    public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
        DbContextEventData eventData,
        InterceptionResult<int> result,
        CancellationToken cancellationToken = default)
    {
        AppendAuditEntries(eventData.Context);
        return base.SavingChangesAsync(eventData, result, cancellationToken);
    }

    private void AppendAuditEntries(DbContext? context)
    {
        if (context is null)
        {
            return;
        }

        // Snapshot tracked entries before we add AuditLog entities to the change tracker.
        var entries = context.ChangeTracker
            .Entries()
            .Where(e =>
                e.Entity is not AuditLog
                && AuditedEntityNames.Contains(e.Metadata.ClrType.Name)
                && e.State is EntityState.Added or EntityState.Modified or EntityState.Deleted)
            .ToList();

        if (entries.Count == 0)
        {
            return;
        }

        var now = DateTime.UtcNow;
        var userId = _currentUser.UserId;
        var ip = _currentUser.IpAddress;

        foreach (var entry in entries)
        {
            var audit = new AuditLog
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                Action = entry.State switch
                {
                    EntityState.Added => "Created",
                    EntityState.Modified => "Updated",
                    EntityState.Deleted => "Deleted",
                    _ => "Unknown"
                },
                EntityName = entry.Metadata.ClrType.Name,
                EntityId = ResolvePrimaryKey(entry),
                Timestamp = now,
                IPAddress = ip,
                Changes = BuildChangeSummary(entry)
            };

            context.Set<AuditLog>().Add(audit);
        }
    }

    private static string ResolvePrimaryKey(EntityEntry entry)
    {
        var key = entry.Properties.FirstOrDefault(p => p.Metadata.IsPrimaryKey());
        return key?.CurrentValue?.ToString()
               ?? key?.OriginalValue?.ToString()
               ?? "unknown";
    }

    /// <summary>
    /// Builds a compact JSON change set. Password hashes and other secrets are redacted.
    /// </summary>
    private static string? BuildChangeSummary(EntityEntry entry)
    {
        if (entry.State == EntityState.Deleted)
        {
            return null;
        }

        var changes = new Dictionary<string, object?>();

        foreach (var property in entry.Properties)
        {
            var name = property.Metadata.Name;

            // Never persist credential material in the audit trail.
            if (string.Equals(name, nameof(User.PasswordHash), StringComparison.Ordinal))
            {
                if (entry.State == EntityState.Added || property.IsModified)
                {
                    changes[name] = "[REDACTED]";
                }

                continue;
            }

            if (entry.State == EntityState.Added)
            {
                changes[name] = property.CurrentValue;
            }
            else if (property.IsModified)
            {
                changes[name] = new
                {
                    Old = property.OriginalValue,
                    New = property.CurrentValue
                };
            }
        }

        return changes.Count == 0
            ? null
            : JsonSerializer.Serialize(changes);
    }
}
