using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using CarePulse.Api.Configuration;
using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Domain.Enums;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace CarePulse.Api.Services;

/// <summary>
/// Auth service: BCrypt password hashing, credential checks, short-lived JWTs, and rotating refresh tokens.
/// </summary>
public sealed class AuthService : IAuthService
{
    private readonly ApplicationDbContext _db;
    private readonly JwtSettings _jwt;

    public AuthService(ApplicationDbContext db, IOptions<JwtSettings> jwtOptions)
    {
        _db = db;
        _jwt = jwtOptions.Value;

        if (string.IsNullOrWhiteSpace(_jwt.SecretKey) || _jwt.SecretKey.Length < 32)
        {
            throw new InvalidOperationException(
                "Jwt:SecretKey must be configured and at least 32 characters long.");
        }

        if (_jwt.ExpirationMinutes < 1 || _jwt.RefreshTokenDays < 1)
        {
            throw new InvalidOperationException(
                "Jwt:ExpirationMinutes and Jwt:RefreshTokenDays must be at least 1.");
        }
    }

    public async Task<AuthResponseDto> RegisterAsync(
        RegisterDto request,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();
        var clinicCode = request.ClinicCode.Trim().ToUpperInvariant();

        if (string.IsNullOrWhiteSpace(clinicCode))
        {
            throw new ArgumentException("Clinic code is required.");
        }

        var clinic = await _db.Clinics
            .FirstOrDefaultAsync(c => c.Code == clinicCode, cancellationToken)
            ?? throw new ArgumentException("Unknown clinic code.");

        var exists = await _db.Users
            .IgnoreQueryFilters()
            .AnyAsync(u => u.Email == normalizedEmail, cancellationToken);

        if (exists)
        {
            throw new InvalidOperationException("An account with this email already exists.");
        }

        if (request.Role == UserRole.Admin)
        {
            throw new InvalidOperationException(
                "Admin accounts cannot be self-registered. Contact a platform administrator.");
        }

        var user = new User
        {
            Id = Guid.NewGuid(),
            Email = normalizedEmail,
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            Role = request.Role,
            ClinicId = clinic.Id,
            Clinic = clinic,
            CreatedAt = DateTime.UtcNow,
            IsActive = true,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password)
        };

        _db.Users.Add(user);
        var refreshToken = AddRefreshToken(user.Id, familyId: null);
        await _db.SaveChangesAsync(cancellationToken);

        return BuildAuthResponse(user, clinic, refreshToken);
    }

    public async Task<AuthResponseDto> LoginAsync(
        LoginDto request,
        CancellationToken cancellationToken = default)
    {
        var normalizedEmail = request.Email.Trim().ToLowerInvariant();

        var user = await _db.Users
            .IgnoreQueryFilters()
            .Include(u => u.Clinic)
            .FirstOrDefaultAsync(u => u.Email == normalizedEmail, cancellationToken);

        if (user is null || !user.IsActive || user.Clinic is null)
        {
            throw new UnauthorizedAccessException("Invalid email or password.");
        }

        var passwordValid = BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash);
        if (!passwordValid)
        {
            throw new UnauthorizedAccessException("Invalid email or password.");
        }

        var refreshToken = AddRefreshToken(user.Id, familyId: null);
        await _db.SaveChangesAsync(cancellationToken);

        return BuildAuthResponse(user, user.Clinic, refreshToken);
    }

    public async Task<AuthResponseDto> RefreshAsync(
        string refreshToken,
        CancellationToken cancellationToken = default)
    {
        var row = await FindAsync(refreshToken, cancellationToken);
        if (row?.User is null || !row.User.IsActive || row.User.Clinic is null)
        {
            throw new UnauthorizedAccessException("Invalid refresh token.");
        }

        if (row.RevokedAt is not null)
        {
            await RevokeFamilyAsync(row.FamilyId, cancellationToken);
            throw new UnauthorizedAccessException("Invalid refresh token.");
        }

        if (row.ExpiresAt <= DateTime.UtcNow)
        {
            throw new UnauthorizedAccessException("Invalid refresh token.");
        }

        var next = AddRefreshToken(row.UserId, row.FamilyId);
        row.RevokedAt = DateTime.UtcNow;
        row.ReplacedByHash = HashToken(next);
        await _db.SaveChangesAsync(cancellationToken);

        return BuildAuthResponse(row.User, row.User.Clinic, next);
    }

    public async Task LogoutAsync(string refreshToken, CancellationToken cancellationToken = default)
    {
        var row = await FindAsync(refreshToken, cancellationToken);
        if (row is null || row.RevokedAt is not null)
        {
            return;
        }

        row.RevokedAt = DateTime.UtcNow;
        await _db.SaveChangesAsync(cancellationToken);
    }

    private async Task<RefreshToken?> FindAsync(string refreshToken, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(refreshToken))
        {
            return null;
        }

        var hash = HashToken(refreshToken.Trim());
        return await _db.RefreshTokens
            .Include(t => t.User)
            .ThenInclude(u => u!.Clinic)
            .FirstOrDefaultAsync(t => t.TokenHash == hash, cancellationToken);
    }

    private async Task RevokeFamilyAsync(Guid familyId, CancellationToken cancellationToken)
    {
        var now = DateTime.UtcNow;
        var live = await _db.RefreshTokens
            .Where(t => t.FamilyId == familyId && t.RevokedAt == null)
            .ToListAsync(cancellationToken);

        foreach (var token in live)
        {
            token.RevokedAt = now;
        }

        if (live.Count > 0)
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
    }

    private string AddRefreshToken(Guid userId, Guid? familyId)
    {
        var raw = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32))
            .TrimEnd('=')
            .Replace('+', '-')
            .Replace('/', '_');

        _db.RefreshTokens.Add(new RefreshToken
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            FamilyId = familyId ?? Guid.NewGuid(),
            TokenHash = HashToken(raw),
            ExpiresAt = DateTime.UtcNow.AddDays(_jwt.RefreshTokenDays),
            CreatedAt = DateTime.UtcNow
        });

        return raw;
    }

    private static string HashToken(string token)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(token));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    private AuthResponseDto BuildAuthResponse(User user, Clinic clinic, string refreshToken)
    {
        var token = GenerateJwtToken(user, clinic);
        var fullName = $"{user.FirstName} {user.LastName}".Trim();
        return new AuthResponseDto(
            token,
            user.Email,
            user.Role.ToString(),
            fullName,
            clinic.Id,
            clinic.Name,
            string.IsNullOrWhiteSpace(clinic.TimeZoneId) ? "America/New_York" : clinic.TimeZoneId,
            refreshToken);
    }

    /// <summary>
    /// Issues an HS256 JWT with NameIdentifier, Email, and Role claims for RBAC.
    /// </summary>
    private string GenerateJwtToken(User user, Clinic clinic)
    {
        var expiresAt = DateTime.UtcNow.AddMinutes(_jwt.ExpirationMinutes);

        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Email, user.Email),
            new(ClaimTypes.Role, user.Role.ToString()),
            new(CarePulseClaims.ClinicId, clinic.Id.ToString()),
            new(CarePulseClaims.ClinicName, clinic.Name),
            new(CarePulseClaims.ClinicTimeZone, string.IsNullOrWhiteSpace(clinic.TimeZoneId) ? "America/New_York" : clinic.TimeZoneId)
        };

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_jwt.SecretKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var jwt = new JwtSecurityToken(
            issuer: _jwt.Issuer,
            audience: _jwt.Audience,
            claims: claims,
            notBefore: DateTime.UtcNow,
            expires: expiresAt,
            signingCredentials: credentials);

        // Keep long claim URIs so [Authorize(Roles = "...")] matches ClaimTypes.Role.
        var handler = new JwtSecurityTokenHandler();
        handler.OutboundClaimTypeMap.Clear();
        return handler.WriteToken(jwt);
    }
}
