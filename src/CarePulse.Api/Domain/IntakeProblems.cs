namespace CarePulse.Api.Domain;

/// <summary>
/// Fixed intake problems. "other" requires a specific description.
/// </summary>
public static class IntakeProblems
{
    public static readonly IReadOnlyList<IntakeProblem> All =
    [
        new("anxiety", "Anxiety", "Mental"),
        new("depression", "Depression", "Mental"),
        new("adhd", "ADHD", "Mental"),
        new("bipolar", "Bipolar disorder", "Mental"),
        new("ptsd", "PTSD", "Mental"),
        new("insomnia", "Insomnia", "Mental"),
        new("substance-use", "Substance use", "Mental"),
        new("hypertension", "Hypertension", "Physical"),
        new("diabetes", "Diabetes", "Physical"),
        new("asthma", "Asthma", "Physical"),
        new("back-pain", "Back pain", "Physical"),
        new("arthritis", "Arthritis", "Physical"),
        new("migraine", "Migraine", "Physical"),
        new("chest-pain", "Chest pain", "Physical"),
        new("injury", "Injury", "Physical"),
        new("annual-physical", "Annual physical", "Physical"),
        new("other", "Other / specific", "Other")
    ];

    public static IntakeProblem? Find(string? code) =>
        All.FirstOrDefault(item => string.Equals(item.Code, code, StringComparison.OrdinalIgnoreCase));
}

public sealed record IntakeProblem(string Code, string Label, string Category);
