using CarePulse.Api.Configuration;
using CarePulse.Api.Data;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace CarePulse.Api.Tests;

public class AuthServiceTests
{
    private static AuthService CreateSut(ApplicationDbContext db)
    {
        var settings = Options.Create(new JwtSettings
        {
            SecretKey = "CarePulse_UnitTest_Secret_Key_32+!",
            Issuer = "CarePulse.Test",
            Audience = "CarePulse.TestClients",
            ExpirationMinutes = 30
        });

        return new AuthService(db, settings);
    }

    private static ApplicationDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        return new ApplicationDbContext(options);
    }

    [Fact]
    public async Task RegisterAsync_HashesPasswordWithBCrypt_AndReturnsJwt()
    {
        await using var db = CreateDb();
        var sut = CreateSut(db);

        var response = await sut.RegisterAsync(new RegisterDto
        {
            Email = "patient@test.local",
            Password = "SecurePass!234",
            FirstName = "Pat",
            LastName = "IENT",
            Role = UserRole.Patient
        });

        Assert.False(string.IsNullOrWhiteSpace(response.Token));
        Assert.Equal("patient@test.local", response.Email);
        Assert.Equal("Patient", response.Role);
        Assert.Equal("Pat IENT", response.FullName);

        var stored = await db.Users.SingleAsync();
        Assert.StartsWith("$2", stored.PasswordHash);
        Assert.True(BCrypt.Net.BCrypt.Verify("SecurePass!234", stored.PasswordHash));
    }

    [Fact]
    public async Task LoginAsync_WithValidCredentials_ReturnsToken()
    {
        await using var db = CreateDb();
        var sut = CreateSut(db);

        await sut.RegisterAsync(new RegisterDto
        {
            Email = "doc@test.local",
            Password = "SecurePass!234",
            FirstName = "Doc",
            LastName = "TOR",
            Role = UserRole.Practitioner
        });

        var response = await sut.LoginAsync(new LoginDto
        {
            Email = "doc@test.local",
            Password = "SecurePass!234"
        });

        Assert.Equal("Practitioner", response.Role);
        Assert.False(string.IsNullOrWhiteSpace(response.Token));
    }
}
