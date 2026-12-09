using System.ComponentModel.DataAnnotations;

namespace Sahayak.Backend.Models;

public class LandBuyerRequirement
{
    public int Id { get; set; }
    [Required, MaxLength(120)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(20)] public string Phone { get; set; } = string.Empty;
    [Required, MaxLength(40)] public string PropertyType { get; set; } = string.Empty;
    [Required, MaxLength(160)] public string PreferredLocation { get; set; } = string.Empty;
    [MaxLength(100)] public string Budget { get; set; } = string.Empty;
    [MaxLength(100)] public string PropertySize { get; set; } = string.Empty;
    [MaxLength(40)] public string Purpose { get; set; } = string.Empty;
    [MaxLength(2000)] public string AdditionalRequirements { get; set; } = string.Empty;
    [MaxLength(30)] public string Status { get; set; } = "New";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class CreateLandBuyerRequirementDto
{
    [Required, MaxLength(120)] public string Name { get; set; } = string.Empty;
    [Required, RegularExpression(@"^\+?[0-9\s-]{10,15}$"), MaxLength(20)] public string Phone { get; set; } = string.Empty;
    [Required, MaxLength(40)] public string PropertyType { get; set; } = string.Empty;
    [Required, MaxLength(160)] public string PreferredLocation { get; set; } = string.Empty;
    [MaxLength(100)] public string? Budget { get; set; }
    [MaxLength(100)] public string? PropertySize { get; set; }
    [MaxLength(40)] public string? Purpose { get; set; }
    [MaxLength(2000)] public string? AdditionalRequirements { get; set; }
    [MaxLength(200)] public string? Website { get; set; }
}

public class UpdateLandBuyerRequirementStatusDto
{
    [Required, MaxLength(30)] public string Status { get; set; } = string.Empty;
}