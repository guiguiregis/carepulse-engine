using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Services;
using Microsoft.EntityFrameworkCore;

namespace CarePulse.Api.Tests;

public class SearchServiceTests
{
    [Fact]
    public async Task SearchAsync_ShortQuery_ReturnsNothing()
    {
        await using var db = await CreateDbAsync("Elena", "Vasquez", "elena@harbor.example");
        var sut = new SearchService(db);

        var results = await sut.SearchAsync("e");

        Assert.Empty(results.Patients);
        Assert.Empty(results.Appointments);
        Assert.Empty(results.AuditLogs);
    }

    [Fact]
    public async Task SearchAsync_MatchesPatientLastName()
    {
        await using var db = await CreateDbAsync("Elena", "Vasquez", "elena@harbor.example");
        var sut = new SearchService(db);

        var results = await sut.SearchAsync("vasq");

        var hit = Assert.Single(results.Patients);
        Assert.Equal("Elena Vasquez", hit.Title);
        Assert.Equal("Patient", hit.Kind);
        Assert.StartsWith("/dashboard/patients/", hit.Href, StringComparison.Ordinal);
    }

    private static async Task<ApplicationDbContext> CreateDbAsync(
        string firstName,
        string lastName,
        string email)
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
        db.Patients.Add(new Patient
        {
            Id = Guid.NewGuid(),
            ClinicId = clinic.Id,
            FirstName = firstName,
            LastName = lastName,
            Email = email,
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();
        return db;
    }
}
