using System.Text.RegularExpressions;

namespace ElectroSL_Backend.Utilities;

public static class PhoneNumberHelper
{
    private static readonly Regex SriLankaPhoneRegex = new(@"^(?:\+94|94|0)?(\d{9})$", RegexOptions.Compiled);

    public static bool TryNormalizeSriLankaPhone(string? rawPhone, out string normalized)
    {
        normalized = string.Empty;
        if (string.IsNullOrWhiteSpace(rawPhone))
        {
            return false;
        }

        var compact = Regex.Replace(rawPhone.Trim(), @"[\s\-()]+", string.Empty);
        var match = SriLankaPhoneRegex.Match(compact);
        if (!match.Success)
        {
            return false;
        }

        normalized = $"+94{match.Groups[1].Value}";
        return true;
    }

    public static string NormalizeOrOriginal(string? rawPhone)
    {
        if (string.IsNullOrWhiteSpace(rawPhone))
        {
            return string.Empty;
        }

        return TryNormalizeSriLankaPhone(rawPhone, out var normalized)
            ? normalized
            : rawPhone.Trim();
    }
}
