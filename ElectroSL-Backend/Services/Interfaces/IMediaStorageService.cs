using Microsoft.AspNetCore.Http;

namespace ElectroSL_Backend.Services.Interfaces;

public interface IMediaStorageService
{
    Task<string> SaveVoiceNoteAsync(IFormFile file);
    Task<string> SaveImageAsync(IFormFile file, string category);

    /// <summary>
    /// Validates signature, extension, MIME type, and file size, then saves the document inside PrivateStorage outside wwwroot.
    /// </summary>
    Task<string> SaveQualificationDocumentAsync(IFormFile file, string documentTypePrefix = "qual");

    /// <summary>
    /// Resolves and opens a protected file stream inside PrivateStorage after path-traversal verification.
    /// </summary>
    (Stream Stream, string ContentType, string FileName)? GetProtectedFileStream(string storageKey);

    bool ProtectedFileExists(string storageKey);
    void DeleteProtectedFile(string storageKey);
    string GetPrivateStorageDirectory();
}