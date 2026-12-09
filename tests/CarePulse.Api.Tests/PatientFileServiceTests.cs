using System.Text;
using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace CarePulse.Api.Tests;

public class PatientFileServiceTests
{
    [Fact]
    public async Task SaveAsync_AcceptsText_AndRejectsOtherTypes()
    {
        var root = Path.Combine(Path.GetTempPath(), "carepulse-files-" + Guid.NewGuid().ToString("N"));
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new ApplicationDbContext(options);
        var patient = new Patient
        {
            Id = Guid.NewGuid(),
            ClinicId = Guid.NewGuid(),
            FirstName = "Elena",
            LastName = "Vasquez",
            Email = "elena@clinic.test"
        };
        db.Patients.Add(patient);
        await db.SaveChangesAsync();

        var sut = new PatientFileService(db, Options.Create(new FileStorageOptions { Root = root }));
        var bytes = Encoding.UTF8.GetBytes("home blood pressure log");
        await using var stream = new MemoryStream(bytes);
        var saved = await sut.SaveAsync(patient.Id, "log.txt", "text/plain", stream, bytes.Length);

        Assert.Equal("log.txt", saved.FileName);
        Assert.Equal(bytes.Length, saved.SizeBytes);

        await using var rejected = new MemoryStream(bytes);
        var act = () => sut.SaveAsync(patient.Id, "notes.exe", "application/octet-stream", rejected, bytes.Length);
        await Assert.ThrowsAsync<ArgumentException>(act);

        Directory.Delete(root, recursive: true);
        await db.DisposeAsync();
    }
}
