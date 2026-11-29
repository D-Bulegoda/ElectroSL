using ElectroSL_Backend.Services.Interfaces;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace ElectroSL_Backend.Services.Implementations;

public class LocalMediaStorageService : IMediaStorageService
{
    private const long MaxQualificationFileSizeBytes = 5 * 1024 * 1024; // 5 MB per file
    private const long MaxMediaFileSizeBytes = 10 * 1024 * 1024; // 10 MB for media uploads

    private static readonly HashSet<string> AllowedDocumentExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".pdf", ".jpg", ".jpeg", ".png"
    };

    private static readonly HashSet<string> AllowedDocumentMimeTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "application/pdf", "image/jpeg", "image/jpg", "image/png"
    };

    private readonly string _privateStorageRoot;
    private readonly string _qualificationsDir;

    public LocalMediaStorageService(IWebHostEnvironment environment)
    {
        // Strictly outside wwwroot so uploaded files cannot be accessed without controller authorization
        _privateStorageRoot = Path.GetFullPath(Path.Combine(environment.ContentRootPath, "PrivateStorage"));
        _qualificationsDir = Path.GetFullPath(Path.Combine(_privateStorageRoot, "Qualifications"));

        Directory.CreateDirectory(_privateStorageRoot);
        Directory.CreateDirectory(_qualificationsDir);
    }

    public string GetPrivateStorageDirectory() => _privateStorageRoot;

    public async Task<string> SaveQualificationDocumentAsync(IFormFile file, string documentTypePrefix = "qual")
    {
        if (file == null || file.Length == 0)
        {
            throw new InvalidOperationException("Uploaded qualification document cannot be empty.");
        }

        if (file.Length > MaxQualificationFileSizeBytes)
        {
            throw new InvalidOperationException($"Qualification file '{Path.GetFileName(file.FileName)}' exceeds the 5 MB size limit.");
        }

        var ext = Path.GetExtension(file.FileName);
        if (string.IsNullOrWhiteSpace(ext) || !AllowedDocumentExtensions.Contains(ext))
        {
            throw new InvalidOperationException($"File type '{ext}' is not permitted. Only PDF, JPG, and PNG files are allowed.");
        }

        if (!string.IsNullOrWhiteSpace(file.ContentType) && !AllowedDocumentMimeTypes.Contains(file.ContentType))
        {
            throw new InvalidOperationException($"Invalid content type '{file.ContentType}'. Only PDF, JPG, and PNG documents are accepted.");
        }

        await ValidateDocumentSignatureAsync(file, ext);

        var normalizedExt = ext.ToLowerInvariant();
        if (normalizedExt == ".jpeg") normalizedExt = ".jpg";

        var safePrefix = SanitizeSegment(documentTypePrefix, "qual");
        var uniqueFileName = $"{safePrefix}_{Guid.NewGuid():N}{normalizedExt}";
        var destinationPath = Path.GetFullPath(Path.Combine(_qualificationsDir, uniqueFileName));

        var rootPrefix = _qualificationsDir.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) + Path.DirectorySeparatorChar;
        if (!destinationPath.StartsWith(rootPrefix, StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException("Invalid file destination path.");
        }

        await using var stream = new FileStream(destinationPath, FileMode.Create, FileAccess.Write, FileShare.None);
        await file.CopyToAsync(stream);

        return $"Qualifications/{uniqueFileName}";
    }

    public (Stream Stream, string ContentType, string FileName)? GetProtectedFileStream(string storageKey)
    {
        var fullPath = ResolveSafePrivatePath(storageKey);
        if (fullPath == null || !File.Exists(fullPath))
        {
            return null;
        }

        var safeFileName = Path.GetFileName(fullPath);
        var contentType = GetContentTypeFromExtension(fullPath);
        var fileStream = new FileStream(fullPath, FileMode.Open, FileAccess.Read, FileShare.Read);

        return (fileStream, contentType, safeFileName);
    }

    public bool ProtectedFileExists(string storageKey)
    {
        var fullPath = ResolveSafePrivatePath(storageKey);
        return fullPath != null && File.Exists(fullPath);
    }

    public void DeleteProtectedFile(string storageKey)
    {
        var fullPath = ResolveSafePrivatePath(storageKey);
        if (fullPath != null && File.Exists(fullPath))
        {
            File.Delete(fullPath);
        }
    }

    public async Task<string> SaveVoiceNoteAsync(IFormFile file)
    {
        if (file == null || file.Length == 0 || file.Length > MaxMediaFileSizeBytes)
        {
            throw new InvalidOperationException("Voice note file must be non-empty and under 10 MB.");
        }

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (ext is not (".webm" or ".mp3" or ".wav" or ".ogg" or ".m4a"))
        {
            throw new InvalidOperationException("Unsupported audio format.");
        }

        var dir = Path.GetFullPath(Path.Combine(_privateStorageRoot, "VoiceNotes"));
        Directory.CreateDirectory(dir);

        var fileName = $"voice_{Guid.NewGuid():N}{ext}";
        var fullPath = Path.GetFullPath(Path.Combine(dir, fileName));
        if (!fullPath.StartsWith(dir + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException("Invalid storage path.");
        }

        await using var stream = new FileStream(fullPath, FileMode.Create, FileAccess.Write, FileShare.None);
        await file.CopyToAsync(stream);

        return $"VoiceNotes/{fileName}";
    }

    public async Task<string> SaveImageAsync(IFormFile file, string category)
    {
        if (file == null || file.Length == 0 || file.Length > MaxQualificationFileSizeBytes)
        {
            throw new InvalidOperationException("Image file must be non-empty and under 5 MB.");
        }

        var ext = Path.GetExtension(file.FileName).ToLowerInvariant();
        if (ext is not (".jpg" or ".jpeg" or ".png"))
        {
            throw new InvalidOperationException("Only JPG and PNG images are permitted.");
        }

        await ValidateDocumentSignatureAsync(file, ext);

        var safeCategory = SanitizeSegment(category, "Images");
        var dir = Path.GetFullPath(Path.Combine(_privateStorageRoot, safeCategory));
        Directory.CreateDirectory(dir);

        var normalizedExt = ext == ".jpeg" ? ".jpg" : ext;
        var fileName = $"img_{Guid.NewGuid():N}{normalizedExt}";
        var fullPath = Path.GetFullPath(Path.Combine(dir, fileName));
        if (!fullPath.StartsWith(dir + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            throw new UnauthorizedAccessException("Invalid storage path.");
        }

        await using var stream = new FileStream(fullPath, FileMode.Create, FileAccess.Write, FileShare.None);
        await file.CopyToAsync(stream);

        return $"{safeCategory}/{fileName}";
    }

    private string? ResolveSafePrivatePath(string storageKey)
    {
        if (string.IsNullOrWhiteSpace(storageKey))
        {
            return null;
        }

        var normalized = storageKey.Trim().Replace('\\', '/').TrimStart('/');
        if (normalized.StartsWith("PrivateStorage/", StringComparison.OrdinalIgnoreCase))
        {
            normalized = normalized.Substring("PrivateStorage/".Length);
        }

        var segments = normalized.Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (segments.Length == 0 || segments.Length > 2)
        {
            return null;
        }

        var fileName = Path.GetFileName(segments[^1]);
        if (string.IsNullOrWhiteSpace(fileName) || fileName != segments[^1] || fileName.Contains(".."))
        {
            return null;
        }

        var allowedPrefix = _privateStorageRoot.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar) + Path.DirectorySeparatorChar;

        if (segments.Length == 2)
        {
            var folder = segments[0];
            if (folder.Contains("..") || !folder.All(c => char.IsLetterOrDigit(c) || c == '-' || c == '_'))
            {
                return null;
            }
            var targetDir = Path.GetFullPath(Path.Combine(_privateStorageRoot, folder));
            var fullPath = Path.GetFullPath(Path.Combine(targetDir, fileName));
            return fullPath.StartsWith(allowedPrefix, StringComparison.OrdinalIgnoreCase) ? fullPath : null;
        }

        var candidateDirs = new[]
        {
            _qualificationsDir,
            Path.Combine(_privateStorageRoot, "documents"),
            _privateStorageRoot,
            Path.Combine(_privateStorageRoot, "receipts"),
            Path.Combine(_privateStorageRoot, "job-images")
        };

        foreach (var candidateDir in candidateDirs)
        {
            var candidatePath = Path.GetFullPath(Path.Combine(candidateDir, fileName));
            if (candidatePath.StartsWith(allowedPrefix, StringComparison.OrdinalIgnoreCase) && File.Exists(candidatePath))
            {
                return candidatePath;
            }
        }

        var defaultPath = Path.GetFullPath(Path.Combine(_qualificationsDir, fileName));
        return defaultPath.StartsWith(allowedPrefix, StringComparison.OrdinalIgnoreCase) ? defaultPath : null;
    }

    private static string SanitizeSegment(string? raw, string fallback)
    {
        if (string.IsNullOrWhiteSpace(raw)) return fallback;
        var chars = raw.Trim().Where(char.IsLetterOrDigit).ToArray();
        return chars.Length > 0 ? new string(chars).ToLowerInvariant() : fallback;
    }

    private static string GetContentTypeFromExtension(string path)
    {
        return Path.GetExtension(path).ToLowerInvariant() switch
        {
            ".pdf" => "application/pdf",
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".webm" => "audio/webm",
            ".mp3" => "audio/mpeg",
            ".wav" => "audio/wav",
            ".ogg" => "audio/ogg",
            ".m4a" => "audio/mp4",
            _ => "application/octet-stream"
        };
    }

    private static async Task ValidateDocumentSignatureAsync(IFormFile file, string extension)
    {
        var buffer = new byte[16];
        await using (var stream = file.OpenReadStream())
        {
            var bytesRead = await stream.ReadAsync(buffer, 0, buffer.Length);
            if (bytesRead < 4)
            {
                throw new InvalidOperationException("Uploaded file header is too small to be a valid document.");
            }
        }

        var ext = extension.ToLowerInvariant();
        if (ext == ".pdf")
        {
            if (buffer[0] != 0x25 || buffer[1] != 0x50 || buffer[2] != 0x44 || buffer[3] != 0x46)
            {
                throw new InvalidOperationException("Uploaded file does not match the PDF binary signature.");
            }
        }
        else if (ext == ".png")
        {
            if (buffer[0] != 0x89 || buffer[1] != 0x50 || buffer[2] != 0x4E || buffer[3] != 0x47)
            {
                throw new InvalidOperationException("Uploaded file does not match the PNG binary signature.");
            }
        }
        else if (ext is ".jpg" or ".jpeg")
        {
            if (buffer[0] != 0xFF || buffer[1] != 0xD8 || buffer[2] != 0xFF)
            {
                throw new InvalidOperationException("Uploaded file does not match the JPEG binary signature.");
            }
        }
    }
}
