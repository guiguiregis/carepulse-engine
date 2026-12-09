using CarePulse.Api.Data;
using CarePulse.Api.Domain.Entities;
using CarePulse.Api.Models.Dtos;
using CarePulse.Api.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace CarePulse.Api.Services;

public sealed class FileStorageOptions
{
    public const string SectionName = "FileStorage";

    public string Root { get; set; } = "patient-files";
}

public sealed class PatientFileService : IPatientFileService
{
    public const long MaxBytes = 10 * 1024 * 1024;

    private static readonly Dictionary<string, string> AllowedTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = "application/pdf",
        [".png"] = "image/png",
        [".jpg"] = "image/jpeg",
        [".jpeg"] = "image/jpeg",
        [".webp"] = "image/webp",
        [".txt"] = "text/plain"
    };

    private readonly ApplicationDbContext _db;
    private readonly string _root;

    public PatientFileService(ApplicationDbContext db, IOptions<FileStorageOptions> options)
    {
        _db = db;
        _root = Path.GetFullPath(options.Value.Root);
        Directory.CreateDirectory(_root);
    }

    public async Task<IReadOnlyList<PatientFileDto>> ListAsync(
        Guid patientId,
        CancellationToken cancellationToken = default)
    {
        await RequirePatientAsync(patientId, cancellationToken);
        var files = await _db.PatientFiles.AsNoTracking()
            .Where(f => f.PatientId == patientId)
            .OrderByDescending(f => f.UploadedAt)
            .ToListAsync(cancellationToken);

        return files.Select(Map).ToList();
    }

    public async Task<PatientFileDto> SaveAsync(
        Guid patientId,
        string fileName,
        string contentType,
        Stream content,
        long length,
        CancellationToken cancellationToken = default)
    {
        var patient = await RequirePatientAsync(patientId, cancellationToken);
        if (length <= 0 || length > MaxBytes)
        {
            throw new ArgumentException("Upload a PDF, image, or text file up to 10 MB.");
        }

        var extension = Path.GetExtension(fileName).ToLowerInvariant();
        if (!AllowedTypes.TryGetValue(extension, out var expectedType) || !TypeMatches(contentType, expectedType))
        {
            throw new ArgumentException("Upload a PDF, PNG, JPEG, WebP, or text file.");
        }

        var id = Guid.NewGuid();
        var relative = Path.Combine(patient.ClinicId.ToString("N"), patient.Id.ToString("N"), id.ToString("N") + extension);
        var fullPath = FullPath(relative);
        Directory.CreateDirectory(Path.GetDirectoryName(fullPath)!);

        await using (var destination = new FileStream(fullPath, FileMode.CreateNew, FileAccess.Write))
        {
            await content.CopyToAsync(destination, cancellationToken);
        }

        var row = new PatientFile
        {
            Id = id,
            PatientId = patient.Id,
            ClinicId = patient.ClinicId,
            FileName = CleanFileName(fileName),
            ContentType = expectedType,
            SizeBytes = length,
            StoredPath = relative.Replace('\\', '/'),
            UploadedAt = DateTime.UtcNow
        };
        _db.PatientFiles.Add(row);
        await _db.SaveChangesAsync(cancellationToken);
        return Map(row);
    }

    public async Task<(Stream Stream, string ContentType, string FileName)?> OpenAsync(
        Guid patientId,
        Guid fileId,
        CancellationToken cancellationToken = default)
    {
        var row = await _db.PatientFiles.AsNoTracking()
            .FirstOrDefaultAsync(f => f.Id == fileId && f.PatientId == patientId, cancellationToken);
        if (row is null)
        {
            return null;
        }

        var stream = new FileStream(FullPath(row.StoredPath), FileMode.Open, FileAccess.Read, FileShare.Read);
        return (stream, row.ContentType, row.FileName);
    }

    public async Task<bool> DeleteAsync(
        Guid patientId,
        Guid fileId,
        CancellationToken cancellationToken = default)
    {
        var row = await _db.PatientFiles
            .FirstOrDefaultAsync(f => f.Id == fileId && f.PatientId == patientId, cancellationToken);
        if (row is null)
        {
            return false;
        }

        DeleteDisk(row.StoredPath);
        _db.PatientFiles.Remove(row);
        await _db.SaveChangesAsync(cancellationToken);
        return true;
    }

    public async Task DeleteAllAsync(Guid patientId, CancellationToken cancellationToken = default)
    {
        var rows = await _db.PatientFiles
            .Where(f => f.PatientId == patientId)
            .ToListAsync(cancellationToken);
        foreach (var row in rows)
        {
            DeleteDisk(row.StoredPath);
            _db.PatientFiles.Remove(row);
        }
    }

    private async Task<Patient> RequirePatientAsync(Guid patientId, CancellationToken cancellationToken)
    {
        var patient = await _db.Patients.FirstOrDefaultAsync(p => p.Id == patientId, cancellationToken);
        return patient ?? throw new KeyNotFoundException("Patient was not found.");
    }

    private string FullPath(string relative)
    {
        var combined = Path.GetFullPath(Path.Combine(_root, relative.Replace('/', Path.DirectorySeparatorChar)));
        var rootWithSeparator = _root.EndsWith(Path.DirectorySeparatorChar)
            ? _root
            : _root + Path.DirectorySeparatorChar;
        if (!combined.StartsWith(rootWithSeparator, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException("Stored file path is outside the file store.");
        }

        return combined;
    }

    private void DeleteDisk(string relative)
    {
        var path = FullPath(relative);
        if (File.Exists(path))
        {
            File.Delete(path);
        }
    }

    private static bool TypeMatches(string contentType, string expectedType)
    {
        if (string.IsNullOrWhiteSpace(contentType) || contentType.Equals("application/octet-stream", StringComparison.OrdinalIgnoreCase))
        {
            return true;
        }

        var type = contentType.Split(';', 2)[0].Trim();
        return type.Equals(expectedType, StringComparison.OrdinalIgnoreCase);
    }

    private static string CleanFileName(string fileName)
    {
        var name = Path.GetFileName(fileName).Trim();
        if (string.IsNullOrWhiteSpace(name))
        {
            return "file";
        }

        var cleaned = new string(name.Where(ch => !Path.GetInvalidFileNameChars().Contains(ch)).ToArray());
        return cleaned.Length <= 180 ? cleaned : cleaned[..180];
    }

    private static PatientFileDto Map(PatientFile file) => new()
    {
        Id = file.Id,
        FileName = file.FileName,
        ContentType = file.ContentType,
        SizeBytes = file.SizeBytes,
        UploadedAt = file.UploadedAt
    };
}
