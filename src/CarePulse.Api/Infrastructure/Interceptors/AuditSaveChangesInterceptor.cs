using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text.Json;
using CarePulse.Api.Configuration;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.ChangeTracking;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace CarePulse.Api.Infrastructure.Interceptors;

/// <summary>
/// EF Core SaveChanges interceptor that appends immutable AuditLog rows for
/// create / update / delete of sensitive clinical and identity entities.
/// </summary>
public sealed class AuditSaveChangesInterceptor : SaveChangesInterceptor
{
    private static readonly HashSet<string> AuditedEntityNames = new(StringComparer.Ordinal)
    {
        nameof(User),
        nameof(Patient),
        nameof(Appointment),
        nameof(DoctorReview)
    };

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = false
    };

    private readonly IHttpContextAccessor _httpContextAccessor;

    public AuditSaveChangesInterceptor(IHttpContextAccessor httpContextAccessor)
    {
        _httpContextAccessor = httpContextAccessor;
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

        EnsureAuditLogsAreImmutable(context);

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
        var (userId, userEmail) = ResolveActor();
        var ip = ResolveIpAddress();

        foreach (var entry in entries)
        {
            var audit = new AuditLog
            {
                Id = Guid.NewGuid(),
                UserId = userId,
                UserEmail = userEmail,
                Action = entry.State switch
                {
                    EntityState.Added => "CREATE",
                    EntityState.Modified => "UPDATE",
                    EntityState.Deleted => "DELETE",
                    _ => "UNKNOWN"
                },
                EntityName = entry.Metadata.ClrType.Name,
                EntityId = ResolvePrimaryKey(entry),
                Changes = BuildChangeSummary(entry),
                Timestamp = now,
                IpAddress = ip,
                ClinicId = ResolveClinicId(entry)
            };

            context.Set<AuditLog>().Add(audit);
        }
    }

    private static void EnsureAuditLogsAreImmutable(DbContext context)
    {
        var mutating = context.ChangeTracker
            .Entries<AuditLog>()
            .Any(e => e.State is EntityState.Modified or EntityState.Deleted);

        if (mutating)
        {
            throw new InvalidOperationException(
                "Audit logs are immutable and cannot be updated or deleted.");
        }
    }

    private (string? UserId, string? UserEmail) ResolveActor()
    {
        var user = _httpContextAccessor.HttpContext?.User;
        if (user?.Identity?.IsAuthenticated != true)
        {
            return (null, null);
        }

        var userId =
            user.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? user.FindFirstValue(ClaimTypes.Name)
            ?? user.FindFirstValue("sub");

        var email =
            user.FindFirstValue(ClaimTypes.Email)
            ?? user.FindFirstValue(JwtRegisteredClaimNames.Email)
            ?? user.Identity?.Name;

        return (
            string.IsNullOrWhiteSpace(userId) ? null : userId,
            string.IsNullOrWhiteSpace(email) ? null : email);
    }

    private string? ResolveIpAddress()
    {
        var context = _httpContextAccessor.HttpContext;
        if (context is null)
        {
            return null;
        }

        if (context.Request.Headers.TryGetValue("X-Forwarded-For", out var forwarded)
            && !string.IsNullOrWhiteSpace(forwarded))
        {
            return forwarded.ToString().Split(',')[0].Trim();
        }

        return context.Connection.RemoteIpAddress?.ToString();
    }

    private Guid ResolveClinicId(EntityEntry entry)
    {
        var claim = _httpContextAccessor.HttpContext?.User?.FindFirstValue(CarePulseClaims.ClinicId);
        if (Guid.TryParse(claim, out var fromToken) && fromToken != Guid.Empty)
        {
            return fromToken;
        }

        var property = entry.Properties.FirstOrDefault(p => p.Metadata.Name == "ClinicId");
        if (property is null)
        {
            return Guid.Empty;
        }

        var value = entry.State == EntityState.Deleted ? property.OriginalValue : property.CurrentValue;
        return value is Guid clinicId ? clinicId : Guid.Empty;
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
        var changes = new Dictionary<string, object?>();

        foreach (var property in entry.Properties)
        {
            var name = property.Metadata.Name;

            if (string.Equals(name, nameof(User.PasswordHash), StringComparison.Ordinal))
            {
                if (entry.State == EntityState.Added
                    || entry.State == EntityState.Deleted
                    || property.IsModified)
                {
                    object? oldValue = entry.State == EntityState.Added ? null : "[REDACTED]";
                    object? newValue = entry.State == EntityState.Deleted ? null : "[REDACTED]";
                    changes[name] = new { Old = oldValue, New = newValue };
                }

                continue;
            }

            switch (entry.State)
            {
                case EntityState.Added:
                    changes[name] = new { Old = (object?)null, New = property.CurrentValue };
                    break;

                case EntityState.Deleted:
                    changes[name] = new { Old = property.OriginalValue, New = (object?)null };
                    break;

                case EntityState.Modified when property.IsModified:
                    changes[name] = new
                    {
                        Old = property.OriginalValue,
                        New = property.CurrentValue
                    };
                    break;
            }
        }

        return changes.Count == 0
            ? null
            : JsonSerializer.Serialize(changes, JsonOptions);
    }
}
