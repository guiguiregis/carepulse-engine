using CarePulse.Api.Models.Entities;
using CarePulse.Api.Models.Enums;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Data;

/// <summary>
/// Primary EF Core database context for the CarePulse Engine modular monolith.
/// </summary>
public class CarePulseDbContext : DbContext
{
    public CarePulseDbContext(DbContextOptions<CarePulseDbContext> options)
        : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        ConfigureUser(modelBuilder);
        ConfigureAppointment(modelBuilder);
        ConfigureAuditLog(modelBuilder);
    }

    private static void ConfigureUser(ModelBuilder modelBuilder)
    {
        var entity = modelBuilder.Entity<User>();

        entity.ToTable("users");
        entity.HasKey(u => u.Id);

        entity.Property(u => u.Email).IsRequired().HasMaxLength(256);
        entity.HasIndex(u => u.Email).IsUnique();

        entity.Property(u => u.PasswordHash).IsRequired().HasMaxLength(512);
        entity.Property(u => u.FirstName).IsRequired().HasMaxLength(100);
        entity.Property(u => u.LastName).IsRequired().HasMaxLength(100);

        entity.Property(u => u.Role)
            .HasConversion<string>()
            .HasMaxLength(32);

        entity.Property(u => u.CreatedAt)
            .HasDefaultValueSql("NOW() AT TIME ZONE 'UTC'");
    }

    private static void ConfigureAppointment(ModelBuilder modelBuilder)
    {
        var entity = modelBuilder.Entity<Appointment>();

        entity.ToTable("appointments");
        entity.HasKey(a => a.Id);

        entity.Property(a => a.Status)
            .HasConversion<string>()
            .HasMaxLength(32);

        entity.Property(a => a.Notes).HasMaxLength(4000);
        entity.Property(a => a.DurationMinutes).HasDefaultValue(30);

        entity.HasOne(a => a.Patient)
            .WithMany(u => u.PatientAppointments)
            .HasForeignKey(a => a.PatientId)
            .OnDelete(DeleteBehavior.Restrict);

        entity.HasOne(a => a.Practitioner)
            .WithMany(u => u.PractitionerAppointments)
            .HasForeignKey(a => a.PractitionerId)
            .OnDelete(DeleteBehavior.Restrict);

        // Speeds up overlap checks: practitioner + schedule window lookups.
        entity.HasIndex(a => new { a.PractitionerId, a.ScheduledAt });
        entity.HasIndex(a => new { a.PatientId, a.ScheduledAt });
    }

    private static void ConfigureAuditLog(ModelBuilder modelBuilder)
    {
        var entity = modelBuilder.Entity<AuditLog>();

        entity.ToTable("audit_logs");
        entity.HasKey(a => a.Id);

        entity.Property(a => a.Action).IsRequired().HasMaxLength(64);
        entity.Property(a => a.EntityName).IsRequired().HasMaxLength(128);
        entity.Property(a => a.EntityId).IsRequired().HasMaxLength(64);
        entity.Property(a => a.IPAddress).HasMaxLength(64);

        entity.HasIndex(a => a.Timestamp);
        entity.HasIndex(a => new { a.EntityName, a.EntityId });
        entity.HasIndex(a => a.UserId);

        entity.HasOne(a => a.User)
            .WithMany(u => u.AuditLogs)
            .HasForeignKey(a => a.UserId)
            .OnDelete(DeleteBehavior.SetNull);

        // Audit rows are append-only from the application perspective.
        // DB-level immutability can be enforced later with triggers/RLS policies.
    }
}
