using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Entities;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Data;

/// <summary>
/// Primary EF Core database context for the CarePulse Engine modular monolith.
/// </summary>
public class ApplicationDbContext : DbContext
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<Patient> Patients => Set<Patient>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();
    public DbSet<Notification> Notifications => Set<Notification>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        ConfigureUser(modelBuilder);
        ConfigurePatient(modelBuilder);
        ConfigureAppointment(modelBuilder);
        ConfigureAuditLog(modelBuilder);
        ConfigureNotification(modelBuilder);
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

    private static void ConfigurePatient(ModelBuilder modelBuilder)
    {
        var entity = modelBuilder.Entity<Patient>();

        entity.ToTable("patients");
        entity.HasKey(p => p.Id);

        entity.Property(p => p.FirstName).IsRequired().HasMaxLength(100);
        entity.Property(p => p.LastName).IsRequired().HasMaxLength(100);
        entity.Property(p => p.Email).IsRequired().HasMaxLength(256);
        entity.HasIndex(p => p.Email).IsUnique();

        entity.Property(p => p.PhoneNumber).HasMaxLength(32);
        entity.Property(p => p.BloodType).HasMaxLength(8);
        entity.Property(p => p.MedicalNotes).HasMaxLength(4000);

        entity.Property(p => p.CreatedAt)
            .HasDefaultValueSql("NOW() AT TIME ZONE 'UTC'");

        entity.HasIndex(p => new { p.LastName, p.FirstName });
    }

    private static void ConfigureAppointment(ModelBuilder modelBuilder)
    {
        var entity = modelBuilder.Entity<Appointment>();

        entity.ToTable("appointments");
        entity.HasKey(a => a.Id);

        entity.Property(a => a.Status)
            .HasConversion<string>()
            .HasMaxLength(32);

        entity.Property(a => a.Reason).HasMaxLength(500);
        entity.Property(a => a.Notes).HasMaxLength(4000);
        entity.Property(a => a.DurationMinutes).HasDefaultValue(30);

        entity.HasOne(a => a.Patient)
            .WithMany(p => p.Appointments)
            .HasForeignKey(a => a.PatientId)
            .OnDelete(DeleteBehavior.Restrict);

        entity.HasOne(a => a.Practitioner)
            .WithMany(u => u.PractitionerAppointments)
            .HasForeignKey(a => a.PractitionerId)
            .OnDelete(DeleteBehavior.Restrict);

        entity.HasIndex(a => new { a.PractitionerId, a.ScheduledAt });
        entity.HasIndex(a => new { a.PatientId, a.ScheduledAt });
    }

    private static void ConfigureAuditLog(ModelBuilder modelBuilder)
    {
        var entity = modelBuilder.Entity<AuditLog>();

        entity.ToTable("audit_logs");
        entity.HasKey(a => a.Id);

        entity.Property(a => a.UserId).HasMaxLength(64);
        entity.Property(a => a.UserEmail).HasMaxLength(256);
        entity.Property(a => a.Action).IsRequired().HasMaxLength(32);
        entity.Property(a => a.EntityName).IsRequired().HasMaxLength(128);
        entity.Property(a => a.EntityId).IsRequired().HasMaxLength(64);
        entity.Property(a => a.IpAddress).HasMaxLength(64);
        entity.Property(a => a.Timestamp)
            .HasDefaultValueSql("NOW() AT TIME ZONE 'UTC'");

        entity.HasIndex(a => a.Timestamp);
        entity.HasIndex(a => new { a.EntityName, a.EntityId });
        entity.HasIndex(a => a.UserId);
        entity.HasIndex(a => a.UserEmail);

        // Immutable append-only trail — no FK so deleting users never mutates history.
    }

    private static void ConfigureNotification(ModelBuilder modelBuilder)
    {
        var entity = modelBuilder.Entity<Notification>();

        entity.ToTable("notifications");
        entity.HasKey(n => n.Id);

        entity.Property(n => n.Title).IsRequired().HasMaxLength(160);
        entity.Property(n => n.Message).IsRequired().HasMaxLength(1000);
        entity.Property(n => n.Type).IsRequired().HasMaxLength(32);
        entity.Property(n => n.Link).HasMaxLength(256);
        entity.Property(n => n.CreatedAt)
            .HasDefaultValueSql("NOW() AT TIME ZONE 'UTC'");

        entity.HasIndex(n => new { n.UserId, n.IsRead, n.CreatedAt });

        entity.HasOne(n => n.User)
            .WithMany()
            .HasForeignKey(n => n.UserId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
