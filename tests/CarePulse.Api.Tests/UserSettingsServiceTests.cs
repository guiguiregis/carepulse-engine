using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Tests;

public class UserSettingsServiceTests
{
    [Fact]
    public async Task GetAsync_CreatesDefaultPreferences()
    {
        await using var db = await CreateDbAsync();
        var userId = await db.Users.Select(u => u.Id).SingleAsync();
        var sut = new UserSettingsService(db);

        var settings = await sut.GetAsync(userId);

        Assert.Equal("system", settings.Theme);
        Assert.Equal("en", settings.Language);
        Assert.Equal(60, settings.SessionTimeoutMinutes);
        Assert.True(settings.EmailAppointments);
    }

    [Fact]
    public async Task UpdateAsync_PersistsAValidChange()
    {
        await using var db = await CreateDbAsync();
        var userId = await db.Users.Select(u => u.Id).SingleAsync();
        var sut = new UserSettingsService(db);

        var saved = await sut.UpdateAsync(userId, new UserSettingsDto
        {
            Theme = "Dark",
            Language = "FR",
            EmailAppointments = false,
            EmailAuditAlerts = true,
            SessionTimeoutMinutes = 90,
            AcknowledgeAuditRetention = true
        });

        Assert.Equal("dark", saved.Theme);
        Assert.Equal("fr", saved.Language);
        Assert.False(saved.EmailAppointments);
        Assert.Equal(90, saved.SessionTimeoutMinutes);
        Assert.True(saved.AcknowledgeAuditRetention);
    }

    [Fact]
    public async Task UpdateAsync_UnknownTheme_Throws()
    {
        await using var db = await CreateDbAsync();
        var userId = await db.Users.Select(u => u.Id).SingleAsync();
        var sut = new UserSettingsService(db);

        var act = async () => await sut.UpdateAsync(userId, new UserSettingsDto
        {
            Theme = "neon",
            Language = "en",
            SessionTimeoutMinutes = 60
        });

        var ex = await Assert.ThrowsAsync<ArgumentException>(act);
        Assert.Contains("Theme", ex.Message, StringComparison.Ordinal);
    }

    [Fact]
    public async Task UpdateAsync_TimeoutOutOfRange_Throws()
    {
        await using var db = await CreateDbAsync();
        var userId = await db.Users.Select(u => u.Id).SingleAsync();
        var sut = new UserSettingsService(db);

        var act = async () => await sut.UpdateAsync(userId, new UserSettingsDto
        {
            Theme = "system",
            Language = "en",
            SessionTimeoutMinutes = 5
        });

        await Assert.ThrowsAsync<ArgumentException>(act);
    }

    private static async Task<ApplicationDbContext> CreateDbAsync()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new ApplicationDbContext(options);
        var clinic = new Clinic
        {
            Id = Guid.NewGuid(),
            Name = "Harbor Health",
            Code = "HARBOR",
            CreatedAt = DateTime.UtcNow
        };
        db.Clinics.Add(clinic);
        db.Users.Add(new User
        {
            Id = Guid.NewGuid(),
            ClinicId = clinic.Id,
            Email = "staff@test.local",
            PasswordHash = "hash",
            FirstName = "Staff",
            LastName = "User",
            Role = UserRole.Practitioner,
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
        return db;
    }
}
