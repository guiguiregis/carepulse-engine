using CarePulse.Api.Configuration;
using CarePulse.Api.Models.Entities;
using CarePulse.Api.Models.Enums;
using CarePulse.Api.Services;
using Microsoft.Extensions.Options;
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;

namespace CarePulse.Api.Tests;

public class JwtTokenServiceTests
{
    [Fact]
    public void GenerateToken_IncludesRoleAndSubjectClaims()
    {
        var settings = Options.Create(new JwtSettings
        {
            Secret = "CarePulse_UnitTest_Secret_Key_32+!",
            Issuer = "CarePulse.Test",
            Audience = "CarePulse.TestClients",
            ExpirationMinutes = 30
        });

        var sut = new JwtTokenService(settings);
        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = "practitioner@test.local",
            FirstName = "Jane",
            LastName = "Doe",
            Role = UserRole.Practitioner,
            PasswordHash = "x",
            CreatedAt = DateTime.UtcNow
        };

        var (token, expiresAt) = sut.GenerateToken(user);

        Assert.False(string.IsNullOrWhiteSpace(token));
        Assert.True(expiresAt > DateTime.UtcNow);

        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(token);
        Assert.Equal(user.Id.ToString(), jwt.Subject);
        Assert.Contains(jwt.Claims, c => c.Type == ClaimTypes.Role && c.Value == "Practitioner");
        Assert.Equal("CarePulse.Test", jwt.Issuer);
    }
}
