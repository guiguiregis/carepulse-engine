using CarePulse.Api.Configuration;
using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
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
            ExpirationMinutes = 15,
            RefreshTokenDays = 14
        });

        return new AuthService(db, settings);
    }

    private static ApplicationDbContext CreateDb()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var db = new ApplicationDbContext(options);
        db.Clinics.Add(new Clinic
        {
            Id = Guid.NewGuid(),
            Name = "Harbor Health",
            Code = "HARBOR",
            CreatedAt = DateTime.UtcNow
        });
        db.SaveChanges();
        return db;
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
            Role = UserRole.Patient,
            ClinicCode = "HARBOR"
        });

        Assert.False(string.IsNullOrWhiteSpace(response.Token));
        Assert.Equal("patient@test.local", response.Email);
        Assert.Equal("Patient", response.Role);
        Assert.Equal("Pat IENT", response.FullName);
        Assert.Equal("Harbor Health", response.ClinicName);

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
            Role = UserRole.Practitioner,
            ClinicCode = "HARBOR"
        });

        var response = await sut.LoginAsync(new LoginDto
        {
            Email = "doc@test.local",
            Password = "SecurePass!234"
        });

        Assert.Equal("Practitioner", response.Role);
        Assert.False(string.IsNullOrWhiteSpace(response.Token));
    }

    [Fact]
    public async Task RegisterAsync_UnknownClinicCode_Throws()
    {
        await using var db = CreateDb();
        var sut = CreateSut(db);

        var act = async () => await sut.RegisterAsync(new RegisterDto
        {
            Email = "new@test.local",
            Password = "SecurePass!234",
            FirstName = "No",
            LastName = "Clinic",
            Role = UserRole.Practitioner,
            ClinicCode = "MISSING"
        });

        var ex = await Assert.ThrowsAsync<ArgumentException>(act);
        Assert.Contains("clinic code", ex.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task RegisterAsync_AdminRole_IsRejected()
    {
        await using var db = CreateDb();
        var sut = CreateSut(db);

        var act = async () => await sut.RegisterAsync(new RegisterDto
        {
            Email = "admin-new@test.local",
            Password = "SecurePass!234",
            FirstName = "Ada",
            LastName = "Min",
            Role = UserRole.Admin,
            ClinicCode = "HARBOR"
        });

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(act);
        Assert.Contains("Admin", ex.Message, StringComparison.Ordinal);
        Assert.Equal(0, await db.Users.CountAsync());
    }

    [Fact]
    public async Task LoginAsync_WrongPassword_Throws()
    {
        await using var db = CreateDb();
        var sut = CreateSut(db);
        await sut.RegisterAsync(new RegisterDto
        {
            Email = "doc@test.local",
            Password = "SecurePass!234",
            FirstName = "Doc",
            LastName = "TOR",
            Role = UserRole.Practitioner,
            ClinicCode = "HARBOR"
        });

        var act = async () => await sut.LoginAsync(new LoginDto
        {
            Email = "doc@test.local",
            Password = "wrong-password"
        });

        await Assert.ThrowsAsync<UnauthorizedAccessException>(act);
    }

    [Fact]
    public async Task LoginAsync_StoresTheRefreshTokenHash_AndKeepsTheAccessTokenShort()
    {
        await using var db = CreateDb();
        var sut = CreateSut(db);
        await RegisterPractitioner(sut);

        var response = await sut.LoginAsync(new LoginDto
        {
            Email = "doc@test.local",
            Password = "SecurePass!234"
        });

        var hashes = await db.RefreshTokens.Select(t => t.TokenHash).ToListAsync();
        Assert.Equal(2, hashes.Count);
        Assert.DoesNotContain(response.RefreshToken, hashes);
        Assert.All(hashes, hash => Assert.Equal(64, hash.Length));
        Assert.Contains(await db.RefreshTokens.ToListAsync(), token => token.RevokedAt == null);

        var lifetime = ReadLifetimeMinutes(response.Token);
        Assert.InRange(lifetime, 14, 16);
    }

    [Fact]
    public async Task RefreshAsync_RotatesAndRejectsReuseOfThePreviousToken()
    {
        await using var db = CreateDb();
        var sut = CreateSut(db);
        await RegisterPractitioner(sut);
        var first = await sut.LoginAsync(new LoginDto
        {
            Email = "doc@test.local",
            Password = "SecurePass!234"
        });

        var second = await sut.RefreshAsync(first.RefreshToken);
        Assert.NotEqual(first.RefreshToken, second.RefreshToken);
        Assert.False(string.IsNullOrWhiteSpace(second.Token));

        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => sut.RefreshAsync(first.RefreshToken));
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => sut.RefreshAsync(second.RefreshToken));

        Assert.Equal(2, await db.RefreshTokens.CountAsync(t => t.RevokedAt != null));
    }

    [Fact]
    public async Task LogoutAsync_RevokesTheRefreshToken()
    {
        await using var db = CreateDb();
        var sut = CreateSut(db);
        await RegisterPractitioner(sut);
        var response = await sut.LoginAsync(new LoginDto
        {
            Email = "doc@test.local",
            Password = "SecurePass!234"
        });

        await sut.LogoutAsync(response.RefreshToken);

        var revoked = await db.RefreshTokens.Where(t => t.RevokedAt != null).ToListAsync();
        Assert.Single(revoked);
        await Assert.ThrowsAsync<UnauthorizedAccessException>(() => sut.RefreshAsync(response.RefreshToken));
    }

    private static async Task RegisterPractitioner(AuthService sut)
    {
        await sut.RegisterAsync(new RegisterDto
        {
            Email = "doc@test.local",
            Password = "SecurePass!234",
            FirstName = "Doc",
            LastName = "TOR",
            Role = UserRole.Practitioner,
            ClinicCode = "HARBOR"
        });
    }

    private static double ReadLifetimeMinutes(string jwt)
    {
        var payload = jwt.Split('.')[1].Replace('-', '+').Replace('_', '/');
        var padded = payload.PadRight(payload.Length + (4 - payload.Length % 4) % 4, '=');
        var json = System.Text.Encoding.UTF8.GetString(Convert.FromBase64String(padded));
        using var document = System.Text.Json.JsonDocument.Parse(json);
        var exp = document.RootElement.GetProperty("exp").GetInt64();
        var nbf = document.RootElement.GetProperty("nbf").GetInt64();
        return (exp - nbf) / 60d;
    }
}
