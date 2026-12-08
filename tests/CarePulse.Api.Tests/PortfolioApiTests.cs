using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using CarePulse.Api.Configuration;
using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Infrastructure.Interceptors;
using CarePulse.Api.Models.Dtos;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Testcontainers.PostgreSql;

namespace CarePulse.Api.Tests;

public sealed class CarePulseApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    private readonly PostgreSqlContainer _postgres = new PostgreSqlBuilder()
        .WithImage("postgres:16-alpine")
        .Build();

    private string _connectionString = string.Empty;

    public async Task InitializeAsync()
    {
        await _postgres.StartAsync();
        _connectionString = _postgres.GetConnectionString();
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        await _postgres.DisposeAsync();
        await base.DisposeAsync();
    }

    private const string TestJwtSecret = "CarePulse_Integration_Test_Secret_32!";

    protected override void ConfigureWebHost(Microsoft.AspNetCore.Hosting.IWebHostBuilder builder)
    {
        builder.UseSetting("ASPNETCORE_ENVIRONMENT", "Testing");
        builder.ConfigureServices(services =>
        {
            var descriptors = services.Where(d =>
                d.ServiceType == typeof(DbContextOptions<ApplicationDbContext>)
                || d.ServiceType == typeof(DbContextOptions)
                || d.ServiceType == typeof(ApplicationDbContext)).ToList();
            foreach (var descriptor in descriptors)
            {
                services.Remove(descriptor);
            }

            services.AddDbContext<ApplicationDbContext>((sp, options) =>
            {
                options.UseNpgsql(_connectionString);
                options.AddInterceptors(sp.GetRequiredService<AuditSaveChangesInterceptor>());
            });

            services.PostConfigure<JwtSettings>(settings =>
            {
                settings.SecretKey = TestJwtSecret;
                settings.Issuer = "CarePulse.Engine";
                settings.Audience = "CarePulse.Clients";
                settings.ExpirationMinutes = 60;
            });

            services.PostConfigure<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme, options =>
            {
                options.TokenValidationParameters.IssuerSigningKey =
                    new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestJwtSecret));
                options.TokenValidationParameters.ValidIssuer = "CarePulse.Engine";
                options.TokenValidationParameters.ValidAudience = "CarePulse.Clients";
            });
        });
    }
}

[CollectionDefinition(ApiCollection.Name)]
public sealed class ApiCollection : ICollectionFixture<CarePulseApiFactory>
{
    public const string Name = "CarePulseApi";
}

[Collection(ApiCollection.Name)]
[Trait("Category", "Integration")]
public class PortfolioApiTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    private readonly CarePulseApiFactory _factory;

    public PortfolioApiTests(CarePulseApiFactory factory)
    {
        _factory = factory;
    }

    [Fact]
    public async Task PatientList_HidesTheOtherClinic()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var harborId = Guid.NewGuid();
        var northId = Guid.NewGuid();
        var harborPatientId = Guid.NewGuid();
        var northPatientId = Guid.NewGuid();

        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            db.Clinics.AddRange(
                new Clinic { Id = harborId, Name = "Harbor " + suffix, Code = "H" + suffix, CreatedAt = DateTime.UtcNow },
                new Clinic { Id = northId, Name = "North " + suffix, Code = "N" + suffix, CreatedAt = DateTime.UtcNow });
            db.Users.AddRange(
                User(harborId, $"harbor-{suffix}@test.local"),
                User(northId, $"north-{suffix}@test.local"));
            db.Patients.AddRange(
                Patient(harborPatientId, harborId, "Elena", $"elena-{suffix}@harbor.example"),
                Patient(northPatientId, northId, "Priya", $"priya-{suffix}@northside.example"));
            await db.SaveChangesAsync();
        }

        var client = await LoginAsync($"harbor-{suffix}@test.local");
        var listed = await client.GetAsync("/api/patients");
        var listedBody = await listed.Content.ReadAsStringAsync();
        Assert.True(listed.IsSuccessStatusCode, $"{(int)listed.StatusCode} {listedBody}");
        var patients = JsonSerializer.Deserialize<List<PatientDto>>(listedBody, JsonOptions);

        Assert.NotNull(patients);
        Assert.Contains(patients, p => p.Id == harborPatientId);
        Assert.DoesNotContain(patients, p => p.Id == northPatientId);

        var hidden = await client.GetAsync($"/api/patients/{northPatientId}");
        Assert.Equal(HttpStatusCode.NotFound, hidden.StatusCode);
    }

    [Fact]
    public async Task CreateAppointment_WhenOverlapping_ReturnsConflict()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var clinicId = Guid.NewGuid();
        var practitionerId = Guid.NewGuid();
        var patientId = Guid.NewGuid();
        var when = DateTime.UtcNow.AddDays(10);

        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            db.Clinics.Add(new Clinic
            {
                Id = clinicId,
                Name = "Overlap " + suffix,
                Code = "O" + suffix,
                CreatedAt = DateTime.UtcNow
            });
            db.Users.Add(User(clinicId, $"overlap-{suffix}@test.local", practitionerId, UserRole.Practitioner));
            db.Patients.Add(Patient(patientId, clinicId, "Jonah", $"jonah-{suffix}@harbor.example"));
            await db.SaveChangesAsync();
        }

        var client = await LoginAsync($"overlap-{suffix}@test.local");
        var body = new
        {
            patientId,
            practitionerId,
            appointmentDate = when,
            durationMinutes = 30,
            status = "Scheduled",
            reason = "Follow-up"
        };

        var first = await client.PostAsJsonAsync("/api/appointments", body, JsonOptions);
        Assert.Equal(HttpStatusCode.Created, first.StatusCode);

        var second = await client.PostAsJsonAsync("/api/appointments", body, JsonOptions);
        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Fact]
    public async Task Settings_RoundTrip_PersistsTheme()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var clinicId = Guid.NewGuid();

        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            db.Clinics.Add(new Clinic
            {
                Id = clinicId,
                Name = "Settings " + suffix,
                Code = "S" + suffix,
                CreatedAt = DateTime.UtcNow
            });
            db.Users.Add(User(clinicId, $"settings-{suffix}@test.local"));
            await db.SaveChangesAsync();
        }

        var client = await LoginAsync($"settings-{suffix}@test.local");
        var update = new UserSettingsDto
        {
            Theme = "dark",
            Language = "fr",
            EmailAppointments = false,
            EmailAuditAlerts = true,
            SessionTimeoutMinutes = 45,
            AcknowledgeAuditRetention = true
        };

        var put = await client.PutAsJsonAsync("/api/users/me/settings", update, JsonOptions);
        Assert.Equal(HttpStatusCode.OK, put.StatusCode);

        var stored = await client.GetFromJsonAsync<UserSettingsDto>("/api/users/me/settings", JsonOptions);
        Assert.NotNull(stored);
        Assert.Equal("dark", stored.Theme);
        Assert.Equal("fr", stored.Language);
        Assert.False(stored.EmailAppointments);
        Assert.Equal(45, stored.SessionTimeoutMinutes);
        Assert.True(stored.AcknowledgeAuditRetention);
    }

    [Fact]
    public async Task Search_StaysInsideTheCallerClinic()
    {
        var suffix = Guid.NewGuid().ToString("N")[..8];
        var harborId = Guid.NewGuid();
        var northId = Guid.NewGuid();
        var sharedLastName = "Quill" + suffix;

        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            db.Clinics.AddRange(
                new Clinic { Id = harborId, Name = "Search Harbor " + suffix, Code = "SH" + suffix[..6], CreatedAt = DateTime.UtcNow },
                new Clinic { Id = northId, Name = "Search North " + suffix, Code = "SN" + suffix[..6], CreatedAt = DateTime.UtcNow });
            db.Users.Add(User(harborId, $"search-{suffix}@test.local"));
            db.Patients.AddRange(
                Patient(Guid.NewGuid(), harborId, "Ada", $"ada-{suffix}@harbor.example", sharedLastName),
                Patient(Guid.NewGuid(), northId, "Bea", $"bea-{suffix}@northside.example", sharedLastName));
            await db.SaveChangesAsync();
        }

        var client = await LoginAsync($"search-{suffix}@test.local");
        var results = await client.GetFromJsonAsync<SearchResultsDto>(
            $"/api/search?q={sharedLastName}",
            JsonOptions);

        Assert.NotNull(results);
        Assert.Single(results.Patients);
        Assert.Equal("Ada " + sharedLastName, results.Patients[0].Title);
        Assert.DoesNotContain(results.Patients, p => p.Title.StartsWith("Bea", StringComparison.Ordinal));
    }

    private async Task<HttpClient> LoginAsync(string email)
    {
        var client = _factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new { email, password = "ChangeMe_Admin!234" });
        var loginBody = await login.Content.ReadAsStringAsync();
        Assert.True(login.IsSuccessStatusCode, loginBody);
        var auth = JsonSerializer.Deserialize<AuthResponseDto>(loginBody, JsonOptions);
        Assert.NotNull(auth);
        Assert.False(string.IsNullOrWhiteSpace(auth.Token), loginBody);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.Token);
        return client;
    }

    private static User User(
        Guid clinicId,
        string email,
        Guid? id = null,
        UserRole role = UserRole.Admin) => new()
    {
        Id = id ?? Guid.NewGuid(),
        ClinicId = clinicId,
        Email = email,
        FirstName = "Test",
        LastName = "User",
        Role = role,
        IsActive = true,
        CreatedAt = DateTime.UtcNow,
        PasswordHash = BCrypt.Net.BCrypt.HashPassword("ChangeMe_Admin!234")
    };

    private static Patient Patient(
        Guid id,
        Guid clinicId,
        string firstName,
        string email,
        string? lastName = null) => new()
    {
        Id = id,
        ClinicId = clinicId,
        FirstName = firstName,
        LastName = lastName ?? "Patient",
        Email = email,
        CreatedAt = DateTime.UtcNow
    };
}
